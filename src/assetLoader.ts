import Phaser from 'phaser';

export type AssetGroupId =
  | 'core'
  | 'PrototypeRealmScene'
  | 'SouthernCoastScene'
  | 'LlewMansionScene'
  | 'SouthernRoadScene'
  | 'BranwenHomeScene'
  | 'DungeonScene'
  | 'MemorySanctuaryScene'
  | 'TavernBrawlScene'
  | 'HorseRaceScene'
  | 'ManorScene'
  | 'LlewEdmundBattleScene';

const GROUP_LOADERS: Record<AssetGroupId, (scene: Phaser.Scene) => void> = {
  core: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('battle_bg')) { scene.load.image('battle_bg', 'assets/backgrounds/battle_bg.png'); }
  if (!scene.textures.exists('dungeon_battle_bg')) { scene.load.image('dungeon_battle_bg', 'assets/backgrounds/dungeon_battle_bg.png'); }
  if (!scene.textures.exists('interior_briarhollow_inn')) { scene.load.image('interior_briarhollow_inn', 'assets/backgrounds/interior_briarhollow_inn.jpg'); }
  if (!scene.textures.exists('interior_briarhollow_library')) { scene.load.image('interior_briarhollow_library', 'assets/backgrounds/interior_briarhollow_library.jpg'); }
  if (!scene.textures.exists('interior_village_stable')) { scene.load.image('interior_village_stable', 'assets/backgrounds/interior_village_stable.png'); }
  if (!scene.textures.exists('props_village_stable')) { scene.load.image('props_village_stable', 'assets/sprites/props_village_stable.png'); }
  if (!scene.textures.exists('interior_manor_foyer')) { scene.load.image('interior_manor_foyer', 'assets/backgrounds/interior_manor_foyer.png'); }
  if (!scene.textures.exists('interior_manor_parlor')) { scene.load.image('interior_manor_parlor', 'assets/backgrounds/interior_manor_parlor.png'); }
  if (!scene.textures.exists('interior_manor_study')) { scene.load.image('interior_manor_study', 'assets/backgrounds/interior_manor_study.png'); }
  if (!scene.textures.exists('interior_manor_hallway')) { scene.load.image('interior_manor_hallway', 'assets/backgrounds/interior_manor_hallway.png'); }
  if (!scene.textures.exists('interior_manor_sullivan_room')) { scene.load.image('interior_manor_sullivan_room', 'assets/backgrounds/interior_manor_sullivan_room.png'); }
  if (!scene.textures.exists('interior_manor_cellar')) { scene.load.image('interior_manor_cellar', 'assets/backgrounds/interior_manor_cellar.png'); }
  if (!scene.textures.exists('interior_llew_mansion_drawing_room')) { scene.load.image('interior_llew_mansion_drawing_room', 'assets/backgrounds/interior_llew_mansion_drawing_room.png'); }
  if (!scene.textures.exists('orion_sitting')) { scene.load.image('orion_sitting', 'assets/sprites/orion_sitting.png'); }
  if (!scene.textures.exists('hawke_sitting')) { scene.load.image('hawke_sitting', 'assets/sprites/hawke_sitting.png'); }
  if (!scene.textures.exists('carriage_travel_road')) { scene.load.image('carriage_travel_road', 'assets/backgrounds/carriage_travel_road.jpg'); }
  if (!scene.textures.exists('npc_estate_lapdog_trot')) { scene.load.spritesheet('npc_estate_lapdog_trot', 'assets/sprites/npc_estate_lapdog_trot_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_lady_llew_seated')) { scene.load.image('npc_lady_llew_seated', 'assets/sprites/npc_lady_llew_seated.png'); }
  if (!scene.textures.exists('npc_lady_llew_standing')) { scene.load.image('npc_lady_llew_standing', 'assets/sprites/npc_lady_llew_standing.png'); }
  if (!scene.textures.exists('portrait_lady_llew')) { scene.load.image('portrait_lady_llew', 'assets/sprites/portrait_lady_llew.png'); }
  if (!scene.textures.exists('npc_edmund_ashworth')) { scene.load.image('npc_edmund_ashworth', 'assets/sprites/npc_edmund_ashworth.png'); }
  if (!scene.textures.exists('edmund_battle_left')) { scene.load.image('edmund_battle_left', 'assets/sprites/edmund_battle_left.png'); }
  if (!scene.textures.exists('portrait_edmund_ashworth')) { scene.load.image('portrait_edmund_ashworth', 'assets/sprites/portrait_edmund_ashworth.png'); }
  if (!scene.textures.exists('cutscene_sullivan_heal_lady_llew')) { scene.load.image('cutscene_sullivan_heal_lady_llew', 'assets/backgrounds/cutscene_sullivan_heal_lady_llew.jpg'); }
  if (!scene.textures.exists('props_sparring_dummy')) { scene.load.image('props_sparring_dummy', 'assets/sprites/props_sparring_dummy.png'); }
  if (!scene.textures.exists('portrait_branwen_father')) { scene.load.image('portrait_branwen_father', 'assets/sprites/portrait_branwen_father.png'); }
  if (!scene.textures.exists('portrait_branwen_mother')) { scene.load.image('portrait_branwen_mother', 'assets/sprites/portrait_branwen_mother.png'); }
  if (!scene.textures.exists('portrait_nanny_beatrice')) { scene.load.image('portrait_nanny_beatrice', 'assets/sprites/portrait_nanny_beatrice.png'); }
  if (!scene.textures.exists('portrait_vivienne_locke')) { scene.load.image('portrait_vivienne_locke', 'assets/sprites/portrait_vivienne_locke.png'); }
  if (!scene.textures.exists('portrait_finch_branwen')) { scene.load.image('portrait_finch_branwen', 'assets/sprites/portrait_finch_branwen.png'); }
  if (!scene.textures.exists('portrait_courier_callum')) { scene.load.image('portrait_courier_callum', 'assets/sprites/portrait_courier_callum.png'); }
  if (!scene.textures.exists('npc_pirate_garrick')) { scene.load.image('npc_pirate_garrick', 'assets/sprites/npc_pirate_garrick.png'); }
  if (!scene.textures.exists('portrait_pirate_garrick')) { scene.load.image('portrait_pirate_garrick', 'assets/sprites/portrait_pirate_garrick.png'); }
  if (!scene.textures.exists('npc_pirate_garrick_sheet')) { scene.load.spritesheet('npc_pirate_garrick_sheet', 'assets/sprites/npc_pirate_garrick_sheet_4x2.png', {
      frameWidth: 128,
      frameHeight: 128,
    }); }
  if (!scene.textures.exists('portrait_pirate_ned')) { scene.load.image('portrait_pirate_ned', 'assets/sprites/portrait_pirate_ned.png'); }
  if (!scene.textures.exists('npc_pirate_ned_sheet')) { scene.load.spritesheet('npc_pirate_ned_sheet', 'assets/sprites/npc_pirate_ned_sheet_4x2.png', {
      frameWidth: 128,
      frameHeight: 128,
    }); }
  if (!scene.textures.exists('portrait_pirate_mags')) { scene.load.image('portrait_pirate_mags', 'assets/sprites/portrait_pirate_mags.png'); }
  if (!scene.textures.exists('brawl_orion_walk')) { scene.load.spritesheet('brawl_orion_walk', 'assets/sprites/brawl_orion_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_pirate_thug_sheet')) { scene.load.spritesheet('brawl_pirate_thug_sheet', 'assets/sprites/brawl_pirate_thug_sheet_4x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_pirate_thug_walk')) { scene.load.spritesheet('brawl_pirate_thug_walk', 'assets/sprites/brawl_pirate_thug_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_pirate_boss_walk')) { scene.load.spritesheet('brawl_pirate_boss_walk', 'assets/sprites/brawl_pirate_boss_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('sister_mounted_ride')) { scene.load.spritesheet('sister_mounted_ride', 'assets/sprites/sister_mounted_ride_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('manor_family_portrait')) { scene.load.image('manor_family_portrait', 'assets/backgrounds/manor_family_portrait.jpg'); }
  if (!scene.textures.exists('cutscene_merchant_wagon')) { scene.load.image('cutscene_merchant_wagon', 'assets/backgrounds/cutscene_merchant_wagon.jpg'); }
  if (!scene.textures.exists('cutscene_horse_taming')) { scene.load.image('cutscene_horse_taming', 'assets/backgrounds/cutscene_horse_taming.jpg'); }
  if (!scene.textures.exists('props_haunted_manor')) { scene.load.image('props_haunted_manor', 'assets/sprites/props_haunted_manor.png'); }
  if (!scene.textures.exists('props_restored_manor')) { scene.load.image('props_restored_manor', 'assets/sprites/props_restored_manor.png'); }
  if (!scene.textures.exists('props_dead_tree_1')) { scene.load.image('props_dead_tree_1', 'assets/sprites/props_dead_tree_1.png'); }
  if (!scene.textures.exists('props_dead_tree_2')) { scene.load.image('props_dead_tree_2', 'assets/sprites/props_dead_tree_2.png'); }
  if (!scene.textures.exists('props_wynthorn_statue')) { scene.load.image('props_wynthorn_statue', 'assets/sprites/props_wynthorn_statue.png'); }
  if (!scene.textures.exists('ghost_sibling_evelyn')) { scene.load.image('ghost_sibling_evelyn', 'assets/sprites/ghost_sibling_evelyn.png'); }
  if (!scene.textures.exists('ghost_sibling_toby')) { scene.load.image('ghost_sibling_toby', 'assets/sprites/ghost_sibling_toby.png'); }
  if (!scene.textures.exists('props_dungeon_crate')) { scene.load.image('props_dungeon_crate', 'assets/sprites/props_dungeon_crate.png'); }
  if (!scene.textures.exists('props_dungeon_barrel')) { scene.load.image('props_dungeon_barrel', 'assets/sprites/props_dungeon_barrel.png'); }
  if (!scene.textures.exists('grass_tile')) { scene.load.image('grass_tile', 'assets/backgrounds/grass_tile.png'); }
  if (!scene.textures.exists('southern_road_grass_tile')) { scene.load.image('southern_road_grass_tile', 'assets/backgrounds/southern_road_grass_tile.png'); }
  if (!scene.textures.exists('road_tile')) { scene.load.image('road_tile', 'assets/backgrounds/road_tile.png'); }
  if (!scene.textures.exists('cobble_road_tile')) { scene.load.image('cobble_road_tile', 'assets/backgrounds/cobble_road_tile.png'); }
  if (!scene.textures.exists('dirt_trail_tile')) { scene.load.image('dirt_trail_tile', 'assets/backgrounds/dirt_trail_tile.png'); }
  if (!scene.textures.exists('river_water_tile')) { scene.load.image('river_water_tile', 'assets/backgrounds/river_water_tile.png'); }
  if (!scene.textures.exists('enemy_crag_boar')) { scene.load.image('enemy_crag_boar', 'assets/sprites/enemy_crag_boar.png'); }
  if (!scene.textures.exists('enemy_storm_hawk')) { scene.load.image('enemy_storm_hawk', 'assets/sprites/enemy_storm_hawk.png'); }
  if (!scene.textures.exists('enemy_mossback_bear')) { scene.load.image('enemy_mossback_bear', 'assets/sprites/enemy_mossback_bear.png'); }
  if (!scene.textures.exists('enemy_briar_treant')) { scene.load.image('enemy_briar_treant', 'assets/sprites/enemy_briar_treant.png'); }
  if (!scene.textures.exists('enemy_stonehide_beast')) { scene.load.image('enemy_stonehide_beast', 'assets/sprites/enemy_stonehide_beast.png'); }
  if (!scene.textures.exists('enemy_memory_sentinel')) { scene.load.image('enemy_memory_sentinel', 'assets/sprites/enemy_memory_sentinel.png'); }
  if (!scene.textures.exists('enemy_mossmane_colossus')) { scene.load.image('enemy_mossmane_colossus', 'assets/sprites/enemy_mossmane_colossus.png'); }
  if (!scene.textures.exists('battle_sanctuary_rotunda')) { scene.load.image('battle_sanctuary_rotunda', 'assets/backgrounds/battle_sanctuary_rotunda.jpg'); }
  if (!scene.textures.exists('enemy_crag_boar_walk')) { scene.load.spritesheet('enemy_crag_boar_walk', 'assets/sprites/enemy_crag_boar_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_storm_hawk_walk')) { scene.load.spritesheet('enemy_storm_hawk_walk', 'assets/sprites/enemy_storm_hawk_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_mossback_bear_walk')) { scene.load.spritesheet('enemy_mossback_bear_walk', 'assets/sprites/enemy_mossback_bear_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_briar_treant_walk')) { scene.load.spritesheet('enemy_briar_treant_walk', 'assets/sprites/enemy_briar_treant_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_stonehide_beast_walk')) { scene.load.spritesheet('enemy_stonehide_beast_walk', 'assets/sprites/enemy_stonehide_beast_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_shellback_crab')) { scene.load.image('enemy_shellback_crab', 'assets/sprites/enemy_shellback_crab.png'); }
  if (!scene.textures.exists('enemy_tide_stalker')) { scene.load.image('enemy_tide_stalker', 'assets/sprites/enemy_tide_stalker.png'); }
  if (!scene.textures.exists('enemy_kelp_lurker')) { scene.load.image('enemy_kelp_lurker', 'assets/sprites/enemy_kelp_lurker.png'); }
  if (!scene.textures.exists('enemy_reef_leviathan')) { scene.load.image('enemy_reef_leviathan', 'assets/sprites/enemy_reef_leviathan.png'); }
  if (!scene.textures.exists('enemy_shellback_crab_walk')) { scene.load.spritesheet('enemy_shellback_crab_walk', 'assets/sprites/enemy_shellback_crab_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_tide_stalker_walk')) { scene.load.spritesheet('enemy_tide_stalker_walk', 'assets/sprites/enemy_tide_stalker_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_kelp_lurker_walk')) { scene.load.spritesheet('enemy_kelp_lurker_walk', 'assets/sprites/enemy_kelp_lurker_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('enemy_reef_leviathan_walk')) { scene.load.spritesheet('enemy_reef_leviathan_walk', 'assets/sprites/enemy_reef_leviathan_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_harbor_dock_pier')) { scene.load.image('props_harbor_dock_pier', 'assets/sprites/props_harbor_dock_pier.png'); }
  if (!scene.textures.exists('cutscene_coast_overlook')) { scene.load.image('cutscene_coast_overlook', 'assets/backgrounds/cutscene_coast_overlook.jpg'); }
  if (!scene.textures.exists('npc_hunter_rowan')) { scene.load.image('npc_hunter_rowan', 'assets/sprites/npc_hunter_rowan.png'); }
  if (!scene.textures.exists('nick_scythe_battle')) { scene.load.image('nick_scythe_battle', 'assets/sprites/nick_scythe_battle.png'); }
  if (!scene.textures.exists('nick_scythe_melee')) { scene.load.spritesheet('nick_scythe_melee', 'assets/sprites/nick_scythe_melee_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('nick_scythe_magic')) { scene.load.spritesheet('nick_scythe_magic', 'assets/sprites/nick_cast_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('nick_victory')) { scene.load.spritesheet('nick_victory', 'assets/sprites/nick_victory.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('card_art_shattered_star')) { scene.load.image('card_art_shattered_star', 'assets/sprites/tarot_gilded_rapier.jpg'); }
  if (!scene.textures.exists('card_art_hearths_fortune')) { scene.load.image('card_art_hearths_fortune', 'assets/sprites/tarot_lantern.jpg'); }
  if (!scene.textures.exists('card_art_unraveled_thread')) { scene.load.image('card_art_unraveled_thread', 'assets/sprites/tarot_wandering_moon.jpg'); }
  if (!scene.textures.exists('card_art_astral_crown')) { scene.load.image('card_art_astral_crown', 'assets/sprites/tarot_starlit_veil.jpg'); }
  if (!scene.textures.exists('brent')) { scene.load.image('brent', 'assets/sprites/brent_stand_east.png'); }
  if (!scene.textures.exists('brent_front')) { scene.load.image('brent_front', 'assets/sprites/brent_stand_south.png'); }
  if (!scene.textures.exists('brent_back')) { scene.load.image('brent_back', 'assets/sprites/brent_stand_north.png'); }
  if (!scene.textures.exists('brent_stand_west')) { scene.load.image('brent_stand_west', 'assets/sprites/brent_stand_west.png'); }
  if (!scene.textures.exists('brent_feathered_stand_east')) { scene.load.image('brent_feathered_stand_east', 'assets/sprites/brent_feathered_stand_east.png'); }
  if (!scene.textures.exists('brent_feathered_stand_north')) { scene.load.image('brent_feathered_stand_north', 'assets/sprites/brent_feathered_stand_north.png'); }
  if (!scene.textures.exists('brent_feathered_stand_south')) { scene.load.image('brent_feathered_stand_south', 'assets/sprites/brent_feathered_stand_south.png'); }
  if (!scene.textures.exists('brent_feathered_stand_west')) { scene.load.image('brent_feathered_stand_west', 'assets/sprites/brent_feathered_stand_west.png'); }
  if (!scene.textures.exists('brent_unarmed')) { scene.load.image('brent_unarmed', 'assets/sprites/brent_unarmed.png'); }
  if (!scene.textures.exists('brent_unarmed_front')) { scene.load.image('brent_unarmed_front', 'assets/sprites/brent_unarmed_front.png'); }
  if (!scene.textures.exists('brent_unarmed_back')) { scene.load.image('brent_unarmed_back', 'assets/sprites/brent_unarmed_back.png'); }
  if (!scene.textures.exists('path_dunning')) { scene.load.image('path_dunning', 'assets/sprites/path_stand_east.png'); }
  if (!scene.textures.exists('path_front')) { scene.load.image('path_front', 'assets/sprites/path_stand_south.png'); }
  if (!scene.textures.exists('path_back')) { scene.load.image('path_back', 'assets/sprites/path_stand_north.png'); }
  if (!scene.textures.exists('path_stand_west')) { scene.load.image('path_stand_west', 'assets/sprites/path_stand_west.png'); }
  if (!scene.textures.exists('ghoul')) { scene.load.image('ghoul', 'assets/sprites/ghoul.png'); }
  if (!scene.textures.exists('phantom')) { scene.load.image('phantom', 'assets/sprites/phantom.png'); }
  if (!scene.textures.exists('wolf')) { scene.load.image('wolf', 'assets/sprites/wolf.png'); }
  if (!scene.textures.exists('crypt_crawler')) { scene.load.image('crypt_crawler', 'assets/sprites/crypt_crawler.png'); }
  if (!scene.textures.exists('bone_wisp')) { scene.load.image('bone_wisp', 'assets/sprites/bone_wisp.png'); }
  if (!scene.textures.exists('blight_stalker')) { scene.load.image('blight_stalker', 'assets/sprites/blight_stalker.png'); }
  if (!scene.textures.exists('props_stronghold_rune_sigil')) { scene.load.image('props_stronghold_rune_sigil', 'assets/sprites/props_stronghold_rune_sigil.png'); }
  if (!scene.textures.exists('npc_harbor_master')) { scene.load.image('npc_harbor_master', 'assets/sprites/npc_harbor_master.png'); }
  if (!scene.textures.exists('npc_harbor_card_dealer')) { scene.load.image('npc_harbor_card_dealer', 'assets/sprites/npc_harbor_card_dealer.png'); }
  if (!scene.textures.exists('mimic')) { scene.load.image('mimic', 'assets/sprites/mimic.png'); }
  if (!scene.textures.exists('barrow_warden')) { scene.load.image('barrow_warden', 'assets/sprites/barrow_warden.png'); }
  if (!scene.textures.exists('hollow_archivist')) { scene.load.image('hollow_archivist', 'assets/sprites/hollow_archivist.png'); }
  if (!scene.textures.exists('the_unremembered')) { scene.load.image('the_unremembered', 'assets/sprites/the_unremembered.png'); }
  if (!scene.textures.exists('crimson_ghoul')) { scene.load.image('crimson_ghoul', 'assets/sprites/crimson_ghoul.png'); }
  if (!scene.textures.exists('crimson_phantom')) { scene.load.image('crimson_phantom', 'assets/sprites/crimson_phantom.png'); }
  if (!scene.textures.exists('crimson_wolf')) { scene.load.image('crimson_wolf', 'assets/sprites/crimson_wolf.png'); }
  if (!scene.textures.exists('dusk_harvester')) { scene.load.image('dusk_harvester', 'assets/sprites/dusk_harvester.png'); }
  if (!scene.textures.exists('dusk_stag')) { scene.load.image('dusk_stag', 'assets/sprites/dusk_stag.png'); }
  if (!scene.textures.exists('battle_realm_cavern')) { scene.load.image('battle_realm_cavern', 'assets/backgrounds/battle_realm_cavern.jpg'); }
  if (!scene.textures.exists('battle_realm_hollow')) { scene.load.image('battle_realm_hollow', 'assets/backgrounds/battle_realm_hollow.jpg'); }
  if (!scene.textures.exists('battle_realm_ruin')) { scene.load.image('battle_realm_ruin', 'assets/backgrounds/battle_realm_ruin.jpg'); }
  if (!scene.textures.exists('cavern_crystal_beetle')) { scene.load.image('cavern_crystal_beetle', 'assets/sprites/cavern_crystal_beetle.png'); }
  if (!scene.textures.exists('cavern_myconid')) { scene.load.image('cavern_myconid', 'assets/sprites/cavern_myconid.png'); }
  if (!scene.textures.exists('cavern_quartz_golem')) { scene.load.image('cavern_quartz_golem', 'assets/sprites/cavern_quartz_golem.png'); }
  if (!scene.textures.exists('hollow_thorn_hound')) { scene.load.image('hollow_thorn_hound', 'assets/sprites/hollow_thorn_hound.png'); }
  if (!scene.textures.exists('hollow_moss_sprite')) { scene.load.image('hollow_moss_sprite', 'assets/sprites/hollow_moss_sprite.png'); }
  if (!scene.textures.exists('hollow_heartwood_stag')) { scene.load.image('hollow_heartwood_stag', 'assets/sprites/hollow_heartwood_stag.png'); }
  if (!scene.textures.exists('ruin_tide_shade')) { scene.load.image('ruin_tide_shade', 'assets/sprites/ruin_tide_shade.png'); }
  if (!scene.textures.exists('ruin_gargoyle')) { scene.load.image('ruin_gargoyle', 'assets/sprites/ruin_gargoyle.png'); }
  if (!scene.textures.exists('ruin_null_knight')) { scene.load.image('ruin_null_knight', 'assets/sprites/ruin_null_knight.png'); }
  if (!scene.textures.exists('battle_starwell')) { scene.load.image('battle_starwell', 'assets/backgrounds/battle_starwell.png'); }
  if (!scene.textures.exists('starwell_sentinel')) { scene.load.image('starwell_sentinel', 'assets/sprites/starwell_sentinel.png'); }
  if (!scene.textures.exists('starwell_acolyte')) { scene.load.image('starwell_acolyte', 'assets/sprites/starwell_acolyte.png'); }
  if (!scene.textures.exists('starwell_wraith')) { scene.load.image('starwell_wraith', 'assets/sprites/starwell_wraith.png'); }
  if (!scene.textures.exists('starwell_abomination')) { scene.load.image('starwell_abomination', 'assets/sprites/starwell_abomination_boss.png'); }
  if (!scene.textures.exists('starwell_abomination_idle')) { scene.load.spritesheet('starwell_abomination_idle', 'assets/sprites/starwell_abomination_boss_idle_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('starwell_abomination_attack')) { scene.load.spritesheet('starwell_abomination_attack', 'assets/sprites/starwell_abomination_boss_attack_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('red_acolyte_overworld')) { scene.load.image('red_acolyte_overworld', 'assets/sprites/red_acolyte_overworld.png'); }
  if (!scene.textures.exists('red_sentinel_overworld')) { scene.load.image('red_sentinel_overworld', 'assets/sprites/red_sentinel_overworld.png'); }
  if (!scene.textures.exists('red_wraith_overworld')) { scene.load.image('red_wraith_overworld', 'assets/sprites/red_wraith_overworld.png'); }
  if (!scene.textures.exists('transformed_gray_weakening_battle_idle')) { scene.load.spritesheet('transformed_gray_weakening_battle_idle', 'assets/sprites/transformed_gray_weakening_battle_idle_sheet.png', { frameWidth: 496, frameHeight: 544 }); }
  if (!scene.textures.exists('transformed_gray_party_battle_idle')) { scene.load.spritesheet('transformed_gray_party_battle_idle', 'assets/sprites/transformed_gray_party_battle_idle_sheet.png', { frameWidth: 368, frameHeight: 584 }); }
  if (!scene.textures.exists('stronghold_vestibule')) { scene.load.image('stronghold_vestibule', 'assets/backgrounds/stronghold_vestibule.jpg'); }
  if (!scene.textures.exists('stronghold_archive')) { scene.load.image('stronghold_archive', 'assets/backgrounds/stronghold_archive.jpg'); }
  if (!scene.textures.exists('stronghold_cloister')) { scene.load.image('stronghold_cloister', 'assets/backgrounds/stronghold_cloister.jpg'); }
  if (!scene.textures.exists('stronghold_gallery')) { scene.load.image('stronghold_gallery', 'assets/backgrounds/stronghold_gallery.jpg'); }
  if (!scene.textures.exists('stronghold_overlook')) { scene.load.image('stronghold_overlook', 'assets/backgrounds/stronghold_overlook.jpg'); }
  if (!scene.textures.exists('stronghold_lady_llew_quarters')) { scene.load.image('stronghold_lady_llew_quarters', 'assets/backgrounds/stronghold_lady_llew_quarters.jpg'); }
  if (!scene.textures.exists('cloister_west_reliquary')) { scene.load.image('cloister_west_reliquary', 'assets/backgrounds/cloister_west_reliquary.jpg'); }
  if (!scene.textures.exists('cloister_scriptorium')) { scene.load.image('cloister_scriptorium', 'assets/backgrounds/cloister_scriptorium.jpg'); }
  if (!scene.textures.exists('cloister_lantern_gallery')) { scene.load.image('cloister_lantern_gallery', 'assets/backgrounds/cloister_lantern_gallery.jpg'); }
  if (!scene.textures.exists('cloister_east_choir')) { scene.load.image('cloister_east_choir', 'assets/backgrounds/cloister_east_choir.jpg'); }
  if (!scene.textures.exists('cloister_east_nave')) { scene.load.image('cloister_east_nave', 'assets/backgrounds/cloister_east_nave.jpg'); }
  if (!scene.textures.exists('cloister_central_chamber')) { scene.load.image('cloister_central_chamber', 'assets/backgrounds/cloister_central_chamber.png'); }
  if (!scene.textures.exists('cloister_central_chamber_open_door')) { scene.load.image('cloister_central_chamber_open_door', 'assets/backgrounds/cloister_central_chamber_open_door.jpg'); }
  if (!scene.textures.exists('npc_nick_revealed')) { scene.load.image('npc_nick_revealed', 'assets/sprites/npc_nick_revealed.png'); }
  if (!scene.textures.exists('nick_side')) { scene.load.image('nick_side', 'assets/sprites/nick_side.png'); }
  if (!scene.textures.exists('nick_walk_side')) { scene.load.spritesheet('nick_walk_side', 'assets/sprites/nick_walk_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hurt_kneeling_nick_sprite')) { scene.load.image('hurt_kneeling_nick_sprite', 'assets/sprites/hurt_kneeling_nick_sprite.png'); }
  if (!scene.textures.exists('nick_sitting_cross_legged')) { scene.load.image('nick_sitting_cross_legged', 'assets/sprites/nick_sitting_cross_legged.png'); }
  if (!scene.textures.exists('eclipsed_ser_hadrin_idle')) { scene.load.spritesheet('eclipsed_ser_hadrin_idle', 'assets/sprites/eclipsed_ser_hadrin_boss_idle_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('eclipsed_ser_hadrin_attack')) { scene.load.spritesheet('eclipsed_ser_hadrin_attack', 'assets/sprites/eclipsed_ser_hadrin_boss_attack_sheet.png', { frameWidth: 1024, frameHeight: 768 }); }
  if (!scene.textures.exists('eclipsed_sister_linnet_idle')) { scene.load.spritesheet('eclipsed_sister_linnet_idle', 'assets/sprites/eclipsed_sister_linnet_boss_idle_sheet.png', { frameWidth: 448, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_sister_linnet_attack')) { scene.load.spritesheet('eclipsed_sister_linnet_attack', 'assets/sprites/eclipsed_sister_linnet_boss_attack_sheet.png', { frameWidth: 608, frameHeight: 704 }); }
  if (!scene.textures.exists('eclipsed_gray_idle')) { scene.load.spritesheet('eclipsed_gray_idle', 'assets/sprites/eclipsed_gray_boss_idle_sheet.png', { frameWidth: 544, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_gray_attack')) { scene.load.spritesheet('eclipsed_gray_attack', 'assets/sprites/eclipsed_gray_boss_attack_sheet.png', { frameWidth: 800, frameHeight: 640 }); }
  if (!scene.textures.exists('eclipsed_nick_idle')) { scene.load.spritesheet('eclipsed_nick_idle', 'assets/sprites/eclipsed_nick_boss_idle_sheet.png', { frameWidth: 608, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_nick_attack')) { scene.load.spritesheet('eclipsed_nick_attack', 'assets/sprites/eclipsed_nick_boss_attack_sheet.png', { frameWidth: 704, frameHeight: 672 }); }
  if (!scene.textures.exists('eclipsed_brent_idle')) { scene.load.spritesheet('eclipsed_brent_idle', 'assets/sprites/eclipsed_brent_boss_idle_sheet.png', { frameWidth: 448, frameHeight: 358 }); }
  if (!scene.textures.exists('eclipsed_brent_attack')) { scene.load.spritesheet('eclipsed_brent_attack', 'assets/sprites/eclipsed_brent_boss_attack_sheet.png', { frameWidth: 768, frameHeight: 324 }); }
  if (!scene.textures.exists('eclipsed_path_idle')) { scene.load.spritesheet('eclipsed_path_idle', 'assets/sprites/eclipsed_path_boss_idle_sheet.png', { frameWidth: 416, frameHeight: 354 }); }
  if (!scene.textures.exists('eclipsed_path_attack')) { scene.load.spritesheet('eclipsed_path_attack', 'assets/sprites/eclipsed_path_boss_attack_sheet.png', { frameWidth: 640, frameHeight: 432 }); }
  if (!scene.textures.exists('eclipsed_pemberton_idle')) { scene.load.spritesheet('eclipsed_pemberton_idle', 'assets/sprites/eclipsed_pemberton_boss_idle_sheet.png', { frameWidth: 336, frameHeight: 380 }); }
  if (!scene.textures.exists('eclipsed_pemberton_attack')) { scene.load.spritesheet('eclipsed_pemberton_attack', 'assets/sprites/eclipsed_pemberton_boss_attack_sheet.png', { frameWidth: 640, frameHeight: 384 }); }
  if (!scene.textures.exists('eclipsed_orion_idle')) { scene.load.spritesheet('eclipsed_orion_idle', 'assets/sprites/eclipsed_orion_boss_idle_sheet.png', { frameWidth: 312, frameHeight: 408 }); }
  if (!scene.textures.exists('eclipsed_orion_attack')) { scene.load.spritesheet('eclipsed_orion_attack', 'assets/sprites/eclipsed_orion_boss_attack_sheet.png', { frameWidth: 480, frameHeight: 440 }); }
  if (!scene.textures.exists('eclipsed_hawke_idle')) { scene.load.spritesheet('eclipsed_hawke_idle', 'assets/sprites/eclipsed_hawke_boss_idle_sheet.png', { frameWidth: 336, frameHeight: 432 }); }
  if (!scene.textures.exists('eclipsed_hawke_attack')) { scene.load.spritesheet('eclipsed_hawke_attack', 'assets/sprites/eclipsed_hawke_boss_attack_sheet.png', { frameWidth: 480, frameHeight: 480 }); }
  if (!scene.textures.exists('eclipsed_sullivan_idle')) { scene.load.spritesheet('eclipsed_sullivan_idle', 'assets/sprites/eclipsed_sullivan_boss_idle_sheet.png', { frameWidth: 384, frameHeight: 408 }); }
  if (!scene.textures.exists('eclipsed_sullivan_attack')) { scene.load.spritesheet('eclipsed_sullivan_attack', 'assets/sprites/eclipsed_sullivan_boss_attack_sheet.png', { frameWidth: 416, frameHeight: 396 }); }
  if (!scene.textures.exists('acolyte_red_idle_sheet')) { scene.load.spritesheet('acolyte_red_idle_sheet', 'assets/sprites/acolyte_red_idle_sheet.png', { frameWidth: 320, frameHeight: 352 }); }
  if (!scene.textures.exists('acolyte_red_attack_sheet')) { scene.load.spritesheet('acolyte_red_attack_sheet', 'assets/sprites/acolyte_red_attack_sheet.png', { frameWidth: 632, frameHeight: 448 }); }
  if (!scene.textures.exists('starwell_abomination_idle')) { scene.load.spritesheet('starwell_abomination_idle', 'assets/sprites/starwell_abomination_boss_idle_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('starwell_abomination_attack')) { scene.load.spritesheet('starwell_abomination_attack', 'assets/sprites/starwell_abomination_boss_attack_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('red_sentinel_overworld')) { scene.load.image('red_sentinel_overworld', 'assets/sprites/red_sentinel_overworld.png'); }
  if (!scene.textures.exists('red_wraith_overworld')) { scene.load.image('red_wraith_overworld', 'assets/sprites/red_wraith_overworld.png'); }
  if (!scene.textures.exists('transformed_gray_weakening_battle_idle')) { scene.load.spritesheet('transformed_gray_weakening_battle_idle', 'assets/sprites/transformed_gray_weakening_battle_idle_sheet.png', { frameWidth: 496, frameHeight: 544 }); }
  if (!scene.textures.exists('transformed_gray_party_battle_idle')) { scene.load.spritesheet('transformed_gray_party_battle_idle', 'assets/sprites/transformed_gray_party_battle_idle_sheet.png', { frameWidth: 368, frameHeight: 584 }); }
  if (!scene.textures.exists('nick_scythe_battle')) { scene.load.image('nick_scythe_battle', 'assets/sprites/nick_scythe_battle.png'); }
  if (!scene.textures.exists('nick_scythe_melee')) { scene.load.spritesheet('nick_scythe_melee', 'assets/sprites/nick_scythe_melee_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_scythe_magic')) { scene.load.spritesheet('nick_scythe_magic', 'assets/sprites/nick_cast_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_victory')) { scene.load.spritesheet('nick_victory', 'assets/sprites/nick_victory.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('rotunda_sanctum_open_door')) { scene.load.image('rotunda_sanctum_open_door', 'assets/backgrounds/rotunda_sanctum_open_door.jpg'); }
  if (!scene.textures.exists('battle_cloister_echoes')) { scene.load.image('battle_cloister_echoes', 'assets/backgrounds/battle_cloister_echoes.jpg'); }
  if (!scene.textures.exists('enemy_cloister_warden')) { scene.load.image('enemy_cloister_warden', 'assets/sprites/enemy_cloister_warden.png'); }
  if (!scene.textures.exists('enemy_vigil_echoblade')) { scene.load.image('enemy_vigil_echoblade', 'assets/sprites/enemy_vigil_echoblade.png'); }
  if (!scene.textures.exists('enemy_tapestry_wisp')) { scene.load.image('enemy_tapestry_wisp', 'assets/sprites/enemy_tapestry_wisp.png'); }
  if (!scene.textures.exists('enemy_memory_wisp')) { scene.load.image('enemy_memory_wisp', 'assets/sprites/enemy_memory_wisp.png'); }
  if (!scene.textures.exists('enemy_ser_hadrian')) { scene.load.image('enemy_ser_hadrian', 'assets/sprites/enemy_ser_hadrian.png'); }
  if (!scene.textures.exists('enemy_younger_gray')) { scene.load.image('enemy_younger_gray', 'assets/sprites/enemy_younger_gray.png'); }
  if (!scene.textures.exists('younger_gray_idle')) { scene.load.spritesheet('younger_gray_idle', 'assets/sprites/enemy_younger_gray_idle_8x4.png', { frameWidth: 640, frameHeight: 1024 }); }
  if (!scene.textures.exists('younger_gray_attack')) { scene.load.spritesheet('younger_gray_attack', 'assets/sprites/enemy_younger_gray_attack_8x4.png', { frameWidth: 1024, frameHeight: 768 }); }
  if (!scene.textures.exists('enemy_younger_nick')) { scene.load.image('enemy_younger_nick', 'assets/sprites/enemy_younger_nick.png'); }
  if (!scene.textures.exists('younger_nick_idle')) { scene.load.spritesheet('younger_nick_idle', 'assets/sprites/enemy_younger_nick_idle_8x4.png', { frameWidth: 512, frameHeight: 1024 }); }
  if (!scene.textures.exists('younger_nick_attack')) { scene.load.spritesheet('younger_nick_attack', 'assets/sprites/enemy_younger_nick_attack_8x4.png', { frameWidth: 640, frameHeight: 1024 }); }
  if (!scene.textures.exists('stronghold_grand_hallway')) { scene.load.image('stronghold_grand_hallway', 'assets/backgrounds/stronghold_grand_hallway.png'); }
  if (!scene.textures.exists('stronghold_armory')) { scene.load.image('stronghold_armory', 'assets/backgrounds/stronghold_armory.png'); }
  if (!scene.textures.exists('cloister2_west_bastion')) { scene.load.image('cloister2_west_bastion', 'assets/backgrounds/cloister2_west_bastion.png'); }
  if (!scene.textures.exists('enemy_sister_linnet')) { scene.load.image('enemy_sister_linnet', 'assets/sprites/enemy_sister_linnet.png'); }
  if (!scene.textures.exists('battle_realm_wreck')) { scene.load.image('battle_realm_wreck', 'assets/backgrounds/battle_realm_wreck.jpg'); }
  if (!scene.textures.exists('dream_skyscape_battle_bg_sheet')) {
    scene.load.spritesheet('dream_skyscape_battle_bg_sheet', 'assets/backgrounds/dream_skyscape_battle_bg_sheet.jpg', {
      frameWidth: 960,
      frameHeight: 540,
    });
  }
  if (!scene.textures.exists('wreck_barnacle_mariner')) { scene.load.image('wreck_barnacle_mariner', 'assets/sprites/wreck_barnacle_mariner.png'); }
  if (!scene.textures.exists('wreck_bilge_wisp')) { scene.load.image('wreck_bilge_wisp', 'assets/sprites/wreck_bilge_wisp.png'); }
  if (!scene.textures.exists('wreck_dread_bosun')) { scene.load.image('wreck_dread_bosun', 'assets/sprites/wreck_dread_bosun.png'); }
  if (!scene.textures.exists('grotto_glass_jelly')) { scene.load.image('grotto_glass_jelly', 'assets/sprites/grotto_glass_jelly.png'); }
  if (!scene.textures.exists('grotto_coral_crawler')) { scene.load.image('grotto_coral_crawler', 'assets/sprites/grotto_coral_crawler.png'); }
  if (!scene.textures.exists('grotto_tideglass_warden')) { scene.load.image('grotto_tideglass_warden', 'assets/sprites/grotto_tideglass_warden.png'); }
  if (!scene.textures.exists('beacon_gale_gull')) { scene.load.image('beacon_gale_gull', 'assets/sprites/beacon_gale_gull.png'); }
  if (!scene.textures.exists('beacon_salt_knight')) { scene.load.image('beacon_salt_knight', 'assets/sprites/beacon_salt_knight.png'); }
  if (!scene.textures.exists('beacon_storm_keeper')) { scene.load.image('beacon_storm_keeper', 'assets/sprites/beacon_storm_keeper.png'); }
  if (!scene.textures.exists('interior_salted_anchor')) { scene.load.image('interior_salted_anchor', 'assets/backgrounds/interior_salted_anchor.png'); }
  if (!scene.textures.exists('npc_salted_anchor_keeper')) { scene.load.image('npc_salted_anchor_keeper', 'assets/sprites/npc_salted_anchor_keeper.png'); }
  if (!scene.textures.exists('harbor_pirate_captain_sheet')) { scene.load.spritesheet('harbor_pirate_captain_sheet', 'assets/sprites/harbor_pirate_captain_sheet_4x4.png', {
      frameWidth: 1024,
      frameHeight: 1024,
    }); }
  if (!scene.textures.exists('harbor_pirate_mate_sheet')) { scene.load.spritesheet('harbor_pirate_mate_sheet', 'assets/sprites/harbor_pirate_mate_sheet_4x4.png', {
      frameWidth: 1024,
      frameHeight: 1024,
    }); }
  if (!scene.textures.exists('harbor_redmae_walk_side')) { scene.load.spritesheet('harbor_redmae_walk_side', 'assets/sprites/harbor_redmae_walk_side_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_redmae_walk_up')) { scene.load.spritesheet('harbor_redmae_walk_up', 'assets/sprites/harbor_redmae_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_brinebeard_walk_side')) { scene.load.spritesheet('harbor_brinebeard_walk_side', 'assets/sprites/harbor_brinebeard_walk_side_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_brinebeard_walk_up')) { scene.load.spritesheet('harbor_brinebeard_walk_up', 'assets/sprites/harbor_brinebeard_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_redmae_base_front')) { scene.load.image('harbor_redmae_base_front', 'assets/sprites/harbor_redmae_base_front.png'); }
  if (!scene.textures.exists('npc_carys_netmender')) { scene.load.image('npc_carys_netmender', 'assets/sprites/npc_carys_netmender.png'); }
  if (!scene.textures.exists('harbor_carys_walk_side')) { scene.load.spritesheet('harbor_carys_walk_side', 'assets/sprites/harbor_carys_walk_side_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_carys_walk_up')) { scene.load.spritesheet('harbor_carys_walk_up', 'assets/sprites/harbor_carys_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_emrys_walk_side')) { scene.load.spritesheet('harbor_emrys_walk_side', 'assets/sprites/harbor_emrys_walk_side_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_emrys_walk_up')) { scene.load.spritesheet('harbor_emrys_walk_up', 'assets/sprites/harbor_emrys_walk_up_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_mair_walk_side')) { scene.load.spritesheet('harbor_mair_walk_side', 'assets/sprites/harbor_mair_walk_side_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_mair_walk_up')) { scene.load.spritesheet('harbor_mair_walk_up', 'assets/sprites/harbor_mair_walk_up_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_pirate_ned_front')) { scene.load.image('harbor_pirate_ned_front', 'assets/sprites/harbor_pirate_ned_front.png'); }
  if (!scene.textures.exists('harbor_ned_walk_side')) { scene.load.spritesheet('harbor_ned_walk_side', 'assets/sprites/harbor_ned_walk_side_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_ned_walk_up')) { scene.load.spritesheet('harbor_ned_walk_up', 'assets/sprites/harbor_ned_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_pirate_mags_front')) { scene.load.image('harbor_pirate_mags_front', 'assets/sprites/harbor_pirate_mags_front.png'); }
  if (!scene.textures.exists('harbor_mags_walk_side')) { scene.load.spritesheet('harbor_mags_walk_side', 'assets/sprites/harbor_mags_walk_side_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_mags_walk_up')) { scene.load.spritesheet('harbor_mags_walk_up', 'assets/sprites/harbor_mags_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_pirate_garrick_hd')) { scene.load.image('npc_pirate_garrick_hd', 'assets/sprites/npc_pirate_garrick_hd.png'); }
  if (!scene.textures.exists('npc_pirate_garrick_idle_hd')) { scene.load.spritesheet('npc_pirate_garrick_idle_hd', 'assets/sprites/npc_pirate_garrick_idle_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_old_sailor')) { scene.load.image('npc_old_sailor', 'assets/sprites/npc_old_sailor.png'); }
  if (!scene.textures.exists('npc_gray_walk_left')) { scene.load.spritesheet('npc_gray_walk_left', 'assets/sprites/npc_gray_walk_left_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_lady_llew_walk')) { scene.load.spritesheet('npc_lady_llew_walk', 'assets/sprites/npc_lady_llew_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('warden_npc')) { scene.load.image('warden_npc', 'assets/sprites/warden_npc.png'); }
  if (!scene.textures.exists('npc_librarian')) { scene.load.image('npc_librarian', 'assets/sprites/npc_librarian.png'); }
  if (!scene.textures.exists('props_milestone')) { scene.load.image('props_milestone', 'assets/sprites/props_milestone.png'); }
  if (!scene.textures.exists('props_road_signpost')) { scene.load.image('props_road_signpost', 'assets/sprites/props_road_signpost.png'); }
  if (!scene.textures.exists('props_road_lantern')) { scene.load.image('props_road_lantern', 'assets/sprites/props_road_lantern.png'); }
  if (!scene.textures.exists('props_tree')) { scene.load.image('props_tree', 'assets/sprites/props_tree.png'); }
  if (!scene.textures.exists('props_questboard')) { scene.load.image('props_questboard', 'assets/sprites/props_questboard.png'); }
  if (!scene.textures.exists('props_campfire')) { scene.load.image('props_campfire', 'assets/sprites/props_campfire.png'); }
  if (!scene.textures.exists('props_small_cooking_fire')) { scene.load.image('props_small_cooking_fire', 'assets/sprites/props_small_cooking_fire.png'); }
  if (!scene.textures.exists('props_campsite_tent')) { scene.load.image('props_campsite_tent', 'assets/sprites/props_campsite_tent.png'); }
  if (!scene.textures.exists('hero_sitting')) { scene.load.image('hero_sitting', 'assets/sprites/hero_sitting.png'); }
  if (!scene.textures.exists('healer_sitting')) { scene.load.image('healer_sitting', 'assets/sprites/healer_sitting.png'); }
  if (!scene.textures.exists('companion3_sitting')) { scene.load.image('companion3_sitting', 'assets/sprites/companion3_sitting.png'); }
  if (!scene.textures.exists('props_shrine')) { scene.load.image('props_shrine', 'assets/sprites/props_shrine.png'); }
  if (!scene.textures.exists('props_ruins')) { scene.load.image('props_ruins', 'assets/sprites/props_ruins.png'); }
  if (!scene.textures.exists('props_cache')) { scene.load.image('props_cache', 'assets/sprites/props_cache.png'); }
  if (!scene.textures.exists('props_cache_open')) { scene.load.image('props_cache_open', 'assets/sprites/props_cache_open.png'); }
  if (!scene.textures.exists('props_lorestone')) { scene.load.image('props_lorestone', 'assets/sprites/props_lorestone.png'); }
  if (!scene.textures.exists('prop_wardstone')) { scene.load.image('prop_wardstone', 'assets/sprites/prop_wardstone.png'); }
  if (!scene.textures.exists('prop_echo_charm')) { scene.load.image('prop_echo_charm', 'assets/sprites/prop_echo_charm.png'); }
  if (!scene.textures.exists('props_boulder')) { scene.load.image('props_boulder', 'assets/sprites/props_boulder.png'); }
  if (!scene.textures.exists('props_waystone')) { scene.load.image('props_waystone', 'assets/sprites/props_waystone.png'); }
  if (!scene.textures.exists('props_herbs')) { scene.load.image('props_herbs', 'assets/sprites/props_herbs.png'); }
  if (!scene.textures.exists('props_salvage_cogs')) { scene.load.image('props_salvage_cogs', 'assets/sprites/props_salvage_cogs.png'); }
  if (!scene.textures.exists('props_mushrooms')) { scene.load.image('props_mushrooms', 'assets/sprites/props_mushrooms.png'); }
  if (!scene.textures.exists('props_berries')) { scene.load.image('props_berries', 'assets/sprites/props_berries.png'); }
  if (!scene.textures.exists('props_dungeon_entrance')) { scene.load.image('props_dungeon_entrance', 'assets/sprites/props_dungeon_entrance.png'); }
  if (!scene.textures.exists('props_sanctum_crypt')) { scene.load.image('props_sanctum_crypt', 'assets/sprites/props_sanctum_crypt.png'); }
  if (!scene.textures.exists('props_cottage')) { scene.load.image('props_cottage', 'assets/sprites/props_cottage.png'); }
  if (!scene.textures.exists('props_briarhollow_inn')) { scene.load.image('props_briarhollow_inn', 'assets/sprites/props_briarhollow_inn.png'); }
  if (!scene.textures.exists('props_briarhollow_library')) { scene.load.image('props_briarhollow_library', 'assets/sprites/props_briarhollow_library.png'); }
  if (!scene.textures.exists('props_village_cottage_alt')) { scene.load.image('props_village_cottage_alt', 'assets/sprites/props_village_cottage_alt.png'); }
  if (!scene.textures.exists('props_village_well')) { scene.load.image('props_village_well', 'assets/sprites/props_village_well.png'); }
  if (!scene.textures.exists('props_merchant_wagon')) { scene.load.image('props_merchant_wagon', 'assets/sprites/props_merchant_wagon.png'); }
  if (!scene.textures.exists('props_noble_carriage')) { scene.load.image('props_noble_carriage', 'assets/sprites/props_noble_carriage.png'); }
  if (!scene.textures.exists('props_noble_carriage_move')) { scene.load.spritesheet('props_noble_carriage_move', 'assets/sprites/props_noble_carriage_move_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_bridge_stone')) { scene.load.image('props_bridge_stone', 'assets/sprites/props_bridge_stone.png'); }
  if (!scene.textures.exists('props_bridge_cobble_main')) { scene.load.image('props_bridge_cobble_main', 'assets/sprites/props_bridge_cobble_main.png'); }
  if (!scene.textures.exists('props_bridge_log_main')) { scene.load.image('props_bridge_log_main', 'assets/sprites/props_bridge_log_main.png'); }
  if (!scene.textures.exists('props_bridge_log_trail')) { scene.load.image('props_bridge_log_trail', 'assets/sprites/props_bridge_log_trail.png'); }
  if (!scene.textures.exists('bramble_stalker')) { scene.load.image('bramble_stalker', 'assets/sprites/bramble_stalker.png'); }
  if (!scene.textures.exists('props_bridge_wood')) { scene.load.image('props_bridge_wood', 'assets/sprites/props_bridge_wood.png'); }
  if (!scene.textures.exists('props_bridge_wood_v')) { scene.load.image('props_bridge_wood_v', 'assets/sprites/props_bridge_wood_v.png'); }
  if (!scene.textures.exists('portrait_milo')) { scene.load.image('portrait_milo', 'assets/sprites/portrait_milo.png'); }
  if (!scene.textures.exists('portrait_clara')) { scene.load.image('portrait_clara', 'assets/sprites/portrait_clara.png'); }
  if (!scene.textures.exists('portrait_martha')) { scene.load.image('portrait_martha', 'assets/sprites/portrait_martha.png'); }
  if (!scene.textures.exists('brent_dance')) { scene.load.image('brent_dance', 'assets/sprites/brent_dance.png'); }
  if (!scene.textures.exists('path_dance')) { scene.load.image('path_dance', 'assets/sprites/path_dance.png'); }
  if (!scene.textures.exists('brent_mounted_side')) { scene.load.image('brent_mounted_side', 'assets/sprites/brent_mounted_side.png'); }
  if (!scene.textures.exists('brent_mounted_front')) { scene.load.image('brent_mounted_front', 'assets/sprites/brent_mounted_front.png'); }
  if (!scene.textures.exists('brent_mounted_back')) { scene.load.image('brent_mounted_back', 'assets/sprites/brent_mounted_back.png'); }
  if (!scene.textures.exists('path_mounted_side')) { scene.load.image('path_mounted_side', 'assets/sprites/path_mounted_side.png'); }
  if (!scene.textures.exists('path_mounted_front')) { scene.load.image('path_mounted_front', 'assets/sprites/path_mounted_front.png'); }
  if (!scene.textures.exists('path_mounted_back')) { scene.load.image('path_mounted_back', 'assets/sprites/path_mounted_back.png'); }
  if (!scene.textures.exists('pemberton_mounted_side')) { scene.load.image('pemberton_mounted_side', 'assets/sprites/pemberton_mounted_side.png'); }
  if (!scene.textures.exists('pemberton_mounted_front')) { scene.load.image('pemberton_mounted_front', 'assets/sprites/pemberton_mounted_front.png'); }
  if (!scene.textures.exists('pemberton_mounted_back')) { scene.load.image('pemberton_mounted_back', 'assets/sprites/pemberton_mounted_back.png'); }
  if (!scene.textures.exists('orion_mounted_side')) { scene.load.image('orion_mounted_side', 'assets/sprites/orion_mounted_side.png'); }
  if (!scene.textures.exists('orion_mounted_front')) { scene.load.image('orion_mounted_front', 'assets/sprites/orion_mounted_front.png'); }
  if (!scene.textures.exists('orion_mounted_back')) { scene.load.image('orion_mounted_back', 'assets/sprites/orion_mounted_back.png'); }
  if (!scene.textures.exists('hawke_mounted_side')) { scene.load.image('hawke_mounted_side', 'assets/sprites/hawke_mounted_side.png'); }
  if (!scene.textures.exists('hawke_mounted_front')) { scene.load.image('hawke_mounted_front', 'assets/sprites/hawke_mounted_front.png'); }
  if (!scene.textures.exists('hawke_mounted_back')) { scene.load.image('hawke_mounted_back', 'assets/sprites/hawke_mounted_back.png'); }
  if (!scene.textures.exists('path_embarrassed')) { scene.load.image('path_embarrassed', 'assets/sprites/path_embarrassed.png'); }
  if (!scene.textures.exists('npc_bard_back')) { scene.load.image('npc_bard_back', 'assets/sprites/npc_bard_back.png'); }
  if (!scene.textures.exists('props_mini_crypt')) { scene.load.image('props_mini_crypt', 'assets/sprites/props_mini_crypt.png'); }
  if (!scene.textures.exists('props_starting_gate_closed')) { scene.load.image('props_starting_gate_closed', 'assets/sprites/props_starting_gate_closed.png'); }
  if (!scene.textures.exists('props_starting_gate_open')) { scene.load.image('props_starting_gate_open', 'assets/sprites/props_starting_gate_open.png'); }
  if (!scene.textures.exists('props_starting_fence_h')) { scene.load.image('props_starting_fence_h', 'assets/sprites/props_starting_fence_h.png'); }
  if (!scene.textures.exists('props_starting_fence_v')) { scene.load.image('props_starting_fence_v', 'assets/sprites/props_starting_fence_v.png'); }
  if (!scene.textures.exists('props_pond_watercolor')) { scene.load.image('props_pond_watercolor', 'assets/sprites/props_pond_watercolor.png'); }
  if (!scene.textures.exists('props_crypt_chest')) { scene.load.image('props_crypt_chest', 'assets/sprites/props_crypt_chest.png'); }
  if (!scene.textures.exists('props_crypt_chest_open')) { scene.load.image('props_crypt_chest_open', 'assets/sprites/props_crypt_chest_open.png'); }
  if (!scene.textures.exists('props_gravestone_arch')) { scene.load.image('props_gravestone_arch', 'assets/sprites/props_gravestone_arch.png'); }
  if (!scene.textures.exists('props_gravestone_cross')) { scene.load.image('props_gravestone_cross', 'assets/sprites/props_gravestone_cross.png'); }
  if (!scene.textures.exists('props_gravestone_slab')) { scene.load.image('props_gravestone_slab', 'assets/sprites/props_gravestone_slab.png'); }
  if (!scene.textures.exists('props_graveyard_fence_h')) { scene.load.image('props_graveyard_fence_h', 'assets/sprites/props_graveyard_fence_h.png'); }
  if (!scene.textures.exists('props_graveyard_pillar')) { scene.load.image('props_graveyard_pillar', 'assets/sprites/props_graveyard_pillar.png'); }
  if (!scene.textures.exists('trainer_gareth')) { scene.load.image('trainer_gareth', 'assets/sprites/trainer_gareth.png'); }
  if (!scene.textures.exists('ward_rune')) { scene.load.image('ward_rune', 'assets/sprites/ward_rune.png'); }
  if (!scene.textures.exists('portrait_brent')) { scene.load.image('portrait_brent', 'assets/sprites/portrait_brent.png'); }
  if (!scene.textures.exists('portrait_path')) { scene.load.image('portrait_path', 'assets/sprites/portrait_path.png'); }
  if (!scene.textures.exists('portrait_sullivan')) { scene.load.image('portrait_sullivan', 'assets/sprites/portrait_sullivan.png'); }
  if (!scene.textures.exists('portrait_sullivan_veiled')) { scene.load.image('portrait_sullivan_veiled', 'assets/sprites/portrait_sullivan_veiled.png'); }
  if (!scene.textures.exists('portrait_morwen')) { scene.load.image('portrait_morwen', 'assets/sprites/portrait_morwen.png'); }
  if (!scene.textures.exists('portrait_morwen_half_ghost')) { scene.load.image('portrait_morwen_half_ghost', 'assets/sprites/portrait_morwen_half_ghost.png'); }
  if (!scene.textures.exists('portrait_pemberton')) { scene.load.image('portrait_pemberton', 'assets/sprites/portrait_pemberton.png'); }
  if (!scene.textures.exists('portrait_orion')) { scene.load.image('portrait_orion', 'assets/sprites/portrait_orion.png'); }
  if (!scene.textures.exists('portrait_hawke')) { scene.load.image('portrait_hawke', 'assets/sprites/portrait_hawke.png'); }
  if (!scene.textures.exists('portrait_pemberton_casual')) { scene.load.image('portrait_pemberton_casual', 'assets/sprites/portrait_pemberton_casual.png'); }
  if (!scene.textures.exists('portrait_orion_casual')) { scene.load.image('portrait_orion_casual', 'assets/sprites/portrait_orion_casual.png'); }
  if (!scene.textures.exists('portrait_hawke_casual')) { scene.load.image('portrait_hawke_casual', 'assets/sprites/portrait_hawke_casual.png'); }
  if (!scene.textures.exists('pemberton_casual')) { scene.load.image('pemberton_casual', 'assets/sprites/pemberton_casual.png'); }
  if (!scene.textures.exists('pemberton_casual_front')) { scene.load.image('pemberton_casual_front', 'assets/sprites/pemberton_casual_front.png'); }
  if (!scene.textures.exists('pemberton_casual_back')) { scene.load.image('pemberton_casual_back', 'assets/sprites/pemberton_casual_back.png'); }
  if (!scene.textures.exists('orion_casual')) { scene.load.image('orion_casual', 'assets/sprites/orion_casual.png'); }
  if (!scene.textures.exists('orion_casual_front')) { scene.load.image('orion_casual_front', 'assets/sprites/orion_casual_front.png'); }
  if (!scene.textures.exists('orion_casual_back')) { scene.load.image('orion_casual_back', 'assets/sprites/orion_casual_back.png'); }
  if (!scene.textures.exists('hawke_casual')) { scene.load.image('hawke_casual', 'assets/sprites/hawke_casual.png'); }
  if (!scene.textures.exists('hawke_casual_front')) { scene.load.image('hawke_casual_front', 'assets/sprites/hawke_casual_front.png'); }
  if (!scene.textures.exists('hawke_casual_back')) { scene.load.image('hawke_casual_back', 'assets/sprites/hawke_casual_back.png'); }
  if (!scene.textures.exists('portrait_hawke_travel')) { scene.load.image('portrait_hawke_travel', 'assets/sprites/portrait_hawke_travel.png'); }
  if (!scene.textures.exists('hawke_travel')) { scene.load.image('hawke_travel', 'assets/sprites/hawke_travel.png'); }
  if (!scene.textures.exists('hawke_travel_front')) { scene.load.image('hawke_travel_front', 'assets/sprites/hawke_travel_front.png'); }
  if (!scene.textures.exists('hawke_travel_back')) { scene.load.image('hawke_travel_back', 'assets/sprites/hawke_travel_back.png'); }
  if (!scene.textures.exists('hawke_travel_unarmed')) { scene.load.image('hawke_travel_unarmed', 'assets/sprites/hawke_travel_unarmed.png'); }
  if (!scene.textures.exists('hawke_travel_mounted_side')) { scene.load.image('hawke_travel_mounted_side', 'assets/sprites/hawke_travel_mounted_side.png'); }
  if (!scene.textures.exists('hawke_travel_mounted_front')) { scene.load.image('hawke_travel_mounted_front', 'assets/sprites/hawke_travel_mounted_front.png'); }
  if (!scene.textures.exists('hawke_travel_mounted_back')) { scene.load.image('hawke_travel_mounted_back', 'assets/sprites/hawke_travel_mounted_back.png'); }
  if (!scene.textures.exists('pemberton_arms_crossed')) { scene.load.image('pemberton_arms_crossed', 'assets/sprites/pemberton_arms_crossed.png'); }
  if (!scene.textures.exists('orion_dance')) { scene.load.image('orion_dance', 'assets/sprites/orion_dance.png'); }
  if (!scene.textures.exists('hawke_dance')) { scene.load.image('hawke_dance', 'assets/sprites/hawke_dance.png'); }
  if (!scene.textures.exists('orion_unarmed')) { scene.load.image('orion_unarmed', 'assets/sprites/orion_unarmed.png'); }
  if (!scene.textures.exists('orion_unarmed_back')) { scene.load.image('orion_unarmed_back', 'assets/sprites/orion_unarmed_back.png'); }
  if (!scene.textures.exists('portrait_nick')) { scene.load.image('portrait_nick', 'assets/sprites/portrait_nick.png'); }
  if (!scene.textures.exists('portrait_warden')) { scene.load.image('portrait_warden', 'assets/sprites/portrait_warden.png'); }
  if (!scene.textures.exists('portrait_bram')) { scene.load.image('portrait_bram', 'assets/sprites/portrait_bram.png'); }
  if (!scene.textures.exists('portrait_maren')) { scene.load.image('portrait_maren', 'assets/sprites/portrait_maren.png'); }
  if (!scene.textures.exists('portrait_gareth')) { scene.load.image('portrait_gareth', 'assets/sprites/portrait_gareth.png'); }
  if (!scene.textures.exists('portrait_halvard')) { scene.load.image('portrait_halvard', 'assets/sprites/portrait_halvard.png'); }
  if (!scene.textures.exists('npc_elder_halvard')) { scene.load.image('npc_elder_halvard', 'assets/sprites/npc_elder_halvard.png'); }
  if (!scene.textures.exists('portrait_fenwick')) { scene.load.image('portrait_fenwick', 'assets/sprites/portrait_fenwick.png'); }
  if (!scene.textures.exists('npc_gate_warden_fenwick')) { scene.load.image('npc_gate_warden_fenwick', 'assets/sprites/npc_gate_warden_fenwick.png'); }
  if (!scene.textures.exists('pemberton')) { scene.load.image('pemberton', 'assets/sprites/pemberton.png'); }
  if (!scene.textures.exists('pemberton_front')) { scene.load.image('pemberton_front', 'assets/sprites/pemberton_front.png'); }
  if (!scene.textures.exists('pemberton_back')) { scene.load.image('pemberton_back', 'assets/sprites/pemberton_back.png'); }
  if (!scene.textures.exists('pemberton_crimson')) { scene.load.image('pemberton_crimson', 'assets/sprites/pemberton_crimson.png'); }
  if (!scene.textures.exists('pemberton_crimson_back')) { scene.load.image('pemberton_crimson_back', 'assets/sprites/pemberton_crimson_back.png'); }
  if (!scene.textures.exists('lady_llew_battle')) { scene.load.image('lady_llew_battle', 'assets/sprites/lady_llew_battle.png'); }
  if (!scene.textures.exists('lady_llew_walk_down')) { scene.load.spritesheet('lady_llew_walk_down', 'assets/sprites/lady_llew_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_walk_up')) { scene.load.spritesheet('lady_llew_walk_up', 'assets/sprites/lady_llew_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_run')) { scene.load.spritesheet('lady_llew_run', 'assets/sprites/lady_llew_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_run_down')) { scene.load.spritesheet('lady_llew_run_down', 'assets/sprites/lady_llew_run_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_run_up')) { scene.load.spritesheet('lady_llew_run_up', 'assets/sprites/lady_llew_run_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_battle_idle')) { scene.load.spritesheet('lady_llew_battle_idle', 'assets/sprites/lady_llew_battle_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_battle_attack')) { scene.load.spritesheet('lady_llew_battle_attack', 'assets/sprites/lady_llew_battle_attack_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('lady_llew_battle_victory')) { scene.load.spritesheet('lady_llew_battle_victory', 'assets/sprites/lady_llew_victory.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_door_bang')) { scene.load.spritesheet('pemberton_crimson_door_bang', 'assets/sprites/pemberton_crimson_door_bang_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_stumble')) { scene.load.spritesheet('pemberton_crimson_stumble', 'assets/sprites/pemberton_crimson_stumble_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_battle')) { scene.load.image('pemberton_crimson_battle', 'assets/sprites/pemberton_crimson_battle.png'); }
  if (!scene.textures.exists('pemberton_battle_idle')) { scene.load.spritesheet('pemberton_battle_idle', 'assets/sprites/pemberton_battle_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_battle_idle')) { scene.load.spritesheet('sullivan_battle_idle', 'assets/sprites/sullivan_battle_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_veiled_battle_idle')) { scene.load.spritesheet('sullivan_veiled_battle_idle', 'assets/sprites/veiled_sullivan_battle_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_starlight_idle')) { scene.load.spritesheet('sullivan_starlight_idle', 'assets/sprites/sullivan_starlight_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_starlight_attack')) { scene.load.spritesheet('sullivan_starlight_attack', 'assets/sprites/sullivan_starlight_attack_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_starlight_guard')) { scene.load.spritesheet('sullivan_starlight_guard', 'assets/sprites/sullivan_starlight_guard_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_starlight_ref')) { scene.load.image('sullivan_starlight_ref', 'assets/sprites/sullivan_starlight_reference.png'); }
  if (!scene.textures.exists('sullivan_starlight_stand_east')) { scene.load.image('sullivan_starlight_stand_east', 'assets/sprites/sullivan_starlight_stand_east.png'); }
  if (!scene.textures.exists('sullivan_starlight_stand_west')) { scene.load.image('sullivan_starlight_stand_west', 'assets/sprites/sullivan_starlight_stand_west.png'); }
  if (!scene.textures.exists('sullivan_starlight_stand_north')) { scene.load.image('sullivan_starlight_stand_north', 'assets/sprites/sullivan_starlight_stand_north.png'); }
  if (!scene.textures.exists('sullivan_starlight_stand_south')) { scene.load.image('sullivan_starlight_stand_south', 'assets/sprites/sullivan_starlight_stand_south.png'); }
  if (!scene.textures.exists('sullivan_starlight_walk_east')) { scene.load.spritesheet('sullivan_starlight_walk_east', 'assets/sprites/sullivan_starlight_walk_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_walk_west')) { scene.load.spritesheet('sullivan_starlight_walk_west', 'assets/sprites/sullivan_starlight_walk_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_walk_north')) { scene.load.spritesheet('sullivan_starlight_walk_north', 'assets/sprites/sullivan_starlight_walk_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_walk_south')) { scene.load.spritesheet('sullivan_starlight_walk_south', 'assets/sprites/sullivan_starlight_walk_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_run_east')) { scene.load.spritesheet('sullivan_starlight_run_east', 'assets/sprites/sullivan_starlight_run_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_run_west')) { scene.load.spritesheet('sullivan_starlight_run_west', 'assets/sprites/sullivan_starlight_run_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_run_north')) { scene.load.spritesheet('sullivan_starlight_run_north', 'assets/sprites/sullivan_starlight_run_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sullivan_starlight_run_south')) { scene.load.spritesheet('sullivan_starlight_run_south', 'assets/sprites/sullivan_starlight_run_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_boss_idle')) { scene.load.spritesheet('transformed_gray_boss_idle', 'assets/sprites/transformed_gray_boss_idle_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('transformed_gray_boss_attack')) { scene.load.spritesheet('transformed_gray_boss_attack', 'assets/sprites/transformed_gray_boss_attack_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('transformed_gray_boss_ref')) { scene.load.image('transformed_gray_boss_ref', 'assets/sprites/transformed_gray_boss_reference.png'); }
  if (!scene.textures.exists('transformed_gray_hurt_sprite')) { scene.load.image('transformed_gray_hurt_sprite', 'assets/sprites/transformed_gray_hurt_sprite.png'); }
  if (!scene.textures.exists('starlight_sullivan_hurt_kneeling')) { scene.load.image('starlight_sullivan_hurt_kneeling', 'assets/sprites/starlight_sullivan_hurt_kneeling.png'); }
  if (!scene.textures.exists('cutscene_skyplatform_morwen_intervention')) { scene.load.image('cutscene_skyplatform_morwen_intervention', 'assets/backgrounds/cutscene_skyplatform_morwen_intervention.jpg'); }
  if (!scene.textures.exists('cutscene_brents_magic')) { scene.load.image('cutscene_brents_magic', 'assets/backgrounds/cutscene_brents_magic.jpg'); }
  if (!scene.textures.exists('cutscene_brents_magic_2')) { scene.load.image('cutscene_brents_magic_2', 'assets/backgrounds/cutscene_brents_magic_2.jpg'); }
  if (!scene.textures.exists('transformed_gray_stand_east')) { scene.load.image('transformed_gray_stand_east', 'assets/sprites/transformed_gray_stand_east.png'); }
  if (!scene.textures.exists('transformed_gray_stand_west')) { scene.load.image('transformed_gray_stand_west', 'assets/sprites/transformed_gray_stand_west.png'); }
  if (!scene.textures.exists('transformed_gray_stand_north')) { scene.load.image('transformed_gray_stand_north', 'assets/sprites/transformed_gray_stand_north.png'); }
  if (!scene.textures.exists('transformed_gray_stand_south')) { scene.load.image('transformed_gray_stand_south', 'assets/sprites/transformed_gray_stand_south.png'); }
  if (!scene.textures.exists('transformed_gray_walk_east')) { scene.load.spritesheet('transformed_gray_walk_east', 'assets/sprites/transformed_gray_walk_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_walk_west')) { scene.load.spritesheet('transformed_gray_walk_west', 'assets/sprites/transformed_gray_walk_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_walk_north')) { scene.load.spritesheet('transformed_gray_walk_north', 'assets/sprites/transformed_gray_walk_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_walk_south')) { scene.load.spritesheet('transformed_gray_walk_south', 'assets/sprites/transformed_gray_walk_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_run_east')) { scene.load.spritesheet('transformed_gray_run_east', 'assets/sprites/transformed_gray_run_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_run_west')) { scene.load.spritesheet('transformed_gray_run_west', 'assets/sprites/transformed_gray_run_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_run_north')) { scene.load.spritesheet('transformed_gray_run_north', 'assets/sprites/transformed_gray_run_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('transformed_gray_run_south')) { scene.load.spritesheet('transformed_gray_run_south', 'assets/sprites/transformed_gray_run_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_half_ghost_stand_east')) { scene.load.image('morwen_half_ghost_stand_east', 'assets/sprites/morwen_half_ghost_stand_east.png'); }
  if (!scene.textures.exists('morwen_half_ghost_stand_west')) { scene.load.image('morwen_half_ghost_stand_west', 'assets/sprites/morwen_half_ghost_stand_west.png'); }
  if (!scene.textures.exists('morwen_half_ghost_stand_north')) { scene.load.image('morwen_half_ghost_stand_north', 'assets/sprites/morwen_half_ghost_stand_north.png'); }
  if (!scene.textures.exists('morwen_half_ghost_stand_south')) { scene.load.image('morwen_half_ghost_stand_south', 'assets/sprites/morwen_half_ghost_stand_south.png'); }
  if (!scene.textures.exists('morwen_half_ghost_walk_east')) { scene.load.spritesheet('morwen_half_ghost_walk_east', 'assets/sprites/morwen_half_ghost_walk_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_half_ghost_walk_west')) { scene.load.spritesheet('morwen_half_ghost_walk_west', 'assets/sprites/morwen_half_ghost_walk_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_half_ghost_walk_north')) { scene.load.spritesheet('morwen_half_ghost_walk_north', 'assets/sprites/morwen_half_ghost_walk_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_half_ghost_walk_south')) { scene.load.spritesheet('morwen_half_ghost_walk_south', 'assets/sprites/morwen_half_ghost_walk_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_living_stand_east')) { scene.load.image('morwen_living_stand_east', 'assets/sprites/morwen_living_stand_east.png'); }
  if (!scene.textures.exists('morwen_living_stand_west')) { scene.load.image('morwen_living_stand_west', 'assets/sprites/morwen_living_stand_west.png'); }
  if (!scene.textures.exists('morwen_living_stand_north')) { scene.load.image('morwen_living_stand_north', 'assets/sprites/morwen_living_stand_north.png'); }
  if (!scene.textures.exists('morwen_living_stand_south')) { scene.load.image('morwen_living_stand_south', 'assets/sprites/morwen_living_stand_south.png'); }
  if (!scene.textures.exists('morwen_living_walk_east')) { scene.load.spritesheet('morwen_living_walk_east', 'assets/sprites/morwen_living_walk_east_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_living_walk_west')) { scene.load.spritesheet('morwen_living_walk_west', 'assets/sprites/morwen_living_walk_west_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_living_walk_north')) { scene.load.spritesheet('morwen_living_walk_north', 'assets/sprites/morwen_living_walk_north_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_living_walk_south')) { scene.load.spritesheet('morwen_living_walk_south', 'assets/sprites/morwen_living_walk_south_sheet.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('morwen_living_crouch_hug')) { scene.load.image('morwen_living_crouch_hug', 'assets/sprites/morwen_living_crouch_hug.png'); }
  if (!scene.textures.exists('nick_graham_barley_sd_walk')) {
    scene.load.spritesheet('nick_graham_barley_sd_walk', 'assets/sprites/nick_graham_barley_sd_walk_sheet.png', {
      frameWidth: 224,
      frameHeight: 96,
    });
  }
  if (!scene.textures.exists('pemberton_orion_hawke_sd_walk')) {
    scene.load.spritesheet('pemberton_orion_hawke_sd_walk', 'assets/sprites/pemberton_orion_hawke_sd_walk_sheet.png', {
      frameWidth: 192,
      frameHeight: 96,
    });
  }
  if (!scene.textures.exists('cutscene_scenic_frame_overlay')) {
    scene.load.image('cutscene_scenic_frame_overlay', 'assets/sprites/cutscene_scenic_frame_overlay.png');
  }
  if (!scene.textures.exists('cutscene_old_friends')) {
    scene.load.image('cutscene_old_friends', 'assets/backgrounds/cutscene_old_friends.jpg');
  }
  for (const bgKey of [
    'cutscene_ending_01_lost_again',
    'cutscene_ending_02_shelter_from_storm',
    'cutscene_ending_03_stories_by_fire',
    'cutscene_ending_04_helping_hand',
    'cutscene_ending_05_wash_day',
    'cutscene_ending_06_remembering_old_friends',
    'cutscene_ending_07_morning_stretch',
    'cutscene_ending_08_sharing_apples',
    'cutscene_ending_09_thorny_trail',
    'cutscene_ending_10_campfire_song',
    'cutscene_ending_11_tavern_toast',
    'cutscene_ending_12_reading_the_map',
    'cutscene_ending_13_haircut',
    'cutscene_ending_14_badger_camp',
    'cutscene_ending_15_soup_shelter',
    'cutscene_ending_16_fishing_stream',
    'cutscene_ending_17_village_directions',
    'cutscene_ending_18_rope_bridge',
    'cutscene_ending_19_market_bargain',
    'cutscene_ending_20_tree_nap',
    'cutscene_ending_21_wolf_pack',
    'cutscene_ending_22_ruined_hearth',
    'cutscene_ending_23_campfire_stew',
    'cutscene_ending_24_distant_town',
  ]) {
    if (!scene.textures.exists(bgKey)) scene.load.image(bgKey, `assets/backgrounds/${bgKey}.jpg`);
  }
  for (const kid of ['toby', 'julian', 'clara', 'evelyn'] as const) {
    for (const dir of ['east', 'west', 'north', 'south'] as const) {
      const sKey = `${kid}_living_stand_${dir}`;
      if (!scene.textures.exists(sKey)) scene.load.image(sKey, `assets/sprites/${sKey}.png`);
      const wKey = `${kid}_living_walk_${dir}`;
      if (!scene.textures.exists(wKey)) scene.load.spritesheet(wKey, `assets/sprites/${wKey}_sheet.png`, { frameWidth: 512, frameHeight: 512 });
    }
  }
  for (const dir of ['east', 'west', 'north', 'south'] as const) {
    const sKey = `older_gray_stand_${dir}`;
    if (!scene.textures.exists(sKey)) scene.load.image(sKey, `assets/sprites/${sKey}.png`);
    const wKey = `older_gray_walk_${dir}`;
    if (!scene.textures.exists(wKey)) scene.load.spritesheet(wKey, `assets/sprites/${wKey}_sheet.png`, { frameWidth: 512, frameHeight: 512 });
  }
  if (!scene.textures.exists('custcene_sullivan_starlight')) { scene.load.image('custcene_sullivan_starlight', 'assets/backgrounds/custcene_sullivan_starlight.jpeg'); }
  if (!scene.textures.exists('cutscene_arcane_sealing')) { scene.load.image('cutscene_arcane_sealing', 'assets/backgrounds/cutscene_arcane_sealing.jpg'); }
  if (!scene.textures.exists('cutscene_gray_unravels')) { scene.load.image('cutscene_gray_unravels', 'assets/backgrounds/cutscene_gray_unravels.jpg'); }
  if (!scene.textures.exists('cutscene_gray_unravels_2')) { scene.load.image('cutscene_gray_unravels_2', 'assets/backgrounds/cutscene_gray_unravels_2.jpg'); }
  if (!scene.textures.exists('cutscene_gray_unravels_3')) { scene.load.image('cutscene_gray_unravels_3', 'assets/backgrounds/cutscene_gray_unravels_3.jpg'); }
  if (!scene.textures.exists('cutscene_hawke_finch_rose')) { scene.load.image('cutscene_hawke_finch_rose', 'assets/backgrounds/cutscene_hawke_finch_rose.jpg'); }
  if (!scene.textures.exists('cutscene_warden_promotion')) { scene.load.image('cutscene_warden_promotion', 'assets/backgrounds/cutscene_warden_promotion.jpg'); }
  if (!scene.textures.exists('cutscene_pemberton_rejects_lady_vane')) { scene.load.image('cutscene_pemberton_rejects_lady_vane', 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg'); }
  if (!scene.textures.exists('cutscene_hearthguard_brothers_estate')) { scene.load.image('cutscene_hearthguard_brothers_estate', 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg'); }
  if (!scene.textures.exists('cutscene_brent_path_children')) { scene.load.image('cutscene_brent_path_children', 'assets/backgrounds/cutscene_brent_path_children.jpg'); }
  if (!scene.textures.exists('cutscene_ending_houses_united')) { scene.load.image('cutscene_ending_houses_united', 'assets/backgrounds/cutscene_ending_houses_united.jpg'); }
  if (!scene.textures.exists('cutscene_happy_ending_manor')) { scene.load.image('cutscene_happy_ending_manor', 'assets/backgrounds/cutscene_happy_ending_manor.jpg'); }
  if (!scene.textures.exists('cutscene_pemberton_children_closeup')) { scene.load.image('cutscene_pemberton_children_closeup', 'assets/backgrounds/cutscene_pemberton_children_closeup.jpg'); }
  if (!scene.textures.exists('cutscene_village_welcome')) { scene.load.image('cutscene_village_welcome', 'assets/backgrounds/cutscene_village_welcome.jpg'); }
  if (!scene.textures.exists('portrait_hearthguard_hawke')) { scene.load.image('portrait_hearthguard_hawke', 'assets/sprites/portrait_hearthguard_hawke.png'); }
  if (!scene.textures.exists('portrait_hearthguard_orion')) { scene.load.image('portrait_hearthguard_orion', 'assets/sprites/portrait_hearthguard_orion.png'); }
  if (!scene.textures.exists('portrait_hearthguard_pemberton')) { scene.load.image('portrait_hearthguard_pemberton', 'assets/sprites/portrait_hearthguard_pemberton.png'); }
  if (!scene.textures.exists('portrait_brent_feathered')) { scene.load.image('portrait_brent_feathered', 'assets/sprites/portrait_brent_feathered.png'); }
  if (!scene.textures.exists('hearthguard_hawke_walk_east')) { scene.load.spritesheet('hearthguard_hawke_walk_east', 'assets/sprites/hearthguard_hawke_walk_east_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_hawke_walk_north')) { scene.load.spritesheet('hearthguard_hawke_walk_north', 'assets/sprites/hearthguard_hawke_walk_north_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_hawke_walk_south')) { scene.load.spritesheet('hearthguard_hawke_walk_south', 'assets/sprites/hearthguard_hawke_walk_south_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_hawke_walk_west')) { scene.load.spritesheet('hearthguard_hawke_walk_west', 'assets/sprites/hearthguard_hawke_walk_west_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_orion_walk_east')) { scene.load.spritesheet('hearthguard_orion_walk_east', 'assets/sprites/hearthguard_orion_walk_east_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_orion_walk_north')) { scene.load.spritesheet('hearthguard_orion_walk_north', 'assets/sprites/hearthguard_orion_walk_north_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_orion_walk_south')) { scene.load.spritesheet('hearthguard_orion_walk_south', 'assets/sprites/hearthguard_orion_walk_south_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_orion_walk_west')) { scene.load.spritesheet('hearthguard_orion_walk_west', 'assets/sprites/hearthguard_orion_walk_west_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_pemberton_walk_east')) { scene.load.spritesheet('hearthguard_pemberton_walk_east', 'assets/sprites/hearthguard_pemberton_walk_east_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_pemberton_walk_north')) { scene.load.spritesheet('hearthguard_pemberton_walk_north', 'assets/sprites/hearthguard_pemberton_walk_north_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_pemberton_walk_south')) { scene.load.spritesheet('hearthguard_pemberton_walk_south', 'assets/sprites/hearthguard_pemberton_walk_south_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hearthguard_pemberton_walk_west')) { scene.load.spritesheet('hearthguard_pemberton_walk_west', 'assets/sprites/hearthguard_pemberton_walk_west_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('cutscene_scenic_frame_overlay')) { scene.load.image('cutscene_scenic_frame_overlay', 'assets/sprites/cutscene_scenic_frame_overlay.png'); }
  if (!scene.textures.exists('nick_run_front_no_glow')) { scene.load.spritesheet('nick_run_front_no_glow', 'assets/sprites/nick_run_front_8x4_no_glow.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('nick_walk_front_no_glow')) { scene.load.spritesheet('nick_walk_front_no_glow', 'assets/sprites/nick_walk_front_8x4_no_glow.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('pemberton_crimson_battle_idle')) { scene.load.spritesheet('pemberton_crimson_battle_idle', 'assets/sprites/crimson_pemberton_battle_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_attack')) { scene.load.spritesheet('pemberton_crimson_attack', 'assets/sprites/crimson_pemberton_battle_attack_sheet.png', {
      frameWidth: 560,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_rally')) { scene.load.spritesheet('pemberton_crimson_rally', 'assets/sprites/crimson_pemberton_battle_rally_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_hurt')) { scene.load.spritesheet('pemberton_crimson_hurt', 'assets/sprites/pemberton_crimson_hurt_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_victory')) { scene.load.spritesheet('pemberton_crimson_victory', 'assets/sprites/crimson_pemberton_battle_victory_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_unarmed')) { scene.load.image('pemberton_unarmed', 'assets/sprites/pemberton_unarmed.png'); }
  if (!scene.textures.exists('pemberton_unarmed_front')) { scene.load.image('pemberton_unarmed_front', 'assets/sprites/pemberton_unarmed_front.png'); }
  if (!scene.textures.exists('pemberton_unarmed_back')) { scene.load.image('pemberton_unarmed_back', 'assets/sprites/pemberton_unarmed_back.png'); }
  if (!scene.textures.exists('orion')) { scene.load.image('orion', 'assets/sprites/orion.png'); }
  if (!scene.textures.exists('orion_front')) { scene.load.image('orion_front', 'assets/sprites/orion_front.png'); }
  if (!scene.textures.exists('orion_back')) { scene.load.image('orion_back', 'assets/sprites/orion_back.png'); }
  if (!scene.textures.exists('orion_unarmed_front')) { scene.load.image('orion_unarmed_front', 'assets/sprites/orion_unarmed_front.png'); }
  if (!scene.textures.exists('hawke')) { scene.load.image('hawke', 'assets/sprites/hawke.png'); }
  if (!scene.textures.exists('hawke_front')) { scene.load.image('hawke_front', 'assets/sprites/hawke_front.png'); }
  if (!scene.textures.exists('hawke_back')) { scene.load.image('hawke_back', 'assets/sprites/hawke_back.png'); }
  if (!scene.textures.exists('hawke_unarmed')) { scene.load.image('hawke_unarmed', 'assets/sprites/hawke_unarmed.png'); }
  if (!scene.textures.exists('hawke_unarmed_front')) { scene.load.image('hawke_unarmed_front', 'assets/sprites/hawke_unarmed_front.png'); }
  if (!scene.textures.exists('hawke_unarmed_back')) { scene.load.image('hawke_unarmed_back', 'assets/sprites/hawke_unarmed_back.png'); }
  if (!scene.textures.exists('sullivan')) { scene.load.image('sullivan', 'assets/sprites/sullivan.png'); }
  if (!scene.textures.exists('sullivan_front')) { scene.load.image('sullivan_front', 'assets/sprites/sullivan_front.png'); }
  if (!scene.textures.exists('sullivan_back')) { scene.load.image('sullivan_back', 'assets/sprites/sullivan_back.png'); }
  if (!scene.textures.exists('sullivan_mounted_side')) { scene.load.image('sullivan_mounted_side', 'assets/sprites/sullivan_mounted_side.png'); }
  if (!scene.textures.exists('sullivan_mounted_front')) { scene.load.image('sullivan_mounted_front', 'assets/sprites/sullivan_mounted_front.png'); }
  if (!scene.textures.exists('sullivan_mounted_back')) { scene.load.image('sullivan_mounted_back', 'assets/sprites/sullivan_mounted_back.png'); }
  if (!scene.textures.exists('sullivan_veiled')) { scene.load.image('sullivan_veiled', 'assets/sprites/sullivan_veiled.png'); }
  if (!scene.textures.exists('sullivan_veiled_front')) { scene.load.image('sullivan_veiled_front', 'assets/sprites/sullivan_veiled_front.png'); }
  if (!scene.textures.exists('sullivan_veiled_back')) { scene.load.image('sullivan_veiled_back', 'assets/sprites/sullivan_veiled_back.png'); }
  if (!scene.textures.exists('sullivan_veiled_mounted_side')) { scene.load.image('sullivan_veiled_mounted_side', 'assets/sprites/sullivan_veiled_mounted_side.png'); }
  if (!scene.textures.exists('sullivan_veiled_mounted_front')) { scene.load.image('sullivan_veiled_mounted_front', 'assets/sprites/sullivan_veiled_mounted_front.png'); }
  if (!scene.textures.exists('sullivan_veiled_mounted_back')) { scene.load.image('sullivan_veiled_mounted_back', 'assets/sprites/sullivan_veiled_mounted_back.png'); }
  if (!scene.textures.exists('sullivan_wounded')) { scene.load.image('sullivan_wounded', 'assets/sprites/sullivan_wounded.png'); }
  if (!scene.textures.exists('sullivan_headshake')) { scene.load.image('sullivan_headshake', 'assets/sprites/sullivan_headshake.png'); }
  if (!scene.textures.exists('props_standing_stone')) { scene.load.image('props_standing_stone', 'assets/sprites/props_standing_stone.png'); }
  if (!scene.textures.exists('props_standing_trilithon')) { scene.load.image('props_standing_trilithon', 'assets/sprites/props_standing_trilithon.png'); }
  if (!scene.textures.exists('npc_bard')) { scene.load.image('npc_bard', 'assets/sprites/npc_bard.png'); }
  if (!scene.textures.exists('portrait_justin')) { scene.load.image('portrait_justin', 'assets/sprites/portrait_justin.png'); }
  if (!scene.textures.exists('npc_fortuneteller')) { scene.load.image('npc_fortuneteller', 'assets/sprites/npc_fortuneteller.png'); }
  if (!scene.textures.exists('portrait_vespera')) { scene.load.image('portrait_vespera', 'assets/sprites/portrait_vespera.png'); }
  if (!scene.textures.exists('npc_curio_peddler')) { scene.load.image('npc_curio_peddler', 'assets/sprites/npc_curio_peddler.png'); }
  if (!scene.textures.exists('props_curio_cart')) { scene.load.image('props_curio_cart', 'assets/sprites/props_curio_cart.png'); }
  if (!scene.textures.exists('portrait_sable')) { scene.load.image('portrait_sable', 'assets/sprites/portrait_sable.png'); }
  if (!scene.textures.exists('props_pack_mule')) { scene.load.image('props_pack_mule', 'assets/sprites/props_pack_mule.png'); }
  if (!scene.textures.exists('props_pack_mule_graze')) { scene.load.spritesheet('props_pack_mule_graze', 'assets/sprites/props_pack_mule_graze_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('portrait_pack_mule')) { scene.load.image('portrait_pack_mule', 'assets/sprites/portrait_pack_mule.png'); }
  if (!scene.textures.exists('props_sanctum_altar')) { scene.load.image('props_sanctum_altar', 'assets/sprites/props_sanctum_altar.png'); }
  if (!scene.textures.exists('npc_shepherd')) { scene.load.image('npc_shepherd', 'assets/sprites/npc_shepherd.png'); }
  if (!scene.textures.exists('props_sheep')) { scene.load.image('props_sheep', 'assets/sprites/props_sheep.png'); }
  if (!scene.textures.exists('props_collie_dog')) { scene.load.image('props_collie_dog', 'assets/sprites/props_collie_dog.png'); }
  if (!scene.textures.exists('props_horse_rider')) { scene.load.image('props_horse_rider', 'assets/sprites/props_horse_rider.png'); }
  if (!scene.textures.exists('portrait_shepherd')) { scene.load.image('portrait_shepherd', 'assets/sprites/portrait_shepherd.png'); }
  if (!scene.textures.exists('portrait_rider')) { scene.load.image('portrait_rider', 'assets/sprites/portrait_rider.png'); }
  if (!scene.textures.exists('npc_herbalist')) { scene.load.image('npc_herbalist', 'assets/sprites/npc_herbalist.png'); }
  if (!scene.textures.exists('portrait_herbalist')) { scene.load.image('portrait_herbalist', 'assets/sprites/portrait_herbalist.png'); }
  if (!scene.textures.exists('npc_traveler')) { scene.load.image('npc_traveler', 'assets/sprites/npc_traveler.png'); }
  if (!scene.textures.exists('portrait_traveler')) { scene.load.image('portrait_traveler', 'assets/sprites/portrait_traveler.png'); }
  if (!scene.textures.exists('props_farm_plot')) { scene.load.image('props_farm_plot', 'assets/sprites/props_farm_plot.png'); }
  if (!scene.textures.exists('props_abandoned_homestead')) { scene.load.image('props_abandoned_homestead', 'assets/sprites/props_abandoned_homestead.png'); }
  if (!scene.textures.exists('props_pine_tree')) { scene.load.image('props_pine_tree', 'assets/sprites/props_pine_tree.png'); }
  if (!scene.textures.exists('props_weeping_willow')) { scene.load.image('props_weeping_willow', 'assets/sprites/props_weeping_willow.png'); }
  if (!scene.textures.exists('props_wild_bush')) { scene.load.image('props_wild_bush', 'assets/sprites/props_wild_bush.png'); }
  if (!scene.textures.exists('props_flowering_bush')) { scene.load.image('props_flowering_bush', 'assets/sprites/props_flowering_bush.png'); }
  if (!scene.textures.exists('props_moor_ferns')) { scene.load.image('props_moor_ferns', 'assets/sprites/props_moor_ferns.png'); }
  if (!scene.textures.exists('props_wildflower_patch')) { scene.load.image('props_wildflower_patch', 'assets/sprites/props_wildflower_patch.png'); }
  if (!scene.textures.exists('props_reeds_clump')) { scene.load.image('props_reeds_clump', 'assets/sprites/props_reeds_clump.png'); }
  if (!scene.textures.exists('props_lilypad_cream')) { scene.load.image('props_lilypad_cream', 'assets/sprites/props_lilypad_cream.png'); }
  if (!scene.textures.exists('props_lilypad_blush')) { scene.load.image('props_lilypad_blush', 'assets/sprites/props_lilypad_blush.png'); }
  if (!scene.textures.exists('props_lilypad_leaves')) { scene.load.image('props_lilypad_leaves', 'assets/sprites/props_lilypad_leaves.png'); }
  if (!scene.textures.exists('props_celtic_standing_stone')) { scene.load.image('props_celtic_standing_stone', 'assets/sprites/props_celtic_standing_stone.png'); }
  if (!scene.textures.exists('props_celtic_flat_stone')) { scene.load.image('props_celtic_flat_stone', 'assets/sprites/props_celtic_flat_stone.png'); }
  if (!scene.textures.exists('props_celtic_knot_cairn')) { scene.load.image('props_celtic_knot_cairn', 'assets/sprites/props_celtic_knot_cairn.png'); }
  if (!scene.textures.exists('props_celtic_stone_ring')) { scene.load.image('props_celtic_stone_ring', 'assets/sprites/props_celtic_stone_ring.png'); }
  if (!scene.textures.exists('props_celtic_spiral_monolith')) { scene.load.image('props_celtic_spiral_monolith', 'assets/sprites/props_celtic_spiral_monolith.png'); }
  if (!scene.textures.exists('props_wild_bird')) { scene.load.image('props_wild_bird', 'assets/sprites/props_wild_bird.png'); }
  if (!scene.textures.exists('npc_farmer')) { scene.load.image('npc_farmer', 'assets/sprites/npc_farmer.png'); }
  if (!scene.textures.exists('portrait_farmer')) { scene.load.image('portrait_farmer', 'assets/sprites/portrait_farmer.png'); }
  if (!scene.textures.exists('portrait_bramble_dog')) { scene.load.image('portrait_bramble_dog', 'assets/sprites/portrait_bramble_dog.png'); }
  if (!scene.textures.exists('portrait_barley_horse')) { scene.load.image('portrait_barley_horse', 'assets/sprites/portrait_barley_horse.png'); }
  if (!scene.textures.exists('npc_mouser_cat')) { scene.load.image('npc_mouser_cat', 'assets/sprites/npc_mouser_cat.png'); }
  if (!scene.textures.exists('portrait_mouser_cat')) { scene.load.image('portrait_mouser_cat', 'assets/sprites/portrait_mouser_cat.png'); }
  if (!scene.textures.exists('npc_stablehand_rowan')) { scene.load.image('npc_stablehand_rowan', 'assets/sprites/npc_stablehand_rowan.png'); }
  if (!scene.textures.exists('portrait_rowan')) { scene.load.image('portrait_rowan', 'assets/sprites/portrait_rowan.png'); }
  if (!scene.textures.exists('props_library_birdcage')) { scene.load.image('props_library_birdcage', 'assets/sprites/props_library_birdcage.png'); }
  if (!scene.textures.exists('props_library_birdcage_anim')) { scene.load.spritesheet('props_library_birdcage_anim', 'assets/sprites/props_library_birdcage_anim_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('portrait_library_bird')) { scene.load.image('portrait_library_bird', 'assets/sprites/portrait_library_bird.png'); }
  if (!scene.textures.exists('morwen')) { scene.load.image('morwen', 'assets/sprites/morwen.png'); }
  if (!scene.textures.exists('brent_walk')) { scene.load.spritesheet('brent_walk', 'assets/sprites/brent_walk_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_walk_west')) { scene.load.spritesheet('brent_walk_west', 'assets/sprites/brent_walk_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_unarmed_walk')) { scene.load.spritesheet('brent_unarmed_walk', 'assets/sprites/brent_unarmed_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_unarmed_run')) { scene.load.spritesheet('brent_unarmed_run', 'assets/sprites/brent_unarmed_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_walk_down')) { scene.load.spritesheet('brent_walk_down', 'assets/sprites/brent_walk_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_walk_up')) { scene.load.spritesheet('brent_walk_up', 'assets/sprites/brent_walk_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_walk_east')) { scene.load.spritesheet('brent_feathered_walk_east', 'assets/sprites/brent_feathered_walk_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_walk_west')) { scene.load.spritesheet('brent_feathered_walk_west', 'assets/sprites/brent_feathered_walk_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_walk_south')) { scene.load.spritesheet('brent_feathered_walk_south', 'assets/sprites/brent_feathered_walk_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_walk_north')) { scene.load.spritesheet('brent_feathered_walk_north', 'assets/sprites/brent_feathered_walk_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_piano')) { scene.load.image('brent_piano', 'assets/sprites/brent_piano.png'); }
  if (!scene.textures.exists('brent_piano_anim')) { scene.load.spritesheet('brent_piano_anim', 'assets/sprites/brent_piano_anim_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_piano_back_anim')) { scene.load.spritesheet('brent_piano_back_anim', 'assets/sprites/brent_piano_back_anim_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_attack')) { scene.load.spritesheet('brent_attack', 'assets/sprites/brent_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_victory')) { scene.load.spritesheet('brent_victory', 'assets/sprites/brent_victory_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_idle')) { scene.load.spritesheet('brent_idle', 'assets/sprites/brent_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('nick_idle')) { scene.load.spritesheet('nick_idle', 'assets/sprites/nick_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_idle')) { scene.load.spritesheet('path_idle', 'assets/sprites/path_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_idle')) { scene.load.spritesheet('orion_idle', 'assets/sprites/orion_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_idle')) { scene.load.spritesheet('hawke_idle', 'assets/sprites/hawke_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_idle')) { scene.load.spritesheet('hawke_travel_idle', 'assets/sprites/hawke_travel_idle_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_walk')) { scene.load.spritesheet('path_walk', 'assets/sprites/path_walk_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_walk_west')) { scene.load.spritesheet('path_walk_west', 'assets/sprites/path_walk_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_walk_down')) { scene.load.spritesheet('path_walk_down', 'assets/sprites/path_walk_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_walk_up')) { scene.load.spritesheet('path_walk_up', 'assets/sprites/path_walk_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_attack')) { scene.load.spritesheet('path_attack', 'assets/sprites/path_battle_attack_sheet.png', {
      frameWidth: 640,
      frameHeight: 640,
    }); }
  if (!scene.textures.exists('path_magic')) { scene.load.spritesheet('path_magic', 'assets/sprites/path_battle_heal_sheet.png', {
      frameWidth: 640,
      frameHeight: 640,
    }); }
  if (!scene.textures.exists('path_victory')) { scene.load.spritesheet('path_victory', 'assets/sprites/path_battle_victory_sheet.png', {
      frameWidth: 640,
      frameHeight: 640,
    }); }
  if (!scene.textures.exists('brent_crouch_walk')) { scene.load.spritesheet('brent_crouch_walk', 'assets/sprites/brent_crouch_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('path_crouch_walk')) { scene.load.spritesheet('path_crouch_walk', 'assets/sprites/path_crouch_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('ghoul_attack')) { scene.load.spritesheet('ghoul_attack', 'assets/sprites/ghoul_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('ghoul_walk')) { scene.load.spritesheet('ghoul_walk', 'assets/sprites/ghoul_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('phantom_float')) { scene.load.spritesheet('phantom_float', 'assets/sprites/phantom_float_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('wolf_walk')) { scene.load.spritesheet('wolf_walk', 'assets/sprites/wolf_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('bramble_stalker_walk')) { scene.load.spritesheet('bramble_stalker_walk', 'assets/sprites/bramble_stalker_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_attack')) { scene.load.spritesheet('orion_attack', 'assets/sprites/orion_battle_attack_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_walk')) { scene.load.spritesheet('orion_walk', 'assets/sprites/orion_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_walk_down')) { scene.load.spritesheet('orion_walk_down', 'assets/sprites/orion_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_walk_up')) { scene.load.spritesheet('orion_walk_up', 'assets/sprites/orion_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_attack')) { scene.load.spritesheet('pemberton_attack', 'assets/sprites/pemberton_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_rally')) { scene.load.spritesheet('pemberton_rally', 'assets/sprites/pemberton_rally_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_walk')) { scene.load.spritesheet('pemberton_walk', 'assets/sprites/pemberton_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_walk_down')) { scene.load.spritesheet('pemberton_walk_down', 'assets/sprites/pemberton_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_walk_up')) { scene.load.spritesheet('pemberton_walk_up', 'assets/sprites/pemberton_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_walk')) { scene.load.spritesheet('pemberton_crimson_walk', 'assets/sprites/pemberton_crimson_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_walk_down')) { scene.load.spritesheet('pemberton_crimson_walk_down', 'assets/sprites/pemberton_crimson_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_crimson_walk_up')) { scene.load.spritesheet('pemberton_crimson_walk_up', 'assets/sprites/pemberton_crimson_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_unarmed_walk')) { scene.load.spritesheet('pemberton_unarmed_walk', 'assets/sprites/pemberton_unarmed_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_unarmed_walk_down')) { scene.load.spritesheet('pemberton_unarmed_walk_down', 'assets/sprites/pemberton_unarmed_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_unarmed_walk_up')) { scene.load.spritesheet('pemberton_unarmed_walk_up', 'assets/sprites/pemberton_unarmed_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_run')) { scene.load.spritesheet('pemberton_run', 'assets/sprites/pemberton_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_run_down')) { scene.load.spritesheet('pemberton_run_down', 'assets/sprites/pemberton_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_run_up')) { scene.load.spritesheet('pemberton_run_up', 'assets/sprites/pemberton_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_crimson_run')) { scene.load.spritesheet('pemberton_crimson_run', 'assets/sprites/pemberton_crimson_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_crimson_run_down')) { scene.load.spritesheet('pemberton_crimson_run_down', 'assets/sprites/pemberton_crimson_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_crimson_run_up')) { scene.load.spritesheet('pemberton_crimson_run_up', 'assets/sprites/pemberton_crimson_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_unarmed_run')) { scene.load.spritesheet('pemberton_unarmed_run', 'assets/sprites/pemberton_unarmed_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_unarmed_run_down')) { scene.load.spritesheet('pemberton_unarmed_run_down', 'assets/sprites/pemberton_unarmed_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('pemberton_unarmed_run_up')) { scene.load.spritesheet('pemberton_unarmed_run_up', 'assets/sprites/pemberton_unarmed_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('orion_run')) { scene.load.spritesheet('orion_run', 'assets/sprites/orion_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('orion_run_down')) { scene.load.spritesheet('orion_run_down', 'assets/sprites/orion_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('orion_run_up')) { scene.load.spritesheet('orion_run_up', 'assets/sprites/orion_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('orion_unarmed_run')) { scene.load.spritesheet('orion_unarmed_run', 'assets/sprites/orion_unarmed_run_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('orion_unarmed_run_down')) { scene.load.spritesheet('orion_unarmed_run_down', 'assets/sprites/orion_unarmed_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('orion_unarmed_run_up')) { scene.load.spritesheet('orion_unarmed_run_up', 'assets/sprites/orion_unarmed_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_run')) { scene.load.spritesheet('hawke_run', 'assets/sprites/hawke_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_run_down')) { scene.load.spritesheet('hawke_run_down', 'assets/sprites/hawke_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_run_up')) { scene.load.spritesheet('hawke_run_up', 'assets/sprites/hawke_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_unarmed_run')) { scene.load.spritesheet('hawke_unarmed_run', 'assets/sprites/hawke_unarmed_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_unarmed_run_down')) { scene.load.spritesheet('hawke_unarmed_run_down', 'assets/sprites/hawke_unarmed_run_down_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_unarmed_run_up')) { scene.load.spritesheet('hawke_unarmed_run_up', 'assets/sprites/hawke_unarmed_run_up_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hawke_attack')) { scene.load.spritesheet('hawke_attack', 'assets/sprites/hawke_attack.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_attack')) { scene.load.spritesheet('hawke_travel_attack', 'assets/sprites/hawke_travel_attack.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_victory')) { scene.load.spritesheet('pemberton_victory', 'assets/sprites/pemberton_victory_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_victory')) { scene.load.spritesheet('orion_victory', 'assets/sprites/orion_victory_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_victory')) { scene.load.spritesheet('hawke_victory', 'assets/sprites/hawke_victory_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_victory')) { scene.load.spritesheet('hawke_travel_victory', 'assets/sprites/hawke_travel_victory_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_walk')) { scene.load.spritesheet('hawke_travel_walk', 'assets/sprites/hawke_travel_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_walk_down')) { scene.load.spritesheet('hawke_travel_walk_down', 'assets/sprites/hawke_travel_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_walk_up')) { scene.load.spritesheet('hawke_travel_walk_up', 'assets/sprites/hawke_travel_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_run')) { scene.load.spritesheet('hawke_travel_run', 'assets/sprites/hawke_travel_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_run_down')) { scene.load.spritesheet('hawke_travel_run_down', 'assets/sprites/hawke_travel_run_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_run_up')) { scene.load.spritesheet('hawke_travel_run_up', 'assets/sprites/hawke_travel_run_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_walk')) { scene.load.spritesheet('hawke_travel_unarmed_walk', 'assets/sprites/hawke_travel_unarmed_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_walk_down')) { scene.load.spritesheet('hawke_travel_unarmed_walk_down', 'assets/sprites/hawke_travel_unarmed_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_walk_up')) { scene.load.spritesheet('hawke_travel_unarmed_walk_up', 'assets/sprites/hawke_travel_unarmed_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_run')) { scene.load.spritesheet('hawke_travel_unarmed_run', 'assets/sprites/hawke_travel_unarmed_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_run_down')) { scene.load.spritesheet('hawke_travel_unarmed_run_down', 'assets/sprites/hawke_travel_unarmed_run_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_unarmed_run_up')) { scene.load.spritesheet('hawke_travel_unarmed_run_up', 'assets/sprites/hawke_travel_unarmed_run_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_sneak_sheet')) { scene.load.spritesheet('hawke_travel_sneak_sheet', 'assets/sprites/hawke_travel_sneak_sheet_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_travel_pickpocket_sheet')) { scene.load.spritesheet('hawke_travel_pickpocket_sheet', 'assets/sprites/hawke_travel_pickpocket_sheet_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_walk')) { scene.load.spritesheet('hawke_walk', 'assets/sprites/hawke_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_walk_down')) { scene.load.spritesheet('hawke_walk_down', 'assets/sprites/hawke_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_walk_up')) { scene.load.spritesheet('hawke_walk_up', 'assets/sprites/hawke_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_unarmed_walk')) { scene.load.spritesheet('hawke_unarmed_walk', 'assets/sprites/hawke_unarmed_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_unarmed_walk_down')) { scene.load.spritesheet('hawke_unarmed_walk_down', 'assets/sprites/hawke_unarmed_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_unarmed_walk_up')) { scene.load.spritesheet('hawke_unarmed_walk_up', 'assets/sprites/hawke_unarmed_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_unarmed_walk')) { scene.load.spritesheet('orion_unarmed_walk', 'assets/sprites/orion_unarmed_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('orion_unarmed_walk_down')) { scene.load.spritesheet('orion_unarmed_walk_down', 'assets/sprites/orion_unarmed_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_unarmed_walk_up')) { scene.load.spritesheet('orion_unarmed_walk_up', 'assets/sprites/orion_unarmed_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_casual_walk')) { scene.load.spritesheet('pemberton_casual_walk', 'assets/sprites/pemberton_casual_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('pemberton_casual_walk_down')) { scene.load.spritesheet('pemberton_casual_walk_down', 'assets/sprites/pemberton_casual_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('pemberton_casual_walk_up')) { scene.load.spritesheet('pemberton_casual_walk_up', 'assets/sprites/pemberton_casual_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('orion_casual_walk')) { scene.load.spritesheet('orion_casual_walk', 'assets/sprites/orion_casual_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('orion_casual_walk_down')) { scene.load.spritesheet('orion_casual_walk_down', 'assets/sprites/orion_casual_walk_down_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('orion_casual_walk_up')) { scene.load.spritesheet('orion_casual_walk_up', 'assets/sprites/orion_casual_walk_up_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('hawke_casual_walk')) { scene.load.spritesheet('hawke_casual_walk', 'assets/sprites/hawke_casual_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_casual_walk_down')) { scene.load.spritesheet('hawke_casual_walk_down', 'assets/sprites/hawke_casual_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('hawke_casual_walk_up')) { scene.load.spritesheet('hawke_casual_walk_up', 'assets/sprites/hawke_casual_walk_up_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('warden_walk')) { scene.load.spritesheet('warden_walk', 'assets/sprites/warden_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('edmund_battle_idle')) { scene.load.spritesheet('edmund_battle_idle', 'assets/sprites/edmund_battle_idle_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('edmund_battle_cast')) { scene.load.spritesheet('edmund_battle_cast', 'assets/sprites/edmund_battle_cast_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('edmund_battle_hit')) { scene.load.spritesheet('edmund_battle_hit', 'assets/sprites/edmund_battle_hit_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_attack')) { scene.load.spritesheet('sullivan_attack', 'assets/sprites/sullivan_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_victory')) { scene.load.spritesheet('sullivan_victory', 'assets/sprites/sullivan_victory.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('veiled_sullivan_victory')) { scene.load.spritesheet('veiled_sullivan_victory', 'assets/sprites/veiled_sullivan_victory.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_walk')) { scene.load.spritesheet('sullivan_walk', 'assets/sprites/sullivan_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_walk_down')) { scene.load.spritesheet('sullivan_walk_down', 'assets/sprites/sullivan_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('reaver_boss')) { scene.load.image('reaver_boss', 'assets/sprites/reaver_boss.png'); }
  if (!scene.textures.exists('reaver_boss_float')) { scene.load.spritesheet('reaver_boss_float', 'assets/sprites/reaver_boss_float_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('reaver_boss_attack')) { scene.load.spritesheet('reaver_boss_attack', 'assets/sprites/reaver_boss_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('crimson_ghoul_attack')) { scene.load.spritesheet('crimson_ghoul_attack', 'assets/sprites/crimson_ghoul_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('crimson_phantom_attack')) { scene.load.spritesheet('crimson_phantom_attack', 'assets/sprites/crimson_phantom_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('crimson_wolf_attack')) { scene.load.spritesheet('crimson_wolf_attack', 'assets/sprites/crimson_wolf_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('dusk_harvester_attack')) { scene.load.spritesheet('dusk_harvester_attack', 'assets/sprites/dusk_harvester_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('dusk_stag_attack')) { scene.load.spritesheet('dusk_stag_attack', 'assets/sprites/dusk_stag_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_walk_up')) { scene.load.spritesheet('sullivan_walk_up', 'assets/sprites/sullivan_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_run')) { scene.load.spritesheet('brent_run', 'assets/sprites/brent_run_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_run_west')) { scene.load.spritesheet('brent_run_west', 'assets/sprites/brent_run_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_run_down')) { scene.load.spritesheet('brent_run_down', 'assets/sprites/brent_run_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_run_up')) { scene.load.spritesheet('brent_run_up', 'assets/sprites/brent_run_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_run_east')) { scene.load.spritesheet('brent_feathered_run_east', 'assets/sprites/brent_feathered_run_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_run_west')) { scene.load.spritesheet('brent_feathered_run_west', 'assets/sprites/brent_feathered_run_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_run_south')) { scene.load.spritesheet('brent_feathered_run_south', 'assets/sprites/brent_feathered_run_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('brent_feathered_run_north')) { scene.load.spritesheet('brent_feathered_run_north', 'assets/sprites/brent_feathered_run_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_run')) { scene.load.spritesheet('path_run', 'assets/sprites/path_run_east_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_run_west')) { scene.load.spritesheet('path_run_west', 'assets/sprites/path_run_west_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_run_down')) { scene.load.spritesheet('path_run_down', 'assets/sprites/path_run_south_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('path_run_up')) { scene.load.spritesheet('path_run_up', 'assets/sprites/path_run_north_sheet.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_run')) { scene.load.spritesheet('sullivan_run', 'assets/sprites/sullivan_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_run_down')) { scene.load.spritesheet('sullivan_run_down', 'assets/sprites/sullivan_run_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_run_up')) { scene.load.spritesheet('sullivan_run_up', 'assets/sprites/sullivan_run_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('horse_rider_trot')) { scene.load.spritesheet('horse_rider_trot', 'assets/sprites/horse_rider_trot_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('wild_bird_fly')) { scene.load.spritesheet('wild_bird_fly', 'assets/sprites/wild_bird_fly_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('collie_run')) { scene.load.spritesheet('collie_run', 'assets/sprites/collie_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sheep_walk')) { scene.load.spritesheet('sheep_walk', 'assets/sprites/sheep_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('shepherd_walk')) { scene.load.spritesheet('shepherd_walk', 'assets/sprites/shepherd_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('herbalist_walk')) { scene.load.spritesheet('herbalist_walk', 'assets/sprites/herbalist_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('traveler_run')) { scene.load.spritesheet('traveler_run', 'assets/sprites/traveler_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('farmer_walk')) { scene.load.spritesheet('farmer_walk', 'assets/sprites/farmer_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_clothesline')) { scene.load.image('props_clothesline', 'assets/sprites/props_clothesline.png'); }
  if (!scene.textures.exists('props_cart_horse')) { scene.load.image('props_cart_horse', 'assets/sprites/props_cart_horse.png'); }
  if (!scene.textures.exists('npc_nick')) { scene.load.image('npc_nick', 'assets/sprites/npc_nick.png'); }
  if (!scene.textures.exists('npc_nick_revealed')) { scene.load.image('npc_nick_revealed', 'assets/sprites/npc_nick_revealed.png'); }
  if (!scene.textures.exists('portrait_nick_revealed')) { scene.load.image('portrait_nick_revealed', 'assets/sprites/portrait_nick_revealed.png'); }
  if (!scene.textures.exists('npc_finch_walk')) { scene.load.spritesheet('npc_finch_walk', 'assets/sprites/npc_finch_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_camp_kettle_stew')) { scene.load.image('props_camp_kettle_stew', 'assets/sprites/props_camp_kettle_stew.png'); }
  if (!scene.textures.exists('props_camp_supplies')) { scene.load.image('props_camp_supplies', 'assets/sprites/props_camp_supplies.png'); }
  if (!scene.textures.exists('npc_innkeeper_bram')) { scene.load.image('npc_innkeeper_bram', 'assets/sprites/npc_innkeeper_bram.png'); }
  if (!scene.textures.exists('npc_scout_corin')) { scene.load.image('npc_scout_corin', 'assets/sprites/npc_scout_corin.png'); }
  if (!scene.textures.exists('npc_village_kid_boy')) { scene.load.image('npc_village_kid_boy', 'assets/sprites/npc_village_kid_boy.png'); }
  if (!scene.textures.exists('npc_village_kid_girl')) { scene.load.image('npc_village_kid_girl', 'assets/sprites/npc_village_kid_girl.png'); }
  if (!scene.textures.exists('npc_laundry_lady')) { scene.load.image('npc_laundry_lady', 'assets/sprites/npc_laundry_lady.png'); }
  if (!scene.textures.exists('village_kid_boy_walk')) { scene.load.spritesheet('village_kid_boy_walk', 'assets/sprites/npc_village_kid_boy_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('path_embarrassed_anim')) { scene.load.spritesheet('path_embarrassed_anim', 'assets/sprites/path_embarrassed_anim_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_headshake_anim')) { scene.load.spritesheet('sullivan_headshake_anim', 'assets/sprites/sullivan_headshake_anim_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_veiled_walk')) { scene.load.spritesheet('sullivan_veiled_walk', 'assets/sprites/sullivan_veiled_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_veiled_walk_down')) { scene.load.spritesheet('sullivan_veiled_walk_down', 'assets/sprites/sullivan_veiled_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_veiled_walk_up')) { scene.load.spritesheet('sullivan_veiled_walk_up', 'assets/sprites/sullivan_veiled_walk_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('companion3_empowered_run')) { scene.load.spritesheet('companion3_empowered_run', 'assets/sprites/companion3_empowered_run_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('companion3_empowered_run_down')) { scene.load.spritesheet('companion3_empowered_run_down', 'assets/sprites/companion3_empowered_run_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('companion3_empowered_run_up')) { scene.load.spritesheet('companion3_empowered_run_up', 'assets/sprites/companion3_empowered_run_up_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_fortune_tent')) { scene.load.image('props_fortune_tent', 'assets/sprites/props_fortune_tent.png'); }
  if (!scene.textures.exists('props_alchemy_workbench')) { scene.load.image('props_alchemy_workbench', 'assets/sprites/props_alchemy_workbench.png'); }
  if (!scene.textures.exists('props_training_arena')) { scene.load.image('props_training_arena', 'assets/sprites/props_training_arena.png'); }
  if (!scene.textures.exists('npc_arena_master')) { scene.load.image('npc_arena_master', 'assets/sprites/npc_arena_master.png'); }
  if (!scene.textures.exists('props_abandoned_farmhouse')) { scene.load.image('props_abandoned_farmhouse', 'assets/sprites/props_abandoned_farmhouse.png'); }
  if (!scene.textures.exists('interior_abandoned_farmhouse')) { scene.load.image('interior_abandoned_farmhouse', 'assets/backgrounds/interior_abandoned_farmhouse.png'); }
  if (!scene.textures.exists('companion3_cheer')) { scene.load.spritesheet('companion3_cheer', 'assets/sprites/companion3_cheer_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('sullivan_veiled_attack')) { scene.load.spritesheet('sullivan_veiled_attack', 'assets/sprites/sullivan_veiled_attack_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('village_kid_girl_walk')) { scene.load.spritesheet('village_kid_girl_walk', 'assets/sprites/npc_village_kid_girl_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('laundry_lady_walk')) { scene.load.spritesheet('laundry_lady_walk', 'assets/sprites/npc_laundry_lady_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('wild_horse_chestnut')) { scene.load.image('wild_horse_chestnut', 'assets/sprites/wild_horse_chestnut.png'); }
  if (!scene.textures.exists('wild_horse_dapple')) { scene.load.image('wild_horse_dapple', 'assets/sprites/wild_horse_dapple.png'); }
  if (!scene.textures.exists('wild_horse_black')) { scene.load.image('wild_horse_black', 'assets/sprites/wild_horse_black.png'); }
  if (!scene.textures.exists('wild_horse_palomino')) { scene.load.image('wild_horse_palomino', 'assets/sprites/wild_horse_palomino.png'); }
  if (!scene.textures.exists('wild_horse_front')) { scene.load.image('wild_horse_front', 'assets/sprites/wild_horse_front.png'); }
  if (!scene.textures.exists('wild_horse_back')) { scene.load.image('wild_horse_back', 'assets/sprites/wild_horse_back.png'); }
  if (!scene.textures.exists('wild_horse_chestnut_walk')) { scene.load.spritesheet('wild_horse_chestnut_walk', 'assets/sprites/wild_horse_chestnut_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_chestnut_run')) { scene.load.spritesheet('wild_horse_chestnut_run', 'assets/sprites/wild_horse_chestnut_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_chestnut_jump')) { scene.load.spritesheet('wild_horse_chestnut_jump', 'assets/sprites/wild_horse_chestnut_jump_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_chestnut_rear')) { scene.load.spritesheet('wild_horse_chestnut_rear', 'assets/sprites/wild_horse_chestnut_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_palomino_jump')) { scene.load.spritesheet('wild_horse_palomino_jump', 'assets/sprites/wild_horse_palomino_jump_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('props_noble_carriage_front')) { scene.load.image('props_noble_carriage_front', 'assets/sprites/props_noble_carriage_front.png'); }
  if (!scene.textures.exists('props_noble_carriage_diag')) { scene.load.image('props_noble_carriage_diag', 'assets/sprites/props_noble_carriage_diag.png'); }
  if (!scene.textures.exists('props_noble_carriage_diag_move')) { scene.load.spritesheet('props_noble_carriage_diag_move', 'assets/sprites/props_noble_carriage_diag_move_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_noble_carriage_front_move')) { scene.load.spritesheet('props_noble_carriage_front_move', 'assets/sprites/props_noble_carriage_front_move_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('wild_horse_dapple_walk')) { scene.load.spritesheet('wild_horse_dapple_walk', 'assets/sprites/wild_horse_dapple_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_dapple_run')) { scene.load.spritesheet('wild_horse_dapple_run', 'assets/sprites/wild_horse_dapple_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_dapple_rear')) { scene.load.spritesheet('wild_horse_dapple_rear', 'assets/sprites/wild_horse_dapple_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_black_walk')) { scene.load.spritesheet('wild_horse_black_walk', 'assets/sprites/wild_horse_black_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_black_run')) { scene.load.spritesheet('wild_horse_black_run', 'assets/sprites/wild_horse_black_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_black_rear')) { scene.load.spritesheet('wild_horse_black_rear', 'assets/sprites/wild_horse_black_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_palomino_walk')) { scene.load.spritesheet('wild_horse_palomino_walk', 'assets/sprites/wild_horse_palomino_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_palomino_run')) { scene.load.spritesheet('wild_horse_palomino_run', 'assets/sprites/wild_horse_palomino_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_palomino_rear')) { scene.load.spritesheet('wild_horse_palomino_rear', 'assets/sprites/wild_horse_palomino_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_front_walk')) { scene.load.spritesheet('wild_horse_front_walk', 'assets/sprites/wild_horse_front_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('wild_horse_back_walk')) { scene.load.spritesheet('wild_horse_back_walk', 'assets/sprites/wild_horse_back_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('sovereign_tack_steed')) { scene.load.image('sovereign_tack_steed', 'assets/sprites/sovereign_tack_steed.png'); }
  if (!scene.textures.exists('sovereign_tack_steed_walk')) { scene.load.spritesheet('sovereign_tack_steed_walk', 'assets/sprites/sovereign_tack_steed_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('sovereign_tack_steed_run')) { scene.load.spritesheet('sovereign_tack_steed_run', 'assets/sprites/sovereign_tack_steed_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('sovereign_tack_steed_rear')) { scene.load.spritesheet('sovereign_tack_steed_rear', 'assets/sprites/sovereign_tack_steed_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('sovereign_tack_steed_front')) { scene.load.image('sovereign_tack_steed_front', 'assets/sprites/sovereign_tack_steed_front.png'); }
  if (!scene.textures.exists('sovereign_tack_steed_back')) { scene.load.image('sovereign_tack_steed_back', 'assets/sprites/sovereign_tack_steed_back.png'); }
  if (!scene.textures.exists('sovereign_tack_steed_front_walk')) { scene.load.spritesheet('sovereign_tack_steed_front_walk', 'assets/sprites/sovereign_tack_steed_front_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('sovereign_tack_steed_back_walk')) { scene.load.spritesheet('sovereign_tack_steed_back_walk', 'assets/sprites/sovereign_tack_steed_back_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('ironwood_draft_warhorse')) { scene.load.image('ironwood_draft_warhorse', 'assets/sprites/ironwood_draft_warhorse.png'); }
  if (!scene.textures.exists('ironwood_draft_warhorse_run')) { scene.load.spritesheet('ironwood_draft_warhorse_run', 'assets/sprites/ironwood_draft_warhorse_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('ironwood_draft_warhorse_rear')) { scene.load.spritesheet('ironwood_draft_warhorse_rear', 'assets/sprites/ironwood_draft_warhorse_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('ironwood_draft_warhorse_front')) { scene.load.image('ironwood_draft_warhorse_front', 'assets/sprites/ironwood_draft_warhorse_front.png'); }
  if (!scene.textures.exists('ironwood_draft_warhorse_back')) { scene.load.image('ironwood_draft_warhorse_back', 'assets/sprites/ironwood_draft_warhorse_back.png'); }
  if (!scene.textures.exists('ironwood_draft_warhorse_front_walk')) { scene.load.spritesheet('ironwood_draft_warhorse_front_walk', 'assets/sprites/ironwood_draft_warhorse_front_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('ironwood_draft_warhorse_back_walk')) { scene.load.spritesheet('ironwood_draft_warhorse_back_walk', 'assets/sprites/ironwood_draft_warhorse_back_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('cinder_tack_courser')) { scene.load.image('cinder_tack_courser', 'assets/sprites/cinder_tack_courser.png'); }
  if (!scene.textures.exists('cinder_tack_courser_walk')) { scene.load.spritesheet('cinder_tack_courser_walk', 'assets/sprites/cinder_tack_courser_walk_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('cinder_tack_courser_run')) { scene.load.spritesheet('cinder_tack_courser_run', 'assets/sprites/cinder_tack_courser_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('cinder_tack_courser_rear')) { scene.load.spritesheet('cinder_tack_courser_rear', 'assets/sprites/cinder_tack_courser_rear_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('cinder_tack_courser_front')) { scene.load.image('cinder_tack_courser_front', 'assets/sprites/cinder_tack_courser_front.png'); }
  if (!scene.textures.exists('cinder_tack_courser_back')) { scene.load.image('cinder_tack_courser_back', 'assets/sprites/cinder_tack_courser_back.png'); }
  if (!scene.textures.exists('cinder_tack_courser_front_walk')) { scene.load.spritesheet('cinder_tack_courser_front_walk', 'assets/sprites/cinder_tack_courser_front_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('cinder_tack_courser_back_walk')) { scene.load.spritesheet('cinder_tack_courser_back_walk', 'assets/sprites/cinder_tack_courser_back_walk_8x4.png', { frameWidth: 256, frameHeight: 256 }); }
  if (!scene.textures.exists('barley_riding_side')) { scene.load.image('barley_riding_side', 'assets/sprites/barley_riding_side.png'); }
  if (!scene.textures.exists('barley_riding_front')) { scene.load.image('barley_riding_front', 'assets/sprites/barley_riding_front.png'); }
  if (!scene.textures.exists('barley_riding_back')) { scene.load.image('barley_riding_back', 'assets/sprites/barley_riding_back.png'); }
  if (!scene.textures.exists('barley_riding_walk_side')) { scene.load.spritesheet('barley_riding_walk_side', 'assets/sprites/barley_riding_walk_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_riding_run_side')) { scene.load.spritesheet('barley_riding_run_side', 'assets/sprites/barley_riding_run_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_riding_walk_front')) { scene.load.spritesheet('barley_riding_walk_front', 'assets/sprites/barley_riding_walk_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_riding_run_front')) { scene.load.spritesheet('barley_riding_run_front', 'assets/sprites/barley_riding_run_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_riding_walk_back')) { scene.load.spritesheet('barley_riding_walk_back', 'assets/sprites/barley_riding_walk_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_riding_run_back')) { scene.load.spritesheet('barley_riding_run_back', 'assets/sprites/barley_riding_run_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_standalone_walk_side')) { scene.load.spritesheet('barley_standalone_walk_side', 'assets/sprites/barley_standalone_walk_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('barley_standalone_run_side')) { scene.load.spritesheet('barley_standalone_run_side', 'assets/sprites/barley_standalone_run_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_side')) { scene.load.image('nick_side', 'assets/sprites/nick_side.png'); }
  if (!scene.textures.exists('nick_back')) { scene.load.image('nick_back', 'assets/sprites/nick_back.png'); }
  if (!scene.textures.exists('nick_mounted_side')) { scene.load.image('nick_mounted_side', 'assets/sprites/nick_mounted_side.png'); }
  if (!scene.textures.exists('nick_mounted_front')) { scene.load.image('nick_mounted_front', 'assets/sprites/nick_mounted_front.png'); }
  if (!scene.textures.exists('nick_mounted_back')) { scene.load.image('nick_mounted_back', 'assets/sprites/nick_mounted_back.png'); }
  if (!scene.textures.exists('nick_mounted_ride_side')) { scene.load.spritesheet('nick_mounted_ride_side', 'assets/sprites/nick_mounted_ride_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_walk_side')) { scene.load.spritesheet('nick_walk_side', 'assets/sprites/nick_walk_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('hurt_kneeling_nick_sprite')) { scene.load.image('hurt_kneeling_nick_sprite', 'assets/sprites/hurt_kneeling_nick_sprite.png'); }
  if (!scene.textures.exists('nick_sitting_cross_legged')) { scene.load.image('nick_sitting_cross_legged', 'assets/sprites/nick_sitting_cross_legged.png'); }
  if (!scene.textures.exists('eclipsed_ser_hadrin_idle')) { scene.load.spritesheet('eclipsed_ser_hadrin_idle', 'assets/sprites/eclipsed_ser_hadrin_boss_idle_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('eclipsed_ser_hadrin_attack')) { scene.load.spritesheet('eclipsed_ser_hadrin_attack', 'assets/sprites/eclipsed_ser_hadrin_boss_attack_sheet.png', { frameWidth: 1024, frameHeight: 768 }); }
  if (!scene.textures.exists('eclipsed_sister_linnet_idle')) { scene.load.spritesheet('eclipsed_sister_linnet_idle', 'assets/sprites/eclipsed_sister_linnet_boss_idle_sheet.png', { frameWidth: 448, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_sister_linnet_attack')) { scene.load.spritesheet('eclipsed_sister_linnet_attack', 'assets/sprites/eclipsed_sister_linnet_boss_attack_sheet.png', { frameWidth: 608, frameHeight: 704 }); }
  if (!scene.textures.exists('eclipsed_gray_idle')) { scene.load.spritesheet('eclipsed_gray_idle', 'assets/sprites/eclipsed_gray_boss_idle_sheet.png', { frameWidth: 544, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_gray_attack')) { scene.load.spritesheet('eclipsed_gray_attack', 'assets/sprites/eclipsed_gray_boss_attack_sheet.png', { frameWidth: 800, frameHeight: 640 }); }
  if (!scene.textures.exists('eclipsed_nick_idle')) { scene.load.spritesheet('eclipsed_nick_idle', 'assets/sprites/eclipsed_nick_boss_idle_sheet.png', { frameWidth: 608, frameHeight: 576 }); }
  if (!scene.textures.exists('eclipsed_nick_attack')) { scene.load.spritesheet('eclipsed_nick_attack', 'assets/sprites/eclipsed_nick_boss_attack_sheet.png', { frameWidth: 704, frameHeight: 672 }); }
  if (!scene.textures.exists('eclipsed_brent_idle')) { scene.load.spritesheet('eclipsed_brent_idle', 'assets/sprites/eclipsed_brent_boss_idle_sheet.png', { frameWidth: 448, frameHeight: 358 }); }
  if (!scene.textures.exists('eclipsed_brent_attack')) { scene.load.spritesheet('eclipsed_brent_attack', 'assets/sprites/eclipsed_brent_boss_attack_sheet.png', { frameWidth: 768, frameHeight: 324 }); }
  if (!scene.textures.exists('eclipsed_path_idle')) { scene.load.spritesheet('eclipsed_path_idle', 'assets/sprites/eclipsed_path_boss_idle_sheet.png', { frameWidth: 416, frameHeight: 354 }); }
  if (!scene.textures.exists('eclipsed_path_attack')) { scene.load.spritesheet('eclipsed_path_attack', 'assets/sprites/eclipsed_path_boss_attack_sheet.png', { frameWidth: 640, frameHeight: 432 }); }
  if (!scene.textures.exists('eclipsed_pemberton_idle')) { scene.load.spritesheet('eclipsed_pemberton_idle', 'assets/sprites/eclipsed_pemberton_boss_idle_sheet.png', { frameWidth: 336, frameHeight: 380 }); }
  if (!scene.textures.exists('eclipsed_pemberton_attack')) { scene.load.spritesheet('eclipsed_pemberton_attack', 'assets/sprites/eclipsed_pemberton_boss_attack_sheet.png', { frameWidth: 640, frameHeight: 384 }); }
  if (!scene.textures.exists('eclipsed_orion_idle')) { scene.load.spritesheet('eclipsed_orion_idle', 'assets/sprites/eclipsed_orion_boss_idle_sheet.png', { frameWidth: 312, frameHeight: 408 }); }
  if (!scene.textures.exists('eclipsed_orion_attack')) { scene.load.spritesheet('eclipsed_orion_attack', 'assets/sprites/eclipsed_orion_boss_attack_sheet.png', { frameWidth: 480, frameHeight: 440 }); }
  if (!scene.textures.exists('eclipsed_hawke_idle')) { scene.load.spritesheet('eclipsed_hawke_idle', 'assets/sprites/eclipsed_hawke_boss_idle_sheet.png', { frameWidth: 336, frameHeight: 432 }); }
  if (!scene.textures.exists('eclipsed_hawke_attack')) { scene.load.spritesheet('eclipsed_hawke_attack', 'assets/sprites/eclipsed_hawke_boss_attack_sheet.png', { frameWidth: 480, frameHeight: 480 }); }
  if (!scene.textures.exists('eclipsed_sullivan_idle')) { scene.load.spritesheet('eclipsed_sullivan_idle', 'assets/sprites/eclipsed_sullivan_boss_idle_sheet.png', { frameWidth: 384, frameHeight: 408 }); }
  if (!scene.textures.exists('eclipsed_sullivan_attack')) { scene.load.spritesheet('eclipsed_sullivan_attack', 'assets/sprites/eclipsed_sullivan_boss_attack_sheet.png', { frameWidth: 416, frameHeight: 396 }); }
  if (!scene.textures.exists('acolyte_red_idle_sheet')) { scene.load.spritesheet('acolyte_red_idle_sheet', 'assets/sprites/acolyte_red_idle_sheet.png', { frameWidth: 320, frameHeight: 352 }); }
  if (!scene.textures.exists('acolyte_red_attack_sheet')) { scene.load.spritesheet('acolyte_red_attack_sheet', 'assets/sprites/acolyte_red_attack_sheet.png', { frameWidth: 632, frameHeight: 448 }); }
  if (!scene.textures.exists('starwell_abomination_idle')) { scene.load.spritesheet('starwell_abomination_idle', 'assets/sprites/starwell_abomination_boss_idle_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('starwell_abomination_attack')) { scene.load.spritesheet('starwell_abomination_attack', 'assets/sprites/starwell_abomination_boss_attack_sheet.png', { frameWidth: 320, frameHeight: 320 }); }
  if (!scene.textures.exists('red_sentinel_overworld')) { scene.load.image('red_sentinel_overworld', 'assets/sprites/red_sentinel_overworld.png'); }
  if (!scene.textures.exists('red_wraith_overworld')) { scene.load.image('red_wraith_overworld', 'assets/sprites/red_wraith_overworld.png'); }
  if (!scene.textures.exists('transformed_gray_weakening_battle_idle')) { scene.load.spritesheet('transformed_gray_weakening_battle_idle', 'assets/sprites/transformed_gray_weakening_battle_idle_sheet.png', { frameWidth: 496, frameHeight: 544 }); }
  if (!scene.textures.exists('transformed_gray_party_battle_idle')) { scene.load.spritesheet('transformed_gray_party_battle_idle', 'assets/sprites/transformed_gray_party_battle_idle_sheet.png', { frameWidth: 368, frameHeight: 584 }); }
  if (!scene.textures.exists('nick_scythe_battle')) { scene.load.image('nick_scythe_battle', 'assets/sprites/nick_scythe_battle.png'); }
  if (!scene.textures.exists('nick_scythe_melee')) { scene.load.spritesheet('nick_scythe_melee', 'assets/sprites/nick_scythe_melee_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_scythe_magic')) { scene.load.spritesheet('nick_scythe_magic', 'assets/sprites/nick_cast_sheet.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_victory')) { scene.load.spritesheet('nick_victory', 'assets/sprites/nick_victory.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_run_side')) { scene.load.spritesheet('nick_run_side', 'assets/sprites/nick_run_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_walk_front')) { scene.load.spritesheet('nick_walk_front', 'assets/sprites/nick_walk_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_run_front')) { scene.load.spritesheet('nick_run_front', 'assets/sprites/nick_run_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_walk_back')) { scene.load.spritesheet('nick_walk_back', 'assets/sprites/nick_walk_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('nick_run_back')) { scene.load.spritesheet('nick_run_back', 'assets/sprites/nick_run_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('south_scout_walk_side')) { scene.load.spritesheet('south_scout_walk_side', 'assets/sprites/south_scout_walk_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('south_scout_walk_back')) { scene.load.spritesheet('south_scout_walk_back', 'assets/sprites/south_scout_walk_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('female_scout_walk_back')) { scene.load.spritesheet('female_scout_walk_back', 'assets/sprites/female_scout_walk_back_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  },
  PrototypeRealmScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('hawke_sitting_back')) { scene.load.image('hawke_sitting_back', 'assets/sprites/hawke_sitting_back.png'); }
  if (!scene.textures.exists('npc_lady_llew_embrace')) { scene.load.image('npc_lady_llew_embrace', 'assets/sprites/npc_lady_llew_embrace.png'); }
  if (!scene.textures.exists('realm_cavern_entry')) { scene.load.image('realm_cavern_entry', 'assets/backgrounds/realm_cavern_entry.jpg'); }
  if (!scene.textures.exists('realm_cavern_alcove')) { scene.load.image('realm_cavern_alcove', 'assets/backgrounds/realm_cavern_alcove.jpg'); }
  if (!scene.textures.exists('realm_cavern_spring')) { scene.load.image('realm_cavern_spring', 'assets/backgrounds/realm_cavern_spring.jpg'); }
  if (!scene.textures.exists('realm_cavern_grotto')) { scene.load.image('realm_cavern_grotto', 'assets/backgrounds/realm_cavern_grotto.jpg'); }
  if (!scene.textures.exists('realm_cavern_corridor')) { scene.load.image('realm_cavern_corridor', 'assets/backgrounds/realm_cavern_corridor.jpg'); }
  if (!scene.textures.exists('realm_cavern_gallery')) { scene.load.image('realm_cavern_gallery', 'assets/backgrounds/realm_cavern_gallery.jpg'); }
  if (!scene.textures.exists('realm_cavern_secret')) { scene.load.image('realm_cavern_secret', 'assets/backgrounds/realm_cavern_secret.jpg'); }
  if (!scene.textures.exists('realm_cavern_vein')) { scene.load.image('realm_cavern_vein', 'assets/backgrounds/realm_cavern_vein.jpg'); }
  if (!scene.textures.exists('realm_cavern_mimic_den')) { scene.load.image('realm_cavern_mimic_den', 'assets/backgrounds/realm_cavern_mimic_den.jpg'); }
  if (!scene.textures.exists('realm_cavern_sanctum')) { scene.load.image('realm_cavern_sanctum', 'assets/backgrounds/realm_cavern_sanctum.jpg'); }
  if (!scene.textures.exists('realm_hollow_entry')) { scene.load.image('realm_hollow_entry', 'assets/backgrounds/realm_hollow_entry.jpg'); }
  if (!scene.textures.exists('realm_hollow_spring')) { scene.load.image('realm_hollow_spring', 'assets/backgrounds/realm_hollow_spring.jpg'); }
  if (!scene.textures.exists('realm_hollow_thicket')) { scene.load.image('realm_hollow_thicket', 'assets/backgrounds/realm_hollow_thicket.jpg'); }
  if (!scene.textures.exists('realm_hollow_secret')) { scene.load.image('realm_hollow_secret', 'assets/backgrounds/realm_hollow_secret.jpg'); }
  if (!scene.textures.exists('realm_hollow_sanctum')) { scene.load.image('realm_hollow_sanctum', 'assets/backgrounds/realm_hollow_sanctum.jpg'); }
  if (!scene.textures.exists('realm_ruin_entry')) { scene.load.image('realm_ruin_entry', 'assets/backgrounds/realm_ruin_entry.jpg'); }
  if (!scene.textures.exists('realm_ruin_spring')) { scene.load.image('realm_ruin_spring', 'assets/backgrounds/realm_ruin_spring.jpg'); }
  if (!scene.textures.exists('realm_ruin_vault')) { scene.load.image('realm_ruin_vault', 'assets/backgrounds/realm_ruin_vault.jpg'); }
  if (!scene.textures.exists('realm_ruin_vault_nosouth')) { scene.load.image('realm_ruin_vault_nosouth', 'assets/backgrounds/realm_ruin_vault_nosouth.jpg'); }
  if (!scene.textures.exists('realm_ruin_secret')) { scene.load.image('realm_ruin_secret', 'assets/backgrounds/realm_ruin_secret.jpg'); }
  if (!scene.textures.exists('realm_ruin_sanctum')) { scene.load.image('realm_ruin_sanctum', 'assets/backgrounds/realm_ruin_sanctum.jpg'); }
  if (!scene.textures.exists('realm_wreck_entry')) { scene.load.image('realm_wreck_entry', 'assets/backgrounds/realm_wreck_entry.jpg'); }
  if (!scene.textures.exists('realm_wreck_promenade')) { scene.load.image('realm_wreck_promenade', 'assets/backgrounds/realm_wreck_promenade.jpg'); }
  if (!scene.textures.exists('realm_wreck_spring')) { scene.load.image('realm_wreck_spring', 'assets/backgrounds/realm_wreck_spring.jpg'); }
  if (!scene.textures.exists('realm_wreck_cabin')) { scene.load.image('realm_wreck_cabin', 'assets/backgrounds/realm_wreck_cabin.jpg'); }
  if (!scene.textures.exists('realm_wreck_hold')) { scene.load.image('realm_wreck_hold', 'assets/backgrounds/realm_wreck_hold.jpg'); }
  if (!scene.textures.exists('realm_wreck_armory')) { scene.load.image('realm_wreck_armory', 'assets/backgrounds/realm_wreck_armory.jpg'); }
  if (!scene.textures.exists('realm_wreck_brig')) { scene.load.image('realm_wreck_brig', 'assets/backgrounds/realm_wreck_brig.jpg'); }
  if (!scene.textures.exists('realm_wreck_sanctum')) { scene.load.image('realm_wreck_sanctum', 'assets/backgrounds/realm_wreck_sanctum.jpg'); }
  if (!scene.textures.exists('realm_wreck_shoal')) { scene.load.image('realm_wreck_shoal', 'assets/backgrounds/realm_wreck_shoal.png'); }
  if (!scene.textures.exists('realm_wreck_vault')) { scene.load.image('realm_wreck_vault', 'assets/backgrounds/realm_wreck_vault.png'); }
  if (!scene.textures.exists('realm_grotto_entry')) { scene.load.image('realm_grotto_entry', 'assets/backgrounds/realm_grotto_entry.jpg'); }
  if (!scene.textures.exists('realm_grotto_arch')) { scene.load.image('realm_grotto_arch', 'assets/backgrounds/realm_grotto_arch.jpg'); }
  if (!scene.textures.exists('realm_grotto_chime_hall')) { scene.load.image('realm_grotto_chime_hall', 'assets/backgrounds/realm_grotto_chime_hall.jpg'); }
  if (!scene.textures.exists('realm_grotto_reef_vault')) { scene.load.image('realm_grotto_reef_vault', 'assets/backgrounds/realm_grotto_reef_vault.jpg'); }
  if (!scene.textures.exists('realm_grotto_pools')) { scene.load.image('realm_grotto_pools', 'assets/backgrounds/realm_grotto_pools.jpg'); }
  if (!scene.textures.exists('realm_grotto_spring')) { scene.load.image('realm_grotto_spring', 'assets/backgrounds/realm_grotto_spring.jpg'); }
  if (!scene.textures.exists('realm_grotto_secret')) { scene.load.image('realm_grotto_secret', 'assets/backgrounds/realm_grotto_secret.jpg'); }
  if (!scene.textures.exists('realm_grotto_corridor')) { scene.load.image('realm_grotto_corridor', 'assets/backgrounds/realm_grotto_corridor.jpg'); }
  if (!scene.textures.exists('realm_grotto_basin')) { scene.load.image('realm_grotto_basin', 'assets/backgrounds/realm_grotto_basin.jpg'); }
  if (!scene.textures.exists('realm_grotto_sanctum')) { scene.load.image('realm_grotto_sanctum', 'assets/backgrounds/realm_grotto_sanctum.jpg'); }
  if (!scene.textures.exists('realm_beacon_entry')) { scene.load.image('realm_beacon_entry', 'assets/backgrounds/realm_beacon_entry.jpg'); }
  if (!scene.textures.exists('realm_beacon_gallery')) { scene.load.image('realm_beacon_gallery', 'assets/backgrounds/realm_beacon_gallery.jpg'); }
  if (!scene.textures.exists('realm_beacon_spring')) { scene.load.image('realm_beacon_spring', 'assets/backgrounds/realm_beacon_spring.jpg'); }
  if (!scene.textures.exists('realm_beacon_sanctum')) { scene.load.image('realm_beacon_sanctum', 'assets/backgrounds/realm_beacon_sanctum.jpg'); }
  if (!scene.textures.exists('realm_starwell_vestibule')) { scene.load.image('realm_starwell_vestibule', 'assets/backgrounds/realm_starwell_vestibule.png'); }
  if (!scene.textures.exists('realm_starwell_corridor')) { scene.load.image('realm_starwell_corridor', 'assets/backgrounds/realm_starwell_corridor.png'); }
  if (!scene.textures.exists('realm_starwell_sanctum')) { scene.load.image('realm_starwell_sanctum', 'assets/backgrounds/realm_starwell_sanctum.png'); }
  if (!scene.textures.exists('cloister_marble_hall')) { scene.load.image('cloister_marble_hall', 'assets/backgrounds/cloister_marble_hall.jpg'); }
  if (!scene.textures.exists('cloister_hall_unbroken_shield')) { scene.load.image('cloister_hall_unbroken_shield', 'assets/backgrounds/cloister_hall_unbroken_shield.jpg'); }
  if (!scene.textures.exists('cloister_central_sanctum')) { scene.load.image('cloister_central_sanctum', 'assets/backgrounds/cloister_central_sanctum.jpg'); }
  if (!scene.textures.exists('cloister_central_sanctum_south_doors')) { scene.load.image('cloister_central_sanctum_south_doors', 'assets/backgrounds/cloister_central_sanctum_south_doors.png'); }
  if (!scene.textures.exists('cloister2_descent')) { scene.load.image('cloister2_descent', 'assets/backgrounds/cloister2_descent.png'); }
  if (!scene.textures.exists('cloister2_boss_hall')) { scene.load.image('cloister2_boss_hall', 'assets/backgrounds/cloister2_boss_hall.png'); }
  if (!scene.textures.exists('cloister2_scriptorium')) { scene.load.image('cloister2_scriptorium', 'assets/backgrounds/cloister2_scriptorium.png'); }
  if (!scene.textures.exists('cloister2_scriptorium_north_door')) { scene.load.image('cloister2_scriptorium_north_door', 'assets/backgrounds/cloister2_scriptorium_north_door.png'); }
  if (!scene.textures.exists('cloister2_starlight_walk')) { scene.load.image('cloister2_starlight_walk', 'assets/backgrounds/cloister2_starlight_walk.png'); }
  if (!scene.textures.exists('cloister2_banner_hall')) { scene.load.image('cloister2_banner_hall', 'assets/backgrounds/cloister2_banner_hall.png'); }
  if (!scene.textures.exists('battle_realm_grotto')) { scene.load.image('battle_realm_grotto', 'assets/backgrounds/battle_realm_grotto.jpg'); }
  if (!scene.textures.exists('battle_realm_beacon')) { scene.load.image('battle_realm_beacon', 'assets/backgrounds/battle_realm_beacon.jpg'); }
  if (!scene.textures.exists('npc_gray_left')) { scene.load.image('npc_gray_left', 'assets/sprites/npc_gray_left.png'); }
  if (!scene.textures.exists('npc_gray_back')) { scene.load.image('npc_gray_back', 'assets/sprites/npc_gray_back.png'); }
  if (!scene.textures.exists('props_painted_dungeon_chest_closed')) { scene.load.image('props_painted_dungeon_chest_closed', 'assets/sprites/props_painted_dungeon_chest_closed.png'); }
  if (!scene.textures.exists('props_painted_dungeon_chest_open')) { scene.load.image('props_painted_dungeon_chest_open', 'assets/sprites/props_painted_dungeon_chest_open.png'); }
  if (!scene.textures.exists('pemberton_crimson_front')) { scene.load.image('pemberton_crimson_front', 'assets/sprites/pemberton_crimson_front.png'); }
  if (!scene.textures.exists('pemberton_crimson_unarmed_front')) { scene.load.image('pemberton_crimson_unarmed_front', 'assets/sprites/pemberton_crimson_unarmed_front.png'); }
  if (!scene.textures.exists('pemberton_crimson_unarmed_right')) { scene.load.image('pemberton_crimson_unarmed_right', 'assets/sprites/pemberton_crimson_unarmed_right.png'); }
  if (!scene.textures.exists('pemberton_crimson_kneel_repent')) { scene.load.image('pemberton_crimson_kneel_repent', 'assets/sprites/pemberton_crimson_kneel_repent.png'); }
  if (!scene.textures.exists('pemberton_crimson_kneel_oath')) { scene.load.image('pemberton_crimson_kneel_oath', 'assets/sprites/pemberton_crimson_kneel_oath.png'); }
  if (!scene.textures.exists('lady_llew_front')) { scene.load.image('lady_llew_front', 'assets/sprites/lady_llew_front.png'); }
  if (!scene.textures.exists('lady_llew_back')) { scene.load.image('lady_llew_back', 'assets/sprites/lady_llew_back.png'); }
  if (!scene.textures.exists('secret_door_stone_slab')) { scene.load.image('secret_door_stone_slab', 'assets/sprites/secret_door_stone_slab.png'); }
  if (!scene.textures.exists('secret_door_briar_vines')) { scene.load.image('secret_door_briar_vines', 'assets/sprites/secret_door_briar_vines.png'); }
  if (!scene.textures.exists('secret_door_ruin_arch')) { scene.load.image('secret_door_ruin_arch', 'assets/sprites/secret_door_ruin_arch.png'); }
  if (!scene.textures.exists('secret_door_prism_veil')) { scene.load.image('secret_door_prism_veil', 'assets/sprites/secret_door_prism_veil.png'); }
  if (!scene.textures.exists('secret_door_astral_seal')) { scene.load.image('secret_door_astral_seal', 'assets/sprites/secret_door_astral_seal.png'); }
  if (!scene.textures.exists('realm_starwell_sanctum_west_door')) { scene.load.image('realm_starwell_sanctum_west_door', 'assets/backgrounds/realm_starwell_sanctum_west_door.png'); }
  if (!scene.textures.exists('realm_starwell_sanctum_north_west_doors')) { scene.load.image('realm_starwell_sanctum_north_west_doors', 'assets/backgrounds/realm_starwell_sanctum_north_west_doors.png'); }
  if (!scene.textures.exists('realm_starwell_sanctum_east_door')) { scene.load.image('realm_starwell_sanctum_east_door', 'assets/backgrounds/realm_starwell_sanctum_east_door.png'); }
  if (!scene.textures.exists('realm_starwell_sanctum_north_east_doors')) { scene.load.image('realm_starwell_sanctum_north_east_doors', 'assets/backgrounds/realm_starwell_sanctum_north_east_doors.png'); }
  },
  SouthernCoastScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('npc_courier_callum')) { scene.load.image('npc_courier_callum', 'assets/sprites/npc_courier_callum.png'); }
  if (!scene.textures.exists('npc_courier_callum_sheet')) { scene.load.spritesheet('npc_courier_callum_sheet', 'assets/sprites/npc_courier_callum_sheet_4x2.png', {
      frameWidth: 128,
      frameHeight: 128,
    }); }
  if (!scene.textures.exists('npc_pirate_mags_sheet')) { scene.load.spritesheet('npc_pirate_mags_sheet', 'assets/sprites/npc_pirate_mags_sheet_4x2.png', {
      frameWidth: 128,
      frameHeight: 128,
    }); }
  if (!scene.textures.exists('orion_brawl_beatup')) { scene.load.image('orion_brawl_beatup', 'assets/sprites/orion_brawl_beatup.png'); }
  if (!scene.textures.exists('props_coastal_marram_grass')) { scene.load.image('props_coastal_marram_grass', 'assets/sprites/props_coastal_marram_grass.png'); }
  if (!scene.textures.exists('props_coastal_gorse')) { scene.load.image('props_coastal_gorse', 'assets/sprites/props_coastal_gorse.png'); }
  if (!scene.textures.exists('props_coastal_heather_thrift')) { scene.load.image('props_coastal_heather_thrift', 'assets/sprites/props_coastal_heather_thrift.png'); }
  if (!scene.textures.exists('props_coastal_salt_scrub')) { scene.load.image('props_coastal_salt_scrub', 'assets/sprites/props_coastal_salt_scrub.png'); }
  if (!scene.textures.exists('props_coastal_cliff_outcrop')) { scene.load.image('props_coastal_cliff_outcrop', 'assets/sprites/props_coastal_cliff_outcrop.png'); }
  if (!scene.textures.exists('props_coastal_tidepool')) { scene.load.image('props_coastal_tidepool', 'assets/sprites/props_coastal_tidepool.png'); }
  if (!scene.textures.exists('props_coastal_shells_starfish')) { scene.load.image('props_coastal_shells_starfish', 'assets/sprites/props_coastal_shells_starfish.png'); }
  if (!scene.textures.exists('props_coastal_seaweed')) { scene.load.image('props_coastal_seaweed', 'assets/sprites/props_coastal_seaweed.png'); }
  if (!scene.textures.exists('props_coastal_driftwood')) { scene.load.image('props_coastal_driftwood', 'assets/sprites/props_coastal_driftwood.png'); }
  if (!scene.textures.exists('props_coastal_pebbles')) { scene.load.image('props_coastal_pebbles', 'assets/sprites/props_coastal_pebbles.png'); }
  if (!scene.textures.exists('props_coastal_lighthouse')) { scene.load.image('props_coastal_lighthouse', 'assets/sprites/props_coastal_lighthouse.png'); }
  if (!scene.textures.exists('props_coastal_hawthorn_thicket')) { scene.load.image('props_coastal_hawthorn_thicket', 'assets/sprites/props_coastal_hawthorn_thicket.png'); }
  if (!scene.textures.exists('props_coastal_boundary_cairn')) { scene.load.image('props_coastal_boundary_cairn', 'assets/sprites/props_coastal_boundary_cairn.png'); }
  if (!scene.textures.exists('props_harbor_cottage')) { scene.load.image('props_harbor_cottage', 'assets/sprites/props_harbor_cottage.png'); }
  if (!scene.textures.exists('props_harbor_tavern')) { scene.load.image('props_harbor_tavern', 'assets/sprites/props_harbor_tavern.png'); }
  if (!scene.textures.exists('brent_crouch_side')) { scene.load.image('brent_crouch_side', 'assets/sprites/brent_crouch_side.png'); }
  if (!scene.textures.exists('brent_crouch_front')) { scene.load.image('brent_crouch_front', 'assets/sprites/brent_crouch_front.png'); }
  if (!scene.textures.exists('brent_crouch_back')) { scene.load.image('brent_crouch_back', 'assets/sprites/brent_crouch_back.png'); }
  if (!scene.textures.exists('path_crouch_side')) { scene.load.image('path_crouch_side', 'assets/sprites/path_crouch_side.png'); }
  if (!scene.textures.exists('path_crouch_front')) { scene.load.image('path_crouch_front', 'assets/sprites/path_crouch_front.png'); }
  if (!scene.textures.exists('path_crouch_back')) { scene.load.image('path_crouch_back', 'assets/sprites/path_crouch_back.png'); }
  if (!scene.textures.exists('props_cliffside_estate_gate')) { scene.load.image('props_cliffside_estate_gate', 'assets/sprites/props_cliffside_estate_gate.png'); }
  if (!scene.textures.exists('props_stronghold_ward_curtain')) { scene.load.image('props_stronghold_ward_curtain', 'assets/sprites/props_stronghold_ward_curtain.png'); }
  if (!scene.textures.exists('props_coastal_fishing_hut')) { scene.load.image('props_coastal_fishing_hut', 'assets/sprites/props_coastal_fishing_hut.png'); }
  if (!scene.textures.exists('props_weathered_fishing_boat')) { scene.load.image('props_weathered_fishing_boat', 'assets/sprites/props_weathered_fishing_boat.png'); }
  if (!scene.textures.exists('harbor_townsfolk_sailor_sheet')) { scene.load.spritesheet('harbor_townsfolk_sailor_sheet', 'assets/sprites/harbor_townsfolk_sailor_sheet_4x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_townsfolk_woman_sheet')) { scene.load.spritesheet('harbor_townsfolk_woman_sheet', 'assets/sprites/harbor_townsfolk_woman_sheet_4x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_redmae_walk_down')) { scene.load.spritesheet('harbor_redmae_walk_down', 'assets/sprites/harbor_redmae_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_brinebeard_walk_down')) { scene.load.spritesheet('harbor_brinebeard_walk_down', 'assets/sprites/harbor_brinebeard_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_carys_walk_down')) { scene.load.spritesheet('harbor_carys_walk_down', 'assets/sprites/harbor_carys_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_emrys_walk_down')) { scene.load.spritesheet('harbor_emrys_walk_down', 'assets/sprites/harbor_emrys_walk_down_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_mair_walk_down')) { scene.load.spritesheet('harbor_mair_walk_down', 'assets/sprites/harbor_mair_walk_down_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('harbor_ned_walk_down')) { scene.load.spritesheet('harbor_ned_walk_down', 'assets/sprites/harbor_ned_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('harbor_mags_walk_down')) { scene.load.spritesheet('harbor_mags_walk_down', 'assets/sprites/harbor_mags_walk_down_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('props_harbor_fish_barrels')) { scene.load.image('props_harbor_fish_barrels', 'assets/sprites/props_harbor_fish_barrels.png'); }
  if (!scene.textures.exists('props_harbor_net_rack')) { scene.load.image('props_harbor_net_rack', 'assets/sprites/props_harbor_net_rack.png'); }
  if (!scene.textures.exists('props_harbor_fish_baskets')) { scene.load.image('props_harbor_fish_baskets', 'assets/sprites/props_harbor_fish_baskets.png'); }
  if (!scene.textures.exists('props_tidal_celtic_waystone')) { scene.load.image('props_tidal_celtic_waystone', 'assets/sprites/props_tidal_celtic_waystone.png'); }
  if (!scene.textures.exists('props_sunken_starwell_ruin')) { scene.load.image('props_sunken_starwell_ruin', 'assets/sprites/props_sunken_starwell_ruin.png'); }
  if (!scene.textures.exists('props_starwell_pillar')) { scene.load.image('props_starwell_pillar', 'assets/sprites/props_starwell_pillar.png'); }
  if (!scene.textures.exists('props_harbor_house_timber')) { scene.load.image('props_harbor_house_timber', 'assets/sprites/props_harbor_house_timber.png'); }
  if (!scene.textures.exists('props_harbor_house_stone')) { scene.load.image('props_harbor_house_stone', 'assets/sprites/props_harbor_house_stone.png'); }
  },
  LlewMansionScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('interior_llew_mansion_hall')) { scene.load.image('interior_llew_mansion_hall', 'assets/backgrounds/interior_llew_mansion_hall.png'); }
  if (!scene.textures.exists('interior_llew_west_hallway')) { scene.load.image('interior_llew_west_hallway', 'assets/backgrounds/interior_llew_west_hallway.png'); }
  if (!scene.textures.exists('interior_llew_ballroom')) { scene.load.image('interior_llew_ballroom', 'assets/backgrounds/interior_llew_ballroom.png'); }
  if (!scene.textures.exists('interior_llew_library')) { scene.load.image('interior_llew_library', 'assets/backgrounds/interior_llew_library.png'); }
  if (!scene.textures.exists('interior_llew_dining_hall')) { scene.load.image('interior_llew_dining_hall', 'assets/backgrounds/interior_llew_dining_hall.png'); }
  if (!scene.textures.exists('interior_llew_upper_foyer')) { scene.load.image('interior_llew_upper_foyer', 'assets/backgrounds/interior_llew_upper_foyer.png'); }
  if (!scene.textures.exists('interior_llew_pemberton_bedroom')) { scene.load.image('interior_llew_pemberton_bedroom', 'assets/backgrounds/interior_llew_pemberton_bedroom.png'); }
  if (!scene.textures.exists('interior_llew_orion_bedroom')) { scene.load.image('interior_llew_orion_bedroom', 'assets/backgrounds/interior_llew_orion_bedroom.png'); }
  if (!scene.textures.exists('interior_llew_hawke_bedroom')) { scene.load.image('interior_llew_hawke_bedroom', 'assets/backgrounds/interior_llew_hawke_bedroom.png'); }
  if (!scene.textures.exists('interior_llew_lady_bedroom')) { scene.load.image('interior_llew_lady_bedroom', 'assets/backgrounds/interior_llew_lady_bedroom.png'); }
  if (!scene.textures.exists('exterior_estate_grounds')) { scene.load.image('exterior_estate_grounds', 'assets/backgrounds/exterior_estate_grounds.png'); }
  if (!scene.textures.exists('interior_llew_mansion_cellar_cells')) { scene.load.image('interior_llew_mansion_cellar_cells', 'assets/backgrounds/interior_llew_mansion_cellar_cells.png'); }
  if (!scene.textures.exists('prop_cellar_cell_door')) { scene.load.image('prop_cellar_cell_door', 'assets/sprites/prop_cellar_cell_door.png'); }
  if (!scene.textures.exists('prop_cellar_door_cell1')) { scene.load.image('prop_cellar_door_cell1', 'assets/sprites/prop_cellar_door_cell1.png'); }
  if (!scene.textures.exists('prop_cellar_door_cell2')) { scene.load.image('prop_cellar_door_cell2', 'assets/sprites/prop_cellar_door_cell2.png'); }
  if (!scene.textures.exists('npc_mansion_butler')) { scene.load.image('npc_mansion_butler', 'assets/sprites/npc_mansion_butler.png'); }
  if (!scene.textures.exists('npc_mansion_butler_side')) { scene.load.image('npc_mansion_butler_side', 'assets/sprites/npc_mansion_butler_side.png'); }
  if (!scene.textures.exists('npc_mansion_butler_walk')) { scene.load.spritesheet('npc_mansion_butler_walk', 'assets/sprites/npc_mansion_butler_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_vivienne_locke_walk')) { scene.load.spritesheet('npc_vivienne_locke_walk', 'assets/sprites/npc_vivienne_locke_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('npc_estate_lapdog')) { scene.load.image('npc_estate_lapdog', 'assets/sprites/npc_estate_lapdog.png'); }
  if (!scene.textures.exists('npc_estate_lapdog_front')) { scene.load.image('npc_estate_lapdog_front', 'assets/sprites/npc_estate_lapdog_front.png'); }
  if (!scene.textures.exists('npc_nanny_beatrice')) { scene.load.image('npc_nanny_beatrice', 'assets/sprites/npc_nanny_beatrice.png'); }
  if (!scene.textures.exists('npc_vivienne_locke')) { scene.load.image('npc_vivienne_locke', 'assets/sprites/npc_vivienne_locke.png'); }
  if (!scene.textures.exists('interior_cellar_armory')) { scene.load.image('interior_cellar_armory', 'assets/backgrounds/interior_cellar_armory.png'); }
  if (!scene.textures.exists('pemberton_casual_chair')) { scene.load.image('pemberton_casual_chair', 'assets/sprites/pemberton_casual_chair.png'); }
  if (!scene.textures.exists('pemberton_casual_bow')) { scene.load.image('pemberton_casual_bow', 'assets/sprites/pemberton_casual_bow.png'); }
  if (!scene.textures.exists('pemberton_kneeling')) { scene.load.image('pemberton_kneeling', 'assets/sprites/pemberton_kneeling.png'); }
  if (!scene.textures.exists('orion_kneeling')) { scene.load.image('orion_kneeling', 'assets/sprites/orion_kneeling.png'); }
  if (!scene.textures.exists('hawke_kneeling')) { scene.load.image('hawke_kneeling', 'assets/sprites/hawke_kneeling.png'); }
  },
  SouthernRoadScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('props_field_alchemy_brazier')) { scene.load.image('props_field_alchemy_brazier', 'assets/sprites/props_field_alchemy_brazier.png'); }
  if (!scene.textures.exists('props_ruined_watchtower')) { scene.load.image('props_ruined_watchtower', 'assets/sprites/props_ruined_watchtower.png'); }
  if (!scene.textures.exists('props_memory_sanctuary_gate')) { scene.load.image('props_memory_sanctuary_gate', 'assets/sprites/props_memory_sanctuary_gate.png'); }
  if (!scene.textures.exists('npc_hunter_tamsin')) { scene.load.image('npc_hunter_tamsin', 'assets/sprites/npc_hunter_tamsin.png'); }
  if (!scene.textures.exists('npc_hunter_bram')) { scene.load.image('npc_hunter_bram', 'assets/sprites/npc_hunter_bram.png'); }
  if (!scene.textures.exists('npc_marshal_dunstan')) { scene.load.image('npc_marshal_dunstan', 'assets/sprites/npc_marshal_dunstan.png'); }
  if (!scene.textures.exists('props_camp_stone_well')) { scene.load.image('props_camp_stone_well', 'assets/sprites/props_camp_stone_well.png'); }
  if (!scene.textures.exists('dungeon_overgrown_hollow')) { scene.load.image('dungeon_overgrown_hollow', 'assets/sprites/dungeon_overgrown_hollow.png'); }
  if (!scene.textures.exists('dungeon_sagehollow_vault')) { scene.load.image('dungeon_sagehollow_vault', 'assets/sprites/dungeon_sagehollow_vault.png'); }
  if (!scene.textures.exists('dungeon_mossveil_ruin')) { scene.load.image('dungeon_mossveil_ruin', 'assets/sprites/dungeon_mossveil_ruin.png'); }
  if (!scene.textures.exists('crimson_ghoul_walk')) { scene.load.spritesheet('crimson_ghoul_walk', 'assets/sprites/crimson_ghoul_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('crimson_phantom_float')) { scene.load.spritesheet('crimson_phantom_float', 'assets/sprites/crimson_phantom_float_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('crimson_wolf_walk')) { scene.load.spritesheet('crimson_wolf_walk', 'assets/sprites/crimson_wolf_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('dusk_harvester_walk')) { scene.load.spritesheet('dusk_harvester_walk', 'assets/sprites/dusk_harvester_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('dusk_stag_walk')) { scene.load.spritesheet('dusk_stag_walk', 'assets/sprites/dusk_stag_walk_8x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    }); }
  if (!scene.textures.exists('south_scout_walk_front')) { scene.load.spritesheet('south_scout_walk_front', 'assets/sprites/south_scout_walk_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('south_scout_run_side')) { scene.load.spritesheet('south_scout_run_side', 'assets/sprites/south_scout_run_side_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('female_scout_walk_front')) { scene.load.spritesheet('female_scout_walk_front', 'assets/sprites/female_scout_walk_front_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  },
  BranwenHomeScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('interior_branwen_home_main')) { scene.load.image('interior_branwen_home_main', 'assets/backgrounds/interior_branwen_home_main.png'); }
  if (!scene.textures.exists('interior_branwen_kitchen')) { scene.load.image('interior_branwen_kitchen', 'assets/backgrounds/interior_branwen_kitchen.png'); }
  if (!scene.textures.exists('interior_branwen_parents_room')) { scene.load.image('interior_branwen_parents_room', 'assets/backgrounds/interior_branwen_parents_room.png'); }
  if (!scene.textures.exists('interior_branwen_brent_room')) { scene.load.image('interior_branwen_brent_room', 'assets/backgrounds/interior_branwen_brent_room.png'); }
  if (!scene.textures.exists('interior_branwen_finch_room')) { scene.load.image('interior_branwen_finch_room', 'assets/backgrounds/interior_branwen_finch_room.png'); }
  if (!scene.textures.exists('exterior_branwen_grounds')) { scene.load.image('exterior_branwen_grounds', 'assets/backgrounds/exterior_branwen_grounds.png'); }
  if (!scene.textures.exists('props_branwen_piano')) { scene.load.image('props_branwen_piano', 'assets/sprites/props_branwen_piano.png'); }
  if (!scene.textures.exists('props_branwen_piano_bench')) { scene.load.image('props_branwen_piano_bench', 'assets/sprites/props_branwen_piano_bench.png'); }
  if (!scene.textures.exists('npc_branwen_father')) { scene.load.image('npc_branwen_father', 'assets/sprites/npc_branwen_father.png'); }
  if (!scene.textures.exists('npc_branwen_mother')) { scene.load.image('npc_branwen_mother', 'assets/sprites/npc_branwen_mother.png'); }
  if (!scene.textures.exists('npc_finch_branwen')) { scene.load.image('npc_finch_branwen', 'assets/sprites/npc_finch_branwen.png'); }
  if (!scene.textures.exists('props_merchant_wagon_empty')) { scene.load.image('props_merchant_wagon_empty', 'assets/sprites/props_merchant_wagon_empty.png'); }
  if (!scene.textures.exists('hawke_travel_unarmed_front')) { scene.load.image('hawke_travel_unarmed_front', 'assets/sprites/hawke_travel_unarmed_front.png'); }
  if (!scene.textures.exists('hawke_travel_unarmed_back')) { scene.load.image('hawke_travel_unarmed_back', 'assets/sprites/hawke_travel_unarmed_back.png'); }
  if (!scene.textures.exists('brent_piano_back')) { scene.load.image('brent_piano_back', 'assets/sprites/brent_piano_back.png'); }
  },
  DungeonScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('dungeon_floor_tile')) { scene.load.image('dungeon_floor_tile', 'assets/backgrounds/dungeon_floor_tile.png'); }
  if (!scene.textures.exists('dungeon_wall_tile')) { scene.load.image('dungeon_wall_tile', 'assets/backgrounds/dungeon_wall_tile.png'); }
  if (!scene.textures.exists('props_dungeon_sarcophagus')) { scene.load.image('props_dungeon_sarcophagus', 'assets/sprites/props_dungeon_sarcophagus.png'); }
  if (!scene.textures.exists('props_dungeon_coffin')) { scene.load.image('props_dungeon_coffin', 'assets/sprites/props_dungeon_coffin.png'); }
  if (!scene.textures.exists('props_dungeon_candelabra')) { scene.load.image('props_dungeon_candelabra', 'assets/sprites/props_dungeon_candelabra.png'); }
  if (!scene.textures.exists('props_dungeon_pillar')) { scene.load.image('props_dungeon_pillar', 'assets/sprites/props_dungeon_pillar.png'); }
  if (!scene.textures.exists('props_dungeon_bookshelf')) { scene.load.image('props_dungeon_bookshelf', 'assets/sprites/props_dungeon_bookshelf.png'); }
  if (!scene.textures.exists('props_dungeon_tome_pedestal')) { scene.load.image('props_dungeon_tome_pedestal', 'assets/sprites/props_dungeon_tome_pedestal.png'); }
  if (!scene.textures.exists('props_dungeon_brazier')) { scene.load.image('props_dungeon_brazier', 'assets/sprites/props_dungeon_brazier.png'); }
  if (!scene.textures.exists('props_dungeon_urn')) { scene.load.image('props_dungeon_urn', 'assets/sprites/props_dungeon_urn.png'); }
  if (!scene.textures.exists('props_dungeon_torch')) { scene.load.image('props_dungeon_torch', 'assets/sprites/props_dungeon_torch.png'); }
  if (!scene.textures.exists('props_stairs_down')) { scene.load.image('props_stairs_down', 'assets/sprites/props_stairs_down.png'); }
  if (!scene.textures.exists('props_stairs_up')) { scene.load.image('props_stairs_up', 'assets/sprites/props_stairs_up.png'); }
  },
  MemorySanctuaryScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('interior_sanctuary_vestibule')) { scene.load.image('interior_sanctuary_vestibule', 'assets/backgrounds/interior_sanctuary_vestibule.png'); }
  if (!scene.textures.exists('interior_sanctuary_cloister')) { scene.load.image('interior_sanctuary_cloister', 'assets/backgrounds/interior_sanctuary_cloister.png'); }
  if (!scene.textures.exists('interior_sanctuary_scriptorium')) { scene.load.image('interior_sanctuary_scriptorium', 'assets/backgrounds/interior_sanctuary_scriptorium.png'); }
  if (!scene.textures.exists('interior_sanctuary_conservatory')) { scene.load.image('interior_sanctuary_conservatory', 'assets/backgrounds/interior_sanctuary_conservatory.png'); }
  if (!scene.textures.exists('interior_sanctuary_rotunda')) { scene.load.image('interior_sanctuary_rotunda', 'assets/backgrounds/interior_sanctuary_rotunda.png'); }
  },
  TavernBrawlScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('brawl_salted_anchor_bg')) { scene.load.image('brawl_salted_anchor_bg', 'assets/backgrounds/brawl_salted_anchor_bg.png'); }
  if (!scene.textures.exists('props_brawl_ale')) { scene.load.image('props_brawl_ale', 'assets/sprites/props_brawl_ale.png'); }
  if (!scene.textures.exists('props_brawl_coin')) { scene.load.image('props_brawl_coin', 'assets/sprites/props_brawl_coin.png'); }
  if (!scene.textures.exists('brawl_orion_sheet')) { scene.load.spritesheet('brawl_orion_sheet', 'assets/sprites/brawl_orion_sheet_4x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_orion_walk')) { scene.load.spritesheet('brawl_orion_walk', 'assets/sprites/brawl_orion_walk_8x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_pirate_thug_sheet')) { scene.load.spritesheet('brawl_pirate_thug_sheet', 'assets/sprites/brawl_pirate_thug_sheet_4x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('brawl_pirate_boss_sheet')) { scene.load.spritesheet('brawl_pirate_boss_sheet', 'assets/sprites/brawl_pirate_boss_sheet_4x4.png', {
      frameWidth: 256,
      frameHeight: 256,
    }); }
  if (!scene.textures.exists('orion_unarmed')) { scene.load.image('orion_unarmed', 'assets/sprites/orion_unarmed.png'); }
  },
  HorseRaceScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('sister_mounted_side')) { scene.load.image('sister_mounted_side', 'assets/sprites/sister_mounted_side.png'); }
  if (!scene.textures.exists('horse_race_track')) { scene.load.image('horse_race_track', 'assets/backgrounds/horse_race_track.png'); }
  if (!scene.textures.exists('race_hurdle')) { scene.load.image('race_hurdle', 'assets/sprites/race_hurdle.png'); }
  if (!scene.textures.exists('race_finish_arch')) { scene.load.image('race_finish_arch', 'assets/sprites/race_finish_arch.png'); }
  if (!scene.textures.exists('brent_mounted_side')) { scene.load.image('brent_mounted_side', 'assets/sprites/brent_mounted_side.png'); }
  if (!scene.textures.exists('hawke_mounted_side')) { scene.load.image('hawke_mounted_side', 'assets/sprites/hawke_mounted_side.png'); }
  if (!scene.textures.exists('hawke_travel_mounted_side')) { scene.load.image('hawke_travel_mounted_side', 'assets/sprites/hawke_travel_mounted_side.png'); }
  if (!scene.textures.exists('wild_horse_palomino')) { scene.load.image('wild_horse_palomino', 'assets/sprites/wild_horse_palomino.png'); }
  if (!scene.textures.exists('wild_horse_palomino_jump')) { scene.load.spritesheet('wild_horse_palomino_jump', 'assets/sprites/wild_horse_palomino_jump_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_palomino_run')) { scene.load.spritesheet('wild_horse_palomino_run', 'assets/sprites/wild_horse_palomino_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_chestnut')) { scene.load.image('wild_horse_chestnut', 'assets/sprites/wild_horse_chestnut.png'); }
  if (!scene.textures.exists('wild_horse_chestnut_jump')) { scene.load.spritesheet('wild_horse_chestnut_jump', 'assets/sprites/wild_horse_chestnut_jump_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_chestnut_run')) { scene.load.spritesheet('wild_horse_chestnut_run', 'assets/sprites/wild_horse_chestnut_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('wild_horse_black')) { scene.load.image('wild_horse_black', 'assets/sprites/wild_horse_black.png'); }
  if (!scene.textures.exists('wild_horse_black_run')) { scene.load.spritesheet('wild_horse_black_run', 'assets/sprites/wild_horse_black_run_8x4.png', { frameWidth: 512, frameHeight: 512 }); }
  if (!scene.textures.exists('cinder_tack_courser')) { scene.load.image('cinder_tack_courser', 'assets/sprites/cinder_tack_courser.png'); }
  },
  ManorScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('ghost_sibling_clara')) { scene.load.image('ghost_sibling_clara', 'assets/sprites/ghost_sibling_clara.png'); }
  if (!scene.textures.exists('ghost_sibling_julian')) { scene.load.image('ghost_sibling_julian', 'assets/sprites/ghost_sibling_julian.png'); }
  },
  LlewEdmundBattleScene: (scene: Phaser.Scene): void => {
  if (!scene.textures.exists('parlor_battle_bg')) { scene.load.image('parlor_battle_bg', 'assets/backgrounds/parlor_battle_bg.png'); }
  },
};

export function ensureSceneAssets(scene: Phaser.Scene, groups: AssetGroupId[], label = 'Loading Teyrnas...'): void {
  const beforeCount = scene.load.list.size;
  for (const g of groups) {
    GROUP_LOADERS[g](scene);
  }
  const queued = scene.load.list.size - beforeCount;
  if (queued <= 0) {
    registerLoadedAnimations(scene);
    return;
  }

  // Lightweight parchment loading bar while new region/game assets stream in
  const overlay = document.createElement('div');
  overlay.id = 'scene-asset-loading-overlay';
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2400;',
    'background:rgba(20,25,29,0.92);',
    'display:flex;align-items:center;justify-content:center;padding:20px;',
    'font-family:Spectral,Georgia,serif;color:#f5ebd6;',
  ].join('');
  overlay.innerHTML = `
    <div style="width:min(440px,90vw);padding:22px 24px;border-radius:12px;border:2px solid #8a6d46;background:linear-gradient(170deg,#252d33,#1b2226);box-shadow:0 16px 40px rgba(0,0,0,0.6);text-align:center;">
      <div style="font-family:'MedievalSharp',Georgia,serif;font-size:20px;color:#f3dfc0;margin-bottom:8px;">${label}</div>
      <div style="width:100%;height:12px;border-radius:999px;background:rgba(255,255,255,0.1);border:1px solid rgba(214,178,120,0.45);overflow:hidden;margin-bottom:8px;">
        <div id="scene-load-fill" style="width:0%;height:100%;background:linear-gradient(90deg,#a83228,#d9a44e);transition:width 0.1s ease;"></div>
      </div>
      <div id="scene-load-pct" style="font-size:12.5px;color:#cbbba0;">Preparing artwork (0%)...</div>
      <div style="margin-top:12px;display:flex;justify-content:center;">
        <img src="assets/sprites/brent_path_loading_walk_sd.gif" alt="Brent and Path walking" style="height:76px;width:auto;image-rendering:pixelated;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.65));">
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const fillEl = overlay.querySelector<HTMLElement>('#scene-load-fill');
  const pctEl = overlay.querySelector<HTMLElement>('#scene-load-pct');

  const onProgress = (val: number) => {
    const pct = Math.max(0, Math.min(100, Math.round(val * 100)));
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `Loading artwork (${pct}%)...`;
  };

  const cleanup = () => {
    scene.load.off('progress', onProgress);
    overlay.remove();
  };

  scene.load.on('progress', onProgress);
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => {
    cleanup();
    registerLoadedAnimations(scene);
    warmRunTextures(scene);
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
}

export function registerLoadedAnimations(scene: Phaser.Scene): void {
    // Register animations (guard against scene restarts)
    if (!scene.anims.exists('brent-walk') && scene.textures.exists('brent_walk')) {
      scene.anims.create({
        key: 'brent-walk',
        frames: scene.anims.generateFrameNumbers('brent_walk', { start: 0, end: 12 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-walk-west') && scene.textures.exists('brent_walk_west')) {
      scene.anims.create({
        key: 'brent-walk-west',
        frames: scene.anims.generateFrameNumbers('brent_walk_west', { start: 0, end: 12 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-unarmed-walk') && scene.textures.exists('brent_unarmed_walk')) {
      if (!scene.anims.exists('brent-unarmed-walk') && scene.textures.exists('brent_unarmed_walk')) {
        scene.anims.create({
          key: 'brent-unarmed-walk',
        frames: scene.anims.generateFrameNumbers('brent_unarmed_walk', { start: 2, end: 15 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('brent-unarmed-run') && scene.textures.exists('brent_unarmed_run')) {
      if (!scene.anims.exists('brent-unarmed-run') && scene.textures.exists('brent_unarmed_run')) {
        scene.anims.create({
          key: 'brent-unarmed-run',
        frames: scene.anims.generateFrameNumbers('brent_unarmed_run', { start: 2, end: 15 }),
        frameRate: 13,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('estate-lapdog-trot') && scene.textures.exists('npc_estate_lapdog_trot')) {
      if (!scene.anims.exists('estate-lapdog-trot') && scene.textures.exists('npc_estate_lapdog_trot')) {
        scene.anims.create({
          key: 'estate-lapdog-trot',
        frames: scene.anims.generateFrameNumbers('npc_estate_lapdog_trot', { start: 2, end: 18 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('brent-walk-down') && scene.textures.exists('brent_walk_down')) {
      scene.anims.create({
        key: 'brent-walk-down',
        frames: scene.anims.generateFrameNumbers('brent_walk_down', { start: 0, end: 13 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-walk-up') && scene.textures.exists('brent_walk_up')) {
      scene.anims.create({
        key: 'brent-walk-up',
        frames: scene.anims.generateFrameNumbers('brent_walk_up', { start: 0, end: 10 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-walk-east') && scene.textures.exists('brent_feathered_walk_east')) {
      scene.anims.create({
        key: 'brent-feathered-walk-east',
        frames: scene.anims.generateFrameNumbers('brent_feathered_walk_east', { start: 0, end: 17 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-walk-west') && scene.textures.exists('brent_feathered_walk_west')) {
      scene.anims.create({
        key: 'brent-feathered-walk-west',
        frames: scene.anims.generateFrameNumbers('brent_feathered_walk_west', { start: 0, end: 17 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-walk-south') && scene.textures.exists('brent_feathered_walk_south')) {
      scene.anims.create({
        key: 'brent-feathered-walk-south',
        frames: scene.anims.generateFrameNumbers('brent_feathered_walk_south', { start: 0, end: 16 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-walk-north') && scene.textures.exists('brent_feathered_walk_north')) {
      scene.anims.create({
        key: 'brent-feathered-walk-north',
        frames: scene.anims.generateFrameNumbers('brent_feathered_walk_north', { start: 0, end: 13 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-crouch-walk') && scene.textures.exists('brent_crouch_walk')) {
      if (!scene.anims.exists('brent-crouch-walk') && scene.textures.exists('brent_crouch_walk')) {
        scene.anims.create({
          key: 'brent-crouch-walk',
        frames: scene.anims.generateFrameNumbers('brent_crouch_walk', { start: 2, end: 21 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('path-crouch-walk') && scene.textures.exists('path_crouch_walk')) {
      if (!scene.anims.exists('path-crouch-walk') && scene.textures.exists('path_crouch_walk')) {
        scene.anims.create({
          key: 'path-crouch-walk',
        frames: scene.anims.generateFrameNumbers('path_crouch_walk', { start: 2, end: 21 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('brent-attack') && scene.textures.exists('brent_attack')) {
      scene.anims.create({
        key: 'brent-attack',
        frames: scene.anims.generateFrameNumbers('brent_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('brent-victory') && scene.textures.exists('brent_victory')) {
      scene.anims.create({
        key: 'brent-victory',
        frames: scene.anims.generateFrameNumbers('brent_victory', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('brent-idle') && scene.textures.exists('brent_idle')) {
      scene.anims.create({
        key: 'brent-idle',
        frames: scene.anims.generateFrameNumbers('brent_idle', { start: 0, end: 10 }),
        frameRate: 6,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('nick-idle') && scene.textures.exists('nick_idle')) {
      scene.anims.create({
        key: 'nick-idle',
        frames: scene.anims.generateFrameNumbers('nick_idle', { start: 0, end: 9 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-idle') && scene.textures.exists('path_idle')) {
      scene.anims.create({
        key: 'path-idle',
        frames: scene.anims.generateFrameNumbers('path_idle', { start: 0, end: 11 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('pemberton-battle-idle') && scene.textures.exists('pemberton_battle_idle')) {
      scene.anims.create({
        key: 'pemberton-battle-idle',
        frames: scene.anims.generateFrameNumbers('pemberton_battle_idle', { start: 0, end: 8 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('sullivan-battle-idle') && scene.textures.exists('sullivan_battle_idle')) {
      scene.anims.create({
        key: 'sullivan-battle-idle',
        frames: scene.anims.generateFrameNumbers('sullivan_battle_idle', { start: 0, end: 11 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('veiled-sullivan-battle-idle') && scene.textures.exists('sullivan_veiled_battle_idle')) {
      scene.anims.create({
        key: 'veiled-sullivan-battle-idle',
        frames: scene.anims.generateFrameNumbers('sullivan_veiled_battle_idle', { start: 0, end: 11 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('sullivan-starlight-idle') && scene.textures.exists('sullivan_starlight_idle')) {
      scene.anims.create({
        key: 'sullivan-starlight-idle',
        frames: scene.anims.generateFrameNumbers('sullivan_starlight_idle', { start: 0, end: 10 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('sullivan-starlight-attack') && scene.textures.exists('sullivan_starlight_attack')) {
      scene.anims.create({
        key: 'sullivan-starlight-attack',
        frames: scene.anims.generateFrameNumbers('sullivan_starlight_attack', { start: 0, end: 11 }),
        frameRate: 16,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('sullivan-starlight-guard') && scene.textures.exists('sullivan_starlight_guard')) {
      scene.anims.create({
        key: 'sullivan-starlight-guard',
        frames: scene.anims.generateFrameNumbers('sullivan_starlight_guard', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    const starlightMoveAnims: Array<[string, string, number, number]> = [
      ['sullivan-starlight-walk-east', 'sullivan_starlight_walk_east', 21, 14],
      ['sullivan-starlight-walk-west', 'sullivan_starlight_walk_west', 21, 14],
      ['sullivan-starlight-walk-north', 'sullivan_starlight_walk_north', 14, 12],
      ['sullivan-starlight-walk-south', 'sullivan_starlight_walk_south', 14, 12],
      ['sullivan-starlight-run-east', 'sullivan_starlight_run_east', 8, 13],
      ['sullivan-starlight-run-west', 'sullivan_starlight_run_west', 8, 13],
      ['sullivan-starlight-run-north', 'sullivan_starlight_run_north', 9, 13],
      ['sullivan-starlight-run-south', 'sullivan_starlight_run_south', 8, 13],
    ];
    for (const [key, tex, end, fps] of starlightMoveAnims) {
      if (!scene.anims.exists(key) && scene.textures.exists(tex)) {
        scene.anims.create({
          key,
          frames: scene.anims.generateFrameNumbers(tex, { start: 0, end }),
          frameRate: fps,
          repeat: -1,
        });
      }
    }
    const morwenHalfGhostAnims: Array<[string, string, number, number]> = [
      ['morwen-half-ghost-walk-east', 'morwen_half_ghost_walk_east', 14, 12],
      ['morwen-half-ghost-walk-west', 'morwen_half_ghost_walk_west', 14, 12],
      ['morwen-half-ghost-walk-north', 'morwen_half_ghost_walk_north', 18, 12],
      ['morwen-half-ghost-walk-south', 'morwen_half_ghost_walk_south', 13, 12],
      ['morwen-living-walk-east', 'morwen_living_walk_east', 15, 12],
      ['morwen-living-walk-west', 'morwen_living_walk_west', 15, 12],
      ['morwen-living-walk-north', 'morwen_living_walk_north', 11, 12],
      ['morwen-living-walk-south', 'morwen_living_walk_south', 12, 12],
      ['toby-living-walk-east', 'toby_living_walk_east', 11, 12],
      ['toby-living-walk-west', 'toby_living_walk_west', 11, 12],
      ['toby-living-walk-north', 'toby_living_walk_north', 8, 12],
      ['toby-living-walk-south', 'toby_living_walk_south', 14, 12],
      ['julian-living-walk-east', 'julian_living_walk_east', 13, 12],
      ['julian-living-walk-west', 'julian_living_walk_west', 13, 12],
      ['julian-living-walk-north', 'julian_living_walk_north', 15, 12],
      ['julian-living-walk-south', 'julian_living_walk_south', 15, 12],
      ['clara-living-walk-east', 'clara_living_walk_east', 15, 12],
      ['clara-living-walk-west', 'clara_living_walk_west', 15, 12],
      ['clara-living-walk-north', 'clara_living_walk_north', 15, 12],
      ['clara-living-walk-south', 'clara_living_walk_south', 14, 12],
      ['evelyn-living-walk-east', 'evelyn_living_walk_east', 15, 12],
      ['evelyn-living-walk-west', 'evelyn_living_walk_west', 15, 12],
      ['evelyn-living-walk-north', 'evelyn_living_walk_north', 11, 12],
      ['evelyn-living-walk-south', 'evelyn_living_walk_south', 11, 12],
      ['older-gray-walk-east', 'older_gray_walk_east', 13, 12],
      ['older-gray-walk-west', 'older_gray_walk_west', 13, 12],
      ['older-gray-walk-north', 'older_gray_walk_north', 13, 12],
      ['older-gray-walk-south', 'older_gray_walk_south', 11, 12],
      ['nick-graham-barley-sd-walk', 'nick_graham_barley_sd_walk', 7, 10],
      ['pemberton-orion-hawke-sd-walk', 'pemberton_orion_hawke_sd_walk', 5, 10],
      ['nick-run-front-no-glow', 'nick_run_front_no_glow', 26, 14],
      ['nick-walk-front-no-glow', 'nick_walk_front_no_glow', 28, 12],
      ['hearthguard-hawke-walk-east', 'hearthguard_hawke_walk_east', 11, 12],
      ['hearthguard-hawke-walk-north', 'hearthguard_hawke_walk_north', 9, 12],
      ['hearthguard-hawke-walk-south', 'hearthguard_hawke_walk_south', 12, 12],
      ['hearthguard-hawke-walk-west', 'hearthguard_hawke_walk_west', 11, 12],
      ['hearthguard-orion-walk-east', 'hearthguard_orion_walk_east', 11, 12],
      ['hearthguard-orion-walk-north', 'hearthguard_orion_walk_north', 11, 12],
      ['hearthguard-orion-walk-south', 'hearthguard_orion_walk_south', 12, 12],
      ['hearthguard-orion-walk-west', 'hearthguard_orion_walk_west', 11, 12],
      ['hearthguard-pemberton-walk-east', 'hearthguard_pemberton_walk_east', 11, 12],
      ['hearthguard-pemberton-walk-north', 'hearthguard_pemberton_walk_north', 11, 12],
      ['hearthguard-pemberton-walk-south', 'hearthguard_pemberton_walk_south', 11, 12],
      ['hearthguard-pemberton-walk-west', 'hearthguard_pemberton_walk_west', 11, 12],
    ];
    for (const [key, tex, end, fps] of morwenHalfGhostAnims) {
      if (!scene.anims.exists(key) && scene.textures.exists(tex)) {
        scene.anims.create({
          key,
          frames: scene.anims.generateFrameNumbers(tex, { start: 0, end }),
          frameRate: fps,
          repeat: -1,
        });
      }
    }
    const transformedGrayAnims: Array<[string, string, number, number, number]> = [
      ['transformed-gray-boss-idle', 'transformed_gray_boss_idle', 11, 8, -1],
      ['transformed-gray-boss-attack', 'transformed_gray_boss_attack', 11, 14, 0],
      ['transformed-gray-walk-east', 'transformed_gray_walk_east', 13, 12, -1],
      ['transformed-gray-walk-west', 'transformed_gray_walk_west', 13, 12, -1],
      ['transformed-gray-walk-north', 'transformed_gray_walk_north', 13, 12, -1],
      ['transformed-gray-walk-south', 'transformed_gray_walk_south', 14, 12, -1],
      ['transformed-gray-run-east', 'transformed_gray_run_east', 8, 13, -1],
      ['transformed-gray-run-west', 'transformed_gray_run_west', 8, 13, -1],
      ['transformed-gray-run-north', 'transformed_gray_run_north', 8, 13, -1],
      ['transformed-gray-run-south', 'transformed_gray_run_south', 11, 13, -1],
    ];
    for (const [key, tex, end, fps, repeat] of transformedGrayAnims) {
      if (!scene.anims.exists(key) && scene.textures.exists(tex)) {
        scene.anims.create({
          key,
          frames: scene.anims.generateFrameNumbers(tex, { start: 0, end }),
          frameRate: fps,
          repeat,
        });
      }
    }
    if (!scene.anims.exists('orion-idle') && scene.textures.exists('orion_idle')) {
      scene.textures.get('orion_idle').setFilter(Phaser.Textures.FilterMode.LINEAR);
      scene.anims.create({
        key: 'orion-idle',
        frames: scene.anims.generateFrameNumbers('orion_idle', { start: 0, end: 14 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('hawke-idle') && scene.textures.exists('hawke_idle')) {
      scene.anims.create({
        key: 'hawke-idle',
        frames: scene.anims.generateFrameNumbers('hawke_idle', { start: 0, end: 10 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('hawke-travel-idle') && scene.textures.exists('hawke_travel_idle')) {
      scene.anims.create({
        key: 'hawke-travel-idle',
        frames: scene.anims.generateFrameNumbers('hawke_travel_idle', { start: 0, end: 9 }),
        frameRate: 7,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-piano') && scene.textures.exists('brent_piano_anim')) {
      if (!scene.anims.exists('brent-piano') && scene.textures.exists('brent_piano_anim')) {
        scene.anims.create({
          key: 'brent-piano',
        frames: scene.anims.generateFrameNumbers('brent_piano_anim', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('brent-piano-back-play') && scene.textures.exists('brent_piano_back_anim')) {
      if (!scene.anims.exists('brent-piano-back-play') && scene.textures.exists('brent_piano_back_anim')) {
        scene.anims.create({
          key: 'brent-piano-back-play',
        frames: scene.anims.generateFrameNumbers('brent_piano_back_anim', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('path-walk') && scene.textures.exists('path_walk')) {
      scene.anims.create({
        key: 'path-walk',
        frames: scene.anims.generateFrameNumbers('path_walk', { start: 0, end: 15 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-walk-west') && scene.textures.exists('path_walk_west')) {
      scene.anims.create({
        key: 'path-walk-west',
        frames: scene.anims.generateFrameNumbers('path_walk_west', { start: 0, end: 15 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-walk-down') && scene.textures.exists('path_walk_down')) {
      scene.anims.create({
        key: 'path-walk-down',
        frames: scene.anims.generateFrameNumbers('path_walk_down', { start: 0, end: 15 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-walk-up') && scene.textures.exists('path_walk_up')) {
      scene.anims.create({
        key: 'path-walk-up',
        frames: scene.anims.generateFrameNumbers('path_walk_up', { start: 0, end: 14 }),
        frameRate: 12,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-attack') && scene.textures.exists('path_attack')) {
      scene.anims.create({
        key: 'path-attack',
        frames: scene.anims.generateFrameNumbers('path_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('path-magic') && scene.textures.exists('path_magic')) {
      scene.anims.create({
        key: 'path-magic',
        frames: scene.anims.generateFrameNumbers('path_magic', { start: 0, end: 11 }),
        frameRate: 15,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('path-victory') && scene.textures.exists('path_victory')) {
      scene.anims.create({
        key: 'path-victory',
        frames: scene.anims.generateFrameNumbers('path_victory', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('ghoul-attack') && scene.textures.exists('ghoul_attack')) {
      if (!scene.anims.exists('ghoul-attack') && scene.textures.exists('ghoul_attack')) {
        scene.anims.create({
          key: 'ghoul-attack',
        frames: scene.anims.generateFrameNumbers('ghoul_attack', { start: 4, end: 16 }),
        frameRate: 14,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('ghoul-walk') && scene.textures.exists('ghoul_walk')) {
      if (!scene.anims.exists('ghoul-walk') && scene.textures.exists('ghoul_walk')) {
        scene.anims.create({
          key: 'ghoul-walk',
        frames: scene.anims.generateFrameNumbers('ghoul_walk', { start: 0, end: 25 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('phantom-float') && scene.textures.exists('phantom_float')) {
      if (!scene.anims.exists('phantom-float') && scene.textures.exists('phantom_float')) {
        scene.anims.create({
          key: 'phantom-float',
        frames: scene.anims.generateFrameNumbers('phantom_float', { start: 0, end: 15 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('wolf-walk') && scene.textures.exists('wolf_walk')) {
      if (!scene.anims.exists('wolf-walk') && scene.textures.exists('wolf_walk')) {
        scene.anims.create({
          key: 'wolf-walk',
        frames: scene.anims.generateFrameNumbers('wolf_walk', { start: 0, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('bramble-stalker-walk') && scene.textures.exists('bramble_stalker_walk')) {
      if (!scene.anims.exists('bramble-stalker-walk') && scene.textures.exists('bramble_stalker_walk')) {
        scene.anims.create({
          key: 'bramble-stalker-walk',
        frames: scene.anims.generateFrameNumbers('bramble_stalker_walk', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('orion-attack') && scene.textures.exists('orion_attack')) {
      scene.anims.create({
        key: 'orion-attack',
        frames: scene.anims.generateFrameNumbers('orion_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('pemberton-attack') && scene.textures.exists('pemberton_attack')) {
      scene.anims.create({
        key: 'pemberton-attack',
        frames: scene.anims.generateFrameNumbers('pemberton_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('pemberton-rally') && scene.textures.exists('pemberton_rally')) {
      scene.anims.create({
        key: 'pemberton-rally',
        frames: scene.anims.generateFrameNumbers('pemberton_rally', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('hawke-attack') && scene.textures.exists('hawke_attack')) {
      scene.anims.create({
        key: 'hawke-attack',
        frames: scene.anims.generateFrameNumbers('hawke_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('orion-walk') && scene.textures.exists('orion_walk')) {
      if (!scene.anims.exists('orion-walk') && scene.textures.exists('orion_walk')) {
        scene.anims.create({
          key: 'orion-walk',
        frames: scene.anims.generateFrameNumbers('orion_walk', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('orion-walk-down') && scene.textures.exists('orion_walk_down')) {
      if (!scene.anims.exists('orion-walk-down') && scene.textures.exists('orion_walk_down')) {
        scene.anims.create({
          key: 'orion-walk-down',
        frames: scene.anims.generateFrameNumbers('orion_walk_down', { start: 2, end: 23 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('orion-walk-up') && scene.textures.exists('orion_walk_up')) {
      if (!scene.anims.exists('orion-walk-up') && scene.textures.exists('orion_walk_up')) {
        scene.anims.create({
          key: 'orion-walk-up',
        frames: scene.anims.generateFrameNumbers('orion_walk_up', { start: 2, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-walk') && scene.textures.exists('pemberton_walk')) {
      if (!scene.anims.exists('pemberton-walk') && scene.textures.exists('pemberton_walk')) {
        scene.anims.create({
          key: 'pemberton-walk',
        frames: scene.anims.generateFrameNumbers('pemberton_walk', { start: 2, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-walk-down') && scene.textures.exists('pemberton_walk_down')) {
      if (!scene.anims.exists('pemberton-walk-down') && scene.textures.exists('pemberton_walk_down')) {
        scene.anims.create({
          key: 'pemberton-walk-down',
        frames: scene.anims.generateFrameNumbers('pemberton_walk_down', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-walk-up') && scene.textures.exists('pemberton_walk_up')) {
      if (!scene.anims.exists('pemberton-walk-up') && scene.textures.exists('pemberton_walk_up')) {
        scene.anims.create({
          key: 'pemberton-walk-up',
        frames: scene.anims.generateFrameNumbers('pemberton_walk_up', { start: 2, end: 26 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-crimson-walk') && scene.textures.exists('pemberton_crimson_walk')) {
      if (!scene.anims.exists('pemberton-crimson-walk') && scene.textures.exists('pemberton_crimson_walk')) {
        scene.anims.create({
          key: 'pemberton-crimson-walk',
        frames: scene.anims.generateFrameNumbers('pemberton_crimson_walk', { start: 2, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-crimson-walk-down') && scene.textures.exists('pemberton_crimson_walk_down')) {
      if (!scene.anims.exists('pemberton-crimson-walk-down') && scene.textures.exists('pemberton_crimson_walk_down')) {
        scene.anims.create({
          key: 'pemberton-crimson-walk-down',
        frames: scene.anims.generateFrameNumbers('pemberton_crimson_walk_down', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-crimson-walk-up') && scene.textures.exists('pemberton_crimson_walk_up')) {
      if (!scene.anims.exists('pemberton-crimson-walk-up') && scene.textures.exists('pemberton_crimson_walk_up')) {
        scene.anims.create({
          key: 'pemberton-crimson-walk-up',
        frames: scene.anims.generateFrameNumbers('pemberton_crimson_walk_up', { start: 2, end: 26 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-unarmed-walk') && scene.textures.exists('pemberton_unarmed_walk')) {
      if (!scene.anims.exists('pemberton-unarmed-walk') && scene.textures.exists('pemberton_unarmed_walk')) {
        scene.anims.create({
          key: 'pemberton-unarmed-walk',
        frames: scene.anims.generateFrameNumbers('pemberton_unarmed_walk', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-unarmed-walk-down') && scene.textures.exists('pemberton_unarmed_walk_down')) {
      if (!scene.anims.exists('pemberton-unarmed-walk-down') && scene.textures.exists('pemberton_unarmed_walk_down')) {
        scene.anims.create({
          key: 'pemberton-unarmed-walk-down',
        frames: scene.anims.generateFrameNumbers('pemberton_unarmed_walk_down', { start: 4, end: 20 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-unarmed-walk-up') && scene.textures.exists('pemberton_unarmed_walk_up')) {
      if (!scene.anims.exists('pemberton-unarmed-walk-up') && scene.textures.exists('pemberton_unarmed_walk_up')) {
        scene.anims.create({
          key: 'pemberton-unarmed-walk-up',
        frames: scene.anims.generateFrameNumbers('pemberton_unarmed_walk_up', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    // Armed & Unarmed Directional Running Animations for Pemberton, Orion, and Hawke
    const llewRunAnims: Array<{ key: string; sheet: string; start?: number; end: number }> = [
      { key: 'pemberton-run', sheet: 'pemberton_run', end: 24 },
      { key: 'pemberton-run-down', sheet: 'pemberton_run_down', end: 24 },
      { key: 'pemberton-run-up', sheet: 'pemberton_run_up', end: 24 },
      { key: 'pemberton-crimson-run', sheet: 'pemberton_crimson_run', end: 24 },
      { key: 'pemberton-crimson-run-down', sheet: 'pemberton_crimson_run_down', end: 24 },
      { key: 'pemberton-crimson-run-up', sheet: 'pemberton_crimson_run_up', end: 24 },
      { key: 'pemberton-unarmed-run', sheet: 'pemberton_unarmed_run', end: 25 },
      { key: 'pemberton-unarmed-run-down', sheet: 'pemberton_unarmed_run_down', end: 23 },
      { key: 'pemberton-unarmed-run-up', sheet: 'pemberton_unarmed_run_up', end: 24 },
      { key: 'orion-run', sheet: 'orion_run', end: 26 },
      { key: 'orion-run-down', sheet: 'orion_run_down', end: 22 },
      { key: 'orion-run-up', sheet: 'orion_run_up', end: 25 },
      { key: 'orion-unarmed-run', sheet: 'orion_unarmed_run', end: 25 },
      { key: 'orion-unarmed-run-down', sheet: 'orion_unarmed_run_down', end: 25 },
      { key: 'orion-unarmed-run-up', sheet: 'orion_unarmed_run_up', end: 24 },
      { key: 'hawke-run', sheet: 'hawke_run', end: 26 },
      { key: 'hawke-run-down', sheet: 'hawke_run_down', end: 25 },
      { key: 'hawke-run-up', sheet: 'hawke_run_up', end: 25 },
      { key: 'hawke-unarmed-run', sheet: 'hawke_unarmed_run', start: 15, end: 22 },
      { key: 'hawke-unarmed-run-down', sheet: 'hawke_unarmed_run_down', end: 27 },
      { key: 'hawke-unarmed-run-up', sheet: 'hawke_unarmed_run_up', end: 25 },
    ];
    for (const a of llewRunAnims) {
      if (!scene.anims.exists(a.key) && scene.textures.exists(a.sheet)) {
        scene.anims.create({
          key: a.key,
          frames: scene.anims.generateFrameNumbers(a.sheet, { start: a.start ?? 5, end: a.end }),
          frameRate: 15,
          repeat: -1,
        });
      }
    }
    if (!scene.anims.exists('hawke-walk') && scene.textures.exists('hawke_walk')) {
      if (!scene.anims.exists('hawke-walk') && scene.textures.exists('hawke_walk')) {
        scene.anims.create({
          key: 'hawke-walk',
        frames: scene.anims.generateFrameNumbers('hawke_walk', { start: 2, end: 23 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('hawke-walk-down') && scene.textures.exists('hawke_walk_down')) {
      if (!scene.anims.exists('hawke-walk-down') && scene.textures.exists('hawke_walk_down')) {
        scene.anims.create({
          key: 'hawke-walk-down',
        frames: scene.anims.generateFrameNumbers('hawke_walk_down', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('hawke-walk-up') && scene.textures.exists('hawke_walk_up')) {
      if (!scene.anims.exists('hawke-walk-up') && scene.textures.exists('hawke_walk_up')) {
        scene.anims.create({
          key: 'hawke-walk-up',
        frames: scene.anims.generateFrameNumbers('hawke_walk_up', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    const hawkeTravelAnims: Array<{ key: string; sheet: string; start: number; end: number; fps: number }> = [
      { key: 'hawke-travel-walk', sheet: 'hawke_travel_walk', start: 2, end: 23, fps: 11 },
      { key: 'hawke-travel-walk-down', sheet: 'hawke_travel_walk_down', start: 2, end: 24, fps: 11 },
      { key: 'hawke-travel-walk-up', sheet: 'hawke_travel_walk_up', start: 2, end: 23, fps: 11 },
      { key: 'hawke-travel-run', sheet: 'hawke_travel_run', start: 4, end: 23, fps: 15 },
      { key: 'hawke-travel-run-down', sheet: 'hawke_travel_run_down', start: 4, end: 23, fps: 15 },
      { key: 'hawke-travel-run-up', sheet: 'hawke_travel_run_up', start: 4, end: 23, fps: 15 },
      { key: 'hawke-travel-unarmed-walk', sheet: 'hawke_travel_unarmed_walk', start: 2, end: 25, fps: 11 },
      { key: 'hawke-travel-unarmed-walk-down', sheet: 'hawke_travel_unarmed_walk_down', start: 2, end: 25, fps: 11 },
      { key: 'hawke-travel-unarmed-walk-up', sheet: 'hawke_travel_unarmed_walk_up', start: 2, end: 24, fps: 11 },
      { key: 'hawke-travel-unarmed-run', sheet: 'hawke_travel_unarmed_run', start: 4, end: 23, fps: 15 },
      { key: 'hawke-travel-unarmed-run-down', sheet: 'hawke_travel_unarmed_run_down', start: 4, end: 23, fps: 15 },
      { key: 'hawke-travel-unarmed-run-up', sheet: 'hawke_travel_unarmed_run_up', start: 4, end: 23, fps: 15 },
    ];
    for (const cfg of hawkeTravelAnims) {
      if (!scene.anims.exists(cfg.key) && scene.textures.exists(cfg.sheet)) {
        scene.anims.create({
          key: cfg.key,
          frames: scene.anims.generateFrameNumbers(cfg.sheet, { start: cfg.start, end: cfg.end }),
          frameRate: cfg.fps,
          repeat: -1,
        });
      }
    }
    if (!scene.anims.exists('hawke-travel-attack') && scene.textures.exists('hawke_travel_attack')) {
      scene.anims.create({
        key: 'hawke-travel-attack',
        frames: scene.anims.generateFrameNumbers('hawke_travel_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('hawke-travel-sneak') && scene.textures.exists('hawke_travel_sneak_sheet')) {
      if (!scene.anims.exists('hawke-travel-sneak') && scene.textures.exists('hawke_travel_sneak_sheet')) {
        scene.anims.create({
          key: 'hawke-travel-sneak',
        frames: scene.anims.generateFrameNumbers('hawke_travel_sneak_sheet', { start: 5, end: 20 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('hawke-travel-pickpocket') && scene.textures.exists('hawke_travel_pickpocket_sheet')) {
      if (!scene.anims.exists('hawke-travel-pickpocket') && scene.textures.exists('hawke_travel_pickpocket_sheet')) {
        scene.anims.create({
          key: 'hawke-travel-pickpocket',
        frames: scene.anims.generateFrameNumbers('hawke_travel_pickpocket_sheet', { start: 3, end: 15 }),
        frameRate: 9,
        repeat: 0,
      });
      }
    }
    const llewVictoryAnims: Array<{ key: string; sheet: string; end: number }> = [
      { key: 'pemberton-victory', sheet: 'pemberton_victory', end: 11 },
      { key: 'orion-victory', sheet: 'orion_victory', end: 11 },
      { key: 'hawke-victory', sheet: 'hawke_victory', end: 11 },
      { key: 'hawke-travel-victory', sheet: 'hawke_travel_victory', end: 11 },
    ];
    for (const v of llewVictoryAnims) {
      if (!scene.anims.exists(v.key) && scene.textures.exists(v.sheet)) {
        scene.anims.create({
          key: v.key,
          frames: scene.anims.generateFrameNumbers(v.sheet, { start: 0, end: v.end }),
          frameRate: 14,
          repeat: 0,
        });
      }
    }
    if (!scene.anims.exists('hawke-unarmed-walk') && scene.textures.exists('hawke_unarmed_walk')) {
      if (!scene.anims.exists('hawke-unarmed-walk') && scene.textures.exists('hawke_unarmed_walk')) {
        scene.anims.create({
          key: 'hawke-unarmed-walk',
        frames: scene.anims.generateFrameNumbers('hawke_unarmed_walk', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('hawke-unarmed-walk-down') && scene.textures.exists('hawke_unarmed_walk_down')) {
      if (!scene.anims.exists('hawke-unarmed-walk-down') && scene.textures.exists('hawke_unarmed_walk_down')) {
        scene.anims.create({
          key: 'hawke-unarmed-walk-down',
        frames: scene.anims.generateFrameNumbers('hawke_unarmed_walk_down', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('hawke-unarmed-walk-up') && scene.textures.exists('hawke_unarmed_walk_up')) {
      if (!scene.anims.exists('hawke-unarmed-walk-up') && scene.textures.exists('hawke_unarmed_walk_up')) {
        scene.anims.create({
          key: 'hawke-unarmed-walk-up',
        frames: scene.anims.generateFrameNumbers('hawke_unarmed_walk_up', { start: 2, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    const extraWalkAnims: Array<{ key: string; sheet: string; end: number }> = [
      { key: 'orion-unarmed-walk', sheet: 'orion_unarmed_walk', end: 25 },
      { key: 'orion-unarmed-walk-down', sheet: 'orion_unarmed_walk_down', end: 24 },
      { key: 'orion-unarmed-walk-up', sheet: 'orion_unarmed_walk_up', end: 23 },
      { key: 'pemberton-casual-walk', sheet: 'pemberton_casual_walk', end: 22 },
      { key: 'pemberton-casual-walk-down', sheet: 'pemberton_casual_walk_down', end: 24 },
      { key: 'pemberton-casual-walk-up', sheet: 'pemberton_casual_walk_up', end: 25 },
      { key: 'orion-casual-walk', sheet: 'orion_casual_walk', end: 24 },
      { key: 'orion-casual-walk-down', sheet: 'orion_casual_walk_down', end: 26 },
      { key: 'orion-casual-walk-up', sheet: 'orion_casual_walk_up', end: 25 },
      { key: 'hawke-casual-walk', sheet: 'hawke_casual_walk', end: 23 },
      { key: 'hawke-casual-walk-down', sheet: 'hawke_casual_walk_down', end: 25 },
      { key: 'hawke-casual-walk-up', sheet: 'hawke_casual_walk_up', end: 24 },
    ];
    for (const a of extraWalkAnims) {
      if (!scene.anims.exists(a.key) && scene.textures.exists(a.sheet)) {
        scene.anims.create({
          key: a.key,
          frames: scene.anims.generateFrameNumbers(a.sheet, { start: 2, end: a.end }),
          frameRate: 11,
          repeat: -1,
        });
      }
    }
    if (!scene.anims.exists('warden-walk') && scene.textures.exists('warden_walk')) {
      if (!scene.anims.exists('warden-walk') && scene.textures.exists('warden_walk')) {
        scene.anims.create({
          key: 'warden-walk',
        frames: scene.anims.generateFrameNumbers('warden_walk', { start: 2, end: 24 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('edmund-battle-idle') && scene.textures.exists('edmund_battle_idle')) {
      scene.anims.create({
        key: 'edmund-battle-idle',
        frames: scene.anims.generateFrameNumbers('edmund_battle_idle', { start: 0, end: 11 }),
        frameRate: 8,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('edmund-battle-cast') && scene.textures.exists('edmund_battle_cast')) {
      scene.anims.create({
        key: 'edmund-battle-cast',
        frames: scene.anims.generateFrameNumbers('edmund_battle_cast', { start: 0, end: 11 }),
        frameRate: 13,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('edmund-battle-hit') && scene.textures.exists('edmund_battle_hit')) {
      scene.anims.create({
        key: 'edmund-battle-hit',
        frames: scene.anims.generateFrameNumbers('edmund_battle_hit', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('sullivan-attack') && scene.textures.exists('sullivan_attack')) {
      scene.anims.create({
        key: 'sullivan-attack',
        frames: scene.anims.generateFrameNumbers('sullivan_attack', { start: 0, end: 11 }),
        frameRate: 18,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('sullivan-victory') && scene.textures.exists('sullivan_victory')) {
      scene.anims.create({
        key: 'sullivan-victory',
        frames: scene.anims.generateFrameNumbers('sullivan_victory', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('veiled-sullivan-victory') && scene.textures.exists('veiled_sullivan_victory')) {
      scene.anims.create({
        key: 'veiled-sullivan-victory',
        frames: scene.anims.generateFrameNumbers('veiled_sullivan_victory', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('sullivan-cheer') && scene.textures.exists('companion3_cheer')) {
      if (!scene.anims.exists('sullivan-cheer') && scene.textures.exists('companion3_cheer')) {
        scene.anims.create({
          key: 'sullivan-cheer',
        frames: scene.anims.generateFrameNumbers('companion3_cheer', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('sullivan-walk') && scene.textures.exists('sullivan_walk')) {
      if (!scene.anims.exists('sullivan-walk') && scene.textures.exists('sullivan_walk')) {
        scene.anims.create({
          key: 'sullivan-walk',
        frames: scene.anims.generateFrameNumbers('sullivan_walk', { start: 4, end: 19 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-walk-down') && scene.textures.exists('sullivan_walk_down')) {
      if (!scene.anims.exists('sullivan-walk-down') && scene.textures.exists('sullivan_walk_down')) {
        scene.anims.create({
          key: 'sullivan-walk-down',
        frames: scene.anims.generateFrameNumbers('sullivan_walk_down', { start: 4, end: 19 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-walk-up') && scene.textures.exists('sullivan_walk_up')) {
      if (!scene.anims.exists('sullivan-walk-up') && scene.textures.exists('sullivan_walk_up')) {
        scene.anims.create({
          key: 'sullivan-walk-up',
        frames: scene.anims.generateFrameNumbers('sullivan_walk_up', { start: 4, end: 19 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    // Distinct Shift-sprint running animations (dedicated forward-leaning run spritesheets)
    if (!scene.anims.exists('brent-run') && scene.textures.exists('brent_run')) {
      scene.anims.create({
        key: 'brent-run',
        frames: scene.anims.generateFrameNumbers('brent_run', { start: 0, end: 8 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-run-west') && scene.textures.exists('brent_run_west')) {
      scene.anims.create({
        key: 'brent-run-west',
        frames: scene.anims.generateFrameNumbers('brent_run_west', { start: 0, end: 8 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-run-down') && scene.textures.exists('brent_run_down')) {
      scene.anims.create({
        key: 'brent-run-down',
        frames: scene.anims.generateFrameNumbers('brent_run_down', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-run-up') && scene.textures.exists('brent_run_up')) {
      scene.anims.create({
        key: 'brent-run-up',
        frames: scene.anims.generateFrameNumbers('brent_run_up', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-run-east') && scene.textures.exists('brent_feathered_run_east')) {
      scene.anims.create({
        key: 'brent-feathered-run-east',
        frames: scene.anims.generateFrameNumbers('brent_feathered_run_east', { start: 0, end: 10 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-run-west') && scene.textures.exists('brent_feathered_run_west')) {
      scene.anims.create({
        key: 'brent-feathered-run-west',
        frames: scene.anims.generateFrameNumbers('brent_feathered_run_west', { start: 0, end: 10 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-run-south') && scene.textures.exists('brent_feathered_run_south')) {
      scene.anims.create({
        key: 'brent-feathered-run-south',
        frames: scene.anims.generateFrameNumbers('brent_feathered_run_south', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('brent-feathered-run-north') && scene.textures.exists('brent_feathered_run_north')) {
      scene.anims.create({
        key: 'brent-feathered-run-north',
        frames: scene.anims.generateFrameNumbers('brent_feathered_run_north', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-run') && scene.textures.exists('path_run')) {
      scene.anims.create({
        key: 'path-run',
        frames: scene.anims.generateFrameNumbers('path_run', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-run-west') && scene.textures.exists('path_run_west')) {
      scene.anims.create({
        key: 'path-run-west',
        frames: scene.anims.generateFrameNumbers('path_run_west', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-run-down') && scene.textures.exists('path_run_down')) {
      scene.anims.create({
        key: 'path-run-down',
        frames: scene.anims.generateFrameNumbers('path_run_down', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('path-run-up') && scene.textures.exists('path_run_up')) {
      scene.anims.create({
        key: 'path-run-up',
        frames: scene.anims.generateFrameNumbers('path_run_up', { start: 0, end: 9 }),
        frameRate: 14,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('sullivan-run') && scene.textures.exists('sullivan_run')) {
      if (!scene.anims.exists('sullivan-run') && scene.textures.exists('sullivan_run')) {
        scene.anims.create({
          key: 'sullivan-run',
        frames: scene.anims.generateFrameNumbers('sullivan_run', { start: 8, end: 18 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-run-down') && scene.textures.exists('sullivan_run_down')) {
      if (!scene.anims.exists('sullivan-run-down') && scene.textures.exists('sullivan_run_down')) {
        scene.anims.create({
          key: 'sullivan-run-down',
        frames: scene.anims.generateFrameNumbers('sullivan_run_down', { start: 8, end: 20 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-run-up') && scene.textures.exists('sullivan_run_up')) {
      if (!scene.anims.exists('sullivan-run-up') && scene.textures.exists('sullivan_run_up')) {
        scene.anims.create({
          key: 'sullivan-run-up',
        frames: scene.anims.generateFrameNumbers('sullivan_run_up', { start: 8, end: 19 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('reaver-float') && scene.textures.exists('reaver_boss_float')) {
      if (!scene.anims.exists('reaver-float') && scene.textures.exists('reaver_boss_float')) {
        scene.anims.create({
          key: 'reaver-float',
        frames: scene.anims.generateFrameNumbers('reaver_boss_float', { start: 2, end: 25 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('reaver-attack') && scene.textures.exists('reaver_boss_attack')) {
      if (!scene.anims.exists('reaver-attack') && scene.textures.exists('reaver_boss_attack')) {
        scene.anims.create({
          key: 'reaver-attack',
        frames: scene.anims.generateFrameNumbers('reaver_boss_attack', { start: 2, end: 23 }),
        frameRate: 14,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('crimson-ghoul-walk') && scene.textures.exists('crimson_ghoul_walk')) {
      if (!scene.anims.exists('crimson-ghoul-walk') && scene.textures.exists('crimson_ghoul_walk')) {
        scene.anims.create({
          key: 'crimson-ghoul-walk',
        frames: scene.anims.generateFrameNumbers('crimson_ghoul_walk', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('crimson-phantom-float') && scene.textures.exists('crimson_phantom_float')) {
      if (!scene.anims.exists('crimson-phantom-float') && scene.textures.exists('crimson_phantom_float')) {
        scene.anims.create({
          key: 'crimson-phantom-float',
        frames: scene.anims.generateFrameNumbers('crimson_phantom_float', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('crimson-wolf-walk') && scene.textures.exists('crimson_wolf_walk')) {
      if (!scene.anims.exists('crimson-wolf-walk') && scene.textures.exists('crimson_wolf_walk')) {
        scene.anims.create({
          key: 'crimson-wolf-walk',
        frames: scene.anims.generateFrameNumbers('crimson_wolf_walk', { start: 0, end: 27 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('dusk-harvester-walk') && scene.textures.exists('dusk_harvester_walk')) {
      if (!scene.anims.exists('dusk-harvester-walk') && scene.textures.exists('dusk_harvester_walk')) {
        scene.anims.create({
          key: 'dusk-harvester-walk',
        frames: scene.anims.generateFrameNumbers('dusk_harvester_walk', { start: 0, end: 26 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('dusk-stag-walk') && scene.textures.exists('dusk_stag_walk')) {
      if (!scene.anims.exists('dusk-stag-walk') && scene.textures.exists('dusk_stag_walk')) {
        scene.anims.create({
          key: 'dusk-stag-walk',
        frames: scene.anims.generateFrameNumbers('dusk_stag_walk', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('crimson-ghoul-attack') && scene.textures.exists('crimson_ghoul_attack')) {
      if (!scene.anims.exists('crimson-ghoul-attack') && scene.textures.exists('crimson_ghoul_attack')) {
        scene.anims.create({
          key: 'crimson-ghoul-attack',
        frames: scene.anims.generateFrameNumbers('crimson_ghoul_attack', { start: 0, end: 24 }),
        frameRate: 24,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('crimson-phantom-attack') && scene.textures.exists('crimson_phantom_attack')) {
      if (!scene.anims.exists('crimson-phantom-attack') && scene.textures.exists('crimson_phantom_attack')) {
        scene.anims.create({
          key: 'crimson-phantom-attack',
        frames: scene.anims.generateFrameNumbers('crimson_phantom_attack', { start: 0, end: 21 }),
        frameRate: 22,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('crimson-wolf-attack') && scene.textures.exists('crimson_wolf_attack')) {
      if (!scene.anims.exists('crimson-wolf-attack') && scene.textures.exists('crimson_wolf_attack')) {
        scene.anims.create({
          key: 'crimson-wolf-attack',
        frames: scene.anims.generateFrameNumbers('crimson_wolf_attack', { start: 0, end: 28 }),
        frameRate: 26,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('dusk-harvester-attack') && scene.textures.exists('dusk_harvester_attack')) {
      if (!scene.anims.exists('dusk-harvester-attack') && scene.textures.exists('dusk_harvester_attack')) {
        scene.anims.create({
          key: 'dusk-harvester-attack',
        frames: scene.anims.generateFrameNumbers('dusk_harvester_attack', { start: 0, end: 23 }),
        frameRate: 22,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('dusk-stag-attack') && scene.textures.exists('dusk_stag_attack')) {
      if (!scene.anims.exists('dusk-stag-attack') && scene.textures.exists('dusk_stag_attack')) {
        scene.anims.create({
          key: 'dusk-stag-attack',
        frames: scene.anims.generateFrameNumbers('dusk_stag_attack', { start: 0, end: 24 }),
        frameRate: 22,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('horse-rider-trot') && scene.textures.exists('horse_rider_trot')) {
      if (!scene.anims.exists('horse-rider-trot') && scene.textures.exists('horse_rider_trot')) {
        scene.anims.create({
          key: 'horse-rider-trot',
        frames: scene.anims.generateFrameNumbers('horse_rider_trot', { start: 0, end: 24 }),
        frameRate: 12,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('wild-bird-fly') && scene.textures.exists('wild_bird_fly')) {
      if (!scene.anims.exists('wild-bird-fly') && scene.textures.exists('wild_bird_fly')) {
        scene.anims.create({
          key: 'wild-bird-fly',
        frames: scene.anims.generateFrameNumbers('wild_bird_fly', { start: 0, end: 27 }),
        frameRate: 12,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('crag-boar-walk') && scene.textures.exists('enemy_crag_boar_walk')) {
      if (!scene.anims.exists('crag-boar-walk') && scene.textures.exists('enemy_crag_boar_walk')) {
        scene.anims.create({
          key: 'crag-boar-walk',
        frames: scene.anims.generateFrameNumbers('enemy_crag_boar_walk', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('storm-hawk-fly') && scene.textures.exists('enemy_storm_hawk_walk')) {
      if (!scene.anims.exists('storm-hawk-fly') && scene.textures.exists('enemy_storm_hawk_walk')) {
        scene.anims.create({
          key: 'storm-hawk-fly',
        frames: scene.anims.generateFrameNumbers('enemy_storm_hawk_walk', { start: 0, end: 27 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('mossback-bear-walk') && scene.textures.exists('enemy_mossback_bear_walk')) {
      if (!scene.anims.exists('mossback-bear-walk') && scene.textures.exists('enemy_mossback_bear_walk')) {
        scene.anims.create({
          key: 'mossback-bear-walk',
        frames: scene.anims.generateFrameNumbers('enemy_mossback_bear_walk', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('briar-treant-walk') && scene.textures.exists('enemy_briar_treant_walk')) {
      if (!scene.anims.exists('briar-treant-walk') && scene.textures.exists('enemy_briar_treant_walk')) {
        scene.anims.create({
          key: 'briar-treant-walk',
        frames: scene.anims.generateFrameNumbers('enemy_briar_treant_walk', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('stonehide-beast-walk') && scene.textures.exists('enemy_stonehide_beast_walk')) {
      if (!scene.anims.exists('stonehide-beast-walk') && scene.textures.exists('enemy_stonehide_beast_walk')) {
        scene.anims.create({
          key: 'stonehide-beast-walk',
        frames: scene.anims.generateFrameNumbers('enemy_stonehide_beast_walk', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('shellback-crab-walk') && scene.textures.exists('enemy_shellback_crab_walk')) {
      if (!scene.anims.exists('shellback-crab-walk') && scene.textures.exists('enemy_shellback_crab_walk')) {
        scene.anims.create({
          key: 'shellback-crab-walk',
        frames: scene.anims.generateFrameNumbers('enemy_shellback_crab_walk', { start: 0, end: 22 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('tide-stalker-walk') && scene.textures.exists('enemy_tide_stalker_walk')) {
      if (!scene.anims.exists('tide-stalker-walk') && scene.textures.exists('enemy_tide_stalker_walk')) {
        scene.anims.create({
          key: 'tide-stalker-walk',
        frames: scene.anims.generateFrameNumbers('enemy_tide_stalker_walk', { start: 0, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('kelp-lurker-walk') && scene.textures.exists('enemy_kelp_lurker_walk')) {
      if (!scene.anims.exists('kelp-lurker-walk') && scene.textures.exists('enemy_kelp_lurker_walk')) {
        scene.anims.create({
          key: 'kelp-lurker-walk',
        frames: scene.anims.generateFrameNumbers('enemy_kelp_lurker_walk', { start: 0, end: 24 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('reef-leviathan-walk') && scene.textures.exists('enemy_reef_leviathan_walk')) {
      if (!scene.anims.exists('reef-leviathan-walk') && scene.textures.exists('enemy_reef_leviathan_walk')) {
        scene.anims.create({
          key: 'reef-leviathan-walk',
        frames: scene.anims.generateFrameNumbers('enemy_reef_leviathan_walk', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    const dungeonEnemyAnims: Array<{
      key: string;
      tex: string;
      endFrame: number;
      fps: number;
      repeat: number;
    }> = [
      // Wreckshore Graveyard
      { key: 'wreck-barnacle-mariner-idle', tex: 'wreck_barnacle_mariner_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'wreck-barnacle-mariner-attack', tex: 'wreck_barnacle_mariner_attack', endFrame: 23, fps: 14, repeat: 0 },
      { key: 'wreck-bilge-wisp-idle', tex: 'wreck_bilge_wisp_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'wreck-bilge-wisp-attack', tex: 'wreck_bilge_wisp_attack', endFrame: 10, fps: 12, repeat: 0 },
      { key: 'wreck-dread-bosun-idle', tex: 'wreck_dread_bosun_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'wreck-dread-bosun-attack', tex: 'wreck_dread_bosun_attack', endFrame: 18, fps: 13, repeat: 0 },
      // Tideglass Grotto
      { key: 'grotto-glass-jelly-idle', tex: 'grotto_glass_jelly_idle', endFrame: 28, fps: 10, repeat: -1 },
      { key: 'grotto-glass-jelly-attack', tex: 'grotto_glass_jelly_attack', endFrame: 21, fps: 13, repeat: 0 },
      { key: 'grotto-coral-crawler-idle', tex: 'grotto_coral_crawler_idle', endFrame: 24, fps: 10, repeat: -1 },
      { key: 'grotto-coral-crawler-attack', tex: 'grotto_coral_crawler_attack', endFrame: 25, fps: 14, repeat: 0 },
      { key: 'grotto-tideglass-warden-idle', tex: 'grotto_tideglass_warden_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'grotto-tideglass-warden-attack', tex: 'grotto_tideglass_warden_attack', endFrame: 18, fps: 11, repeat: 0 },
      // Stormwatch Sea-Keep
      { key: 'beacon-gale-gull-idle', tex: 'beacon_gale_gull_idle', endFrame: 24, fps: 11, repeat: -1 },
      { key: 'beacon-gale-gull-attack', tex: 'beacon_gale_gull_attack', endFrame: 3, fps: 8, repeat: 0 },
      { key: 'beacon-salt-knight-idle', tex: 'beacon_salt_knight_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'beacon-salt-knight-attack', tex: 'beacon_salt_knight_attack', endFrame: 3, fps: 8, repeat: 0 },
      { key: 'beacon-storm-keeper-idle', tex: 'beacon_storm_keeper_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'beacon-storm-keeper-attack', tex: 'beacon_storm_keeper_attack', endFrame: 3, fps: 8, repeat: 0 },
      // The Sunken Cloister of Echoes
      { key: 'cloister-warden-idle', tex: 'cloister_warden_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'cloister-warden-attack', tex: 'cloister_warden_attack', endFrame: 13, fps: 11, repeat: 0 },
      { key: 'vigil-echoblade-idle', tex: 'vigil_echoblade_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'vigil-echoblade-attack', tex: 'vigil_echoblade_attack', endFrame: 23, fps: 13, repeat: 0 },
      { key: 'tapestry-wisp-idle', tex: 'tapestry_wisp_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'tapestry-wisp-attack', tex: 'tapestry_wisp_attack', endFrame: 23, fps: 13, repeat: 0 },
      { key: 'memory-wisp-idle', tex: 'memory_wisp_idle', endFrame: 25, fps: 10, repeat: -1 },
      { key: 'memory-wisp-attack', tex: 'memory_wisp_attack', endFrame: 13, fps: 12, repeat: 0 },
      { key: 'ser-hadrian-idle', tex: 'ser_hadrian_idle', endFrame: 25, fps: 10, repeat: -1 },
      { key: 'ser-hadrian-attack', tex: 'ser_hadrian_attack', endFrame: 15, fps: 12, repeat: 0 },
      { key: 'younger-gray-idle', tex: 'younger_gray_idle', endFrame: 14, fps: 10, repeat: -1 },
      { key: 'younger-gray-attack', tex: 'younger_gray_attack', endFrame: 16, fps: 14, repeat: 0 },
      { key: 'younger-nick-idle', tex: 'younger_nick_idle', endFrame: 9, fps: 10, repeat: -1 },
      { key: 'younger-nick-attack', tex: 'younger_nick_attack', endFrame: 15, fps: 14, repeat: 0 },
      { key: 'sister-linnet-idle', tex: 'sister_linnet_idle', endFrame: 25, fps: 10, repeat: -1 },
      { key: 'sister-linnet-attack', tex: 'sister_linnet_attack', endFrame: 25, fps: 12, repeat: 0 },
      { key: 'dream-skyscape-bg-loop', tex: 'dream_skyscape_battle_bg_sheet', endFrame: 15, fps: 7, repeat: -1, yoyo: true },
      { key: 'eclipsed-hadrian-idle', tex: 'eclipsed_ser_hadrin_idle', endFrame: 13, fps: 9, repeat: -1 },
      { key: 'eclipsed-hadrian-attack', tex: 'eclipsed_ser_hadrin_attack', endFrame: 17, fps: 14, repeat: 0 },
      { key: 'eclipsed-linnet-idle', tex: 'eclipsed_sister_linnet_idle', endFrame: 12, fps: 9, repeat: -1 },
      { key: 'eclipsed-linnet-attack', tex: 'eclipsed_sister_linnet_attack', endFrame: 17, fps: 14, repeat: 0 },
      { key: 'eclipsed-gray-idle', tex: 'eclipsed_gray_idle', endFrame: 12, fps: 9, repeat: -1 },
      { key: 'eclipsed-gray-attack', tex: 'eclipsed_gray_attack', endFrame: 17, fps: 14, repeat: 0 },
      { key: 'eclipsed-nick-idle', tex: 'eclipsed_nick_idle', endFrame: 11, fps: 9, repeat: -1 },
      { key: 'eclipsed-nick-attack', tex: 'eclipsed_nick_attack', endFrame: 17, fps: 14, repeat: 0 },
      { key: 'eclipsed-brent-idle', tex: 'eclipsed_brent_idle', endFrame: 9, fps: 5, repeat: -1 },
      { key: 'eclipsed-brent-attack', tex: 'eclipsed_brent_attack', endFrame: 17, fps: 15, repeat: 0 },
      { key: 'eclipsed-path-idle', tex: 'eclipsed_path_idle', endFrame: 16, fps: 9, repeat: -1 },
      { key: 'eclipsed-path-attack', tex: 'eclipsed_path_attack', endFrame: 18, fps: 15, repeat: 0 },
      { key: 'eclipsed-pemberton-idle', tex: 'eclipsed_pemberton_idle', endFrame: 12, fps: 9, repeat: -1 },
      { key: 'eclipsed-pemberton-attack', tex: 'eclipsed_pemberton_attack', endFrame: 17, fps: 15, repeat: 0 },
      { key: 'eclipsed-orion-idle', tex: 'eclipsed_orion_idle', endFrame: 15, fps: 9, repeat: -1 },
      { key: 'eclipsed-orion-attack', tex: 'eclipsed_orion_attack', endFrame: 17, fps: 15, repeat: 0 },
      { key: 'eclipsed-hawke-idle', tex: 'eclipsed_hawke_idle', endFrame: 15, fps: 9, repeat: -1 },
      { key: 'eclipsed-hawke-attack', tex: 'eclipsed_hawke_attack', endFrame: 17, fps: 15, repeat: 0 },
      { key: 'eclipsed-sullivan-idle', tex: 'eclipsed_sullivan_idle', endFrame: 14, fps: 9, repeat: -1 },
      { key: 'eclipsed-sullivan-attack', tex: 'eclipsed_sullivan_attack', endFrame: 17, fps: 15, repeat: 0 },
      { key: 'starwell-sentinel-attack', tex: 'starwell_sentinel_attack', endFrame: 20, fps: 14, repeat: 0 },
      { key: 'starwell-acolyte-attack', tex: 'starwell_acolyte_attack', endFrame: 19, fps: 14, repeat: 0 },
      { key: 'starwell-wraith-attack', tex: 'starwell_wraith_attack', endFrame: 22, fps: 15, repeat: 0 },
      { key: 'starwell-abomination-idle', tex: 'starwell_abomination_idle', endFrame: 11, fps: 9, repeat: -1 },
      { key: 'starwell-abomination-attack', tex: 'starwell_abomination_attack', endFrame: 11, fps: 12, repeat: 0 },
      { key: 'acolyte-red-idle', tex: 'acolyte_red_idle_sheet', endFrame: 11, fps: 9, repeat: -1 },
      { key: 'acolyte-red-attack', tex: 'acolyte_red_attack_sheet', endFrame: 11, fps: 14, repeat: 0 },
      { key: 'transformed-gray-weakening-battle-idle', tex: 'transformed_gray_weakening_battle_idle', endFrame: 11, fps: 9, repeat: -1 },
      { key: 'transformed-gray-party-battle-idle', tex: 'transformed_gray_party_battle_idle', endFrame: 11, fps: 9, repeat: -1 },
      // Sagehollow Cavern (L Story)
      { key: 'cavern-crystal-beetle-idle', tex: 'cavern_crystal_beetle_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'cavern-crystal-beetle-attack', tex: 'cavern_crystal_beetle_attack', endFrame: 23, fps: 14, repeat: 0 },
      { key: 'cavern-myconid-idle', tex: 'cavern_myconid_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'cavern-myconid-attack', tex: 'cavern_myconid_attack', endFrame: 27, fps: 14, repeat: 0 },
      { key: 'cavern-quartz-golem-idle', tex: 'cavern_quartz_golem_idle', endFrame: 27, fps: 9, repeat: -1 },
      { key: 'cavern-quartz-golem-attack', tex: 'cavern_quartz_golem_attack', endFrame: 26, fps: 13, repeat: 0 },
      // Briarwood Overgrown Hollow (L Story)
      { key: 'hollow-thorn-hound-idle', tex: 'hollow_thorn_hound_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'hollow-thorn-hound-attack', tex: 'hollow_thorn_hound_attack', endFrame: 26, fps: 14, repeat: 0 },
      { key: 'hollow-moss-sprite-idle', tex: 'hollow_moss_sprite_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'hollow-moss-sprite-attack', tex: 'hollow_moss_sprite_attack', endFrame: 16, fps: 13, repeat: 0 },
      { key: 'hollow-heartwood-stag-idle', tex: 'hollow_heartwood_stag_idle', endFrame: 27, fps: 10, repeat: -1 },
      { key: 'hollow-heartwood-stag-attack', tex: 'hollow_heartwood_stag_attack', endFrame: 22, fps: 13, repeat: 0 },
      // Mossveil Sunken Ruin (L Story)
      { key: 'ruin-tide-shade-idle', tex: 'ruin_tide_shade_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'ruin-tide-shade-attack', tex: 'ruin_tide_shade_attack', endFrame: 19, fps: 13, repeat: 0 },
      { key: 'ruin-gargoyle-idle', tex: 'ruin_gargoyle_idle', endFrame: 26, fps: 10, repeat: -1 },
      { key: 'ruin-gargoyle-attack', tex: 'ruin_gargoyle_attack', endFrame: 14, fps: 12, repeat: 0 },
      { key: 'ruin-null-knight-idle', tex: 'ruin_null_knight_idle', endFrame: 25, fps: 10, repeat: -1 },
      { key: 'ruin-null-knight-attack', tex: 'ruin_null_knight_attack', endFrame: 18, fps: 13, repeat: 0 },
    ];
    for (const a of dungeonEnemyAnims) {
      if (!scene.anims.exists(a.key) && scene.textures.exists(a.tex)) {
        scene.anims.create({
          key: a.key,
          frames: scene.anims.generateFrameNumbers(a.tex, { start: 0, end: a.endFrame }),
          frameRate: a.fps,
          repeat: a.repeat,
          yoyo: Boolean((a as { yoyo?: boolean }).yoyo),
        });
      }
    }
    if (!scene.anims.exists('nick-scythe-melee') && scene.textures.exists('nick_scythe_melee')) {
      if (!scene.anims.exists('nick-scythe-melee') && scene.textures.exists('nick_scythe_melee')) {
        scene.anims.create({
          key: 'nick-scythe-melee',
        frames: scene.anims.generateFrameNumbers('nick_scythe_melee', { start: 0, end: 20 }),
        frameRate: 16,
        repeat: 0,
      });
      }
    }
    if (!scene.anims.exists('nick-scythe-magic') && scene.textures.exists('nick_scythe_magic')) {
      scene.anims.create({
        key: 'nick-scythe-magic',
        frames: scene.anims.generateFrameNumbers('nick_scythe_magic', { start: 0, end: 11 }),
        frameRate: 14,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('nick-victory') && scene.textures.exists('nick_victory')) {
      scene.anims.create({
        key: 'nick-victory',
        frames: scene.anims.generateFrameNumbers('nick_victory', { start: 0, end: 11 }),
        frameRate: 12,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('collie-run') && scene.textures.exists('collie_run')) {
      if (!scene.anims.exists('collie-run') && scene.textures.exists('collie_run')) {
        scene.anims.create({
          key: 'collie-run',
        frames: scene.anims.generateFrameNumbers('collie_run', { start: 0, end: 26 }),
        frameRate: 12,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sheep-walk') && scene.textures.exists('sheep_walk')) {
      if (!scene.anims.exists('sheep-walk') && scene.textures.exists('sheep_walk')) {
        scene.anims.create({
          key: 'sheep-walk',
        frames: scene.anims.generateFrameNumbers('sheep_walk', { start: 0, end: 26 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('shepherd-walk') && scene.textures.exists('shepherd_walk')) {
      if (!scene.anims.exists('shepherd-walk') && scene.textures.exists('shepherd_walk')) {
        scene.anims.create({
          key: 'shepherd-walk',
        frames: scene.anims.generateFrameNumbers('shepherd_walk', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('herbalist-walk') && scene.textures.exists('herbalist_walk')) {
      if (!scene.anims.exists('herbalist-walk') && scene.textures.exists('herbalist_walk')) {
        scene.anims.create({
          key: 'herbalist-walk',
        frames: scene.anims.generateFrameNumbers('herbalist_walk', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('traveler-run') && scene.textures.exists('traveler_run')) {
      if (!scene.anims.exists('traveler-run') && scene.textures.exists('traveler_run')) {
        scene.anims.create({
          key: 'traveler-run',
        frames: scene.anims.generateFrameNumbers('traveler_run', { start: 0, end: 26 }),
        frameRate: 14,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('farmer-walk') && scene.textures.exists('farmer_walk')) {
      if (!scene.anims.exists('farmer-walk') && scene.textures.exists('farmer_walk')) {
        scene.anims.create({
          key: 'farmer-walk',
        frames: scene.anims.generateFrameNumbers('farmer_walk', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('village-kid-boy-walk') && scene.textures.exists('village_kid_boy_walk')) {
      if (!scene.anims.exists('village-kid-boy-walk') && scene.textures.exists('village_kid_boy_walk')) {
        scene.anims.create({
          key: 'village-kid-boy-walk',
        frames: scene.anims.generateFrameNumbers('village_kid_boy_walk', { start: 0, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('path-embarrassed') && scene.textures.exists('path_embarrassed_anim')) {
      if (!scene.anims.exists('path-embarrassed') && scene.textures.exists('path_embarrassed_anim')) {
        scene.anims.create({
          key: 'path-embarrassed',
        frames: scene.anims.generateFrameNumbers('path_embarrassed_anim', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-headshake') && scene.textures.exists('sullivan_headshake_anim')) {
      if (!scene.anims.exists('sullivan-headshake') && scene.textures.exists('sullivan_headshake_anim')) {
        scene.anims.create({
          key: 'sullivan-headshake',
        frames: scene.anims.generateFrameNumbers('sullivan_headshake_anim', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-veiled-walk') && scene.textures.exists('sullivan_veiled_walk')) {
      if (!scene.anims.exists('sullivan-veiled-walk') && scene.textures.exists('sullivan_veiled_walk')) {
        scene.anims.create({
          key: 'sullivan-veiled-walk',
        frames: scene.anims.generateFrameNumbers('sullivan_veiled_walk', { start: 0, end: 25 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-veiled-walk-down') && scene.textures.exists('sullivan_veiled_walk_down')) {
      if (!scene.anims.exists('sullivan-veiled-walk-down') && scene.textures.exists('sullivan_veiled_walk_down')) {
        scene.anims.create({
          key: 'sullivan-veiled-walk-down',
        frames: scene.anims.generateFrameNumbers('sullivan_veiled_walk_down', { start: 0, end: 27 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-veiled-walk-up') && scene.textures.exists('sullivan_veiled_walk_up')) {
      if (!scene.anims.exists('sullivan-veiled-walk-up') && scene.textures.exists('sullivan_veiled_walk_up')) {
        scene.anims.create({
          key: 'sullivan-veiled-walk-up',
        frames: scene.anims.generateFrameNumbers('sullivan_veiled_walk_up', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('companion3-empowered-run') && scene.textures.exists('companion3_empowered_run')) {
      if (!scene.anims.exists('companion3-empowered-run') && scene.textures.exists('companion3_empowered_run')) {
        scene.anims.create({
          key: 'companion3-empowered-run',
        frames: scene.anims.generateFrameNumbers('companion3_empowered_run', { start: 8, end: 21 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('companion3-empowered-run-down') && scene.textures.exists('companion3_empowered_run_down')) {
      if (!scene.anims.exists('companion3-empowered-run-down') && scene.textures.exists('companion3_empowered_run_down')) {
        scene.anims.create({
          key: 'companion3-empowered-run-down',
        frames: scene.anims.generateFrameNumbers('companion3_empowered_run_down', { start: 8, end: 21 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('companion3-empowered-run-up') && scene.textures.exists('companion3_empowered_run_up')) {
      if (!scene.anims.exists('companion3-empowered-run-up') && scene.textures.exists('companion3_empowered_run_up')) {
        scene.anims.create({
          key: 'companion3-empowered-run-up',
        frames: scene.anims.generateFrameNumbers('companion3_empowered_run_up', { start: 8, end: 21 }),
        frameRate: 16,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('sullivan-veiled-attack') && scene.textures.exists('sullivan_veiled_attack')) {
      scene.anims.create({
        key: 'sullivan-veiled-attack',
        frames: scene.anims.generateFrameNumbers('sullivan_veiled_attack', { start: 0, end: 11 }),
        frameRate: 16,
        repeat: 0,
      });
    }
    if (!scene.anims.exists('village-kid-girl-walk') && scene.textures.exists('village_kid_girl_walk')) {
      if (!scene.anims.exists('village-kid-girl-walk') && scene.textures.exists('village_kid_girl_walk')) {
        scene.anims.create({
          key: 'village-kid-girl-walk',
        frames: scene.anims.generateFrameNumbers('village_kid_girl_walk', { start: 0, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('laundry-lady-walk') && scene.textures.exists('laundry_lady_walk')) {
      if (!scene.anims.exists('laundry-lady-walk') && scene.textures.exists('laundry_lady_walk')) {
        scene.anims.create({
          key: 'laundry-lady-walk',
        frames: scene.anims.generateFrameNumbers('laundry_lady_walk', { start: 0, end: 25 }),
        frameRate: 9,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('mansion-butler-walk') && scene.textures.exists('npc_mansion_butler_walk')) {
      if (!scene.anims.exists('mansion-butler-walk') && scene.textures.exists('npc_mansion_butler_walk')) {
        scene.anims.create({
          key: 'mansion-butler-walk',
        frames: scene.anims.generateFrameNumbers('npc_mansion_butler_walk', { start: 8, end: 23 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('vivienne-locke-walk') && scene.textures.exists('npc_vivienne_locke_walk')) {
      if (!scene.anims.exists('vivienne-locke-walk') && scene.textures.exists('npc_vivienne_locke_walk')) {
        scene.anims.create({
          key: 'vivienne-locke-walk',
        frames: scene.anims.generateFrameNumbers('npc_vivienne_locke_walk', { start: 0, end: 28 }),
        frameRate: 24,
        repeat: -1,
      });
      }
    }

    // Wild horse animations (walk, run, rear for each coat + directional front/back trot)
    const horseAnims: Array<{ key: string; sheet: string; start?: number; end: number; fps: number; repeat: number }> = [
      { key: 'wild-horse-chestnut-walk', sheet: 'wild_horse_chestnut_walk', end: 26, fps: 10, repeat: -1 },
      { key: 'wild-horse-chestnut-run', sheet: 'wild_horse_chestnut_run', end: 26, fps: 13, repeat: -1 },
      { key: 'wild-horse-chestnut-jump', sheet: 'wild_horse_chestnut_jump', end: 26, fps: 28, repeat: 0 },
      { key: 'wild-horse-chestnut-rear', sheet: 'wild_horse_chestnut_rear', end: 27, fps: 11, repeat: 0 },
      { key: 'wild-horse-palomino-jump', sheet: 'wild_horse_palomino_jump', end: 22, fps: 26, repeat: 0 },
      { key: 'wild-horse-dapple-walk', sheet: 'wild_horse_dapple_walk', end: 25, fps: 10, repeat: -1 },
      { key: 'wild-horse-dapple-run', sheet: 'wild_horse_dapple_run', end: 26, fps: 13, repeat: -1 },
      { key: 'wild-horse-dapple-rear', sheet: 'wild_horse_dapple_rear', end: 26, fps: 11, repeat: 0 },
      { key: 'wild-horse-black-walk', sheet: 'wild_horse_black_walk', end: 27, fps: 10, repeat: -1 },
      { key: 'wild-horse-black-run', sheet: 'wild_horse_black_run', start: 2, end: 25, fps: 13, repeat: -1 },
      { key: 'wild-horse-black-rear', sheet: 'wild_horse_black_rear', end: 26, fps: 11, repeat: 0 },
      { key: 'wild-horse-palomino-walk', sheet: 'wild_horse_palomino_walk', end: 26, fps: 10, repeat: -1 },
      { key: 'wild-horse-palomino-run', sheet: 'wild_horse_palomino_run', end: 26, fps: 13, repeat: -1 },
      { key: 'wild-horse-palomino-rear', sheet: 'wild_horse_palomino_rear', end: 26, fps: 11, repeat: 0 },
      { key: 'wild-horse-front-walk', sheet: 'wild_horse_front_walk', end: 26, fps: 11, repeat: -1 },
      { key: 'wild-horse-back-walk', sheet: 'wild_horse_back_walk', end: 21, fps: 11, repeat: -1 },
      // House Llew tacked mounts (Sovereign, Ironwood stocky draft warhorse, Cinder) — seamless single-stride loop ranges
      { key: 'sovereign-steed-walk', sheet: 'sovereign_tack_steed_walk', start: 2, end: 23, fps: 10, repeat: -1 },
      { key: 'sovereign-steed-run', sheet: 'sovereign_tack_steed_run', start: 13, end: 21, fps: 12, repeat: -1 },
      { key: 'sovereign-steed-rear', sheet: 'sovereign_tack_steed_rear', start: 1, end: 25, fps: 10, repeat: 0 },
      { key: 'sovereign-steed-front-walk', sheet: 'sovereign_tack_steed_front_walk', start: 3, end: 15, fps: 10, repeat: -1 },
      { key: 'sovereign-steed-front-run', sheet: 'sovereign_tack_steed_front_walk', start: 3, end: 15, fps: 13, repeat: -1 },
      { key: 'sovereign-steed-back-walk', sheet: 'sovereign_tack_steed_back_walk', start: 11, end: 21, fps: 10, repeat: -1 },
      { key: 'sovereign-steed-back-run', sheet: 'sovereign_tack_steed_back_walk', start: 11, end: 21, fps: 13, repeat: -1 },
      { key: 'ironwood-draft-walk', sheet: 'ironwood_draft_warhorse_run', start: 2, end: 7, fps: 9, repeat: -1 },
      { key: 'ironwood-draft-run', sheet: 'ironwood_draft_warhorse_run', start: 14, end: 21, fps: 12, repeat: -1 },
      { key: 'ironwood-draft-rear', sheet: 'ironwood_draft_warhorse_rear', start: 1, end: 27, fps: 10, repeat: 0 },
      { key: 'ironwood-draft-front-walk', sheet: 'ironwood_draft_warhorse_front_walk', start: 2, end: 25, fps: 9, repeat: -1 },
      { key: 'ironwood-draft-front-run', sheet: 'ironwood_draft_warhorse_front_walk', start: 4, end: 25, fps: 14, repeat: -1 },
      { key: 'ironwood-draft-back-walk', sheet: 'ironwood_draft_warhorse_back_walk', start: 2, end: 24, fps: 9, repeat: -1 },
      { key: 'ironwood-draft-back-run', sheet: 'ironwood_draft_warhorse_back_walk', start: 4, end: 24, fps: 14, repeat: -1 },
      { key: 'cinder-courser-walk', sheet: 'cinder_tack_courser_walk', start: 4, end: 23, fps: 11, repeat: -1 },
      { key: 'cinder-courser-run', sheet: 'cinder_tack_courser_run', start: 8, end: 15, fps: 12, repeat: -1 },
      { key: 'cinder-courser-rear', sheet: 'cinder_tack_courser_rear', start: 1, end: 27, fps: 10, repeat: 0 },
      { key: 'cinder-courser-front-walk', sheet: 'cinder_tack_courser_front_walk', start: 6, end: 17, fps: 10, repeat: -1 },
      { key: 'cinder-courser-front-run', sheet: 'cinder_tack_courser_front_walk', start: 6, end: 17, fps: 13, repeat: -1 },
      { key: 'cinder-courser-back-walk', sheet: 'cinder_tack_courser_back_walk', start: 12, end: 21, fps: 10, repeat: -1 },
      { key: 'cinder-courser-back-run', sheet: 'cinder_tack_courser_back_walk', start: 12, end: 21, fps: 13, repeat: -1 },
      // Barley specialized riding animations (all directions, walk & run)
      { key: 'barley-riding-walk-side', sheet: 'barley_riding_walk_side', end: 26, fps: 10, repeat: -1 },
      { key: 'barley-riding-run-side', sheet: 'barley_riding_run_side', end: 26, fps: 13, repeat: -1 },
      { key: 'barley-riding-walk-front', sheet: 'barley_riding_walk_front', end: 25, fps: 10, repeat: -1 },
      { key: 'barley-riding-run-front', sheet: 'barley_riding_run_front', end: 26, fps: 13, repeat: -1 },
      { key: 'barley-riding-walk-back', sheet: 'barley_riding_walk_back', end: 26, fps: 10, repeat: -1 },
      { key: 'barley-riding-run-back', sheet: 'barley_riding_run_back', end: 25, fps: 13, repeat: -1 },
      { key: 'barley-standalone-walk-side', sheet: 'barley_standalone_walk_side', end: 25, fps: 10, repeat: -1 },
      { key: 'barley-standalone-run-side', sheet: 'barley_standalone_run_side', end: 27, fps: 13, repeat: -1 },
      // Nick sitting-riding & all-direction walk/run animations
      { key: 'nick-mounted-ride-side', sheet: 'nick_mounted_ride_side', end: 26, fps: 11, repeat: -1 },
      { key: 'nick-walk-side', sheet: 'nick_walk_side', start: 2, end: 21, fps: 10, repeat: -1 },
      { key: 'nick-run-side', sheet: 'nick_run_side', start: 7, end: 16, fps: 12, repeat: -1 },
      { key: 'nick-walk-front', sheet: 'nick_walk_front', start: 4, end: 21, fps: 10, repeat: -1 },
      { key: 'nick-run-front', sheet: 'nick_run_front', start: 8, end: 18, fps: 12, repeat: -1 },
      { key: 'nick-walk-back', sheet: 'nick_walk_back', start: 4, end: 22, fps: 10, repeat: -1 },
      { key: 'nick-run-back', sheet: 'nick_run_back', start: 7, end: 16, fps: 12, repeat: -1 },
      // South Road traveling scout directional walks & fleeing traveler run
      { key: 'south-scout-walk-front', sheet: 'south_scout_walk_front', end: 24, fps: 10, repeat: -1 },
      { key: 'south-scout-walk-side', sheet: 'south_scout_walk_side', end: 27, fps: 10, repeat: -1 },
      { key: 'south-scout-walk-back', sheet: 'south_scout_walk_back', end: 28, fps: 10, repeat: -1 },
      { key: 'south-scout-run-side', sheet: 'south_scout_run_side', end: 26, fps: 14, repeat: -1 },
      { key: 'female-scout-walk-front', sheet: 'female_scout_walk_front', end: 27, fps: 10, repeat: -1 },
      { key: 'female-scout-walk-back', sheet: 'female_scout_walk_back', end: 26, fps: 10, repeat: -1 },
    ];
    for (const ha of horseAnims) {
      if (!scene.anims.exists(ha.key) && scene.textures.exists(ha.sheet)) {
        const startFrame = (ha as { start?: number }).start ?? 0;
        scene.anims.create({
          key: ha.key,
          frames: scene.anims.generateFrameNumbers(ha.sheet, { start: startFrame, end: ha.end }),
          frameRate: ha.fps,
          repeat: ha.repeat,
        });
      }
    }

    if (!scene.anims.exists('library-birdcage-hop') && scene.textures.exists('props_library_birdcage_anim')) {
      if (!scene.anims.exists('library-birdcage-hop') && scene.textures.exists('props_library_birdcage_anim')) {
        scene.anims.create({
          key: 'library-birdcage-hop',
        frames: scene.anims.generateFrameNumbers('props_library_birdcage_anim', { start: 0, end: 19 }),
        frameRate: 8,
        repeat: -1,
      });
      }
    }

    if (!scene.anims.exists('pack-mule-graze') && scene.textures.exists('props_pack_mule_graze')) {
      if (!scene.anims.exists('pack-mule-graze') && scene.textures.exists('props_pack_mule_graze')) {
        scene.anims.create({
          key: 'pack-mule-graze',
        frames: scene.anims.generateFrameNumbers('props_pack_mule_graze', { start: 0, end: 24 }),
        frameRate: 8,
        repeat: -1,
      });
      }
    }

    if (!scene.anims.exists('sister-mounted-ride') && scene.textures.exists('sister_mounted_ride')) {
      if (!scene.anims.exists('sister-mounted-ride') && scene.textures.exists('sister_mounted_ride')) {
        scene.anims.create({
          key: 'sister-mounted-ride',
        frames: scene.anims.generateFrameNumbers('sister_mounted_ride', { start: 0, end: 25 }),
        frameRate: 12,
        repeat: -1,
      });
      }
    }

    if (!scene.anims.exists('noble-carriage-move') && scene.textures.exists('props_noble_carriage_move')) {
      if (!scene.anims.exists('noble-carriage-move') && scene.textures.exists('props_noble_carriage_move')) {
        scene.anims.create({
          key: 'noble-carriage-move',
        frames: scene.anims.generateFrameNumbers('props_noble_carriage_move', { start: 0, end: 25 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('noble-carriage-diag-move') && scene.textures.exists('props_noble_carriage_diag_move')) {
      if (!scene.anims.exists('noble-carriage-diag-move') && scene.textures.exists('props_noble_carriage_diag_move')) {
        scene.anims.create({
          key: 'noble-carriage-diag-move',
        frames: scene.anims.generateFrameNumbers('props_noble_carriage_diag_move', { start: 0, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('noble-carriage-front-move') && scene.textures.exists('props_noble_carriage_front_move')) {
      if (!scene.anims.exists('noble-carriage-front-move') && scene.textures.exists('props_noble_carriage_front_move')) {
        scene.anims.create({
          key: 'noble-carriage-front-move',
        frames: scene.anims.generateFrameNumbers('props_noble_carriage_front_move', { start: 0, end: 23 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }

    if (!scene.anims.exists('npc-finch-walk') && scene.textures.exists('npc_finch_walk')) {
      if (!scene.anims.exists('npc-finch-walk') && scene.textures.exists('npc_finch_walk')) {
        scene.anims.create({
          key: 'npc-finch-walk',
        frames: scene.anims.generateFrameNumbers('npc_finch_walk', { start: 0, end: 26 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-crimson-door-bang') && scene.textures.exists('pemberton_crimson_door_bang')) {
      if (!scene.anims.exists('pemberton-crimson-door-bang') && scene.textures.exists('pemberton_crimson_door_bang')) {
        scene.anims.create({
          key: 'pemberton-crimson-door-bang',
        frames: scene.anims.generateFrameNumbers('pemberton_crimson_door_bang', { start: 0, end: 24 }),
        frameRate: 11,
        repeat: -1,
      });
      }
    }
    if (!scene.anims.exists('pemberton-crimson-stumble') && scene.textures.exists('pemberton_crimson_stumble')) {
      if (!scene.anims.exists('pemberton-crimson-stumble') && scene.textures.exists('pemberton_crimson_stumble')) {
        scene.anims.create({
          key: 'pemberton-crimson-stumble',
        frames: scene.anims.generateFrameNumbers('pemberton_crimson_stumble', { start: 4, end: 23 }),
        frameRate: 10,
        repeat: -1,
      });
      }
    }
    const pembertonCrimsonBattleAnims: Array<{ key: string; sheet: string; end: number; frameRate: number; repeat: number }> = [
      { key: 'pemberton-crimson-battle-idle', sheet: 'pemberton_crimson_battle_idle', end: 11, frameRate: 7, repeat: -1 },
      { key: 'pemberton-crimson-attack', sheet: 'pemberton_crimson_attack', end: 11, frameRate: 24, repeat: 0 },
      { key: 'pemberton-crimson-rally', sheet: 'pemberton_crimson_rally', end: 11, frameRate: 18, repeat: 0 },
      { key: 'pemberton-crimson-hurt', sheet: 'pemberton_crimson_hurt', end: 24, frameRate: 14, repeat: 0 },
      { key: 'pemberton-crimson-victory', sheet: 'pemberton_crimson_victory', end: 11, frameRate: 12, repeat: 0 },
    ];
    for (const anim of pembertonCrimsonBattleAnims) {
      if (!scene.anims.exists(anim.key) && scene.textures.exists(anim.sheet)) {
        scene.anims.create({
          key: anim.key,
          frames: scene.anims.generateFrameNumbers(anim.sheet, { start: 0, end: anim.end }),
          frameRate: anim.frameRate,
          repeat: anim.repeat,
        });
      }
    }
    const ladyLlewBattleAnims: Array<{ key: string; sheet: string; end: number; frameRate: number; repeat: number }> = [
      { key: 'lady-llew-battle-idle', sheet: 'lady_llew_battle_idle', end: 11, frameRate: 7, repeat: -1 },
      { key: 'lady-llew-battle-attack', sheet: 'lady_llew_battle_attack', end: 11, frameRate: 14, repeat: 0 },
      { key: 'lady-llew-battle-victory', sheet: 'lady_llew_battle_victory', end: 11, frameRate: 12, repeat: 0 },
    ];
    for (const anim of ladyLlewBattleAnims) {
      if (!scene.anims.exists(anim.key) && scene.textures.exists(anim.sheet)) {
        scene.anims.create({
          key: anim.key,
          frames: scene.anims.generateFrameNumbers(anim.sheet, { start: 0, end: anim.end }),
          frameRate: anim.frameRate,
          repeat: anim.repeat,
        });
      }
    }

    // Silky-smooth 10-FPS directional video walk loops for Saltport Harbor townsfolk & pirates
    const smoothPirateAnims: Array<{ animKey: string; texKey: string; start: number; end: number; fps?: number; yoyo?: boolean }> = [
      { animKey: 'harbor_townsfolk_sailor_sheet_down', texKey: 'harbor_emrys_walk_down', start: 7, end: 22 },
      { animKey: 'harbor_townsfolk_sailor_sheet_side', texKey: 'harbor_emrys_walk_side', start: 8, end: 25 },
      { animKey: 'harbor_townsfolk_sailor_sheet_up', texKey: 'harbor_emrys_walk_up', start: 5, end: 19 },
      { animKey: 'harbor_townsfolk_woman_sheet_down', texKey: 'harbor_mair_walk_down', start: 6, end: 18 },
      { animKey: 'harbor_townsfolk_woman_sheet_side', texKey: 'harbor_mair_walk_side', start: 3, end: 18 },
      { animKey: 'harbor_townsfolk_woman_sheet_up', texKey: 'harbor_mair_walk_up', start: 6, end: 20 },
      { animKey: 'npc_pirate_ned_sheet_down', texKey: 'harbor_ned_walk_down', start: 3, end: 19 },
      { animKey: 'npc_pirate_ned_sheet_side', texKey: 'harbor_ned_walk_side', start: 9, end: 16 },
      { animKey: 'npc_pirate_ned_sheet_up', texKey: 'harbor_ned_walk_up', start: 6, end: 20 },
      { animKey: 'npc_pirate_mags_sheet_down', texKey: 'harbor_mags_walk_down', start: 11, end: 22 },
      { animKey: 'npc_pirate_mags_sheet_side', texKey: 'harbor_mags_walk_side', start: 10, end: 18 },
      { animKey: 'npc_pirate_mags_sheet_up', texKey: 'harbor_mags_walk_up', start: 9, end: 22 },
      { animKey: 'pirate-garrick-idle-hd', texKey: 'npc_pirate_garrick_idle_hd', start: 16, end: 23, fps: 7, yoyo: true },
      { animKey: 'harbor_pirate_mate_sheet_down', texKey: 'harbor_redmae_walk_down', start: 2, end: 22 },
      { animKey: 'harbor_pirate_mate_sheet_side', texKey: 'harbor_redmae_walk_side', start: 2, end: 22 },
      { animKey: 'harbor_pirate_mate_sheet_up', texKey: 'harbor_redmae_walk_up', start: 2, end: 22 },
      { animKey: 'harbor_pirate_captain_sheet_down', texKey: 'harbor_brinebeard_walk_down', start: 7, end: 21 },
      { animKey: 'harbor_pirate_captain_sheet_side', texKey: 'harbor_brinebeard_walk_side', start: 1, end: 16 },
      { animKey: 'harbor_pirate_captain_sheet_up', texKey: 'harbor_brinebeard_walk_up', start: 5, end: 19 },
      { animKey: 'harbor_carys_sheet_down', texKey: 'harbor_carys_walk_down', start: 1, end: 25 },
      { animKey: 'harbor_carys_sheet_side', texKey: 'harbor_carys_walk_side', start: 3, end: 24 },
      { animKey: 'harbor_carys_sheet_up', texKey: 'harbor_carys_walk_up', start: 5, end: 20 },
      { animKey: 'gray-walk-left', texKey: 'npc_gray_walk_left', start: 2, end: 22 },
      { animKey: 'lady-llew-walk', texKey: 'npc_lady_llew_walk', start: 2, end: 24, fps: 10 },
      { animKey: 'lady-llew-walk-down', texKey: 'lady_llew_walk_down', start: 2, end: 24, fps: 10 },
      { animKey: 'lady-llew-walk-up', texKey: 'lady_llew_walk_up', start: 2, end: 26, fps: 10 },
      { animKey: 'lady-llew-run', texKey: 'lady_llew_run', start: 8, end: 22, fps: 13 },
      { animKey: 'lady-llew-run-down', texKey: 'lady_llew_run_down', start: 2, end: 25, fps: 13 },
      { animKey: 'lady-llew-run-up', texKey: 'lady_llew_run_up', start: 2, end: 23, fps: 13 },
    ];
    for (const cfg of smoothPirateAnims) {
      if (scene.textures.exists(cfg.texKey) && !scene.anims.exists(cfg.animKey)) {
        scene.anims.create({
          key: cfg.animKey,
          frames: scene.anims.generateFrameNumbers(cfg.texKey, { start: cfg.start, end: cfg.end }),
          frameRate: cfg.fps ?? 10,
          repeat: -1,
          yoyo: Boolean(cfg.yoyo),
        });
      }
    }

    // Courier Davin & Saltport L-Story Pirate NPC 4x2 fallback animations (128x128 frames)
    const registerNpc4x2 = (texKey: string, idleAnim: string, secondAnim: string, idleFps = 5, secondFps = 7) => {
      if (!scene.textures.exists(texKey)) return;
      if (!scene.anims.exists(idleAnim)) {
        scene.anims.create({
          key: idleAnim,
          frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end: 3 }),
          frameRate: idleFps,
          repeat: -1,
        });
      }
      if (!scene.anims.exists(secondAnim)) {
        scene.anims.create({
          key: secondAnim,
          frames: scene.anims.generateFrameNumbers(texKey, { start: 4, end: 7 }),
          frameRate: secondFps,
          repeat: -1,
        });
      }
    };
    registerNpc4x2('npc_courier_callum_sheet', 'courier-callum-idle', 'courier-callum-walk', 4, 6);
    registerNpc4x2('npc_pirate_garrick_sheet', 'pirate-garrick-idle', 'pirate-garrick-taunt', 5, 7);
    registerNpc4x2('npc_pirate_ned_sheet', 'pirate-ned-idle', 'pirate-ned-walk', 5, 7);
    registerNpc4x2('npc_pirate_mags_sheet', 'pirate-mags-idle', 'pirate-mags-walk', 5, 7);
    for (const sheetKey of ['npc_pirate_ned_sheet', 'npc_pirate_mags_sheet']) {
      if (!scene.textures.exists(sheetKey)) continue;
      for (const dir of ['side', 'down', 'up']) {
        const animKey = `${sheetKey}_${dir}`;
        if (!scene.anims.exists(animKey)) {
          scene.anims.create({
            key: animKey,
            frames: scene.anims.generateFrameNumbers(sheetKey, { start: 4, end: 7 }),
            frameRate: 7,
            repeat: -1,
          });
        }
      }
    }

    // Orion Solo Tavern Brawl 4x4 animations (256x256 frames)
    const regBrawlAnim = (texKey: string, animKey: string, start: number, end: number, frameRate: number, repeat: number) => {
      if (scene.textures.exists(texKey) && !scene.anims.exists(animKey)) {
        scene.anims.create({
          key: animKey,
          frames: scene.anims.generateFrameNumbers(texKey, { start, end }),
          frameRate,
          repeat,
        });
      }
    };
    regBrawlAnim('brawl_orion_walk', 'brawl-orion-walk', 6, 18, 12, -1);
    regBrawlAnim('brawl_orion_sheet', 'brawl-orion-punch', 4, 7, 14, 0);
    regBrawlAnim('brawl_orion_sheet', 'brawl-orion-kick', 8, 11, 12, 0);
    regBrawlAnim('brawl_orion_sheet', 'brawl-orion-hurt', 12, 15, 10, 0);
    regBrawlAnim('brawl_pirate_thug_walk', 'brawl-thug-walk', 11, 22, 11, -1);
    regBrawlAnim('brawl_pirate_thug_sheet', 'brawl-thug-punch', 4, 7, 11, 0);
    regBrawlAnim('brawl_pirate_thug_sheet', 'brawl-thug-knockdown', 8, 11, 10, 0);
    regBrawlAnim('brawl_pirate_boss_walk', 'brawl-boss-walk', 7, 21, 11, -1);
    regBrawlAnim('brawl_pirate_boss_sheet', 'brawl-boss-punch', 4, 7, 11, 0);
    regBrawlAnim('brawl_pirate_boss_sheet', 'brawl-boss-knockdown', 8, 11, 10, 0);

    // Pre-warm all sprint (*_run*) spritesheet textures into GPU/WebGL memory on boot
}

export function warmRunTextures(scene: Phaser.Scene): void {
  try {
    const renderer = scene.renderer as unknown as {
      gl?: WebGLRenderingContext;
      createTextureFromSource?: (source: unknown, width: number, height: number, scaleMode: number) => unknown;
    };
    const texKeys = scene.textures.getTextureKeys();
    for (const key of texKeys) {
      if (!/_run(?:_|$)/.test(key)) continue;
      const tex = scene.textures.get(key);
      const src = tex?.source?.[0];
      if (!src) continue;
      if (!src.glTexture) {
        src.init(scene.game);
      }
      if (renderer?.gl && !src.glTexture && typeof renderer.createTextureFromSource === 'function') {
        src.glTexture = renderer.createTextureFromSource(src.source, src.width, src.height, src.scaleMode) as typeof src.glTexture;
      }
    }
  } catch {
    // Safe fallback if renderer is not ready
  }
}
