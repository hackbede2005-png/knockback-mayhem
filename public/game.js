(function () {
  'use strict';

  const EngineNS = window.KnockbackEngine || {};
  const {
    WEAPONS = {},
    PISTOL_IDS = ['pis_dragon_head', 'pis_gold_deagle', 'pis_cyber_neon', 'pis_magma_1911', 'pis_toxic_revolver', 'pis_steam_flint', 'pis_frost_icicle', 'pis_shark_fin', 'pis_graffiti_rev', 'pis_scifi_plasma'],
    MELEE_IDS = ['mel_dragon_fang', 'mel_cyber_katana', 'mel_frost_crystal', 'mel_magma_machete', 'mel_steam_bowie', 'mel_toxic_knuckle', 'mel_gold_rapier', 'mel_shark_tooth', 'mel_graffiti_balisong', 'mel_jungle_survival'],
    PRIMARY_IDS = Object.keys(WEAPONS).filter((id) => WEAPONS[id] && WEAPONS[id].category === 'primary'),
    MAPS = {},
    GameEngine
  } = EngineNS;

  const OUTFITS = EngineNS.OUTFITS || {
    hats: [
      { id: 'none', name: 'Không đội' }, { id: 'top_hat', name: 'Mũ Ảo Thuật' }, { id: 'straw_hat', name: 'Mũ Rơm' }, { id: 'crown', name: 'Vương Miện' },
      { id: 'viking', name: 'Mũ Viking' }, { id: 'cyber_helm', name: 'Mũ Cyber' }, { id: 'ninja_band', name: 'Băng Ninja' }, { id: 'cowboy', name: 'Mũ Cao Bồi' },
      { id: 'pirate', name: 'Mũ Hải Tặc' }, { id: 'beanie', name: 'Mũ Len' }, { id: 'halo', name: 'Vòng Thiên Thần' }, { id: 'devil_horns', name: 'Sừng Ác Quỷ' },
      { id: 'chef', name: 'Mũ Đầu Bếp' }, { id: 'pilot_goggles', name: 'Kính Phi Công' }, { id: 'samurai', name: 'Mũ Samurai' }, { id: 'santa', name: 'Mũ Noel' }
    ],
    shirts: [
      { id: 'none', name: 'Mặc định' }, { id: 'tuxedo', name: 'Vest Tuxedo' }, { id: 'red_gi', name: 'Võ Phục Đỏ' }, { id: 'cyber_jacket', name: 'Áo Khoác Cyber' },
      { id: 'camo_vest', name: 'Giáp Rằn Ri' }, { id: 'hoodie', name: 'Áo Hoodie' }, { id: 'royal_cape', name: 'Áo Choàng Vua' }, { id: 'pirate_coat', name: 'Áo Hải Tặc' },
      { id: 'armor_plate', name: 'Giáp Thép' }, { id: 'flame_tee', name: 'Áo Lửa Cháy' }, { id: 'toxic_hazmat', name: 'Đồ Phòng Độc' }, { id: 'steam_vest', name: 'Ghi-lê Đồng' },
      { id: 'ninja_suit', name: 'Đồ Ninja' }, { id: 'gold_trim', name: 'Áo Viền Vàng' }, { id: 'neon_stripes', name: 'Sọc Neon' }, { id: 'frost_parka', name: 'Áo Khoác Băng' }
    ],
    faces: [
      { id: 'classic', name: 'Cổ Điển' }, { id: 'angry', name: 'Giận Dữ' }, { id: 'cool_shades', name: 'Kính Râm Ngầu' }, { id: 'cyber_visor', name: 'Kính Cyber' },
      { id: 'happy_grin', name: 'Cười Tươi' }, { id: 'smirk', name: 'Cười Nhếch' }, { id: 'scarred', name: 'Vết Sẹo' }, { id: 'cyclops', name: 'Mắt Laser' },
      { id: 'star_eyes', name: 'Mắt Ngôi Sao' }, { id: 'ninja_mask', name: 'Khẩu Trang Ninja' }, { id: 'mustache', name: 'Ria Mép' }, { id: 'bandana', name: 'Khăn Bịt Mặt' },
      { id: 'wink', name: 'Nháy Mắt' }, { id: 'determined', name: 'Quyết Tâm' }, { id: 'skull_paint', name: 'Hóa Trang Sọ' }, { id: 'visor_smile', name: 'Kính Cười' }
    ]
  };

  const SUBCAT_FILTERS = [
    { id: 'all', label: 'Tất cả' },
    { id: 'shotgun', label: 'Shotgun' },
    { id: 'smg', label: 'SMG' },
    { id: 'ar', label: 'AR' },
    { id: 'tactical', label: 'Tactical' },
    { id: 'sniper', label: 'Sniper' },
    { id: 'heavy', label: 'Heavy' },
    { id: 'special', label: 'Đặc Biệt' }
  ];

  const THEME_LABELS = {
    magma: 'MAGMA', toxic: 'TOXIC', steampunk: 'STEAMPUNK', cyberpunk: 'CYBERPUNK',
    shark: 'SHARK', dragon: 'DRAGON', frost: 'FROST', desert: 'DESERT',
    graffiti: 'GRAFFITI', gold: 'ROYAL GOLD', jungle: 'JUNGLE', scifi: 'SCI-FI'
  };

  function matchesSubcat(w, subcat) {
    if (!w) return false;
    if (subcat === 'all') return true;
    if (subcat === 'special') return w.subCategory === 'special' || w.subCategory === 'exotic';
    return w.subCategory === subcat;
  }

  const DEFAULT_MELEE = WEAPONS.mel_dragon_fang ? 'mel_dragon_fang' : (MELEE_IDS[0] || 'mel_dragon_fang');
  const DEFAULT_PISTOL = WEAPONS.pis_dragon_head ? 'pis_dragon_head' : (PISTOL_IDS[0] || 'pis_dragon_head');

  const BOT_DIFFICULTIES = EngineNS.BOT_DIFFICULTIES || {
    easy: { label: 'Dễ' },
    normal: { label: 'Bình thường' },
    hard: { label: 'Khó (Siêu khôn)' }
  };

  const PERKS = EngineNS.PERKS || {
    none: { id: 'none', name: 'Không dùng', desc: 'Chiến đấu theo phong cách nguyên bản.' },
    triple_jump: { id: 'triple_jump', name: 'Nhảy 3 Tầng', desc: '+1 lần nhảy trên không giúp thoát hiểm cực dễ.' },
    extra_ammo: { id: 'extra_ammo', name: 'Băng Đạn Lớn', desc: '+40% đạn súng chính & +1 bom dự trữ.' },
    fast_skill: { id: 'fast_skill', name: 'Hồi Chiêu Nhanh', desc: '-30% thời gian hồi Skill vũ khí.' },
    heavy_armor: { id: 'heavy_armor', name: 'Giáp Hạng Nặng', desc: '-22% lực hất văng phải chịu.' },
    speed_demon: { id: 'speed_demon', name: 'Thần Tốc', desc: '+18% tốc độ di chuyển trên sàn đấu.' },
    random_weapon: { id: 'random_weapon', name: 'Vũ Khí Bí Ẩn', desc: 'Khởi đầu trận với ngay 1 súng chính ngẫu nhiên!' }
  };

  const CAMPAIGN_STAGES = EngineNS.CAMPAIGN_STAGES || [
    { id: 1, name: 'Màn 1 — Khởi Động Anh Đào', subtitle: 'Làm quen thao tác đẩy văng & tung Skill.', mapId: 'sakura', stocks: 3, difficulty: 'easy', aiLevel: 1, mode: 'ffa', rulesText: '1 vs 1 · Cơ bản', modifiers: {}, enemies: [{ name: 'AI 1', difficulty: 'easy', aiLevel: 1 }] },
    { id: 2, name: 'Màn 2 — Sàn Đấu Chỉ Bom', subtitle: 'Bom nhấp nháy 1.2s vô hạn, không dùng súng!', mapId: 'windmill', stocks: 3, difficulty: 'easy', aiLevel: 2, mode: 'ffa', rulesText: 'Chỉ Bom · Không Súng', modifiers: { bombsOnly: true }, enemies: [{ name: 'Bomber 1', difficulty: 'easy', aiLevel: 2 }, { name: 'Bomber 2', difficulty: 'easy', aiLevel: 2 }] },
    { id: 3, name: 'Màn 3 — 1 vs 2 Đỉnh Núi Mây', subtitle: 'Chống lại bộ đôi AI trên đỉnh núi mây.', mapId: 'cloud_peak', stocks: 4, difficulty: 'normal', aiLevel: 3, mode: 'tdm', rulesText: '1 vs 2 · Team Deathmatch', modifiers: {}, enemies: [{ name: 'Cloud AI 1', difficulty: 'normal', aiLevel: 3, team: 2 }, { name: 'Cloud AI 2', difficulty: 'normal', aiLevel: 3, team: 2 }] },
    { id: 4, name: 'Màn 4 — Chiến Trường Băng Giá', subtitle: 'Giao tranh tốc độ cao trên đỉnh băng cực quang.', mapId: 'aurora_ice', stocks: 4, difficulty: 'normal', aiLevel: 4, mode: 'ffa', rulesText: '1 vs 2 · Đỉnh Băng', modifiers: {}, enemies: [{ name: 'Frost AI 1', difficulty: 'normal', aiLevel: 4 }, { name: 'Frost AI 2', difficulty: 'normal', aiLevel: 4 }] },
    { id: 5, name: 'Màn 5 — Bóng Ma Tàng Hình', subtitle: 'Kẻ địch ẩn mình trong sương độc, chỉ lộ diện khi bắn!', mapId: 'toxic_factory', stocks: 4, difficulty: 'normal', aiLevel: 5, mode: 'ffa', rulesText: 'Bot Tàng Hình', modifiers: { invisBots: true }, enemies: [{ name: 'Shadow 1', difficulty: 'normal', aiLevel: 5 }, { name: 'Shadow 2', difficulty: 'normal', aiLevel: 5 }] },
    { id: 6, name: 'Màn 6 — Mưa Hòm Sa Mạc', subtitle: 'Hòm vũ khí hạng nặng rơi liên tục giữa di tích cổ!', mapId: 'desert_ruins', stocks: 4, difficulty: 'normal', aiLevel: 6, mode: 'ffa', rulesText: 'Mưa Hòm Hạng Nặng', modifiers: { fastCrates: true }, enemies: [{ name: 'Nomad 1', difficulty: 'normal', aiLevel: 6 }, { name: 'Nomad 2', difficulty: 'normal', aiLevel: 6 }] },
    { id: 7, name: 'Màn 7 — Không Trọng Lực', subtitle: 'Nhảy siêu cao ngoài trạm không gian.', mapId: 'space_station', stocks: 4, difficulty: 'hard', aiLevel: 7, mode: 'ffa', rulesText: 'Trọng Lực Thấp', modifiers: { lowGravAll: true }, enemies: [{ name: 'Astro 1', difficulty: 'hard', aiLevel: 7 }, { name: 'Astro 2', difficulty: 'hard', aiLevel: 7 }] },
    { id: 8, name: 'Màn 8 — Hầm Lửa Quá Tải', subtitle: 'Mọi đấu sĩ khởi đầu ngay tại 120% sát thương!', mapId: 'volcano', stocks: 4, difficulty: 'hard', aiLevel: 8, mode: 'ffa', rulesText: 'Khởi đầu 120% Sát Thương', modifiers: { startDamage: 120 }, enemies: [{ name: 'Pyro 1', difficulty: 'hard', aiLevel: 8 }, { name: 'Pyro 2', difficulty: 'hard', aiLevel: 8 }] },
    { id: 9, name: 'Màn 9 — 1 vs 3 Siêu Khôn', subtitle: 'Ba Bot AI cấp Khó hợp sức bao vây bạn.', mapId: 'cyberpunk', stocks: 5, difficulty: 'hard', aiLevel: 9, mode: 'tdm', rulesText: '1 vs 3 · Siêu Khôn', modifiers: {}, enemies: [{ name: 'Ace 1', difficulty: 'hard', aiLevel: 9, team: 2 }, { name: 'Ace 2', difficulty: 'hard', aiLevel: 9, team: 2 }, { name: 'Ace 3', difficulty: 'hard', aiLevel: 9, team: 2 }] },
    { id: 10, name: 'Màn 10 — BOSS CUỐI: OVERLORD SUBIN', subtitle: 'Trận chiến bão sấm trên Đền Thiên Đường với kỹ năng gọi Sét Trời!', mapId: 'sky_temple', stocks: 6, difficulty: 'hard', aiLevel: 10, mode: 'ffa', bossMusic: true, bossWeather: 'storm', bossLightning: true, rulesText: 'BOSS CUỐI · Bão Sấm & Sét Trời · Nhạc Nền Boss', modifiers: { bossWeather: 'storm', bossLightning: true }, enemies: [{ name: 'OVERLORD SUBIN', difficulty: 'hard', aiLevel: 10, isBoss: true }] }
  ];

  const TOTAL_STAGES = CAMPAIGN_STAGES.length;

  function getWeaponStats(w) {
    if (typeof EngineNS.getWeaponStats === 'function') return EngineNS.getWeaponStats(w);
    if (!w) return { damage: 40, knockback: 40, fireRate: 50, ammo: 50, reload: 50 };
    const dmg = Math.min(100, Math.round(((w.damage || 10) * (w.pellets || 1)) * 2.4));
    const kb = Math.min(100, Math.round(((w.knockback || 250) / 680) * 100));
    const rate = Math.min(100, Math.round((1 / Math.max(0.07, w.fireRate || 0.3)) * 12));
    const ammo = w.ammo === Infinity || !w.ammo ? 100 : Math.min(100, Math.round((w.ammo / 70) * 100));
    const reload = Math.min(100, Math.round((1 - Math.min(0.85, (w.skillCD || 5.5) / 10)) * 100));
    return { damage: Math.max(10, dmg), knockback: Math.max(12, kb), fireRate: Math.max(10, rate), ammo: Math.max(12, ammo), reload: Math.max(18, reload) };
  }

  const audio = window.AudioEngine || window.GameAudio || {};
  const renderer = window.PixiGameRenderer || null;

  function safeAudio(fnName, ...args) {
    const a = window.AudioEngine || window.GameAudio || audio;
    if (a && typeof a[fnName] === 'function') {
      try { return a[fnName](...args); } catch { /* noop */ }
    }
    return undefined;
  }

  const COLOR_PALETTE = [
    '#f77f00', '#3a86ff', '#ff006e', '#38b000',
    '#8338ec', '#00bbf9', '#ffbe0b', '#e63946',
    '#2ec4b6', '#f1f5f9'
  ];

  const MAP_IDS = Object.keys(MAPS);
  const ALL_PRIMARY_IDS = PRIMARY_IDS.length
    ? PRIMARY_IDS
    : Object.keys(WEAPONS).filter((id) => WEAPONS[id] && WEAPONS[id].category === 'primary');

  function getMapInfo(mapId) {
    return MAPS[mapId] || MAPS.sakura || { id: 'sakura', name: 'Cây Hoa Anh Đào', image: '/assets/maps/sakura_tree.png', icon: '/assets/icons/map_sakura.png' };
  }

  function getMapImage(mapId) {
    const m = getMapInfo(mapId);
    return m.image || '/assets/maps/sakura_tree.png';
  }

  function getMapIcon(mapId) {
    const m = MAPS[mapId];
    return (m && m.icon) ? `${m.icon}?v=11` : `/assets/icons/map_${mapId || 'sakura'}.png?v=11`;
  }

  function cleanText(str) {
    return String(str || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/\s{2,}/g, ' ').trim();
  }

  // --- LocalStorage Preferences ---
  const LS = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch { return fallback; }
    },
    set(key, val) {
      try { localStorage.setItem(key, String(val)); } catch { /* noop */ }
    },
    getJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch { return fallback; }
    },
    setJson(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* noop */ }
    }
  };

  let savedResolution = LS.get('km_resolution', 'auto');
  let qualityMode = LS.get('km_quality', 'high') === 'turbo' ? 'turbo' : 'high';
  let cameraFollow = LS.get('km_cam_follow', '1') !== '0';
  let fpsCap = ['auto', '60', '120', '144'].includes(LS.get('km_fps_cap', 'auto')) ? LS.get('km_fps_cap', 'auto') : 'auto';
  let showFps = LS.get('km_show_fps', '0') === '1';
  let campaignUnlocked = Math.max(1, Math.min(TOTAL_STAGES, Number(LS.get('km_campaign_unlocked', '1')) || 1));

  // --- Shared Player Loadout (auto-migrates old saved weapon IDs cleanly) ---
  const savedMeleeRaw = LS.get('km_melee', '');
  const savedPistolRaw = LS.get('km_pistol', '');
  const validHatIds = new Set((OUTFITS.hats || []).map((o) => o.id));
  const validShirtIds = new Set((OUTFITS.shirts || []).map((o) => o.id));
  const validFaceIds = new Set((OUTFITS.faces || []).map((o) => o.id));

  const playerProfile = {
    name: LS.get('km_player_name', 'Player 1'),
    meleeWeapon: (MELEE_IDS.includes(savedMeleeRaw) && WEAPONS[savedMeleeRaw]) ? savedMeleeRaw : DEFAULT_MELEE,
    pistolWeapon: (PISTOL_IDS.includes(savedPistolRaw) && WEAPONS[savedPistolRaw]) ? savedPistolRaw : DEFAULT_PISTOL,
    perk: PERKS[LS.get('km_perk', 'none')] ? LS.get('km_perk', 'none') : 'none',
    color: LS.get('km_color', COLOR_PALETTE[0]),
    hat: validHatIds.has(LS.get('km_hat', 'none')) ? LS.get('km_hat', 'none') : 'none',
    shirt: validShirtIds.has(LS.get('km_shirt', 'none')) ? LS.get('km_shirt', 'none') : 'none',
    face: validFaceIds.has(LS.get('km_face', 'classic')) ? LS.get('km_face', 'classic') : 'classic'
  };

  // --- Local Player 2 Profile (for Local 2P Co-op Campaign) ---
  const savedP2Raw = LS.getJson('km_p2_profile', null) || {};
  const player2Profile = {
    name: String(savedP2Raw.name || 'Player 2').slice(0, 16),
    meleeWeapon: (MELEE_IDS.includes(savedP2Raw.meleeWeapon) && WEAPONS[savedP2Raw.meleeWeapon]) ? savedP2Raw.meleeWeapon : (MELEE_IDS[1] || DEFAULT_MELEE),
    pistolWeapon: (PISTOL_IDS.includes(savedP2Raw.pistolWeapon) && WEAPONS[savedP2Raw.pistolWeapon]) ? savedP2Raw.pistolWeapon : (PISTOL_IDS[1] || DEFAULT_PISTOL),
    perk: PERKS[savedP2Raw.perk] ? savedP2Raw.perk : 'none',
    color: savedP2Raw.color || '#00b4d8',
    hat: validHatIds.has(savedP2Raw.hat) ? savedP2Raw.hat : 'pilot_goggles',
    shirt: validShirtIds.has(savedP2Raw.shirt) ? savedP2Raw.shirt : 'cyber_jacket',
    face: validFaceIds.has(savedP2Raw.face) ? savedP2Raw.face : 'cool_shades'
  };

  function savePlayer2Profile() {
    LS.setJson('km_p2_profile', player2Profile);
  }

  // --- Single Player State (2-Step Campaign Flow + Local 2P Co-op) ---
  let spSubTab = 'campaign'; // 'campaign' | 'quick'
  let campaignStep = 'select'; // 'select' | 'prematch'
  let selectedCampaignId = Math.min(campaignUnlocked, TOTAL_STAGES);
  let hoveredCampaignId = selectedCampaignId;
  let campaignCoop2P = false;
  let pmActivePlayerIdx = 1; // 1 or 2

  function getActivePmProfile() {
    return (campaignCoop2P && pmActivePlayerIdx === 2) ? player2Profile : playerProfile;
  }

  function buildCampaignConfig(stageId, humanPlayers) {
    if (typeof EngineNS.buildCampaignMatchConfig === 'function') {
      return EngineNS.buildCampaignMatchConfig(stageId, humanPlayers);
    }
    const st = CAMPAIGN_STAGES.find((s) => s.id === stageId) || CAMPAIGN_STAGES[0];
    const humans = (humanPlayers && humanPlayers.length) ? humanPlayers : [playerProfile];
    const humanCount = humans.length;
    const pStocks = humanCount === 1 ? (st.playerStocks || st.stocks || 4) : (st.coopStocks || 3);
    const eStocks = st.enemyStocks || st.stocks || 3;
    const roster = humans.map((hp, i) => ({
      id: hp.id || `p${i + 1}`,
      name: cleanText(hp.name || `Player ${i + 1}`),
      isBot: false,
      stocks: pStocks,
      team: 1,
      meleeWeapon: hp.meleeWeapon || DEFAULT_MELEE,
      pistolWeapon: hp.pistolWeapon || DEFAULT_PISTOL,
      perk: hp.perk || 'none',
      color: hp.color || COLOR_PALETTE[i % COLOR_PALETTE.length],
      hat: hp.hat || 'none',
      shirt: hp.shirt || 'none',
      face: hp.face || 'classic'
    }));
    (st.enemies || []).forEach((en, idx) => {
      const scaledStocks = (en.stocks || eStocks) + (humanCount > 1 ? (humanCount - 1) * (en.isBoss ? 2 : 1) : 0);
      roster.push({
        ...en,
        id: en.id || `bot_${idx + 1}`,
        name: cleanText(en.name || `AI ${idx + 1}`),
        isBot: true,
        stocks: scaledStocks,
        team: 2,
        difficulty: en.difficulty || st.difficulty || 'normal',
        aiLevel: en.aiLevel || st.aiLevel || st.id,
        isBoss: !!en.isBoss
      });
    });
    const mod = st.modifiers || {};
    return {
      stage: st,
      playerStocks: pStocks,
      enemyStocks: roster.find((r) => r.isBot)?.stocks || eStocks,
      roster,
      engineOpts: {
        mapId: st.mapId,
        stocks: pStocks,
        mode: 'tdm',
        mirrored: !!mod.mirrored,
        cratesEnabled: mod.cratesEnabled !== undefined ? mod.cratesEnabled : !mod.bombsOnly,
        allowedWeapons: mod.allowedWeapons || null,
        botDifficulty: st.difficulty || 'normal',
        aiLevel: st.aiLevel || st.id,
        bombsOnly: !!mod.bombsOnly,
        invisBots: !!mod.invisBots,
        lowGravAll: !!mod.lowGravAll,
        startDamage: mod.startDamage || 0,
        fastCrates: !!mod.fastCrates,
        bossWeather: st.bossWeather || mod.bossWeather || null,
        bossLightning: !!(st.bossLightning || mod.bossLightning),
        campaignStage: st.id
      }
    };
  }

  // --- Custom Game Wizard State ---
  const customState = {
    step: 1,
    mode: 'ffa',
    stocks: 5,
    cratesEnabled: true,
    botDifficulty: 'normal',
    allowedWeapons: new Set(ALL_PRIMARY_IDS),
    mapId: 'sakura',
    mirrored: false,
    slots: [
      { type: 'human', name: 'Player 1', team: 1, difficulty: 'normal', meleeWeapon: playerProfile.meleeWeapon, pistolWeapon: playerProfile.pistolWeapon, perk: playerProfile.perk, color: COLOR_PALETTE[0], hat: playerProfile.hat, shirt: playerProfile.shirt, face: playerProfile.face },
      { type: 'ai', name: 'Bot Alpha', team: 2, difficulty: 'normal', meleeWeapon: MELEE_IDS[1] || DEFAULT_MELEE, pistolWeapon: PISTOL_IDS[1] || DEFAULT_PISTOL, perk: 'none', color: COLOR_PALETTE[1], hat: 'cyber_helm', shirt: 'cyber_jacket', face: 'cyber_visor' },
      { type: 'empty', name: 'Bot Bravo', team: 1, difficulty: 'normal', meleeWeapon: MELEE_IDS[2] || DEFAULT_MELEE, pistolWeapon: PISTOL_IDS[2] || DEFAULT_PISTOL, perk: 'none', color: COLOR_PALETTE[2], hat: 'viking', shirt: 'armor_plate', face: 'angry' },
      { type: 'empty', name: 'Bot Charlie', team: 2, difficulty: 'hard', meleeWeapon: MELEE_IDS[3] || DEFAULT_MELEE, pistolWeapon: PISTOL_IDS[3] || DEFAULT_PISTOL, perk: 'none', color: COLOR_PALETTE[3], hat: 'ninja_band', shirt: 'ninja_suit', face: 'ninja_mask' }
    ]
  };

  // --- Screen & Match Runtime State ---
  let activeScreen = 'title';
  let settingsReturnTo = 'title';
  let isPaused = false;
  let transitionBusy = false;
  let transitionMidTimer = 0;
  let transitionEndTimer = 0;
  let exitingMatch = false;

  let matchMode = null;
  let activeCampaignStage = null;
  let lastLocalMatchCfg = null;
  let localEngine = null;
  let currentSnapshot = null;
  let winnerShown = false;

  // Attract Mode Engine (live 2-AI battle behind Title Screen)
  let attractEngine = null;
  let attractSnapshot = null;
  let attractTimer = 0;
  let attractEndDelay = 0;
  let attractMapIdx = Math.floor(Math.random() * Math.max(1, MAP_IDS.length));

  // Online WebSocket State
  let ws = null;
  let myClientId = null;
  let currentRoom = null;
  let lastInputSent = '';
  let currentPingMs = 0;
  let pingTimerId = 0;
  let onlinePlatformsCache = null;

  // Zero-GC local Client-Side Prediction state for 0ms perceived input responsiveness online
  const predPlayer = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    jumpsLeft: 2,
    prevJump: false,
    dropTimer: 0,
    lastAlive: false
  };

  function resetPredPlayer() {
    predPlayer.active = false;
    predPlayer.vx = 0;
    predPlayer.vy = 0;
    predPlayer.onGround = false;
    predPlayer.jumpsLeft = 2;
    predPlayer.prevJump = false;
    predPlayer.dropTimer = 0;
    predPlayer.lastAlive = false;
  }

  function reconcilePredPlayerFromSnapshot(snap) {
    if (!snap || !snap.players || !myClientId) return;
    let me = null;
    for (let i = 0; i < snap.players.length; i++) {
      if (snap.players[i].id === myClientId) { me = snap.players[i]; break; }
    }
    if (!me || !me.alive) {
      predPlayer.active = false;
      predPlayer.lastAlive = false;
      return;
    }
    const halfRttSec = Math.min(0.11, Math.max(0.008, (currentPingMs || 50) * 0.0005));
    const targetX = me.x + (me.vx || 0) * halfRttSec;
    const targetY = me.y + (me.vy || 0) * halfRttSec;

    if (!predPlayer.active || !predPlayer.lastAlive) {
      predPlayer.active = true;
      predPlayer.lastAlive = true;
      predPlayer.x = targetX;
      predPlayer.y = targetY;
      predPlayer.vx = me.vx || 0;
      predPlayer.vy = me.vy || 0;
      predPlayer.facing = me.facing || 1;
      predPlayer.onGround = !!me.onGround;
      predPlayer.jumpsLeft = me.jumpsLeft != null ? me.jumpsLeft : 2;
      return;
    }

    const dx = targetX - predPlayer.x;
    const dy = targetY - predPlayer.y;
    const distSq = dx * dx + dy * dy;
    const dvx = (me.vx || 0) - predPlayer.vx;
    const dvy = (me.vy || 0) - predPlayer.vy;
    const velJump = dvx * dvx + dvy * dvy;

    // Hard snap on respawn / teleport / massive desync (> 145px)
    if (distSq > 21025) {
      predPlayer.x = targetX;
      predPlayer.y = targetY;
      predPlayer.vx = me.vx || 0;
      predPlayer.vy = me.vy || 0;
      predPlayer.onGround = !!me.onGround;
      predPlayer.jumpsLeft = me.jumpsLeft != null ? me.jumpsLeft : 2;
      return;
    }

    // Adopt sudden knockback impulses from bullets/bombs immediately
    if (velJump > 48400) {
      predPlayer.vx = me.vx || 0;
      predPlayer.vy = me.vy || 0;
    } else {
      predPlayer.vx += dvx * 0.14;
      predPlayer.vy += dvy * 0.14;
    }

    // Gentle reconciliation keeps local movement 0ms-responsive without rubberbanding
    const posBlend = distSq > 2500 ? 0.28 : 0.14;
    predPlayer.x += dx * posBlend;
    predPlayer.y += dy * posBlend;
    if (me.onGround && predPlayer.vy >= 0) {
      predPlayer.onGround = true;
      predPlayer.jumpsLeft = Math.max(predPlayer.jumpsLeft, me.jumpsLeft != null ? me.jumpsLeft : 2);
    }
  }

  function stepPredPlayer(dt, inp, snap) {
    if (!predPlayer.active || !snap) return;
    const GRAVITY = 1540;
    const MOVE_ACCEL = 3200;
    const AIR_ACCEL = 1900;
    const MAX_SPEED = 292;
    const GROUND_FRICTION = 3800;
    const AIR_FRICTION = 480;
    const JUMP_VY = -645;
    const DOUBLE_JUMP_VY = -595;
    const HALF_W = 17;
    const HALF_H = 22;

    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir !== 0) {
      predPlayer.facing = dir;
      const accel = predPlayer.onGround ? MOVE_ACCEL : AIR_ACCEL;
      if (Math.abs(predPlayer.vx) <= MAX_SPEED || Math.sign(predPlayer.vx) !== dir) {
        predPlayer.vx += dir * accel * dt;
        if (Math.abs(predPlayer.vx) > MAX_SPEED && Math.sign(predPlayer.vx) === dir) {
          predPlayer.vx = dir * MAX_SPEED;
        }
      }
    } else {
      const friction = predPlayer.onGround ? GROUND_FRICTION : AIR_FRICTION;
      if (Math.abs(predPlayer.vx) <= friction * dt) predPlayer.vx = 0;
      else predPlayer.vx -= Math.sign(predPlayer.vx) * friction * dt;
    }

    if (inp.jump && !predPlayer.prevJump && predPlayer.jumpsLeft > 0) {
      const isFirst = predPlayer.onGround || predPlayer.jumpsLeft >= 2;
      predPlayer.vy = isFirst ? JUMP_VY : DOUBLE_JUMP_VY;
      predPlayer.onGround = false;
      predPlayer.jumpsLeft = Math.max(0, predPlayer.jumpsLeft - 1);
    }
    predPlayer.prevJump = !!inp.jump;

    if (inp.down && predPlayer.onGround) {
      predPlayer.dropTimer = 0.22;
      predPlayer.onGround = false;
      predPlayer.y += 4;
    }
    if (predPlayer.dropTimer > 0) predPlayer.dropTimer = Math.max(0, predPlayer.dropTimer - dt);

    const lowGrav = !!(snap.lowGravAll || (snap.mapId === 'space_station'));
    const gravMult = lowGrav ? 0.62 : 1.0;
    predPlayer.vy = Math.min(920, predPlayer.vy + GRAVITY * gravMult * dt);

    const prevBottom = predPlayer.y + HALF_H;
    predPlayer.x += predPlayer.vx * dt;
    predPlayer.y += predPlayer.vy * dt;
    predPlayer.onGround = false;

    const plats = snap.platforms || onlinePlatformsCache;
    if (plats && predPlayer.vy >= 0 && predPlayer.dropTimer <= 0) {
      const newBottom = predPlayer.y + HALF_H;
      for (let i = 0; i < plats.length; i++) {
        const pl = plats[i];
        if (
          predPlayer.x + HALF_W > pl.x + 2 &&
          predPlayer.x - HALF_W < pl.x + pl.w - 2 &&
          prevBottom <= pl.y + 10 &&
          newBottom >= pl.y
        ) {
          predPlayer.y = pl.y - HALF_H;
          predPlayer.vy = 0;
          predPlayer.onGround = true;
          predPlayer.jumpsLeft = 2;
          break;
        }
      }
    }
  }

  // Renderer & Viewport Dimensions
  let rendererReady = false;
  let viewW = 1280;
  let viewH = 720;

  // Camera
  const cam = { x: 780, y: 440, zoom: 1, initialized: false };

  // Auto-Hiding Killfeed (8s TTL per entry)
  const KILLFEED_TTL_MS = 8000;
  const KILLFEED_FADE_MS = 380;
  let activeKillFeed = []; // [{ uid, text, createdAt, el, leaving }]
  let seenEngineFeedKeys = new Set();
  let killFeedUid = 1;

  // --- DOM Helpers ---
  const $ = (id) => document.getElementById(id);

  const stageShell = $('stage-shell');
  const pixiHost = $('pixi-stage');
  const screenTransitionEl = $('screen-transition');

  const screens = {
    title: $('screen-title'),
    singleplayer: $('screen-singleplayer'),
    custom: $('screen-custom'),
    multiplayer: $('screen-multiplayer'),
    settings: $('screen-settings'),
    credits: $('screen-credits'),
    game: $('screen-hud')
  };

  const modals = {
    options: $('modal-custom-options'),
    weaponLib: $('modal-weapon-library'),
    perk: $('modal-perk-picker'),
    outfit: $('modal-outfit-picker'),
    pause: $('modal-pause'),
    postgame: $('modal-postgame')
  };

  function escapeAttr(str) {
    return String(str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function triggerReflowAnim(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  // --- Graph Editor Easing Screen Transition (race-safe: cancels stale timers!) ---
  function playScreenTransition(onMidpoint) {
    if (transitionMidTimer) { clearTimeout(transitionMidTimer); transitionMidTimer = 0; }
    if (transitionEndTimer) { clearTimeout(transitionEndTimer); transitionEndTimer = 0; }
    if (!screenTransitionEl) {
      transitionBusy = false;
      onMidpoint && onMidpoint();
      return;
    }
    transitionBusy = true;
    screenTransitionEl.classList.remove('playing');
    void screenTransitionEl.offsetWidth;
    screenTransitionEl.classList.add('playing');

    transitionMidTimer = setTimeout(() => {
      transitionMidTimer = 0;
      onMidpoint && onMidpoint();
    }, 175);

    transitionEndTimer = setTimeout(() => {
      transitionEndTimer = 0;
      screenTransitionEl.classList.remove('playing');
      transitionBusy = false;
    }, 480);
  }

  // --- Damage Color Gradient (Smash Bros 0% -> 300%) ---
  function lerp(a, b, t) { return Math.round(a + (b - a) * t); }
  function getDamageColor(pct) {
    const p = Math.max(0, Math.min(300, pct || 0));
    const stops = [
      { at: 0,   r: 255, g: 255, b: 255 },
      { at: 65,  r: 255, g: 235, b: 120 },
      { at: 130, r: 255, g: 150, b: 30  },
      { at: 200, r: 235, g: 45,  b: 40  },
      { at: 260, r: 175, g: 12,  b: 20  },
      { at: 300, r: 115, g: 0,   b: 12  }
    ];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i], b = stops[i + 1];
      if (p <= b.at) {
        const t = (p - a.at) / (b.at - a.at);
        return `rgb(${lerp(a.r, b.r, t)}, ${lerp(a.g, b.g, t)}, ${lerp(a.b, b.b, t)})`;
      }
    }
    return 'rgb(115, 0, 12)';
  }

  // =========================================================================
  // RESOLUTION & PIXIJS V8 INITIALIZATION (EXACT 16:9 + ResizeObserver)
  // =========================================================================
  function computeResolutionSize(resKey) {
    if (resKey === '1280x720') return { w: 1280, h: 720, fixed: true };
    if (resKey === '1600x900') return { w: 1600, h: 900, fixed: true };
    if (resKey === '1920x1080') return { w: 1920, h: 1080, fixed: true };
    const cw = Math.round(stageShell.clientWidth || 0);
    const ch = Math.round(stageShell.clientHeight || 0);
    if (cw > 0 && ch > 0) {
      return { w: cw, h: ch, fixed: false };
    }
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const fitW = Math.round(Math.min(vw, (vh * 16) / 9));
    const fitH = Math.round(Math.min(vh, (vw * 9) / 16));
    return { w: Math.max(1, fitW), h: Math.max(1, fitH), fixed: false };
  }

  function applyResolution(resKey, save = true) {
    savedResolution = resKey || 'auto';
    if (save) LS.set('km_resolution', savedResolution);
    const prevW = viewW || 1280;
    const prevH = viewH || 720;
    stageShell.classList.toggle('res-fixed', savedResolution !== 'auto');
    stageShell.classList.toggle('res-auto', savedResolution === 'auto');
    const { w, h } = computeResolutionSize(savedResolution);
    viewW = w;
    viewH = h;
    // Immediately rescale cam.zoom proportionally so F11 / resize has ZERO zoom lag or snap!
    if (cam.initialized && prevW > 0 && prevH > 0 && (prevW !== w || prevH !== h)) {
      const snap = activeScreen === 'title' ? attractSnapshot : currentSnapshot;
      const mapW = (snap && snap.mapW) || 1560;
      const mapH = (snap && snap.mapH) || 880;
      const oldCover = Math.max(prevW / mapW, prevH / mapH);
      const newCover = Math.max(w / mapW, h / mapH);
      if (oldCover > 0) {
        cam.zoom = Math.max(newCover, cam.zoom * (newCover / oldCover));
      }
    }
    if (rendererReady && renderer && typeof renderer.resize === 'function') {
      renderer.resize(w, h);
    }
    document.querySelectorAll('#set-res-group .res-opt-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.res === savedResolution);
    });
  }

  async function initPixiRenderer() {
    stageShell.classList.toggle('res-fixed', savedResolution !== 'auto');
    stageShell.classList.toggle('res-auto', savedResolution === 'auto');
    const { w, h } = computeResolutionSize(savedResolution);
    viewW = w;
    viewH = h;

    if (renderer && typeof renderer.init === 'function') {
      try {
        await renderer.init(pixiHost, { width: w, height: h, quality: qualityMode });
        rendererReady = true;
        // Re-sync immediately after async init to eliminate mid-load F11 / resize race!
        applyResolution(savedResolution, false);
      } catch (err) {
        console.error('PixiGameRenderer.init failed:', err);
      }
    }
  }

  let resizeRafId = 0;
  function scheduleAutoResize() {
    if (savedResolution !== 'auto') return;
    if (resizeRafId) return;
    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = 0;
      applyResolution('auto', false);
    });
  }

  window.addEventListener('resize', scheduleAutoResize);
  if (typeof ResizeObserver !== 'undefined') {
    const stageResizeObserver = new ResizeObserver(scheduleAutoResize);
    stageResizeObserver.observe(stageShell);
  }

  function toggleFullscreen() {
    safeAudio('playClick');
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function updateFullscreenLabel() {
    const isFs = !!document.fullscreenElement;
    $('btn-set-fullscreen').textContent = isFs
      ? 'Thoát Toàn màn hình (Exit Fullscreen)'
      : 'Toàn màn hình (Fullscreen)';
    $('btn-hud-fs').textContent = isFs ? 'EXIT' : 'FULL';
    if (savedResolution === 'auto') applyResolution('auto', false);
  }
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  // =========================================================================
  // AUDIO UI SYNC (Default 35% BGM matching v0.8)
  // =========================================================================
  function syncAudioUI() {
    const mVol = safeAudio('getMusicVolume');
    const mOn = safeAudio('isMusicEnabled');
    const sVol = safeAudio('getSfxVolume');
    const sOn = safeAudio('isSfxEnabled');
    const trackName = safeAudio('getCurrentTrackName') || 'Menu Track';

    const mPct = Math.round((mVol !== undefined ? mVol : 0.35) * 100);
    const sPct = Math.round((sVol !== undefined ? sVol : 0.85) * 100);
    const musicEnabled = mOn !== undefined ? !!mOn : true;
    const sfxEnabled = sOn !== undefined ? !!sOn : true;

    $('set-music-slider').value = String(mPct);
    $('set-music-val').textContent = `${mPct}%`;
    $('btn-set-music-toggle').textContent = musicEnabled ? 'ON' : 'OFF';
    $('btn-set-music-toggle').className = `toggle-pill ${musicEnabled ? 'on' : 'off'}`;
    $('set-music-track').textContent = `Đang phát: ${trackName}`;

    $('set-sfx-slider').value = String(sPct);
    $('set-sfx-val').textContent = `${sPct}%`;
    $('btn-set-sfx-toggle').textContent = sfxEnabled ? 'ON' : 'OFF';
    $('btn-set-sfx-toggle').className = `toggle-pill ${sfxEnabled ? 'on' : 'off'}`;
  }

  const unlockOnce = () => {
    if (activeScreen === 'title') {
      safeAudio('setAttractSilent', true);
      safeAudio('setMusicContext', 'title');
    }
    syncAudioUI();
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown', unlockOnce, { once: true });

  // =========================================================================
  // ATTRACT-MODE 2-AI BACKGROUND BATTLE (TITLE SCREEN)
  // =========================================================================
  function startAttractBattle(rotateMap = false) {
    if (!GameEngine || !MAP_IDS.length) return;
    if (rotateMap) {
      attractMapIdx = (attractMapIdx + 1 + Math.floor(Math.random() * Math.max(1, MAP_IDS.length - 1))) % MAP_IDS.length;
    }
    const mapId = MAP_IDS[attractMapIdx % MAP_IDS.length] || 'sakura';
    const m1 = MELEE_IDS[Math.floor(Math.random() * MELEE_IDS.length)] || 'magma_fang';
    const m2 = MELEE_IDS[Math.floor(Math.random() * MELEE_IDS.length)] || 'void_blade';
    const p1 = PISTOL_IDS[Math.floor(Math.random() * PISTOL_IDS.length)] || 'dragon_pistol';
    const p2 = PISTOL_IDS[Math.floor(Math.random() * PISTOL_IDS.length)] || 'frost_pistol';

    const roster = [
      { id: 'demo_1', name: 'REDUX AI', isBot: true, difficulty: 'hard', aiLevel: 8, meleeWeapon: m1, pistolWeapon: p1, color: '#ff9f1c' },
      { id: 'demo_2', name: 'CYBER AI', isBot: true, difficulty: 'hard', aiLevel: 8, meleeWeapon: m2, pistolWeapon: p2, color: '#00bbf9' }
    ];
    attractEngine = new GameEngine({ mapId, stocks: 5, botDifficulty: 'hard' });
    attractEngine.reset(roster, { mapId, stocks: 5, botDifficulty: 'hard', cratesEnabled: true });
    attractSnapshot = attractEngine.getSnapshot();
    attractTimer = 0;
    attractEndDelay = 0;
    cam.initialized = false;
    if (rendererReady && renderer && typeof renderer.clearVFX === 'function') {
      renderer.clearVFX();
    }
  }

  // =========================================================================
  // SCREEN NAVIGATION WITH GRAPH-EDITOR EASING TRANSITIONS
  // =========================================================================
  function hideAllModals() {
    Object.values(modals).forEach((m) => m.classList.add('hidden'));
  }

  function applyScreenSwitch(name) {
    if (!name || !screens[name]) return;
    activeScreen = name;
    Object.entries(screens).forEach(([k, el]) => {
      const show = k === name;
      el.classList.toggle('hidden', !show);
      if (show) triggerReflowAnim(el, 'screen-enter');
    });
    if (name !== 'game') {
      isPaused = false;
      exitingMatch = false;
      modals.pause.classList.add('hidden');
      modals.postgame.classList.add('hidden');
    }

    if (name === 'title') {
      safeAudio('stopStoryVoice');
      safeAudio('stopCampaignOst');
      safeAudio('setAttractSilent', true);
      safeAudio('setMusicContext', 'title');
      if (typeof syncTitleBgmWidget === 'function') syncTitleBgmWidget();
      if (!attractEngine) startAttractBattle(false);
    } else if (name === 'game') {
      safeAudio('setAttractSilent', false);
      if (activeCampaignStage) {
        safeAudio('playCampaignOst', getCampaignBattleOst(activeCampaignStage.id));
      } else {
        safeAudio('stopCampaignOst');
        safeAudio('setMusicContext', 'battle');
      }
    } else {
      safeAudio('setAttractSilent', true);
      safeAudio('setMusicContext', 'submenu');
    }

    if (name === 'singleplayer') {
      renderSinglePlayerView();
    } else if (name === 'custom') {
      renderCustomWizard();
    } else if (name === 'multiplayer') {
      syncMultiplayerLoadoutUI();
      fetchOpenRooms();
      if (ws && ws.readyState === 1 && !currentRoom) {
        ws.send(JSON.stringify({ type: 'list_rooms' }));
      }
    } else if (name === 'settings') {
      syncSettingsUI();
    }
  }

  function showScreen(name, animate = true) {
    if (!name || !screens[name]) return;
    if (animate && name !== activeScreen) {
      playScreenTransition(() => applyScreenSwitch(name));
    } else {
      applyScreenSwitch(name);
    }
  }

  // =========================================================================
  // OPENING SPLASH, CINEMATIC CUTSCENE PLAYER & CHAPTER 2 EPILOGUE
  // =========================================================================
  let splashDismissed = false;
  let cutsceneActive = false;
  let csSlides = [];
  let csIdx = 0;
  let csOnComplete = null;
  let csTypeTimer = 0;
  let csFullText = '';
  let csTyping = false;
  let bossPhase2CutscenePlayed = false;
  let endingCutscenePlayed = false;

  const splashOverlay = $('splash-overlay');
  const cutsceneOverlay = $('cutscene-overlay');
  const epilogueOverlay = $('epilogue-overlay');

  function dismissSplash() {
    if (splashDismissed || !splashOverlay) return;
    splashDismissed = true;
    safeAudio('playClick');
    safeAudio('setAttractSilent', true);
    safeAudio('setMusicContext', 'title');
    splashOverlay.classList.add('splash-out');
    setTimeout(() => {
      splashOverlay.classList.add('hidden');
    }, 560);
  }

  if ($('btn-splash-enter')) {
    $('btn-splash-enter').addEventListener('click', dismissSplash);
  }

  function getCampaignBattleOst(stageId) {
    const id = Number(stageId) || 1;
    if (id <= 3) return 'ost_act1';
    if (id <= 5) return 'ost_act2';
    if (id <= 8) return 'ost_act3';
    if (id === 9) return 'ost_cyberpunk';
    return 'ost_boss_p1';
  }

  function syncCutsceneVoiceBtn() {
    const muted = !!safeAudio('isStoryVoiceMuted');
    const btn = $('btn-cs-voice');
    if (btn) btn.textContent = muted ? 'GIỌNG ĐỌC: TẮT' : 'GIỌNG ĐỌC: BẬT';
  }

  function finishTypewriter() {
    if (csTypeTimer) { clearInterval(csTypeTimer); csTypeTimer = 0; }
    csTyping = false;
    const textEl = $('cs-text');
    if (textEl) textEl.textContent = csFullText;
  }

  function renderCutsceneSlide(index) {
    const slide = csSlides[index];
    if (!slide) {
      closeCutscene(true);
      return;
    }
    $('cs-counter').textContent = `${index + 1} / ${csSlides.length}`;
    $('cs-speaker').textContent = cleanText(slide.speaker || 'NGƯỜI KỂ CHUYỆN');

    const imgEl = $('cs-img');
    imgEl.src = slide.image || '';
    triggerReflowAnim(imgEl, 'ken-burns');

    finishTypewriter();
    csFullText = cleanText(slide.vi || slide.text || '');
    const textEl = $('cs-text');
    textEl.textContent = '';
    csTyping = true;
    let charPos = 0;
    csTypeTimer = setInterval(() => {
      charPos += 2;
      if (charPos >= csFullText.length) {
        finishTypewriter();
      } else {
        textEl.textContent = csFullText.slice(0, charPos);
      }
    }, 26);

    safeAudio('stopStoryVoice');
    if (slide.voice) {
      safeAudio('playStoryVoice', slide.voice);
    }
  }

  function advanceCutscene() {
    if (!cutsceneActive) return;
    if (csTyping) {
      finishTypewriter();
      return;
    }
    safeAudio('playClick');
    csIdx++;
    if (csIdx >= csSlides.length) {
      closeCutscene(true);
    } else {
      renderCutsceneSlide(csIdx);
    }
  }

  function closeCutscene(invokeCb) {
    finishTypewriter();
    safeAudio('stopStoryVoice');
    cutsceneActive = false;
    if (cutsceneOverlay) cutsceneOverlay.classList.add('hidden');
    const cb = csOnComplete;
    csOnComplete = null;
    if (invokeCb && typeof cb === 'function') cb();
  }

  function playCutscene(storyKey, onComplete) {
    const storyRoot = window.CAMPAIGN_STORY && window.CAMPAIGN_STORY.stages;
    const stageStory = storyRoot && storyRoot[String(storyKey)];
    if (!stageStory || !Array.isArray(stageStory.slides) || stageStory.slides.length === 0) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    cutsceneActive = true;
    csSlides = stageStory.slides;
    csIdx = 0;
    csOnComplete = onComplete || null;

    $('cs-title').textContent = cleanText(stageStory.title || `CỐT TRUYỆN ${storyKey}`);
    syncCutsceneVoiceBtn();
    if (stageStory.ostKey) {
      safeAudio('playCampaignOst', stageStory.ostKey);
    }
    cutsceneOverlay.classList.remove('hidden');
    renderCutsceneSlide(0);
  }

  if ($('btn-cs-next')) $('btn-cs-next').addEventListener('click', advanceCutscene);
  if ($('cs-stage')) $('cs-stage').addEventListener('click', advanceCutscene);
  if ($('btn-cs-skip')) {
    $('btn-cs-skip').addEventListener('click', () => {
      safeAudio('playClick');
      closeCutscene(true);
    });
  }
  if ($('btn-cs-voice')) {
    $('btn-cs-voice').addEventListener('click', () => {
      safeAudio('playClick');
      const cur = !!safeAudio('isStoryVoiceMuted');
      safeAudio('setStoryVoiceMuted', !cur);
      syncCutsceneVoiceBtn();
    });
  }

  function showEpilogueCard() {
    if (epilogueOverlay) {
      epilogueOverlay.classList.remove('hidden');
    }
  }

  if ($('btn-epilogue-home')) {
    $('btn-epilogue-home').addEventListener('click', () => {
      safeAudio('playClick');
      if (epilogueOverlay) epilogueOverlay.classList.add('hidden');
      safeAudio('stopStoryVoice');
      safeAudio('stopCampaignOst');
      exitMatchToMenu();
    });
  }

  if ($('btn-pm-story')) {
    $('btn-pm-story').addEventListener('click', () => {
      safeAudio('playClick');
      playCutscene(String(selectedCampaignId), () => {
        safeAudio('stopStoryVoice');
        safeAudio('stopCampaignOst');
        safeAudio('setMusicContext', 'submenu');
      });
    });
  }

  // =========================================================================
  // 1. TITLE SCREEN INTERACTIONS & FULL-WIDTH HOVER RIBBON
  // =========================================================================
  const titleLogoImg = $('title-logo-img');
  const titleLogoFallback = $('title-logo-fallback');
  titleLogoImg.addEventListener('error', () => {
    titleLogoImg.classList.add('hidden');
    titleLogoFallback.classList.remove('hidden');
  });

  const hoverRibbon = $('title-hover-ribbon');
  const hoverDesc = $('title-hover-desc');
  const titleMenuList = $('title-menu-list');
  const titleMenuItems = Array.from(titleMenuList.querySelectorAll('.title-menu-item'));

  function showTitleRibbonFor(btn) {
    const shellRect = stageShell.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const centerY = btnRect.top - shellRect.top + btnRect.height / 2;
    hoverRibbon.style.top = `${Math.round(centerY - 29)}px`;
    hoverDesc.textContent = btn.dataset.desc || '';
    hoverRibbon.classList.remove('hidden');
    titleMenuItems.forEach((b) => b.classList.toggle('hovered', b === btn));
  }

  function hideTitleRibbon() {
    hoverRibbon.classList.add('hidden');
    titleMenuItems.forEach((b) => b.classList.remove('hovered'));
  }

  titleMenuItems.forEach((btn) => {
    btn.addEventListener('mouseenter', () => showTitleRibbonFor(btn));
    btn.addEventListener('focus', () => showTitleRibbonFor(btn));
    btn.addEventListener('click', () => {
      safeAudio('playClick');
      const target = btn.dataset.screen;
      if (target === 'settings') settingsReturnTo = 'title';
      if (target === 'singleplayer') {
        spSubTab = 'campaign';
        campaignStep = 'select';
      }
      showScreen(target, true);
    });
  });

  titleMenuList.addEventListener('mouseleave', hideTitleRibbon);

  // Pause Menu Title-Screen-Style Hover Ribbon
  const pauseHoverRibbon = $('pause-hover-ribbon');
  const pauseHoverDesc = $('pause-hover-desc');
  const pauseMenuList = $('pause-menu-list');
  const pauseMenuItems = Array.from(document.querySelectorAll('.pause-menu-item'));

  function showPauseRibbonFor(btn) {
    if (!pauseHoverRibbon) return;
    const shellRect = stageShell.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const centerY = btnRect.top - shellRect.top + btnRect.height / 2;
    pauseHoverRibbon.style.top = `${Math.round(centerY - 29)}px`;
    if (pauseHoverDesc) pauseHoverDesc.textContent = btn.dataset.desc || '';
    pauseHoverRibbon.classList.remove('hidden');
    pauseMenuItems.forEach((b) => b.classList.toggle('hovered', b === btn));
  }

  function hidePauseRibbon() {
    if (!pauseHoverRibbon) return;
    pauseHoverRibbon.classList.add('hidden');
    pauseMenuItems.forEach((b) => b.classList.remove('hovered'));
  }

  pauseMenuItems.forEach((btn) => {
    btn.addEventListener('mouseenter', () => showPauseRibbonFor(btn));
    btn.addEventListener('focus', () => showPauseRibbonFor(btn));
  });
  if (pauseMenuList) pauseMenuList.addEventListener('mouseleave', hidePauseRibbon);

  // Title Screen BGM Selector Widget
  const titleBgmName = $('title-bgm-name');
  const titleBgmBars = $('title-bgm-bars');
  const btnTitleBgmNext = $('btn-title-bgm-next');
  const btnTitleBgmMute = $('btn-title-bgm-mute');
  const icoBgmOn = $('ico-bgm-on');
  const icoBgmOff = $('ico-bgm-off');

  function syncTitleBgmWidget() {
    if (!titleBgmName) return;
    const trackName = safeAudio('getCurrentTrackName') || 'Heavy Caliber';
    const enabled = safeAudio('isMusicEnabled') !== false;
    const vol = Number(safeAudio('getMusicVolume') ?? 0.35);
    const muted = !enabled || vol <= 0.001;
    titleBgmName.textContent = trackName;
    if (titleBgmBars) titleBgmBars.classList.toggle('muted', muted);
    if (icoBgmOn) icoBgmOn.classList.toggle('hidden', muted);
    if (icoBgmOff) icoBgmOff.classList.toggle('hidden', !muted);
  }

  if (btnTitleBgmNext) {
    btnTitleBgmNext.addEventListener('click', () => {
      safeAudio('playClick');
      safeAudio('switchMenuTrack');
      syncTitleBgmWidget();
    });
  }

  if (btnTitleBgmMute) {
    btnTitleBgmMute.addEventListener('click', () => {
      safeAudio('playClick');
      const enabled = safeAudio('isMusicEnabled') !== false;
      safeAudio('setMusicEnabled', !enabled);
      syncTitleBgmWidget();
    });
  }

  window.addEventListener('pointerdown', () => {
    setTimeout(syncTitleBgmWidget, 60);
  }, { once: true });
  syncTitleBgmWidget();

  // =========================================================================
  // SHARED HELPERS: MAP SELECTORS & COLOR SWATCHES
  // =========================================================================
  function populateMapSelect(selectEl, defaultId = 'sakura') {
    selectEl.innerHTML = '';
    MAP_IDS.forEach((id) => {
      const m = MAPS[id];
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = cleanText((m && m.name) || id);
      if (id === defaultId) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  function renderColorSwatches(container, activeColor, onPick) {
    container.innerHTML = '';
    COLOR_PALETTE.forEach((hex) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `color-swatch${hex.toLowerCase() === String(activeColor || '').toLowerCase() ? ' active' : ''}`;
      b.style.background = hex;
      b.title = `Màu ${hex}`;
      b.addEventListener('click', () => {
        safeAudio('playClick');
        onPick(hex);
      });
      container.appendChild(b);
    });
  }

  function savePlayerProfile() {
    LS.set('km_player_name', playerProfile.name);
    LS.set('km_melee', playerProfile.meleeWeapon);
    LS.set('km_pistol', playerProfile.pistolWeapon);
    LS.set('km_perk', playerProfile.perk);
    LS.set('km_color', playerProfile.color);
    LS.set('km_hat', playerProfile.hat);
    LS.set('km_shirt', playerProfile.shirt);
    LS.set('km_face', playerProfile.face);
  }

  // =========================================================================
  // LIVE CANVAS2D MINI-AVATAR RENDERER (16 Hats + 16 Shirts + 16 Faces)
  // =========================================================================
  function getOutfitName(cat, id) {
    const list = OUTFITS[cat] || [];
    const found = list.find((o) => o.id === id);
    return found ? cleanText(found.name) : 'Mặc định';
  }

  function formatOutfitSummary(profile) {
    const parts = [];
    if (profile.hat && profile.hat !== 'none') parts.push(getOutfitName('hats', profile.hat));
    if (profile.shirt && profile.shirt !== 'none') parts.push(getOutfitName('shirts', profile.shirt));
    if (profile.face && profile.face !== 'classic') parts.push(getOutfitName('faces', profile.face));
    return parts.length ? parts.join(' · ') : 'Mặc định';
  }

  function drawMiniAvatar(canvas, opts) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.58;
    const col = opts.color || '#f77f00';
    const hat = opts.hat || 'none';
    const shirt = opts.shirt || 'none';
    const face = opts.face || 'classic';

    ctx.save();
    // Feet
    ctx.fillStyle = '#181c24';
    ctx.strokeStyle = '#0b0d12';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx - 7, cy + 20, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 7, cy + 20, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Royal cape behind torso
    if (shirt === 'royal_cape') {
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#111';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 4);
      ctx.lineTo(cx - 21, cy + 19);
      ctx.lineTo(cx + 15, cy + 19);
      ctx.lineTo(cx + 12, cy - 4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Bean body
    ctx.fillStyle = col;
    ctx.strokeStyle = '#111319';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(cx - 14, cy - 18, 28, 36, [13, 13, 9, 9]);
    ctx.fill();
    ctx.stroke();

    // --- 16 SHIRTS ---
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cx - 13, cy - 17, 26, 34, [12, 12, 8, 8]);
    ctx.clip();
    if (shirt === 'tuxedo') {
      ctx.fillStyle = '#181a20'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx - 4, cy + 1); ctx.lineTo(cx + 4, cy + 1); ctx.lineTo(cx, cy + 11); ctx.fill();
      ctx.fillStyle = '#e03131'; ctx.fillRect(cx - 3, cy + 2, 6, 3);
    } else if (shirt === 'red_gi') {
      ctx.fillStyle = '#dc2626'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#111'; ctx.fillRect(cx - 14, cy + 11, 28, 3.5);
    } else if (shirt === 'cyber_jacket') {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#22e5ff'; ctx.fillRect(cx - 14, cy + 1, 28, 2.5); ctx.fillRect(cx - 2, cy + 1, 4, 18);
    } else if (shirt === 'camo_vest') {
      ctx.fillStyle = '#4d5d3b'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#2c3622'; ctx.fillRect(cx - 10, cy + 4, 8, 5); ctx.fillRect(cx + 3, cy + 10, 9, 5);
    } else if (shirt === 'hoodie') {
      ctx.fillStyle = '#334155'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(cx - 4, cy + 2, 2, 7); ctx.fillRect(cx + 2, cy + 2, 2, 7);
    } else if (shirt === 'pirate_coat') {
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(cx - 2, cy + 1, 4, 18);
    } else if (shirt === 'armor_plate') {
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#475569'; ctx.fillRect(cx - 14, cy + 8, 28, 2.5);
    } else if (shirt === 'flame_tee') {
      ctx.fillStyle = '#1c1917'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#ff6b00'; ctx.beginPath(); ctx.moveTo(cx - 14, cy + 18); ctx.lineTo(cx - 7, cy + 7); ctx.lineTo(cx, cy + 14); ctx.lineTo(cx + 7, cy + 5); ctx.lineTo(cx + 14, cy + 18); ctx.fill();
    } else if (shirt === 'toxic_hazmat') {
      ctx.fillStyle = '#eab308'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#111'; ctx.fillRect(cx - 14, cy + 9, 28, 3);
    } else if (shirt === 'steam_vest') {
      ctx.fillStyle = '#78350f'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(cx, cy + 7, 2.5, 0, Math.PI * 2); ctx.arc(cx, cy + 14, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (shirt === 'ninja_suit') {
      ctx.fillStyle = '#111827'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(cx - 12, cy + 2); ctx.lineTo(cx + 12, cy + 17); ctx.stroke();
    } else if (shirt === 'gold_trim') {
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(cx - 14, cy + 1, 28, 3); ctx.fillRect(cx - 14, cy + 14, 28, 3);
    } else if (shirt === 'neon_stripes') {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#ff006e'; ctx.fillRect(cx - 14, cy + 4, 28, 2.5);
      ctx.fillStyle = '#22e5ff'; ctx.fillRect(cx - 14, cy + 11, 28, 2.5);
    } else if (shirt === 'frost_parka') {
      ctx.fillStyle = '#0284c7'; ctx.fillRect(cx - 14, cy + 1, 28, 18);
      ctx.fillStyle = '#e0f2fe'; ctx.fillRect(cx - 14, cy + 1, 28, 4);
    }
    ctx.restore();

    // --- 16 FACES ---
    const ey = cy - 7;
    if (face === 'cool_shades') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 10, ey - 3, 9, 6); ctx.fillRect(cx + 1, ey - 3, 9, 6);
      ctx.fillRect(cx - 1, ey - 1, 2, 2);
    } else if (face === 'cyber_visor' || face === 'visor_smile') {
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(cx - 11, ey - 3.5, 22, 7, 3); ctx.fill(); ctx.stroke();
      if (face === 'visor_smile') {
        ctx.strokeStyle = '#111'; ctx.beginPath(); ctx.arc(cx + 1, ey + 7, 4, 0.1, Math.PI - 0.1); ctx.stroke();
      }
    } else if (face === 'cyclops') {
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(cx - 10, ey - 3, 20, 6, 3); ctx.fill(); ctx.stroke();
    } else if (face === 'star_eyes') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx - 4, ey, 3.2, 0, Math.PI * 2); ctx.arc(cx + 6, ey, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (face === 'skull_paint') {
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(cx + 1, ey + 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - 3, ey, 2.5, 0, Math.PI * 2); ctx.arc(cx + 5, ey, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.ellipse(cx - 3.5, ey, 2.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      if (face === 'wink') {
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + 3, ey); ctx.lineTo(cx + 8, ey); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(cx + 5.5, ey, 2.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (face === 'angry' || face === 'determined') {
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - 7, ey - 5); ctx.lineTo(cx - 1, ey - 2.5); ctx.moveTo(cx + 9, ey - 5); ctx.lineTo(cx + 3, ey - 2.5); ctx.stroke();
      }
      if (face === 'happy_grin') {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(cx + 1, ey + 5, 4.5, 0, Math.PI); ctx.fill(); ctx.stroke();
      } else if (face === 'smirk') {
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx - 2, ey + 7); ctx.quadraticCurveTo(cx + 3, ey + 8, cx + 7, ey + 4.5); ctx.stroke();
      } else if (face === 'scarred') {
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx + 3, ey - 5); ctx.lineTo(cx + 8, ey + 5); ctx.stroke();
      } else if (face === 'mustache') {
        ctx.fillStyle = '#292524';
        ctx.beginPath(); ctx.ellipse(cx - 1, ey + 6, 4.5, 2, -0.2, 0, Math.PI * 2); ctx.ellipse(cx + 4, ey + 6, 4.5, 2, 0.2, 0, Math.PI * 2); ctx.fill();
      } else if (face === 'ninja_mask' || face === 'bandana') {
        ctx.fillStyle = face === 'ninja_mask' ? '#111827' : '#b91c1c';
        ctx.fillRect(cx - 13, ey + 3, 26, 9);
      }
    }

    // --- 16 HATS ---
    const hy = cy - 18;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    if (hat === 'top_hat') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(cx - 16, hy - 2, 32, 4); ctx.strokeRect(cx - 16, hy - 2, 32, 4);
      ctx.fillRect(cx - 10, hy - 16, 20, 14); ctx.strokeRect(cx - 10, hy - 16, 20, 14);
      ctx.fillStyle = '#e03131'; ctx.fillRect(cx - 10, hy - 5, 20, 3);
    } else if (hat === 'straw_hat') {
      ctx.fillStyle = '#eab308';
      ctx.beginPath(); ctx.ellipse(cx, hy, 19, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, hy, 11, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(cx - 11, hy - 3, 22, 3);
    } else if (hat === 'crown') {
      ctx.fillStyle = '#ffd700';
      ctx.beginPath(); ctx.moveTo(cx - 11, hy + 1); ctx.lineTo(cx - 12, hy - 11); ctx.lineTo(cx - 5, hy - 5); ctx.lineTo(cx, hy - 13); ctx.lineTo(cx + 5, hy - 5); ctx.lineTo(cx + 12, hy - 11); ctx.lineTo(cx + 11, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hat === 'viking') {
      ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(cx, hy + 1, 13, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(cx - 11, hy - 4); ctx.lineTo(cx - 20, hy - 13); ctx.lineTo(cx - 9, hy - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 11, hy - 4); ctx.lineTo(cx + 20, hy - 13); ctx.lineTo(cx + 9, hy - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hat === 'cyber_helm') {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(cx, hy + 2, 14, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22e5ff'; ctx.fillRect(cx - 3, hy - 13, 6, 11);
    } else if (hat === 'ninja_band') {
      ctx.fillStyle = '#dc2626'; ctx.fillRect(cx - 14, hy + 1, 28, 5); ctx.strokeRect(cx - 14, hy + 1, 28, 5);
    } else if (hat === 'cowboy') {
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.ellipse(cx, hy, 20, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(cx - 10, hy - 11, 20, 11, [5, 5, 0, 0]); ctx.fill(); ctx.stroke();
    } else if (hat === 'pirate') {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.moveTo(cx - 18, hy + 1); ctx.quadraticCurveTo(cx, hy - 16, cx + 18, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, hy - 5, 3, 0, Math.PI * 2); ctx.fill();
    } else if (hat === 'beanie') {
      ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.arc(cx, hy + 2, 13, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9d5ff'; ctx.beginPath(); ctx.arc(cx, hy - 12, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (hat === 'halo') {
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, hy - 8, 13, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (hat === 'devil_horns') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.moveTo(cx - 9, hy + 1); ctx.lineTo(cx - 14, hy - 11); ctx.lineTo(cx - 4, hy - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 9, hy + 1); ctx.lineTo(cx + 14, hy - 11); ctx.lineTo(cx + 4, hy - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hat === 'chef') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 11, hy - 5, 22, 6); ctx.strokeRect(cx - 11, hy - 5, 22, 6);
      ctx.beginPath(); ctx.arc(cx - 6, hy - 8, 6, 0, Math.PI * 2); ctx.arc(cx, hy - 11, 7, 0, Math.PI * 2); ctx.arc(cx + 6, hy - 8, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (hat === 'pilot_goggles') {
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(cx, hy + 2, 13, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(cx - 5, hy - 2, 4, 0, Math.PI * 2); ctx.arc(cx + 5, hy - 2, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (hat === 'samurai') {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(cx - 17, hy + 1); ctx.lineTo(cx, hy - 11); ctx.lineTo(cx + 17, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx, hy - 8, 4, 0, Math.PI * 2); ctx.fill();
    } else if (hat === 'santa') {
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(cx - 13, hy + 1); ctx.lineTo(cx + 4, hy - 14); ctx.lineTo(cx + 13, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 14, hy - 1, 28, 4); ctx.beginPath(); ctx.arc(cx + 6, hy - 14, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // 48-OUTFIT PICKER MODAL (16 Hats / 16 Shirts / 16 Faces)
  // =========================================================================
  let outfitTarget = null;
  let outfitActiveCat = 'hat';

  function openOutfitPicker(target, initialCat = 'hat') {
    outfitTarget = target;
    outfitActiveCat = initialCat || 'hat';
    $('outfit-modal-title').textContent = target.title || 'TRANG PHỤC CHIẾN BINH (48 MÓN)';
    modals.outfit.classList.remove('hidden');
    triggerReflowAnim(modals.outfit.querySelector('.gm3-modal-window'), 'modal-pop');
    renderOutfitGrid();
  }

  function renderOutfitGrid() {
    if (!outfitTarget) return;
    const cur = outfitTarget.getOutfit();
    document.querySelectorAll('#outfit-tabs .wlib-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.ocat === outfitActiveCat);
    });

    const listKey = outfitActiveCat === 'hat' ? 'hats' : outfitActiveCat === 'shirt' ? 'shirts' : 'faces';
    const items = OUTFITS[listKey] || [];
    const activeVal = cur[outfitActiveCat] || (outfitActiveCat === 'face' ? 'classic' : 'none');

    const grid = $('outfit-grid');
    grid.innerHTML = '';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `outfit-tile${item.id === activeVal ? ' selected' : ''}`;
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 74;
      cv.className = 'char-mini-canvas';
      const previewOpts = {
        color: cur.color || '#f77f00',
        hat: outfitActiveCat === 'hat' ? item.id : (cur.hat || 'none'),
        shirt: outfitActiveCat === 'shirt' ? item.id : (cur.shirt || 'none'),
        face: outfitActiveCat === 'face' ? item.id : (cur.face || 'classic')
      };
      drawMiniAvatar(cv, previewOpts);
      const label = document.createElement('span');
      label.textContent = cleanText(item.name);
      btn.appendChild(cv);
      btn.appendChild(label);
      btn.addEventListener('click', () => {
        safeAudio('playClick');
        outfitTarget.setOutfit(outfitActiveCat, item.id);
        outfitTarget.onChange && outfitTarget.onChange();
        renderOutfitGrid();
      });
      grid.appendChild(btn);
    });
  }

  document.querySelectorAll('#outfit-tabs .wlib-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      safeAudio('playClick');
      outfitActiveCat = tab.dataset.ocat;
      renderOutfitGrid();
    });
  });

  $('btn-outfit-close').addEventListener('click', () => { safeAudio('playClick'); modals.outfit.classList.add('hidden'); });
  $('btn-outfit-done').addEventListener('click', () => { safeAudio('playClick'); modals.outfit.classList.add('hidden'); });

  // =========================================================================
  // 100-WEAPON LIBRARY MODAL (5-Bar Stat Card + Subcategory Filter Pills)
  // =========================================================================
  let weaponLibTarget = null;
  let wlibActiveCat = 'pistol';
  let wlibSubcat = 'all';
  let wlibFocusedId = DEFAULT_PISTOL;

  function openWeaponLibrary(target) {
    weaponLibTarget = target;
    $('wlib-title').textContent = target.title || 'THƯ VIỆN 100 VŨ KHÍ (WEAPON LIBRARY)';
    wlibActiveCat = 'pistol';
    wlibSubcat = 'all';
    wlibFocusedId = target.getLoadout().pistolWeapon || DEFAULT_PISTOL;
    modals.weaponLib.classList.remove('hidden');
    triggerReflowAnim(modals.weaponLib.querySelector('.gm3-modal-window'), 'modal-pop');
    renderWeaponLib();
  }

  function renderSubcatPills(container, activeSubcat, onPick) {
    container.innerHTML = '';
    SUBCAT_FILTERS.forEach((sc) => {
      const count = sc.id === 'all'
        ? ALL_PRIMARY_IDS.length
        : ALL_PRIMARY_IDS.filter((id) => matchesSubcat(WEAPONS[id], sc.id)).length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `subcat-pill${activeSubcat === sc.id ? ' active' : ''}`;
      b.textContent = sc.id === 'all' ? `${sc.label} (${count})` : sc.label;
      b.addEventListener('click', () => {
        safeAudio('playClick');
        onPick(sc.id);
      });
      container.appendChild(b);
    });
  }

  function renderWeaponLib() {
    if (!weaponLibTarget) return;
    const loadout = weaponLibTarget.getLoadout();

    document.querySelectorAll('#wlib-tabs .wlib-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.wcat === wlibActiveCat);
    });

    const subcatBar = $('wlib-subcats');
    subcatBar.classList.toggle('hidden', wlibActiveCat !== 'primary');
    if (wlibActiveCat === 'primary') {
      renderSubcatPills(subcatBar, wlibSubcat, (nextSc) => {
        wlibSubcat = nextSc;
        renderWeaponLib();
      });
    }

    const ids = wlibActiveCat === 'melee'
      ? MELEE_IDS
      : wlibActiveCat === 'pistol'
        ? PISTOL_IDS
        : ALL_PRIMARY_IDS.filter((id) => matchesSubcat(WEAPONS[id], wlibSubcat));

    if (!ids.includes(wlibFocusedId)) wlibFocusedId = ids[0] || DEFAULT_PISTOL;

    const grid = $('wlib-grid');
    grid.innerHTML = '';
    ids.forEach((id) => {
      const w = WEAPONS[id];
      if (!w) return;
      const isEquipped = (w.category === 'melee' && loadout.meleeWeapon === id) ||
        (w.category === 'pistol' && loadout.pistolWeapon === id);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `wlib-item${id === wlibFocusedId ? ' focused' : ''}${isEquipped ? ' equipped' : ''}`;
      item.innerHTML = `
        ${isEquipped ? '<span class="wlib-eq-dot">ĐANG DÙNG</span>' : ''}
        <img src="/assets/weapons/${id}.png" alt="${escapeAttr(w.name)}" />
        <span>${escapeAttr(cleanText(w.name))}</span>
      `;
      item.addEventListener('mouseenter', () => {
        wlibFocusedId = id;
        updateWeaponDetailCard(id);
        grid.querySelectorAll('.wlib-item').forEach((el) => el.classList.remove('focused'));
        item.classList.add('focused');
      });
      item.addEventListener('click', () => {
        safeAudio('playClick');
        wlibFocusedId = id;
        if (w.category === 'melee') weaponLibTarget.setMelee(id);
        else if (w.category === 'pistol') weaponLibTarget.setPistol(id);
        weaponLibTarget.onChange && weaponLibTarget.onChange();
        renderWeaponLib();
      });
      grid.appendChild(item);
    });

    updateWeaponDetailCard(wlibFocusedId);
  }

  function updateWeaponDetailCard(id) {
    const w = WEAPONS[id];
    if (!w || !weaponLibTarget) return;
    const loadout = weaponLibTarget.getLoadout();
    const stats = getWeaponStats(w);

    $('wlib-detail-img').src = `/assets/weapons/${id}.png`;
    $('wlib-detail-name').textContent = cleanText(w.name);
    $('wlib-detail-cat').textContent = w.category === 'melee'
      ? 'DAO CẬN CHIẾN (Ô 1)'
      : w.category === 'pistol'
        ? 'SÚNG LỤC KHỞI ĐẦU (Ô 2)'
        : 'SÚNG CHÍNH (NHẶT TỪ HÒM)';
    const themeEl = $('wlib-detail-theme');
    if (themeEl) {
      themeEl.textContent = THEME_LABELS[w.theme] || String(w.theme || 'ARCADE').toUpperCase();
    }
    $('wlib-detail-skill').textContent = `Skill: ${cleanText(w.skillName || 'Đặc biệt')} (CD ${w.skillCD || 5}s)`;

    const bars = $('wlib-bars');
    ['damage', 'knockback', 'fireRate', 'ammo', 'reload'].forEach((key) => {
      const fill = bars.querySelector(`.stat-fill[data-stat="${key}"]`);
      if (fill) fill.style.width = `${Math.max(8, Math.min(100, stats[key] || 50))}%`;
    });

    const equipBtn = $('btn-wlib-equip');
    const statusEl = $('wlib-equip-status');
    if (w.category === 'primary') {
      equipBtn.disabled = true;
      equipBtn.textContent = 'RƠI NGẪU NHIÊN TỪ HÒM TRONG TRẬN';
      statusEl.textContent = `Đạn: ${w.ammo} viên · Có thể Bật/Tắt trong Custom Options.`;
    } else {
      const already = (w.category === 'melee' && loadout.meleeWeapon === id) ||
        (w.category === 'pistol' && loadout.pistolWeapon === id);
      equipBtn.disabled = false;
      equipBtn.textContent = already ? 'ĐANG TRANG BỊ' : 'TRANG BỊ VŨ KHÍ NÀY';
      statusEl.textContent = already ? 'Vũ khí này đã được chọn cho ô trang bị.' : 'Nhấp để trang bị ngay cho nhân vật.';
    }
  }

  document.querySelectorAll('#wlib-tabs .wlib-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      safeAudio('playClick');
      wlibActiveCat = tab.dataset.wcat;
      renderWeaponLib();
    });
  });

  $('btn-wlib-equip').addEventListener('click', () => {
    if (!weaponLibTarget) return;
    const w = WEAPONS[wlibFocusedId];
    if (!w || w.category === 'primary') return;
    safeAudio('playClick');
    if (w.category === 'melee') weaponLibTarget.setMelee(w.id);
    else if (w.category === 'pistol') weaponLibTarget.setPistol(w.id);
    weaponLibTarget.onChange && weaponLibTarget.onChange();
    renderWeaponLib();
  });

  $('btn-wlib-close').addEventListener('click', () => {
    safeAudio('playClick');
    modals.weaponLib.classList.add('hidden');
  });

  // =========================================================================
  // 6-PERK DIAMOND MODAL
  // =========================================================================
  let perkTarget = null;

  function openPerkPicker(target) {
    perkTarget = target;
    $('perk-modal-title').textContent = target.title || 'CHỌN PERK BỔ TRỢ';
    modals.perk.classList.remove('hidden');
    triggerReflowAnim(modals.perk.querySelector('.gm3-modal-window'), 'modal-pop');
    renderPerkGrid();
  }

  function renderPerkGrid() {
    if (!perkTarget) return;
    const activePerk = perkTarget.getPerk() || 'none';
    const grid = $('perk-grid');
    grid.innerHTML = '';

    const perkList = Object.values(PERKS);
    perkList.forEach((pk) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `perk-card${pk.id === activePerk ? ' selected' : ''}`;
      const iconHtml = pk.id === 'none'
        ? '<span>NONE</span>'
        : `<img src="/assets/icons/perk_${pk.id}.png?v=11" alt="${escapeAttr(cleanText(pk.name))}" onerror="this.style.display='none'" />`;

      card.innerHTML = `
        <div class="perk-diamond"><div class="perk-diamond-inner">${iconHtml}</div></div>
        <strong>${escapeAttr(cleanText(pk.name))}</strong>
      `;
      card.addEventListener('mouseenter', () => {
        $('perk-desc-box').textContent = `${cleanText(pk.name)}: ${cleanText(pk.desc)}`;
      });
      card.addEventListener('click', () => {
        safeAudio('playClick');
        perkTarget.setPerk(pk.id);
        perkTarget.onChange && perkTarget.onChange();
        modals.perk.classList.add('hidden');
      });
      grid.appendChild(card);
    });

    const cur = PERKS[activePerk] || perkList[0];
    if (cur) $('perk-desc-box').textContent = `${cleanText(cur.name)}: ${cleanText(cur.desc)}`;
  }

  $('btn-perk-close').addEventListener('click', () => {
    safeAudio('playClick');
    modals.perk.classList.add('hidden');
  });

  // =========================================================================
  // 2. SINGLE PLAYER: 2-STEP CAMPAIGN (10 STAGES) + QUICK SOLO
  // =========================================================================
  populateMapSelect($('qs-map'), 'sakura');

  function isStageUnlocked(stageId) {
    return stageId <= campaignUnlocked;
  }

  function renderSinglePlayerView() {
    $('sp-tab-campaign').classList.toggle('active', spSubTab === 'campaign');
    $('sp-tab-quick').classList.toggle('active', spSubTab === 'quick');

    const inCampaignSelect = spSubTab === 'campaign' && campaignStep === 'select';
    const inCampaignPrematch = spSubTab === 'campaign' && campaignStep === 'prematch';
    const inQuick = spSubTab === 'quick';

    $('sp-campaign-select').classList.toggle('hidden', !inCampaignSelect);
    $('sp-campaign-prematch').classList.toggle('hidden', !inCampaignPrematch);
    $('sp-panel-quick').classList.toggle('hidden', !inQuick);

    $('btn-sp-start').classList.toggle('hidden', inCampaignSelect);
    $('btn-sp-back').querySelector('span').textContent = inCampaignPrematch ? 'Chọn màn khác' : 'Back';

    if (inCampaignSelect) {
      renderCampaignGrid();
      updateCampaignHoverMap(hoveredCampaignId, false);
    } else if (inCampaignPrematch) {
      renderCampaignPrematch();
    } else if (inQuick) {
      updateQuickSoloMapPreview();
      syncAllProfileLoadoutUI();
    }
  }

  function setSinglePlayerTab(tab) {
    if (spSubTab === tab && (tab !== 'campaign' || campaignStep === 'select')) return;
    spSubTab = tab;
    if (tab === 'campaign') campaignStep = 'select';
    playScreenTransition(() => renderSinglePlayerView());
  }

  $('sp-tab-campaign').addEventListener('click', () => { safeAudio('playClick'); setSinglePlayerTab('campaign'); });
  $('sp-tab-quick').addEventListener('click', () => { safeAudio('playClick'); setSinglePlayerTab('quick'); });

  function updateCampaignHoverMap(stageId, animate = true) {
    const st = CAMPAIGN_STAGES.find((s) => s.id === stageId) || CAMPAIGN_STAGES[0];
    if (!st) return;
    hoveredCampaignId = st.id;
    const map = getMapInfo(st.mapId);
    const img = $('camp-hover-map-img');
    const newSrc = getMapImage(st.mapId);
    if (img.getAttribute('src') !== newSrc) {
      img.src = newSrc;
      if (animate) triggerReflowAnim(img, 'map-swap-anim');
    } else if (animate) {
      triggerReflowAnim(img, 'map-swap-anim');
    }
    $('camp-hover-map-ico').src = getMapIcon(st.mapId);
    $('camp-hover-stage-num').textContent = `MÀN ${st.id} / ${TOTAL_STAGES}${st.bossMusic ? ' · TRẬN BOSS CUỐI' : ''}`;
    $('camp-hover-map-name').textContent = cleanText(map.name || st.mapId);
  }

  function renderCampaignGrid() {
    const grid = $('campaign-grid');
    grid.innerHTML = '';

    CAMPAIGN_STAGES.forEach((st) => {
      const unlocked = isStageUnlocked(st.id);
      const cleared = st.id < campaignUnlocked;
      const isBoss = !!st.bossMusic || st.id === TOTAL_STAGES;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `camp-bar ${unlocked ? 'unlocked' : 'locked'}${isBoss ? ' boss-stage' : ''}`;

      let statusHtml = '';
      if (!unlocked) {
        statusHtml = '<img class="ui-ico sm" src="/assets/icons/ui_lock.png?v=11" alt="Locked" />';
      } else if (isBoss) {
        statusHtml = '<img class="ui-ico md" src="/assets/icons/icon_boss.png?v=11" alt="Boss" />';
      } else if (cleared) {
        statusHtml = '<span class="camp-cleared-check" aria-label="Cleared"></span>';
      }

      const shortTitle = cleanText(st.name).replace(/^Màn\s+\d+\s*[—-]\s*/i, '');
      btn.innerHTML = `
        <img class="map-ico sm" src="${getMapIcon(st.mapId)}" alt="" onerror="this.style.display='none'" />
        <span class="camp-num">${st.id}</span>
        <div class="camp-info">
          <strong>${escapeAttr(shortTitle)}</strong>
          <span>${escapeAttr(cleanText(st.rulesText || st.subtitle || ''))}</span>
        </div>
        <div class="camp-status-icon">${statusHtml}</div>
      `;

      // Hover ANY stage smoothly previews its map!
      btn.addEventListener('mouseenter', () => {
        if (hoveredCampaignId !== st.id) updateCampaignHoverMap(st.id, true);
      });
      btn.addEventListener('focus', () => {
        if (hoveredCampaignId !== st.id) updateCampaignHoverMap(st.id, true);
      });

      if (unlocked) {
        btn.addEventListener('click', () => {
          safeAudio('playClick');
          selectedCampaignId = st.id;
          hoveredCampaignId = st.id;
          playScreenTransition(() => {
            campaignStep = 'prematch';
            renderSinglePlayerView();
          });
        });
      }
      grid.appendChild(btn);
    });
  }

  function renderCampaignPrematch() {
    const st = CAMPAIGN_STAGES.find((s) => s.id === selectedCampaignId) || CAMPAIGN_STAGES[0];
    if (!st) return;
    const map = getMapInfo(st.mapId);
    const diffLabel = (BOT_DIFFICULTIES[st.difficulty] && BOT_DIFFICULTIES[st.difficulty].label) || st.difficulty;

    $('pm-mode-solo').classList.toggle('active', !campaignCoop2P);
    $('pm-mode-coop').classList.toggle('active', campaignCoop2P);
    $('pm-player-tabs').classList.toggle('hidden', !campaignCoop2P);
    $('pm-solo-tag').classList.toggle('hidden', campaignCoop2P);
    if (!campaignCoop2P) pmActivePlayerIdx = 1;
    $('pm-tab-p1').classList.toggle('active', pmActivePlayerIdx === 1);
    $('pm-tab-p2').classList.toggle('active', pmActivePlayerIdx === 2);

    const activeProf = getActivePmProfile();
    $('pm-player-name').value = activeProf.name;
    $('pm-map-img').src = getMapImage(st.mapId);
    $('pm-map-ico').src = getMapIcon(st.mapId);
    $('pm-map-name').textContent = cleanText(map.name || st.mapId);

    const humanList = campaignCoop2P
      ? [{ ...playerProfile, id: 'p1' }, { ...player2Profile, id: 'p2' }]
      : [{ ...playerProfile, id: 'p1' }];
    const previewCfg = buildCampaignConfig(st.id, humanList);

    $('pm-stage-badge').textContent = `MÀN ${st.id} / ${TOTAL_STAGES}${campaignCoop2P ? ' · 2P CO-OP' : ''}`;
    $('pm-diff-badge').textContent = `AI Lv.${st.aiLevel || st.id} · ${diffLabel}`;
    $('pm-stage-name').textContent = cleanText(st.name);
    $('pm-stage-sub').textContent = cleanText(st.subtitle || '');
    const pStocks = previewCfg.playerStocks || st.stocks || 4;
    const eStocks = previewCfg.enemyStocks || st.stocks || 3;
    const enemyLabel = st.bossMusic ? 'Boss' : 'Bot';
    const enemies = (previewCfg.roster || []).filter((r) => r.isBot);
    if (campaignCoop2P) {
      $('pm-rules-desc').textContent = `2P Co-op (Đội Xanh · không bắn trúng đồng đội): Mỗi người chơi ${pStocks} mạng vs ${enemies.length} ${enemyLabel} (${eStocks} mạng). ${cleanText(st.subtitle || '')}`;
    } else {
      $('pm-rules-desc').textContent = cleanText(st.rulesText || st.subtitle || 'Đẩy đối thủ khỏi sàn đấu hoặc tích trên 300% sát thương để Overload KO!');
    }

    const tags = $('pm-rules-tags');
    tags.innerHTML = '';
    const addTag = (txt, isBoss = false, iconSrc = null) => {
      const span = document.createElement('span');
      span.className = `rule-tag${isBoss ? ' boss' : ''}`;
      span.innerHTML = `${iconSrc ? `<img class="ui-ico xs" src="${iconSrc}" alt="" />` : ''}<span>${escapeAttr(txt)}</span>`;
      tags.appendChild(span);
    };

    const heartText = pStocks === eStocks
      ? `Tất cả: ${pStocks}`
      : `${campaignCoop2P ? 'Mỗi bạn' : 'Bạn'}: ${pStocks} vs ${enemyLabel}: ${eStocks}`;
    addTag(heartText, false, '/assets/icons/ui_heart.png?v=11');
    if (campaignCoop2P) addTag('2P Co-op · Team Xanh vs Địch');
    else if (st.mode === 'tdm') addTag('Team Deathmatch');
    const mod = st.modifiers || {};
    if (mod.bombsOnly) addTag('Chỉ Bom 1.2s', false, '/assets/icons/ui_bomb.png?v=11');
    if (mod.invisBots) addTag('Bot Tàng Hình', false, '/assets/icons/pu_invis.png?v=11');
    if (mod.fastCrates) addTag('Mưa Hòm Hạng Nặng', false, '/assets/icons/ui_gun.png?v=11');
    if (mod.lowGravAll) addTag('Trọng Lực Thấp', false, '/assets/icons/pu_lowgrav.png?v=11');
    if (mod.startDamage) addTag(`Khởi đầu ${mod.startDamage}%`);
    if (st.bossMusic || mod.bossWeather === 'storm' || st.bossWeather === 'storm') {
      addTag('BOSS CUỐI · Bão Sấm & Sét Trời', true, '/assets/icons/icon_boss.png?v=11');
    }

    $('pm-enemies-list').textContent = `Đối thủ (${enemies.length}): ${enemies.map((e) => `${cleanText(e.name)} (${e.stocks})`).join(', ')}`;

    syncAllProfileLoadoutUI();
  }

  $('pm-mode-solo').addEventListener('click', () => {
    safeAudio('playClick');
    campaignCoop2P = false;
    pmActivePlayerIdx = 1;
    renderCampaignPrematch();
  });
  $('pm-mode-coop').addEventListener('click', () => {
    safeAudio('playClick');
    campaignCoop2P = true;
    renderCampaignPrematch();
  });
  $('pm-tab-p1').addEventListener('click', () => {
    safeAudio('playClick');
    pmActivePlayerIdx = 1;
    renderCampaignPrematch();
  });
  $('pm-tab-p2').addEventListener('click', () => {
    safeAudio('playClick');
    pmActivePlayerIdx = 2;
    renderCampaignPrematch();
  });

  function syncAllProfileLoadoutUI() {
    // Campaign Pre-Match card reflects active P1 or P2 profile
    const activePm = getActivePmProfile();
    const pmMelee = cleanText((WEAPONS[activePm.meleeWeapon] || {}).name || activePm.meleeWeapon);
    const pmPistol = cleanText((WEAPONS[activePm.pistolWeapon] || {}).name || activePm.pistolWeapon);
    const pmPk = PERKS[activePm.perk] || PERKS.none;
    const pmPkName = cleanText((pmPk && pmPk.name) || 'Không dùng');
    $('pm-loadout-summary').textContent = `${pmMelee} · ${pmPistol} · ${pmPkName}`;
    if ($('pm-outfit-summary')) $('pm-outfit-summary').textContent = formatOutfitSummary(activePm);

    const pmPerkHtml = pmPk && pmPk.id !== 'none'
      ? `<div class="char-preview-perk" title="${escapeAttr(pmPkName)}"><img src="/assets/icons/perk_${pmPk.id}.png?v=11" alt="" onerror="this.style.display='none'" /></div>`
      : '';
    const pmStage = $('pm-avatar-preview');
    pmStage.innerHTML = `
      <canvas class="char-mini-canvas" width="64" height="74"></canvas>
      <img class="char-preview-gun" src="/assets/weapons/${activePm.pistolWeapon}.png" alt="" />
      ${pmPerkHtml}
    `;
    drawMiniAvatar(pmStage.querySelector('canvas'), activePm);

    renderColorSwatches($('pm-loadout-swatches'), activePm.color, (hex) => {
      activePm.color = hex;
      if (activePm === playerProfile) {
        customState.slots[0].color = hex;
        savePlayerProfile();
        syncOnlineMemberLoadout();
      } else {
        savePlayer2Profile();
      }
      syncAllProfileLoadoutUI();
      syncMultiplayerLoadoutUI();
    });

    // Quick Solo always reflects P1 profile
    const mName = cleanText((WEAPONS[playerProfile.meleeWeapon] || {}).name || playerProfile.meleeWeapon);
    const pName = cleanText((WEAPONS[playerProfile.pistolWeapon] || {}).name || playerProfile.pistolWeapon);
    const pk = PERKS[playerProfile.perk] || PERKS.none;
    const pkName = cleanText((pk && pk.name) || 'Không dùng');
    $('qs-loadout-summary').textContent = `${mName} · ${pName} · ${pkName}`;
    if ($('qs-outfit-summary')) $('qs-outfit-summary').textContent = formatOutfitSummary(playerProfile);

    renderColorSwatches($('qs-loadout-swatches'), playerProfile.color, (hex) => {
      playerProfile.color = hex;
      customState.slots[0].color = hex;
      savePlayerProfile();
      syncOnlineMemberLoadout();
      syncAllProfileLoadoutUI();
      syncMultiplayerLoadoutUI();
    });
  }

  const profileOutfitTarget = (profRef = null) => {
    const prof = profRef || playerProfile;
    const isP1 = prof === playerProfile;
    return {
      title: isP1 ? 'TRANG PHỤC CHIẾN BINH P1 (48 MÓN)' : 'TRANG PHỤC CHIẾN BINH P2 (48 MÓN)',
      getOutfit: () => prof,
      setOutfit: (cat, id) => {
        prof[cat] = id;
        if (isP1) {
          customState.slots[0][cat] = id;
          savePlayerProfile();
          syncOnlineMemberLoadout();
        } else {
          savePlayer2Profile();
        }
      },
      onChange: () => { syncAllProfileLoadoutUI(); syncMultiplayerLoadoutUI(); }
    };
  };

  ['pm', 'qs', 'mp'].forEach((prefix) => {
    ['hat', 'shirt', 'face'].forEach((cat) => {
      const btn = $(`${prefix}-btn-${cat}`);
      if (btn) {
        btn.addEventListener('click', () => {
          safeAudio('playClick');
          const targetProf = prefix === 'pm' ? getActivePmProfile() : playerProfile;
          openOutfitPicker(profileOutfitTarget(targetProf), cat);
        });
      }
    });
  });

  $('pm-player-name').addEventListener('input', (e) => {
    const activePm = getActivePmProfile();
    const val = e.target.value.trim() || (activePm === player2Profile ? 'Player 2' : 'Player 1');
    activePm.name = val;
    if (activePm === playerProfile) {
      $('mp-player-name').value = val;
      savePlayerProfile();
      syncOnlineMemberLoadout();
    } else {
      savePlayer2Profile();
    }
  });

  const profileGunTarget = (profRef = null) => {
    const prof = profRef || playerProfile;
    const isP1 = prof === playerProfile;
    return {
      title: isP1 ? 'TRANG BỊ VŨ KHÍ P1' : 'TRANG BỊ VŨ KHÍ P2',
      getLoadout: () => prof,
      setMelee: (id) => {
        prof.meleeWeapon = id;
        if (isP1) { customState.slots[0].meleeWeapon = id; savePlayerProfile(); syncOnlineMemberLoadout(); }
        else savePlayer2Profile();
      },
      setPistol: (id) => {
        prof.pistolWeapon = id;
        if (isP1) { customState.slots[0].pistolWeapon = id; savePlayerProfile(); syncOnlineMemberLoadout(); }
        else savePlayer2Profile();
      },
      onChange: () => { syncAllProfileLoadoutUI(); syncMultiplayerLoadoutUI(); }
    };
  };

  const profilePerkTarget = (profRef = null) => {
    const prof = profRef || playerProfile;
    const isP1 = prof === playerProfile;
    return {
      title: isP1 ? 'CHỌN PERK P1' : 'CHỌN PERK P2',
      getPerk: () => prof.perk,
      setPerk: (id) => {
        prof.perk = id;
        if (isP1) { customState.slots[0].perk = id; savePlayerProfile(); syncOnlineMemberLoadout(); }
        else savePlayer2Profile();
      },
      onChange: () => { syncAllProfileLoadoutUI(); syncMultiplayerLoadoutUI(); }
    };
  };

  $('pm-btn-gun').addEventListener('click', () => { safeAudio('playClick'); openWeaponLibrary(profileGunTarget(getActivePmProfile())); });
  $('pm-btn-perk').addEventListener('click', () => { safeAudio('playClick'); openPerkPicker(profilePerkTarget(getActivePmProfile())); });
  $('qs-loadout-gun').addEventListener('click', () => { safeAudio('playClick'); openWeaponLibrary(profileGunTarget()); });
  $('qs-loadout-perk').addEventListener('click', () => { safeAudio('playClick'); openPerkPicker(profilePerkTarget()); });

  function updateQuickSoloMapPreview() {
    const mapId = $('qs-map').value;
    const img = $('qs-map-preview');
    img.src = getMapImage(mapId);
    img.classList.toggle('mirrored', $('qs-mirrored').checked);
    triggerReflowAnim(img, 'map-swap-anim');
    $('qs-map-ico').src = getMapIcon(mapId);
  }
  $('qs-map').addEventListener('change', updateQuickSoloMapPreview);
  $('qs-mirrored').addEventListener('change', updateQuickSoloMapPreview);

  $('btn-sp-back').addEventListener('click', () => {
    safeAudio('playClick');
    if (spSubTab === 'campaign' && campaignStep === 'prematch') {
      playScreenTransition(() => {
        campaignStep = 'select';
        renderSinglePlayerView();
      });
    } else {
      showScreen('title', true);
    }
  });

  function startCampaignBattleNow(st) {
    const humanList = campaignCoop2P
      ? [{ ...playerProfile, id: 'p1' }, { ...player2Profile, id: 'p2' }]
      : [{ ...playerProfile, id: 'p1' }];
    const built = buildCampaignConfig(st.id, humanList);

    startLocalMatch({
      matchType: 'campaign',
      campaignStage: st,
      ...built.engineOpts,
      roster: built.roster,
      badge: `Màn ${st.id}${campaignCoop2P ? ' (2P Co-op)' : ''} · ${cleanText(getMapInfo(st.mapId).name)}`
    });
  }

  function launchCampaignStage(stageId, skipCutscene = false) {
    const st = CAMPAIGN_STAGES.find((s) => s.id === stageId) || CAMPAIGN_STAGES[0];
    if (!st) return;
    selectedCampaignId = st.id;
    hoveredCampaignId = st.id;
    activeCampaignStage = st;
    bossPhase2CutscenePlayed = false;
    endingCutscenePlayed = false;

    if (!skipCutscene && window.CAMPAIGN_STORY && window.CAMPAIGN_STORY.stages && window.CAMPAIGN_STORY.stages[String(st.id)]) {
      playCutscene(String(st.id), () => startCampaignBattleNow(st));
    } else {
      startCampaignBattleNow(st);
    }
  }

  $('btn-sp-start').addEventListener('click', () => {
    safeAudio('playClick');
    if (spSubTab === 'campaign') {
      launchCampaignStage(selectedCampaignId);
    } else {
      activeCampaignStage = null;
      const mapId = $('qs-map').value;
      const bots = Number($('qs-bots').value) || 1;
      const diff = $('qs-diff').value || 'normal';
      const stocks = Number($('qs-stocks').value) || 5;
      const mirrored = $('qs-mirrored').checked;
      const roster = [
        {
          id: 'p1',
          name: playerProfile.name || 'Player 1',
          isBot: false,
          meleeWeapon: playerProfile.meleeWeapon,
          pistolWeapon: playerProfile.pistolWeapon,
          perk: playerProfile.perk,
          color: playerProfile.color,
          hat: playerProfile.hat,
          shirt: playerProfile.shirt,
          face: playerProfile.face
        }
      ];
      for (let i = 1; i <= bots; i++) {
        roster.push({
          id: `bot_${i}`,
          name: `AI ${i}`,
          isBot: true,
          difficulty: diff,
          color: COLOR_PALETTE[i % COLOR_PALETTE.length]
        });
      }
      startLocalMatch({
        matchType: 'quick',
        mapId,
        stocks,
        mode: 'ffa',
        mirrored,
        cratesEnabled: true,
        botDifficulty: diff,
        roster,
        badge: `Đấu Nhanh · ${cleanText(getMapInfo(mapId).name)}`
      });
    }
  });

  // =========================================================================
  // 3. CUSTOM GAME 3-STEP WIZARD (10 MAPS WITH MAP ICONS)
  // =========================================================================
  function renderCustomWizard() {
    const step = customState.step;
    document.querySelectorAll('#cg-step-pills .cg-step-pill').forEach((pill) => {
      const s = Number(pill.dataset.step);
      pill.classList.toggle('active', s === step);
      pill.classList.toggle('done', s < step);
    });

    $('cg-step-1').classList.toggle('hidden', step !== 1);
    $('cg-step-2').classList.toggle('hidden', step !== 2);
    $('cg-step-3').classList.toggle('hidden', step !== 3);

    $('btn-cg-back').textContent = step === 1 ? 'Back' : 'Bước trước';
    $('btn-cg-next').textContent = step === 3 ? 'Start Game!' : 'Continue';

    if (step === 1) renderCustomStep1();
    if (step === 2) renderCustomStep2(false);
    if (step === 3) renderCustomStep3();
  }

  document.querySelectorAll('#cg-step-pills .cg-step-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      safeAudio('playClick');
      const nextStep = Number(pill.dataset.step);
      if (nextStep !== customState.step) {
        playScreenTransition(() => {
          customState.step = nextStep;
          renderCustomWizard();
        });
      }
    });
  });

  function renderCustomStep1() {
    const isTdm = customState.mode === 'tdm';
    $('cg-mode-ffa').classList.toggle('active', !isTdm);
    $('cg-mode-tdm').classList.toggle('active', isTdm);

    $('cg-rules-title').textContent = isTdm ? 'Team Deathmatch' : 'Free For All';
    $('cg-rules-desc').textContent = isTdm
      ? 'Chia thành 2 đội Xanh & Đỏ! Đồng đội không gây sát thương cho nhau. Tiêu diệt toàn bộ đội đối phương để giành chiến thắng.'
      : 'Tất cả đấu sĩ tự do giao tranh. Bắn hoặc chém để đẩy đối thủ bay khỏi sàn đấu — hoặc tích trên 300% sát thương để kích nổ Overload KO! Người sống sót cuối cùng sẽ chiến thắng.';

    const diffLabel = (BOT_DIFFICULTIES[customState.botDifficulty] || {}).label || customState.botDifficulty;
    $('cg-options-summary').innerHTML = `
      <div class="rules-stat-chip"><img class="ui-ico xs" src="/assets/icons/ui_heart.png?v=11" alt="" /><span>Số mạng: ${customState.stocks}</span></div>
      <div class="rules-stat-chip"><img class="ui-ico xs" src="/assets/icons/ui_gun.png?v=11" alt="" /><span>Hòm súng: ${customState.cratesEnabled ? 'BẬT' : 'TẮT'}</span></div>
      <div class="rules-stat-chip"><img class="ui-ico xs" src="/assets/icons/ui_settings.png?v=11" alt="" /><span>Độ khó AI: ${escapeAttr(diffLabel)}</span></div>
      <div class="rules-stat-chip"><img class="ui-ico xs" src="/assets/icons/ui_perk.png?v=11" alt="" /><span>Vũ khí hòm: ${customState.allowedWeapons.size} / ${ALL_PRIMARY_IDS.length}</span></div>
    `;
  }

  $('cg-mode-ffa').addEventListener('click', () => { safeAudio('playClick'); customState.mode = 'ffa'; renderCustomStep1(); });
  $('cg-mode-tdm').addEventListener('click', () => { safeAudio('playClick'); customState.mode = 'tdm'; renderCustomStep1(); });

  let optSubcat = 'all';

  function renderCustomOptionsModal() {
    $('opt-stocks-num').textContent = String(customState.stocks);
    $('opt-crates-toggle').checked = customState.cratesEnabled;
    $('opt-bot-diff').value = customState.botDifficulty;

    renderSubcatPills($('opt-subcats'), optSubcat, (nextSc) => {
      optSubcat = nextSc;
      renderCustomOptionsModal();
    });

    const grid = $('opt-weapon-grid');
    grid.innerHTML = '';
    const filteredIds = ALL_PRIMARY_IDS.filter((id) => matchesSubcat(WEAPONS[id], optSubcat));
    filteredIds.forEach((id) => {
      const w = WEAPONS[id];
      if (!w) return;
      const enabled = customState.allowedWeapons.has(id);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `opt-wp-tile${enabled ? ' enabled' : ''}`;
      tile.innerHTML = `
        <span class="opt-wp-check" aria-hidden="true"></span>
        <img src="/assets/weapons/${id}.png" alt="${escapeAttr(cleanText(w.name))}" />
        <span>${escapeAttr(cleanText(w.name))}</span>
      `;
      tile.addEventListener('click', () => {
        safeAudio('playClick');
        if (customState.allowedWeapons.has(id)) {
          if (customState.allowedWeapons.size > 1) customState.allowedWeapons.delete(id);
        } else {
          customState.allowedWeapons.add(id);
        }
        renderCustomOptionsModal();
      });
      grid.appendChild(tile);
    });
  }

  $('btn-cg-options').addEventListener('click', () => {
    safeAudio('playClick');
    optSubcat = 'all';
    renderCustomOptionsModal();
    modals.options.classList.remove('hidden');
    triggerReflowAnim(modals.options.querySelector('.gm3-modal-window'), 'modal-pop');
  });
  $('btn-opt-stocks-dec').addEventListener('click', () => {
    safeAudio('playClick');
    customState.stocks = Math.max(1, customState.stocks - 1);
    $('opt-stocks-num').textContent = String(customState.stocks);
  });
  $('btn-opt-stocks-inc').addEventListener('click', () => {
    safeAudio('playClick');
    customState.stocks = Math.min(9, customState.stocks + 1);
    $('opt-stocks-num').textContent = String(customState.stocks);
  });
  $('opt-crates-toggle').addEventListener('change', (e) => { customState.cratesEnabled = e.target.checked; });
  $('opt-bot-diff').addEventListener('change', (e) => {
    customState.botDifficulty = e.target.value;
    customState.slots.forEach((s) => { if (s.type === 'ai') s.difficulty = customState.botDifficulty; });
  });
  $('btn-opt-all-weapons').addEventListener('click', () => {
    safeAudio('playClick');
    ALL_PRIMARY_IDS.filter((id) => matchesSubcat(WEAPONS[id], optSubcat)).forEach((id) => customState.allowedWeapons.add(id));
    renderCustomOptionsModal();
  });
  $('btn-opt-none-weapons').addEventListener('click', () => {
    safeAudio('playClick');
    const filtered = ALL_PRIMARY_IDS.filter((id) => matchesSubcat(WEAPONS[id], optSubcat));
    filtered.forEach((id) => {
      if (customState.allowedWeapons.size > 1) customState.allowedWeapons.delete(id);
    });
    renderCustomOptionsModal();
  });
  $('btn-opt-min-weapons').addEventListener('click', () => {
    safeAudio('playClick');
    customState.allowedWeapons = new Set(ALL_PRIMARY_IDS);
    customState.stocks = 5;
    customState.cratesEnabled = true;
    customState.botDifficulty = 'normal';
    renderCustomOptionsModal();
  });
  $('btn-opt-close').addEventListener('click', () => { safeAudio('playClick'); modals.options.classList.add('hidden'); renderCustomStep1(); });
  $('btn-opt-save').addEventListener('click', () => { safeAudio('playClick'); modals.options.classList.add('hidden'); renderCustomStep1(); });

  function renderCustomStep2(animateImg = true) {
    const list = $('cg-map-list');
    list.innerHTML = '';

    const entries = [{ id: 'random', name: 'RANDOM (Ngẫu nhiên)', icon: '/assets/icons/perk_random_weapon.png?v=11' }].concat(
      MAP_IDS.map((id) => ({ id, name: cleanText((MAPS[id] && MAPS[id].name) || id), icon: getMapIcon(id) }))
    );

    entries.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cg-map-item${customState.mapId === entry.id ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="cg-map-item-left">
          <img class="map-ico sm" src="${entry.icon}" alt="" onerror="this.style.display='none'" />
          <span>${escapeAttr(entry.name)}</span>
        </span>
        ${customState.mapId === entry.id ? '<span class="cg-map-active-dot"></span>' : ''}
      `;
      btn.addEventListener('click', () => {
        safeAudio('playClick');
        customState.mapId = entry.id;
        renderCustomStep2(true);
      });
      list.appendChild(btn);
    });

    const previewMapId = customState.mapId === 'random' ? (MAP_IDS[0] || 'sakura') : customState.mapId;
    const m = getMapInfo(previewMapId);
    const img = $('cg-map-preview-img');
    img.src = getMapImage(previewMapId);
    img.classList.toggle('mirrored', customState.mirrored);
    if (animateImg) triggerReflowAnim(img, 'map-swap-anim');
    $('cg-map-preview-ico').src = customState.mapId === 'random'
      ? '/assets/icons/perk_random_weapon.png?v=11'
      : getMapIcon(previewMapId);
    $('cg-mirrored-watermark').classList.toggle('hidden', !customState.mirrored);
    $('cg-mirrored-toggle').checked = customState.mirrored;
    $('cg-map-preview-name').textContent = customState.mapId === 'random'
      ? 'Bản Đồ Ngẫu Nhiên'
      : cleanText(m.name || previewMapId);
    $('cg-map-preview-desc').textContent = customState.mapId === 'random'
      ? `Hệ thống sẽ chọn ngẫu nhiên 1 trong ${MAP_IDS.length} bản đồ khi bắt đầu trận.`
      : `Sàn đấu ${(m.platforms || []).length} tầng · Hỗ trợ hòm vũ khí, Power-Up & chế độ Lật gương.`;
  }

  $('cg-mirrored-toggle').addEventListener('change', (e) => {
    safeAudio('playClick');
    customState.mirrored = e.target.checked;
    renderCustomStep2(false);
  });

  function renderCustomStep3() {
    const grid = $('cg-slots-grid');
    grid.innerHTML = '';
    $('cg-step3-error').classList.add('hidden');

    const humanCount = customState.slots.filter((s) => s.type === 'human').length;
    let humanOrdinal = 0;

    customState.slots.forEach((slot, idx) => {
      const card = document.createElement('div');

      if (slot.type === 'empty') {
        card.className = 'slot-card empty';
        card.innerHTML = `
          <div class="slot-empty-title">SLOT ${idx + 1}</div>
          <div class="slot-spawn-btns">
            <button type="button" class="gm3-btn gm3-btn-blue sm btn-add-human" ${humanCount >= 2 ? 'disabled title="Tối đa 2 người trên 1 bàn phím"' : ''}>+ HUMAN</button>
            <button type="button" class="gm3-btn gm3-btn-orange sm btn-add-ai">+ AI BOT</button>
          </div>
        `;
        card.querySelector('.btn-add-human').addEventListener('click', () => {
          safeAudio('playClick');
          const nextNum = humanCount + 1;
          slot.type = 'human';
          slot.name = `Player ${nextNum}`;
          renderCustomStep3();
        });
        card.querySelector('.btn-add-ai').addEventListener('click', () => {
          safeAudio('playClick');
          slot.type = 'ai';
          slot.name = `AI Bot ${idx + 1}`;
          slot.difficulty = customState.botDifficulty;
          renderCustomStep3();
        });
        grid.appendChild(card);
        return;
      }

      const isHuman = slot.type === 'human';
      if (isHuman) humanOrdinal++;
      const tagLabel = isHuman ? (humanOrdinal === 1 ? 'P1 · WASD' : 'P2 · ARROWS') : 'AI BOT';
      const wPistol = WEAPONS[slot.pistolWeapon] || WEAPONS.dragon_pistol || {};
      const wMelee = WEAPONS[slot.meleeWeapon] || WEAPONS.magma_fang || {};
      const pk = PERKS[slot.perk] || PERKS.none;

      const perkBadgeHtml = pk && pk.id !== 'none'
        ? `<img src="/assets/icons/perk_${pk.id}.png?v=11" alt="${escapeAttr(cleanText(pk.name))}" onerror="this.style.display='none'" />`
        : '';

      card.className = 'slot-card';
      card.style.borderTopColor = slot.color;
      card.innerHTML = `
        <div class="slot-head">
          <span class="slot-tag ${isHuman ? 'human' : 'ai'}">${tagLabel}</span>
          <button type="button" class="slot-clear-btn">CLEAR [X]</button>
        </div>
        <input type="text" class="slot-name-input" maxlength="16" value="${escapeAttr(slot.name)}" />
        ${customState.mode === 'tdm' ? `
          <div class="slot-team-row">
            <button type="button" class="team-btn blue${slot.team === 1 ? ' active' : ''}">Đội Xanh</button>
            <button type="button" class="team-btn red${slot.team === 2 ? ' active' : ''}">Đội Đỏ</button>
          </div>
        ` : ''}
        ${!isHuman ? `
          <select class="slot-diff-select">
            <option value="easy"${slot.difficulty === 'easy' ? ' selected' : ''}>AI: Dễ</option>
            <option value="normal"${slot.difficulty === 'normal' ? ' selected' : ''}>AI: Bình thường</option>
            <option value="hard"${slot.difficulty === 'hard' ? ' selected' : ''}>AI: Khó — Siêu khôn</option>
          </select>
        ` : ''}
        <div class="slot-preview-stage">
          <canvas class="char-mini-canvas" width="64" height="74"></canvas>
          <img class="char-preview-gun" src="/assets/weapons/${slot.pistolWeapon}.png" alt="${escapeAttr(cleanText(wPistol.name || ''))}" />
          ${perkBadgeHtml ? `<div class="char-preview-perk" title="${escapeAttr(cleanText(pk.name))}">${perkBadgeHtml}</div>` : ''}
        </div>
        <div class="slot-loadout-meta">${escapeAttr(cleanText(wMelee.name || ''))} · ${escapeAttr(cleanText(wPistol.name || ''))}</div>
        <div class="ql-btn-row" style="margin-bottom:2px;">
          <button type="button" class="gm3-chip-btn gun-chip btn-slot-gun">
            <img class="ui-ico xs" src="/assets/icons/ui_gun.png?v=11" alt="" />
            <span>GUN</span>
          </button>
          <button type="button" class="gm3-chip-btn perk-chip btn-slot-perk">
            <img class="ui-ico xs" src="/assets/icons/ui_perk.png?v=11" alt="" />
            <span>PERK</span>
          </button>
        </div>
        <div class="wardrobe-mini">
          <div class="wardrobe-mini-head">
            <span>TRANG PHỤC</span>
            <span class="outfit-mini-label dark">${escapeAttr(formatOutfitSummary(slot))}</span>
          </div>
          <div class="outfit-btn-row compact">
            <button type="button" class="outfit-pick-btn btn-slot-outfit" data-ocat="hat">HAT</button>
            <button type="button" class="outfit-pick-btn btn-slot-outfit" data-ocat="shirt">SHIRT</button>
            <button type="button" class="outfit-pick-btn btn-slot-outfit" data-ocat="face">FACE</button>
          </div>
          <div class="color-swatches slot-swatches"></div>
        </div>
      `;

      drawMiniAvatar(card.querySelector('.slot-preview-stage canvas'), slot);

      card.querySelectorAll('.btn-slot-outfit').forEach((obtn) => {
        obtn.addEventListener('click', () => {
          safeAudio('playClick');
          openOutfitPicker({
            title: `TRANG PHỤC CHO ${slot.name.toUpperCase()}`,
            getOutfit: () => slot,
            setOutfit: (cat, id) => { slot[cat] = id; },
            onChange: renderCustomStep3
          }, obtn.dataset.ocat);
        });
      });

      card.querySelector('.slot-clear-btn').addEventListener('click', () => {
        safeAudio('playClick');
        slot.type = 'empty';
        renderCustomStep3();
      });

      card.querySelector('.slot-name-input').addEventListener('input', (e) => {
        slot.name = e.target.value;
      });

      if (customState.mode === 'tdm') {
        card.querySelector('.team-btn.blue').addEventListener('click', () => {
          safeAudio('playClick');
          slot.team = 1;
          renderCustomStep3();
        });
        card.querySelector('.team-btn.red').addEventListener('click', () => {
          safeAudio('playClick');
          slot.team = 2;
          renderCustomStep3();
        });
      }

      if (!isHuman) {
        card.querySelector('.slot-diff-select').addEventListener('change', (e) => {
          slot.difficulty = e.target.value;
        });
      }

      card.querySelector('.btn-slot-gun').addEventListener('click', () => {
        safeAudio('playClick');
        openWeaponLibrary({
          title: `VŨ KHÍ CHO ${slot.name.toUpperCase()}`,
          getLoadout: () => slot,
          setMelee: (id) => { slot.meleeWeapon = id; },
          setPistol: (id) => { slot.pistolWeapon = id; },
          onChange: renderCustomStep3
        });
      });

      card.querySelector('.btn-slot-perk').addEventListener('click', () => {
        safeAudio('playClick');
        openPerkPicker({
          title: `PERK CHO ${slot.name.toUpperCase()}`,
          getPerk: () => slot.perk,
          setPerk: (id) => { slot.perk = id; },
          onChange: renderCustomStep3
        });
      });

      renderColorSwatches(card.querySelector('.slot-swatches'), slot.color, (hex) => {
        slot.color = hex;
        renderCustomStep3();
      });

      grid.appendChild(card);
    });
  }

  $('btn-cg-back').addEventListener('click', () => {
    safeAudio('playClick');
    if (customState.step > 1) {
      playScreenTransition(() => {
        customState.step--;
        renderCustomWizard();
      });
    } else {
      showScreen('title', true);
    }
  });

  $('btn-cg-next').addEventListener('click', () => {
    safeAudio('playClick');
    if (customState.step < 3) {
      playScreenTransition(() => {
        customState.step++;
        renderCustomWizard();
      });
      return;
    }

    const activeSlots = customState.slots.filter((s) => s.type !== 'empty');
    const errEl = $('cg-step3-error');
    if (activeSlots.length < 2) {
      errEl.textContent = 'Cần ít nhất 2 đấu sĩ (Human hoặc AI) để bắt đầu trận đấu!';
      errEl.classList.remove('hidden');
      return;
    }
    if (customState.mode === 'tdm') {
      const teams = new Set(activeSlots.map((s) => s.team));
      if (teams.size < 2) {
        errEl.textContent = 'Team Deathmatch cần ít nhất 1 đấu sĩ ở Đội Xanh và 1 đấu sĩ ở Đội Đỏ!';
        errEl.classList.remove('hidden');
        return;
      }
    }
    errEl.classList.add('hidden');

    const mapId = customState.mapId === 'random'
      ? MAP_IDS[Math.floor(Math.random() * MAP_IDS.length)] || 'sakura'
      : customState.mapId;

    let hIdx = 0;
    const roster = activeSlots.map((s, idx) => {
      const isBot = s.type === 'ai';
      const id = isBot ? `bot_${idx + 1}` : (hIdx++ === 0 ? 'p1' : 'p2');
      return {
        id,
        name: (s.name || '').trim() || (isBot ? `AI ${idx + 1}` : `Player ${hIdx}`),
        isBot,
        team: customState.mode === 'tdm' ? s.team : 0,
        difficulty: s.difficulty || customState.botDifficulty,
        meleeWeapon: s.meleeWeapon,
        pistolWeapon: s.pistolWeapon,
        perk: s.perk || 'none',
        color: s.color,
        hat: s.hat || 'none',
        shirt: s.shirt || 'none',
        face: s.face || 'classic'
      };
    });

    activeCampaignStage = null;
    startLocalMatch({
      matchType: 'custom',
      mapId,
      stocks: customState.stocks,
      mode: customState.mode,
      mirrored: customState.mirrored,
      cratesEnabled: customState.cratesEnabled,
      allowedWeapons: Array.from(customState.allowedWeapons),
      botDifficulty: customState.botDifficulty,
      roster,
      badge: `${customState.mode === 'tdm' ? 'TDM' : 'FFA'} · ${cleanText(getMapInfo(mapId).name)}${customState.mirrored ? ' (Lật gương)' : ''}`
    });
  });

  // =========================================================================
  // 4. MULTIPLAYER SCREEN (LAN / Online Co-op Campaign + Open Rooms + Ping)
  // =========================================================================
  populateMapSelect($('mp-create-map'), 'sakura');
  populateMapSelect($('mp-lobby-map'), 'sakura');
  $('mp-player-name').value = playerProfile.name;

  function populateCampaignStageSelect(selectEl) {
    if (!selectEl) return;
    selectEl.innerHTML = '';
    CAMPAIGN_STAGES.forEach((st) => {
      const opt = document.createElement('option');
      opt.value = String(st.id);
      opt.textContent = cleanText(st.name);
      selectEl.appendChild(opt);
    });
  }
  populateCampaignStageSelect($('mp-create-stage'));
  populateCampaignStageSelect($('mp-lobby-stage'));

  function syncMpCreateModeUI() {
    const isCamp = $('mp-create-mode').value === 'campaign';
    $('mp-create-stage-wrap').classList.toggle('hidden', !isCamp);
    $('mp-create-stocks-wrap').classList.toggle('hidden', isCamp);
    $('mp-create-bots-wrap').classList.toggle('hidden', isCamp);
    $('mp-create-diff-wrap').classList.toggle('hidden', isCamp);
    $('mp-create-map').disabled = isCamp;
    if (isCamp) {
      const st = CAMPAIGN_STAGES.find((s) => s.id === Number($('mp-create-stage').value)) || CAMPAIGN_STAGES[0];
      if (st) {
        $('mp-create-map').value = st.mapId;
        $('mp-create-map-ico').src = getMapIcon(st.mapId);
      }
    }
  }

  $('mp-create-mode').addEventListener('change', syncMpCreateModeUI);
  $('mp-create-stage').addEventListener('change', syncMpCreateModeUI);
  $('mp-create-map').addEventListener('change', () => {
    $('mp-create-map-ico').src = getMapIcon($('mp-create-map').value);
  });
  syncMpCreateModeUI();

  function updatePingBadges(ms) {
    const cls = ms <= 0 ? 'ping-good' : ms < 50 ? 'ping-good' : ms <= 110 ? 'ping-mid' : 'ping-bad';
    const txt = ms > 0 ? `PING: ${ms} ms` : 'PING: -- ms';
    const lobbyPing = $('mp-lobby-ping');
    if (lobbyPing) {
      lobbyPing.textContent = txt;
      lobbyPing.className = `ping-pill ${cls}`;
    }
    const hudPing = $('hud-ping-badge');
    if (hudPing) {
      hudPing.textContent = txt;
      hudPing.className = `ping-pill ${cls}${matchMode === 'online' ? '' : ' hidden'}`;
    }
  }

  function startPingLoop() {
    if (pingTimerId) clearInterval(pingTimerId);
    pingTimerId = setInterval(() => {
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'ping', t: performance.now(), rtt: currentPingMs }));
      }
    }, 2000);
  }

  function stopPingLoop() {
    if (pingTimerId) { clearInterval(pingTimerId); pingTimerId = 0; }
    currentPingMs = 0;
    updatePingBadges(0);
  }

  function renderOpenRooms(rooms) {
    const box = $('mp-open-rooms');
    if (!box) return;
    box.innerHTML = '';
    const list = Array.isArray(rooms) ? rooms : [];
    if (list.length === 0) {
      box.innerHTML = '<div class="open-rooms-empty">Chưa có phòng nào đang mở — Hãy tạo phòng mới!</div>';
      return;
    }
    list.forEach((rm) => {
      const row = document.createElement('div');
      row.className = 'open-room-row';
      const isCamp = rm.mode === 'campaign';
      const modeLabel = isCamp
        ? `CAMPAIGN MÀN ${rm.campaignStageId || 1}`
        : rm.mode === 'tdm' ? 'TDM' : 'FFA';
      const mapName = cleanText(getMapInfo(rm.mapId).name || rm.mapId);
      const canJoin = !rm.inGame && (rm.memberCount || 0) < (rm.maxMembers || 4);
      row.innerHTML = `
        <div class="open-room-info">
          <span class="open-room-code">${escapeAttr(rm.code)}</span>
          <img class="map-ico sm" src="${getMapIcon(rm.mapId)}" alt="" onerror="this.style.display='none'" />
          <div class="open-room-meta">
            <strong>${escapeAttr(cleanText(rm.hostName || 'Host'))} · ${escapeAttr(mapName)}</strong>
            <span>${rm.memberCount || 1}/${rm.maxMembers || 4} người · ${rm.inGame ? 'Đang đấu' : 'Phòng chờ'}</span>
          </div>
        </div>
        <div class="open-room-right">
          <span class="room-mode-pill${isCamp ? ' campaign' : ''}">${modeLabel}</span>
          <button type="button" class="gm3-btn gm3-btn-blue sm btn-quick-join" ${canJoin ? '' : 'disabled'}>VÀO NGAY</button>
        </div>
      `;
      row.querySelector('.btn-quick-join').addEventListener('click', () => {
        if (!canJoin) return;
        safeAudio('playClick');
        joinRoomByCode(rm.code);
      });
      box.appendChild(row);
    });
  }

  function getConfiguredBackendUrl() {
    try {
      const q = new URLSearchParams(location.search).get('server');
      if (q && /^https?:\/\//i.test(q.trim())) return q.trim().replace(/\/+$/, '');
    } catch { /* noop */ }
    const host = location.hostname || '';
    const isLocal = host === 'localhost' || host === '127.0.0.1' || /^192\.168\.|^10\.|^26\./.test(host);
    if (isLocal) return '';
    const cfgUrl = (window.KM_CONFIG && typeof window.KM_CONFIG.BACKEND_URL === 'string')
      ? window.KM_CONFIG.BACKEND_URL.trim().replace(/\/+$/, '')
      : '';
    return cfgUrl;
  }

  function getBackendHttpBase() {
    return getConfiguredBackendUrl();
  }

  function getBackendWsUrl() {
    const base = getConfiguredBackendUrl();
    if (base) {
      return base.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
    }
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${location.host}`;
  }

  function fetchOpenRooms() {
    const base = getBackendHttpBase();
    fetch(`${base}/api/rooms`)
      .then((r) => r.json())
      .then((data) => renderOpenRooms(data && data.rooms ? data.rooms : []))
      .catch(() => {});
  }

  $('btn-mp-refresh-rooms').addEventListener('click', () => {
    safeAudio('playClick');
    fetchOpenRooms();
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'list_rooms' }));
  });

  function syncOnlineMemberLoadout() {
    if (currentRoom && !currentRoom.inGame && ws && ws.readyState === 1) {
      ws.send(JSON.stringify({
        type: 'update_member',
        name: playerProfile.name,
        meleeWeapon: playerProfile.meleeWeapon,
        pistolWeapon: playerProfile.pistolWeapon,
        perk: playerProfile.perk,
        color: playerProfile.color,
        hat: playerProfile.hat,
        shirt: playerProfile.shirt,
        face: playerProfile.face
      }));
    }
  }

  try {
    const urlParams = new URLSearchParams(location.search);
    const inviteRoom = urlParams.get('room');
    if (inviteRoom) {
      $('mp-join-code').value = inviteRoom.toUpperCase().slice(0, 4);
    }
  } catch { /* noop */ }

  const _apiBase = getBackendHttpBase();
  if (_apiBase) {
    // Hosted on Cloudflare Pages -> show public invite link cleanly instead of container LAN IPs
    const container = $('mp-lan-urls');
    container.innerHTML = '';
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'lan-pill';
    pill.textContent = location.origin;
    pill.addEventListener('click', () => {
      safeAudio('playClick');
      navigator.clipboard?.writeText(location.origin);
      pill.textContent = 'Đã copy!';
      setTimeout(() => (pill.textContent = location.origin), 1400);
    });
    container.appendChild(pill);
  } else {
    fetch('/api/info')
      .then((r) => r.json())
      .then((info) => {
        const container = $('mp-lan-urls');
        container.innerHTML = '';
        const urls = info.lanUrls && info.lanUrls.length > 0 ? info.lanUrls : [location.origin];
        urls.forEach((u) => {
          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = 'lan-pill';
          pill.textContent = u;
          pill.addEventListener('click', () => {
            safeAudio('playClick');
            navigator.clipboard?.writeText(u);
            pill.textContent = 'Đã copy!';
            setTimeout(() => (pill.textContent = u), 1400);
          });
          container.appendChild(pill);
        });
      })
      .catch(() => {
        $('mp-lan-urls').textContent = location.origin;
      });
  }

  function syncMultiplayerLoadoutUI() {
    const mName = cleanText((WEAPONS[playerProfile.meleeWeapon] || {}).name || '');
    const pName = cleanText((WEAPONS[playerProfile.pistolWeapon] || {}).name || '');
    const pk = PERKS[playerProfile.perk] || PERKS.none;
    $('mp-loadout-summary').textContent = `${mName} · ${pName}`;
    if ($('mp-outfit-summary')) $('mp-outfit-summary').textContent = formatOutfitSummary(playerProfile);

    const perkHtml = pk && pk.id !== 'none'
      ? `<div class="char-preview-perk" title="${escapeAttr(cleanText(pk.name))}"><img src="/assets/icons/perk_${pk.id}.png?v=11" alt="" onerror="this.style.display='none'" /></div>`
      : '';
    const mpStage = $('mp-avatar-preview');
    mpStage.innerHTML = `
      <canvas class="char-mini-canvas" width="64" height="74"></canvas>
      <img class="char-preview-gun" src="/assets/weapons/${playerProfile.pistolWeapon}.png" alt="" />
      ${perkHtml}
    `;
    drawMiniAvatar(mpStage.querySelector('canvas'), playerProfile);

    renderColorSwatches($('mp-loadout-swatches'), playerProfile.color, (hex) => {
      playerProfile.color = hex;
      savePlayerProfile();
      syncOnlineMemberLoadout();
      syncMultiplayerLoadoutUI();
      syncAllProfileLoadoutUI();
    });
  }

  $('mp-player-name').addEventListener('input', (e) => {
    playerProfile.name = e.target.value.trim() || 'Player 1';
    if (!campaignCoop2P || pmActivePlayerIdx === 1) $('pm-player-name').value = playerProfile.name;
    savePlayerProfile();
    syncOnlineMemberLoadout();
  });

  $('mp-loadout-gun').addEventListener('click', () => { safeAudio('playClick'); openWeaponLibrary(profileGunTarget()); });
  $('mp-loadout-perk').addEventListener('click', () => { safeAudio('playClick'); openPerkPicker(profilePerkTarget()); });

  function showMpError(msg) {
    const el = $('mp-error');
    if (!msg) { el.classList.add('hidden'); return; }
    el.textContent = cleanText(msg);
    el.classList.remove('hidden');
  }

  function joinRoomByCode(code) {
    const name = $('mp-player-name').value.trim() || 'Player';
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      showMpError('Hãy nhập mã phòng 4 ký tự trước nhé!');
      return;
    }
    playerProfile.name = name;
    savePlayerProfile();
    connectWS(() => {
      ws.send(JSON.stringify({
        type: 'join_room',
        name,
        code: cleanCode,
        meleeWeapon: playerProfile.meleeWeapon,
        pistolWeapon: playerProfile.pistolWeapon,
        perk: playerProfile.perk,
        color: playerProfile.color,
        hat: playerProfile.hat,
        shirt: playerProfile.shirt,
        face: playerProfile.face
      }));
    });
  }

  function connectWS(onOpen) {
    if (ws && ws.readyState === 1) {
      showMpError('');
      onOpen && onOpen();
      return;
    }
    const isRemote = !!getConfiguredBackendUrl();
    if (isRemote) {
      showMpError('Đang kết nối & đánh thức server Online (có thể mất ~15-30 giây nếu server mới ngủ dậy)...');
    } else {
      showMpError('');
    }
    ws = new WebSocket(getBackendWsUrl());
    ws.onerror = () => {
      showMpError(
        isRemote
          ? 'Không thể kết nối server Online. Nếu server Render vừa mới ngủ dậy, hãy đợi 10 giây rồi bấm lại nhé!'
          : 'Không thể kết nối tới server Multiplayer.'
      );
    };
    ws.onopen = () => {
      showMpError('');
      startPingLoop();
      ws.send(JSON.stringify({ type: 'ping', t: performance.now(), rtt: currentPingMs }));
      ws.send(JSON.stringify({ type: 'list_rooms' }));
      onOpen && onOpen();
    };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === 'welcome') {
        myClientId = msg.clientId;
      } else if (msg.type === 'pong') {
        currentPingMs = Math.max(1, Math.round(performance.now() - (msg.t || performance.now())));
        updatePingBadges(currentPingMs);
        if (currentRoom && activeScreen === 'multiplayer' && !currentRoom.inGame) {
          renderMpLobby();
        }
      } else if (msg.type === 'rooms_list') {
        renderOpenRooms(msg.rooms || []);
      } else if (msg.type === 'error') {
        showMpError(msg.message);
      } else if (msg.type === 'room_joined' || msg.type === 'room_update') {
        currentRoom = msg.room;
        if (msg.type === 'room_joined' && ws && ws.readyState === 1) {
          ws.send(JSON.stringify({ type: 'ping', t: performance.now(), rtt: currentPingMs }));
        }
        renderMpLobby();
        if (!currentRoom.inGame && matchMode === 'online') {
          matchMode = null;
          showScreen('multiplayer', true);
        }
      } else if (msg.type === 'host_migrated') {
        currentRoom = msg.room;
        if (activeScreen === 'multiplayer') renderMpLobby();
        const isNowHost = currentRoom && currentRoom.hostId === myClientId;
        if (isNowHost) {
          $('btn-pause-restart').classList.remove('hidden');
          $('btn-pg-rematch').classList.remove('hidden');
          if (activeCampaignStage && activeCampaignStage.id < TOTAL_STAGES && winnerShown) {
            $('btn-pg-next').classList.remove('hidden');
          }
        }
      } else if (msg.type === 'match_started') {
        currentRoom = msg.room;
        onlinePlatformsCache = msg.platforms || null;
        resetPredPlayer();
        onlineSnapTime = 0;
        onlineSnapInterval = 16.7;
        if (currentRoom.mode === 'campaign') {
          activeCampaignStage = CAMPAIGN_STAGES.find((s) => s.id === (currentRoom.campaignStageId || 1)) || null;
        } else {
          activeCampaignStage = null;
        }
        matchMode = 'online';
        updatePingBadges(currentPingMs);
        const badge = activeCampaignStage
          ? `Phòng ${currentRoom.code} · Màn ${activeCampaignStage.id}: ${cleanText(getMapInfo(currentRoom.mapId).name)}`
          : `Phòng ${currentRoom.code} · ${cleanText(getMapInfo(currentRoom.mapId).name)}`;
        enterGameplayScreen(badge, currentRoom.mapId);
      } else if (msg.type === 'state') {
        capturePrevPositions(currentSnapshot, onlinePrevPlayers, onlinePrevBullets);
        const nowTs = performance.now();
        if (onlineSnapTime > 0) {
          const gap = nowTs - onlineSnapTime;
          if (gap >= 10 && gap <= 65) {
            onlineSnapInterval = onlineSnapInterval * 0.75 + gap * 0.25;
          }
        }
        onlineSnapTime = nowTs;
        if (msg.snapshot) {
          if (msg.snapshot.platforms) onlinePlatformsCache = msg.snapshot.platforms;
          else if (onlinePlatformsCache) msg.snapshot.platforms = onlinePlatformsCache;
        }
        currentSnapshot = msg.snapshot;
        reconcilePredPlayerFromSnapshot(currentSnapshot);
        if (msg.events && msg.events.length) handleGameEvents(msg.events, currentSnapshot);
      }
    };
    ws.onclose = () => {
      ws = null;
      stopPingLoop();
      if (matchMode === 'online') {
        matchMode = null;
        showScreen('multiplayer', true);
        showMpError('Mất kết nối tới server! Hãy thử vào lại phòng.');
      }
    };
  }

  function renderMpLobby() {
    if (!currentRoom) {
      $('mp-pre-lobby').classList.remove('hidden');
      $('mp-in-lobby').classList.add('hidden');
      $('btn-mp-start').classList.add('hidden');
      $('btn-mp-ready').classList.add('hidden');
      return;
    }
    showMpError('');
    $('mp-pre-lobby').classList.add('hidden');
    $('mp-in-lobby').classList.remove('hidden');
    $('mp-lobby-code').textContent = currentRoom.code;
    updatePingBadges(currentPingMs);

    const list = $('mp-lobby-members');
    list.innerHTML = '';
    const myMember = (currentRoom.members || []).find((m) => m.id === myClientId);
    (currentRoom.members || []).forEach((m) => {
      const row = document.createElement('div');
      row.className = 'member-pill';
      const isMe = m.id === myClientId;
      const pingVal = m.pingMs || (isMe ? currentPingMs : 0);
      const perkHtml = m.perk && m.perk !== 'none'
        ? `<img class="ui-ico xs" src="/assets/icons/perk_${m.perk}.png?v=11" alt="" onerror="this.style.display='none'" />`
        : '';
      const statusBadge = m.isHost
        ? '<span class="host-tag">HOST</span>'
        : `<span class="ready-tag ${m.ready ? 'yes' : 'no'}">${m.ready ? 'SẴN SÀNG' : 'ĐANG CHỜ'}</span>`;
      const teamBtns = (currentRoom.mode === 'tdm' && isMe)
        ? `<span class="member-team-btns">
             <button type="button" class="member-team-btn t1${(m.team || 1) === 1 ? ' active' : ''}" data-team="1">XANH</button>
             <button type="button" class="member-team-btn t2${m.team === 2 ? ' active' : ''}" data-team="2">ĐỎ</button>
           </span>`
        : '';

      row.innerHTML = `
        <span class="member-dot" style="background:${m.color || '#f77f00'}"></span>
        ${perkHtml}
        <span>${escapeAttr(cleanText(m.name))}${isMe ? ' (Bạn)' : ''}</span>
        ${teamBtns}
        <span class="member-badges">
          ${pingVal > 0 ? `<span class="member-ping">${pingVal} ms</span>` : ''}
          ${statusBadge}
        </span>
      `;
      if (currentRoom.mode === 'tdm' && isMe) {
        row.querySelectorAll('.member-team-btn').forEach((tb) => {
          tb.addEventListener('click', () => {
            safeAudio('playClick');
            if (ws && ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'update_member', team: Number(tb.dataset.team) }));
            }
          });
        });
      }
      list.appendChild(row);
    });

    const isHost = currentRoom.hostId === myClientId;
    const isCamp = currentRoom.mode === 'campaign';
    $('mp-host-panel').style.opacity = isHost ? '1' : '0.62';
    ['mp-lobby-map', 'mp-lobby-stocks', 'mp-lobby-mode', 'mp-lobby-stage', 'mp-lobby-bots', 'mp-lobby-diff', 'mp-lobby-mirrored'].forEach((id) => {
      if ($(id)) $(id).disabled = !isHost;
    });
    if (isCamp) $('mp-lobby-map').disabled = true;

    $('mp-lobby-stage-wrap').classList.toggle('hidden', !isCamp);
    $('mp-lobby-stocks-wrap').classList.toggle('hidden', isCamp);
    $('mp-lobby-bots-wrap').classList.toggle('hidden', isCamp);
    $('mp-lobby-diff-wrap').classList.toggle('hidden', isCamp);

    const mapId = currentRoom.mapId || 'sakura';
    $('mp-lobby-map').value = mapId;
    $('mp-lobby-map-ico').src = getMapIcon(mapId);
    $('mp-lobby-stocks').value = String(currentRoom.stocks || 5);
    $('mp-lobby-mode').value = currentRoom.mode || 'ffa';
    $('mp-lobby-stage').value = String(currentRoom.campaignStageId || 1);
    $('mp-lobby-bots').value = String(currentRoom.botCount ?? 1);
    $('mp-lobby-diff').value = currentRoom.botDifficulty || 'normal';
    $('mp-lobby-mirrored').checked = !!currentRoom.mirrored;

    $('btn-mp-start').classList.toggle('hidden', !isHost);
    $('btn-mp-ready').classList.toggle('hidden', isHost);
    if (!isHost && myMember) {
      $('btn-mp-ready').textContent = myMember.ready ? 'HỦY SẴN SÀNG' : 'SẴN SÀNG';
      $('btn-mp-ready').className = `gm3-btn ${myMember.ready ? 'gm3-btn-orange' : 'gm3-btn-blue'}`;
    }
    $('mp-guest-wait').classList.toggle('hidden', isHost);
  }

  $('btn-mp-ready').addEventListener('click', () => {
    safeAudio('playClick');
    if (!currentRoom || !ws || ws.readyState !== 1) return;
    const myMember = (currentRoom.members || []).find((m) => m.id === myClientId);
    ws.send(JSON.stringify({ type: 'set_ready', ready: !(myMember && myMember.ready) }));
  });

  $('btn-mp-create').addEventListener('click', () => {
    safeAudio('playClick');
    const name = $('mp-player-name').value.trim() || 'Player 1';
    playerProfile.name = name;
    savePlayerProfile();
    const mode = $('mp-create-mode').value || 'ffa';
    const campaignStageId = Number($('mp-create-stage').value) || 1;
    connectWS(() => {
      ws.send(JSON.stringify({
        type: 'create_room',
        name,
        meleeWeapon: playerProfile.meleeWeapon,
        pistolWeapon: playerProfile.pistolWeapon,
        perk: playerProfile.perk,
        color: playerProfile.color,
        hat: playerProfile.hat,
        shirt: playerProfile.shirt,
        face: playerProfile.face,
        mapId: $('mp-create-map').value,
        stocks: Number($('mp-create-stocks').value) || 5,
        mode,
        campaignStageId,
        botCount: Number($('mp-create-bots').value) || 0,
        botDifficulty: $('mp-create-diff').value || 'normal',
        mirrored: $('mp-create-mirrored').checked
      }));
    });
  });

  $('btn-mp-join').addEventListener('click', () => {
    safeAudio('playClick');
    joinRoomByCode($('mp-join-code').value);
  });

  $('btn-mp-copy-code').addEventListener('click', () => {
    if (!currentRoom) return;
    safeAudio('playClick');
    navigator.clipboard?.writeText(currentRoom.code);
    const btn = $('btn-mp-copy-code');
    btn.textContent = 'Đã copy mã!';
    setTimeout(() => (btn.textContent = 'Copy Mã'), 1300);
  });

  $('btn-mp-copy-link').addEventListener('click', () => {
    if (!currentRoom) return;
    safeAudio('playClick');
    const link = `${location.origin}/?room=${currentRoom.code}`;
    navigator.clipboard?.writeText(link);
    const btn = $('btn-mp-copy-link');
    btn.textContent = 'Đã copy link!';
    setTimeout(() => (btn.textContent = 'Copy Link Mời'), 1400);
  });

  $('btn-mp-leave').addEventListener('click', () => {
    safeAudio('playClick');
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'leave_room' }));
    currentRoom = null;
    renderMpLobby();
  });

  ['mp-lobby-map', 'mp-lobby-stocks', 'mp-lobby-mode', 'mp-lobby-stage', 'mp-lobby-bots', 'mp-lobby-diff', 'mp-lobby-mirrored'].forEach((id) => {
    $(id).addEventListener('change', () => {
      const mode = $('mp-lobby-mode').value || 'ffa';
      const stageId = Number($('mp-lobby-stage').value) || 1;
      if (mode === 'campaign') {
        const st = CAMPAIGN_STAGES.find((s) => s.id === stageId) || CAMPAIGN_STAGES[0];
        if (st) {
          $('mp-lobby-map').value = st.mapId;
          $('mp-lobby-map-ico').src = getMapIcon(st.mapId);
        }
      } else {
        $('mp-lobby-map-ico').src = getMapIcon($('mp-lobby-map').value);
      }
      if (!ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({
        type: 'update_room',
        mapId: $('mp-lobby-map').value,
        stocks: Number($('mp-lobby-stocks').value) || 5,
        mode,
        campaignStageId: stageId,
        botCount: Number($('mp-lobby-bots').value) || 0,
        botDifficulty: $('mp-lobby-diff').value || 'normal',
        mirrored: $('mp-lobby-mirrored').checked
      }));
    });
  });

  $('btn-mp-start').addEventListener('click', () => {
    safeAudio('playClick');
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'start_game' }));
  });

  $('btn-mp-back').addEventListener('click', () => {
    safeAudio('playClick');
    showScreen('title', true);
  });

  // =========================================================================
  // 5. CONTROLS & SETTINGS SCREEN
  // =========================================================================
  function syncSettingsUI() {
    applyResolution(savedResolution, false);
    updateFullscreenLabel();
    syncAudioUI();
    renderKeybindLists();
    $('btn-set-quality-high').classList.toggle('active', qualityMode === 'high');
    $('btn-set-quality-turbo').classList.toggle('active', qualityMode === 'turbo');
    $('btn-set-cam-on').classList.toggle('active', cameraFollow);
    $('btn-set-cam-off').classList.toggle('active', !cameraFollow);
    document.querySelectorAll('#set-fps-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fps === fpsCap);
    });
    $('btn-set-fps-on').classList.toggle('active', showFps);
    $('btn-set-fps-off').classList.toggle('active', !showFps);
    if ($('btn-set-vsync-on')) $('btn-set-vsync-on').classList.toggle('active', vsyncEnabled);
    if ($('btn-set-vsync-off')) $('btn-set-vsync-off').classList.toggle('active', !vsyncEnabled);
    $('fps-counter').classList.toggle('hidden', !showFps);
    $('fps-counter').classList.toggle('in-menu', activeScreen !== 'game' && activeScreen !== 'title');
  }

  document.querySelectorAll('#set-res-group .res-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      safeAudio('playClick');
      applyResolution(btn.dataset.res, true);
    });
  });

  $('btn-set-fullscreen').addEventListener('click', toggleFullscreen);

  $('btn-set-music-toggle').addEventListener('click', () => {
    safeAudio('playClick');
    const cur = safeAudio('isMusicEnabled');
    safeAudio('setMusicEnabled', cur === undefined ? false : !cur);
    syncAudioUI();
  });

  $('set-music-slider').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    safeAudio('setMusicVolume', val);
    syncAudioUI();
  });

  $('btn-set-music-next').addEventListener('click', () => {
    safeAudio('playClick');
    safeAudio('switchMenuTrack');
    syncAudioUI();
  });

  $('btn-set-sfx-toggle').addEventListener('click', () => {
    safeAudio('playClick');
    const cur = safeAudio('isSfxEnabled');
    safeAudio('setSfxEnabled', cur === undefined ? false : !cur);
    syncAudioUI();
  });

  $('set-sfx-slider').addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    safeAudio('setSfxVolume', val);
    syncAudioUI();
  });

  function setQualityMode(q) {
    qualityMode = q === 'turbo' ? 'turbo' : 'high';
    LS.set('km_quality', qualityMode);
    if (rendererReady && renderer && typeof renderer.setQuality === 'function') {
      renderer.setQuality(qualityMode);
    }
    syncSettingsUI();
  }

  $('btn-set-quality-high').addEventListener('click', () => { safeAudio('playClick'); setQualityMode('high'); });
  $('btn-set-quality-turbo').addEventListener('click', () => { safeAudio('playClick'); setQualityMode('turbo'); });

  function setCameraFollow(val) {
    cameraFollow = !!val;
    LS.set('km_cam_follow', cameraFollow ? '1' : '0');
    $('btn-hud-cam').textContent = cameraFollow ? 'CAM: ON' : 'CAM: ALL';
    syncSettingsUI();
  }

  $('btn-set-cam-on').addEventListener('click', () => { safeAudio('playClick'); setCameraFollow(true); });
  $('btn-set-cam-off').addEventListener('click', () => { safeAudio('playClick'); setCameraFollow(false); });

  document.querySelectorAll('#set-fps-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      safeAudio('playClick');
      fpsCap = btn.dataset.fps || 'auto';
      LS.set('km_fps_cap', fpsCap);
      syncSettingsUI();
    });
  });

  function setShowFps(val) {
    showFps = !!val;
    LS.set('km_show_fps', showFps ? '1' : '0');
    $('fps-counter').classList.toggle('hidden', !showFps);
    syncSettingsUI();
  }

  $('btn-set-fps-on').addEventListener('click', () => { safeAudio('playClick'); setShowFps(true); });
  $('btn-set-fps-off').addEventListener('click', () => { safeAudio('playClick'); setShowFps(false); });

  $('btn-set-back').addEventListener('click', () => {
    safeAudio('playClick');
    if (settingsReturnTo === 'pause' && matchMode) {
      playScreenTransition(() => {
        screens.settings.classList.add('hidden');
        screens.game.classList.remove('hidden');
        activeScreen = 'game';
        modals.pause.classList.remove('hidden');
      });
    } else {
      showScreen('title', true);
    }
  });

  // =========================================================================
  // 6. CREDITS SCREEN
  // =========================================================================
  $('btn-cred-back').addEventListener('click', () => {
    safeAudio('playClick');
    showScreen('title', true);
  });

  // =========================================================================
  // 7. MATCH START, DYNAMIC CAMERA (INCLUDING 2-AI ATTRACT TRACKING!), EVENTS
  // =========================================================================
  function resetCamera(mapW, mapH) {
    cam.x = mapW / 2;
    cam.y = mapH / 2;
    cam.zoom = Math.max(viewW / mapW, viewH / mapH);
    cam.initialized = false;
  }

  function clearKillFeed() {
    activeKillFeed = [];
    seenEngineFeedKeys.clear();
    $('hud-killfeed').innerHTML = '';
  }

  function enterGameplayScreen(badgeText, mapId) {
    const setupMatchView = () => {
      hideAllModals();
      winnerShown = false;
      isPaused = false;
      exitingMatch = false;
      bossPhase2CutscenePlayed = false;
      endingCutscenePlayed = false;
      hideBossDodgeUI();
      simAccum = 0;
      hudAccum = 0;
      onlineSnapTime = 0;
      clearPrevPositions(localPrevPlayers, localPrevBullets);
      clearPrevPositions(onlinePrevPlayers, onlinePrevBullets);
      clearKillFeed();
      hudRefs = {};
      $('hud-players').innerHTML = '';
      $('hud-match-badge').textContent = cleanText(badgeText);
      $('btn-hud-cam').textContent = cameraFollow ? 'CAM: ON' : 'CAM: ALL';

      if (rendererReady && renderer && typeof renderer.clearVFX === 'function') {
        renderer.clearVFX();
      }

      const m = getMapInfo(mapId);
      resetCamera(m.w || 1560, m.h || 880);
      applyScreenSwitch('game');
    };
    playScreenTransition(setupMatchView);
  }

  function startLocalMatch(cfg) {
    lastLocalMatchCfg = cfg;
    matchMode = cfg.matchType || 'quick';

    const engineOpts = {
      mapId: cfg.mapId,
      stocks: cfg.stocks,
      mode: cfg.mode || 'ffa',
      mirrored: !!cfg.mirrored,
      cratesEnabled: cfg.cratesEnabled !== false,
      allowedWeapons: cfg.allowedWeapons || null,
      botDifficulty: cfg.botDifficulty || 'normal',
      aiLevel: cfg.aiLevel || null,
      bombsOnly: !!cfg.bombsOnly,
      invisBots: !!cfg.invisBots,
      lowGravAll: !!cfg.lowGravAll,
      startDamage: cfg.startDamage || 0,
      fastCrates: !!cfg.fastCrates,
      bossWeather: cfg.bossWeather || null,
      bossLightning: !!cfg.bossLightning,
      campaignStage: cfg.campaignStage ? cfg.campaignStage.id : null
    };

    localEngine = new GameEngine(engineOpts);
    localEngine.reset(cfg.roster, engineOpts);
    currentSnapshot = localEngine.getSnapshot();
    enterGameplayScreen(cfg.badge || 'Match', cfg.mapId);
  }

  function getLocalHumanIds(snap) {
    if (!snap || !snap.players) return [];
    if (matchMode === 'online') return myClientId ? [myClientId] : [];
    return snap.players.filter((p) => !p.isBot).map((p) => p.id);
  }

  function updateCamera(snap, dt, isAttract = false) {
    const mapW = snap.mapW || 1560;
    const mapH = snap.mapH || 880;
    // Strict coverZoom guarantees ZERO dark horizontal gaps at top/bottom!
    const coverZoom = Math.max(viewW / mapW, viewH / mapH);
    const players = snap.players;

    if (isAttract) {
      // Smoothly track & frame BOTH live background AI fighters inside map bounds (zero-GC)
      let botA = null;
      let botB = null;
      if (players) {
        for (let i = 0; i < players.length; i++) {
          const p = players[i];
          if (!p.alive) continue;
          if (!botA) botA = p;
          else if (!botB) { botB = p; break; }
        }
      }
      let targetX = mapW * 0.5;
      let targetY = mapH * 0.5;
      let targetZoom = coverZoom * 1.06;

      if (botA && botB) {
        targetX = (botA.x + botB.x) * 0.5;
        targetY = (botA.y + botB.y) * 0.5 - 10;
        const spanX = Math.abs(botA.x - botB.x) + 540;
        const spanY = Math.abs(botA.y - botB.y) + 360;
        const desiredZ = Math.min(viewW / spanX, viewH / spanY);
        targetZoom = Math.max(coverZoom, Math.min(coverZoom * 1.26, desiredZ));
      } else if (botA) {
        targetX = botA.x;
        targetY = botA.y;
        targetZoom = coverZoom * 1.14;
      }

      const halfW = viewW / (2 * targetZoom);
      const halfH = viewH / (2 * targetZoom);
      targetX = mapW > halfW * 2 ? Math.max(halfW, Math.min(mapW - halfW, targetX)) : mapW * 0.5;
      targetY = mapH > halfH * 2 ? Math.max(halfH, Math.min(mapH - halfH, targetY)) : mapH * 0.5;

      if (!cam.initialized) {
        cam.x = targetX;
        cam.y = targetY;
        cam.zoom = targetZoom;
        cam.initialized = true;
      } else {
        const pSmooth = 1 - Math.exp(-4.2 * dt);
        const zSmooth = 1 - Math.exp(-3.2 * dt);
        cam.x += (targetX - cam.x) * pSmooth;
        cam.y += (targetY - cam.y) * pSmooth;
        cam.zoom += (targetZoom - cam.zoom) * zSmooth;
      }
      return;
    }

    if (!cameraFollow) {
      const smooth = 1 - Math.exp(-8 * dt);
      if (!cam.initialized) {
        cam.x = mapW / 2;
        cam.y = mapH / 2;
        cam.zoom = coverZoom;
        cam.initialized = true;
      } else {
        cam.x += (mapW / 2 - cam.x) * smooth;
        cam.y += (mapH / 2 - cam.y) * smooth;
        cam.zoom += (coverZoom - cam.zoom) * smooth;
      }
      return;
    }

    let targetX = mapW / 2;
    let targetY = mapH / 2;
    const minZoom = coverZoom;
    let targetZoom = Math.max(minZoom, coverZoom * 1.14);

    // Zero-GC human scan using reusableLocalIds
    let hA = null;
    let hB = null;
    if (players && reusableLocalIds.length > 0) {
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive) continue;
        let isLocal = false;
        for (let j = 0; j < reusableLocalIds.length; j++) {
          if (reusableLocalIds[j] === p.id) { isLocal = true; break; }
        }
        if (!isLocal) continue;
        if (!hA) hA = p;
        else if (!hB) { hB = p; break; }
      }
    }

    if (hA && hB) {
      targetX = (hA.x + hB.x) / 2;
      targetY = (hA.y + hB.y) / 2;
      const spanX = Math.abs(hA.x - hB.x) + 460;
      const spanY = Math.abs(hA.y - hB.y) + 320;
      const desiredZ = Math.min(viewW / spanX, viewH / spanY);
      targetZoom = Math.max(minZoom, Math.min(coverZoom * 1.25, desiredZ));
    } else if (hA) {
      const lookX = (hA.facing || 1) * 55 + Math.max(-90, Math.min(90, (hA.vx || 0) * 0.14));
      const lookY = Math.max(-50, Math.min(50, (hA.vy || 0) * 0.08));
      targetX = hA.x + lookX;
      targetY = hA.y + lookY - 14;
      const speed = Math.hypot(hA.vx || 0, hA.vy || 0);
      const speedZoomOut = Math.min(0.12, (speed / 1200) * 0.12);
      targetZoom = Math.max(minZoom, coverZoom * (1.16 - speedZoomOut));
    } else {
      targetZoom = minZoom;
    }

    const halfViewW = viewW / (2 * targetZoom);
    const halfViewH = viewH / (2 * targetZoom);
    targetX = mapW > halfViewW * 2 ? Math.max(halfViewW, Math.min(mapW - halfViewW, targetX)) : mapW / 2;
    targetY = mapH > halfViewH * 2 ? Math.max(halfViewH, Math.min(mapH - halfViewH, targetY)) : mapH / 2;

    if (!cam.initialized) {
      cam.x = targetX;
      cam.y = targetY;
      cam.zoom = targetZoom;
      cam.initialized = true;
    } else {
      const posSmooth = 1 - Math.exp(-5.5 * dt);
      const zoomSmooth = 1 - Math.exp(-4.0 * dt);
      cam.x += (targetX - cam.x) * posSmooth;
      cam.y += (targetY - cam.y) * posSmooth;
      cam.zoom += (targetZoom - cam.zoom) * zoomSmooth;
    }
  }

  function pushKillFeedNotification(rawText) {
    const text = cleanText(rawText);
    if (!text) return;
    const kfEl = $('hud-killfeed');
    const div = document.createElement('div');
    div.className = 'kf-item';
    div.innerHTML = `<img class="hud-ico" src="/assets/icons/ui_skull.png?v=11" alt="" /><span>${escapeAttr(text)}</span>`;
    kfEl.prepend(div);

    activeKillFeed.unshift({
      uid: killFeedUid++,
      text,
      createdAt: performance.now(),
      el: div,
      leaving: false
    });

    while (activeKillFeed.length > 5) {
      const old = activeKillFeed.pop();
      if (old && old.el && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    }
  }

  function tickKillFeed(snap, nowMs) {
    // Ingest new killFeed items from engine snapshot without duplicates
    if (snap && Array.isArray(snap.killFeed)) {
      for (let i = snap.killFeed.length - 1; i >= 0; i--) {
        const entry = snap.killFeed[i];
        const txt = typeof entry === 'string' ? entry : (entry && entry.text);
        const key = `${entry && entry.time ? entry.time : ''}|${txt}`;
        if (txt && !seenEngineFeedKeys.has(key)) {
          seenEngineFeedKeys.add(key);
          pushKillFeedNotification(txt);
        }
      }
    }

    // Auto-hide each notification after 8 seconds with smooth Easing fade-out
    for (let i = activeKillFeed.length - 1; i >= 0; i--) {
      const item = activeKillFeed[i];
      const age = nowMs - item.createdAt;
      if (!item.leaving && age >= KILLFEED_TTL_MS - KILLFEED_FADE_MS) {
        item.leaving = true;
        item.el.classList.add('kf-leaving');
      }
      if (age >= KILLFEED_TTL_MS) {
        if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
        activeKillFeed.splice(i, 1);
      }
    }
  }

  function handleGameEvents(events, snap, isAttract = false) {
    if (!events || !events.length) return;

    if (rendererReady && renderer && typeof renderer.processEvents === 'function') {
      renderer.processEvents(events, snap);
    }

    if (isAttract) return;

    for (const e of events) {
      if (e.type === 'shoot') safeAudio('playWeaponShoot', e.weaponId, e.vfx);
      else if (e.type === 'slash') safeAudio('playSlash', e.vfx);
      else if (e.type === 'skill') safeAudio('playSkill', e.vfx);
      else if (e.type === 'lightning') safeAudio('playLightning', e.big);
      else if (e.type === 'boss_phase2') {
        safeAudio('playLightning', true);
        if (!bossPhase2CutscenePlayed && activeCampaignStage && activeCampaignStage.id === 10) {
          bossPhase2CutscenePlayed = true;
          if (localEngine && typeof localEngine.setPaused === 'function') localEngine.setPaused(true);
          playCutscene('boss_phase2', () => {
            safeAudio('playCampaignOst', 'ost_boss_p2');
            if (localEngine && typeof localEngine.setPaused === 'function') localEngine.setPaused(false);
            simAccum = 0;
          });
        }
      }
      else if (e.type === 'boss_intermission_start') safeAudio('playLightning', true);
      else if (e.type === 'boss_slam') safeAudio('playExplosion', 'rocket');
      else if (e.type === 'perfect_dodge') {
        safeAudio('playPowerup', 'heal');
        showPerfectDodgeToast(e.healed || 35);
      }
      else if (e.type === 'boss_lightning') safeAudio('playLightning', true);
      else if (e.type === 'ice_burst' || e.type === 'ice_pillars') safeAudio('playIceShatter');
      else if (e.type === 'jump') safeAudio('playJump', e.double);
      else if (e.type === 'jet') safeAudio('playJet');
      else if (e.type === 'powerup') safeAudio('playPowerup', e.kind);
      else if (e.type === 'shield_hit' || e.type === 'shield_break') safeAudio('playShieldHit');
      else if (e.type === 'throw') safeAudio('playThrow');
      else if (e.type === 'hit') safeAudio('playHit', e.strong);
      else if (e.type === 'explosion') safeAudio('playExplosion', e.vfx);
      else if (e.type === 'overload_ko') safeAudio('playOverloadExplosion');
      else if (e.type === 'pickup') safeAudio('playPickup');
      else if (e.type === 'ko') safeAudio('playKO');
      else if (e.type === 'win') safeAudio('playWin');
    }
  }

  // --- Customizable Keybindings (Saved in localStorage) ---
  const DEFAULT_KEYBINDS = {
    p1: {
      left: 'KeyA',
      right: 'KeyD',
      jump: 'KeyW',
      down: 'KeyS',
      shoot: 'KeyF',
      skill: 'KeyE',
      swap: 'KeyQ',
      bomb: 'KeyG'
    },
    p2: {
      left: 'ArrowLeft',
      right: 'ArrowRight',
      jump: 'ArrowUp',
      down: 'ArrowDown',
      shoot: 'KeyK',
      skill: 'KeyO',
      swap: 'KeyM',
      bomb: 'KeyL'
    }
  };

  const KEYBIND_LABELS = [
    ['left', 'Sang trái'],
    ['right', 'Sang phải'],
    ['jump', 'Nhảy x2'],
    ['down', 'Tụt bệ'],
    ['shoot', 'Bắn / Chém'],
    ['skill', 'Tung Skill'],
    ['swap', 'Đổi Dao/Súng'],
    ['bomb', 'Ném Bom']
  ];

  function loadKeybinds() {
    const saved = LS.getJson('km_keybinds_v1', null);
    return {
      p1: { ...DEFAULT_KEYBINDS.p1, ...(saved && saved.p1 ? saved.p1 : {}) },
      p2: { ...DEFAULT_KEYBINDS.p2, ...(saved && saved.p2 ? saved.p2 : {}) }
    };
  }

  let keybinds = loadKeybinds();
  let listeningBind = null; // { player: 'p1'|'p2', action: string }

  function saveKeybinds() {
    LS.setJson('km_keybinds_v1', keybinds);
  }

  function formatKeyCode(code) {
    if (!code) return '--';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
    const map = {
      Mouse0: 'MB1',
      Mouse1: 'MB3',
      Mouse2: 'MB2',
      Mouse3: 'MB4',
      Mouse4: 'MB5',
      Space: 'SPACE',
      ArrowUp: 'UP',
      ArrowDown: 'DOWN',
      ArrowLeft: 'LEFT',
      ArrowRight: 'RIGHT',
      ShiftLeft: 'L-SHIFT',
      ShiftRight: 'R-SHIFT',
      ControlLeft: 'L-CTRL',
      ControlRight: 'R-CTRL',
      AltLeft: 'L-ALT',
      AltRight: 'R-ALT',
      Semicolon: ';',
      Period: '.',
      Comma: ',',
      Slash: '/',
      Backslash: '\\',
      BracketLeft: '[',
      BracketRight: ']',
      Quote: "'",
      Minus: '-',
      Equal: '=',
      Enter: 'ENTER',
      Tab: 'TAB',
      Backspace: 'BKSP'
    };
    return map[code] || code.toUpperCase();
  }

  function renderKeybindLists() {
    ['p1', 'p2'].forEach((pl) => {
      const container = $(`keybind-list-${pl}`);
      if (!container) return;
      container.innerHTML = '';
      KEYBIND_LABELS.forEach(([action, label]) => {
        const row = document.createElement('div');
        row.className = 'keybind-item';
        const isListening = listeningBind && listeningBind.player === pl && listeningBind.action === action;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `keybind-btn${isListening ? ' listening' : ''}`;
        btn.textContent = isListening ? 'Nhấn phím...' : formatKeyCode(keybinds[pl][action]);
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          safeAudio('playClick');
          listeningBind = isListening ? null : { player: pl, action, armedAt: performance.now() };
          renderKeybindLists();
        });
        const span = document.createElement('span');
        span.textContent = label;
        row.appendChild(span);
        row.appendChild(btn);
        container.appendChild(row);
      });
    });
  }

  if ($('btn-reset-keys-p1')) {
    $('btn-reset-keys-p1').addEventListener('click', () => {
      safeAudio('playClick');
      listeningBind = null;
      keybinds.p1 = { ...DEFAULT_KEYBINDS.p1 };
      saveKeybinds();
      renderKeybindLists();
    });
  }

  if ($('btn-reset-keys-p2')) {
    $('btn-reset-keys-p2').addEventListener('click', () => {
      safeAudio('playClick');
      listeningBind = null;
      keybinds.p2 = { ...DEFAULT_KEYBINDS.p2 };
      saveKeybinds();
      renderKeybindLists();
    });
  }

  // --- Fast-Tap Keyboard Latching ---
  const keys = {};
  const latchP1 = { slot1: false, slot2: false, swap: false, shoot: false, skill: false, bomb: false, jump: false };
  const latchP2 = { swap: false, shoot: false, skill: false, bomb: false, jump: false };

  function isTypingTarget(el) {
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
  }

  window.addEventListener('keydown', (e) => {
    if (listeningBind && activeScreen === 'settings') {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        listeningBind = null;
        renderKeybindLists();
        return;
      }
      keybinds[listeningBind.player][listeningBind.action] = e.code;
      saveKeybinds();
      safeAudio('playClick');
      listeningBind = null;
      renderKeybindLists();
      return;
    }

    if (isTypingTarget(document.activeElement)) return;

    if (!splashDismissed && splashOverlay && !splashOverlay.classList.contains('hidden')) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        dismissSplash();
      }
      return;
    }

    if (cutsceneActive) {
      if (!e.repeat) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          advanceCutscene();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          safeAudio('playClick');
          closeCutscene(true);
        }
      }
      return;
    }

    if (e.code === 'Escape' && !e.repeat) {
      if (activeScreen === 'game' && !winnerShown) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (!modals.options.classList.contains('hidden')) { modals.options.classList.add('hidden'); return; }
      if (!modals.weaponLib.classList.contains('hidden')) { modals.weaponLib.classList.add('hidden'); return; }
      if (!modals.perk.classList.contains('hidden')) { modals.perk.classList.add('hidden'); return; }
      if (!modals.outfit.classList.contains('hidden')) { modals.outfit.classList.add('hidden'); return; }
    }

    if (activeScreen === 'game' && !isPaused && !winnerShown) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const b1 = keybinds.p1;
      const b2 = keybinds.p2;
      if (!e.repeat) {
        if (e.code === 'Digit1') { latchP1.slot1 = true; safeAudio('playSwap'); }
        else if (e.code === 'Digit2') { latchP1.slot2 = true; safeAudio('playSwap'); }
        if (e.code === b1.swap) { latchP1.swap = true; safeAudio('playSwap'); }
        if (e.code === b1.shoot || (b1.shoot === 'KeyF' && e.code === 'Space')) latchP1.shoot = true;
        if (e.code === b1.skill) latchP1.skill = true;
        if (e.code === b1.bomb) latchP1.bomb = true;
        if (e.code === b1.jump) latchP1.jump = true;

        if (e.code === b2.swap) { latchP2.swap = true; safeAudio('playSwap'); }
        if (e.code === b2.shoot) latchP2.shoot = true;
        if (e.code === b2.skill) latchP2.skill = true;
        if (e.code === b2.bomb) latchP2.bomb = true;
        if (e.code === b2.jump) latchP2.jump = true;
      }
    }
    keys[e.code] = true;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('mousedown', (e) => {
    const mCode = `Mouse${e.button}`;
    if (listeningBind && activeScreen === 'settings') {
      // Ignore the same click that armed listening; bind the next mouse button click!
      if (performance.now() - (listeningBind.armedAt || 0) < 80) return;
      if (e.target && e.target.closest && e.target.closest('.gm3-footer, #btn-reset-keys-p1, #btn-reset-keys-p2')) return;
      e.preventDefault();
      e.stopPropagation();
      keybinds[listeningBind.player][listeningBind.action] = mCode;
      saveKeybinds();
      safeAudio('playClick');
      listeningBind = null;
      renderKeybindLists();
      return;
    }

    if (activeScreen === 'game' && !isPaused && !winnerShown) {
      if (e.target && e.target.closest && e.target.closest('button, input, select, .gm3-modal-backdrop, .pause-screen-overlay')) return;
      const b1 = keybinds.p1;
      const b2 = keybinds.p2;
      if (mCode === b1.swap) { latchP1.swap = true; safeAudio('playSwap'); }
      if (mCode === b1.shoot) latchP1.shoot = true;
      if (mCode === b1.skill) latchP1.skill = true;
      if (mCode === b1.bomb) latchP1.bomb = true;
      if (mCode === b1.jump) latchP1.jump = true;

      if (mCode === b2.swap) { latchP2.swap = true; safeAudio('playSwap'); }
      if (mCode === b2.shoot) latchP2.shoot = true;
      if (mCode === b2.skill) latchP2.skill = true;
      if (mCode === b2.bomb) latchP2.bomb = true;
      if (mCode === b2.jump) latchP2.jump = true;
      keys[mCode] = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    keys[`Mouse${e.button}`] = false;
  });

  window.addEventListener('contextmenu', (e) => {
    if ((listeningBind && activeScreen === 'settings') || (activeScreen === 'game' && !isPaused && !winnerShown)) {
      e.preventDefault();
    }
  });

  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  function readP1Input(hasP2) {
    const b1 = keybinds.p1;
    const defaultMove = b1.left === 'KeyA' && b1.right === 'KeyD' && b1.jump === 'KeyW' && b1.down === 'KeyS';
    const inp = {
      left: !!(keys[b1.left] || (!hasP2 && defaultMove && keys['ArrowLeft'])),
      right: !!(keys[b1.right] || (!hasP2 && defaultMove && keys['ArrowRight'])),
      jump: !!(keys[b1.jump] || (!hasP2 && defaultMove && keys['ArrowUp']) || latchP1.jump),
      down: !!(keys[b1.down] || (!hasP2 && defaultMove && keys['ArrowDown'])),
      shoot: !!(keys[b1.shoot] || (b1.shoot === 'KeyF' && keys['Space']) || latchP1.shoot),
      bomb: !!(keys[b1.bomb] || latchP1.bomb),
      skill: !!(keys[b1.skill] || latchP1.skill),
      slot1: latchP1.slot1,
      slot2: latchP1.slot2,
      swap: latchP1.swap
    };
    latchP1.slot1 = latchP1.slot2 = latchP1.swap = latchP1.shoot = latchP1.skill = latchP1.bomb = latchP1.jump = false;
    return inp;
  }

  function readP2Input() {
    const b2 = keybinds.p2;
    const inp = {
      left: !!keys[b2.left],
      right: !!keys[b2.right],
      jump: !!(keys[b2.jump] || latchP2.jump),
      down: !!keys[b2.down],
      shoot: !!(keys[b2.shoot] || latchP2.shoot),
      bomb: !!(keys[b2.bomb] || latchP2.bomb),
      skill: !!(keys[b2.skill] || latchP2.skill),
      slot1: false,
      slot2: false,
      swap: latchP2.swap
    };
    latchP2.swap = latchP2.shoot = latchP2.skill = latchP2.bomb = latchP2.jump = false;
    return inp;
  }

  // --- Pause Menu ---
  function togglePause(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !isPaused;
    isPaused = next;
    modals.pause.classList.toggle('hidden', !isPaused);
    if (!isPaused) {
      simAccum = 0;
      if (pauseHoverRibbon) pauseHoverRibbon.classList.add('hidden');
      pauseMenuItems.forEach((b) => b.classList.remove('hovered'));
    } else if (pauseMenuList) {
      triggerReflowAnim(pauseMenuList, 'screen-enter');
    }
    const isOnlineGuest = matchMode === 'online' && currentRoom && currentRoom.hostId !== myClientId;
    $('btn-pause-restart').classList.toggle('hidden', !!isOnlineGuest);
    safeAudio('playClick');
  }

  $('btn-hud-pause').addEventListener('click', () => togglePause(true));
  $('btn-hud-fs').addEventListener('click', toggleFullscreen);
  $('btn-hud-cam').addEventListener('click', () => {
    safeAudio('playClick');
    setCameraFollow(!cameraFollow);
  });

  $('btn-pause-resume').addEventListener('click', () => togglePause(false));
  $('btn-pause-settings').addEventListener('click', () => {
    safeAudio('playClick');
    settingsReturnTo = 'pause';
    playScreenTransition(() => {
      modals.pause.classList.add('hidden');
      screens.game.classList.add('hidden');
      screens.settings.classList.remove('hidden');
      triggerReflowAnim(screens.settings, 'screen-enter');
      activeScreen = 'settings';
      syncSettingsUI();
    });
  });
  $('btn-pause-restart').addEventListener('click', () => {
    safeAudio('playClick');
    togglePause(false);
    triggerRematch();
  });
  $('btn-pause-exit').addEventListener('click', () => {
    safeAudio('playClick');
    exitMatchToMenu();
  });

  function exitMatchToMenu() {
    if (exitingMatch) return;
    exitingMatch = true;
    isPaused = false;
    closeCutscene(false);
    hideBossDodgeUI();
    if (epilogueOverlay) epilogueOverlay.classList.add('hidden');
    safeAudio('stopStoryVoice');
    safeAudio('stopCampaignOst');
    hideAllModals();
    if (matchMode === 'online') {
      if (ws && ws.readyState === 1 && currentRoom) {
        if (currentRoom.hostId === myClientId) {
          ws.send(JSON.stringify({ type: 'back_to_lobby' }));
        } else {
          ws.send(JSON.stringify({ type: 'leave_room' }));
          currentRoom = null;
          renderMpLobby();
        }
      }
      matchMode = null;
      updatePingBadges(currentPingMs);
      showScreen('multiplayer', true);
      return;
    }
    const prevType = matchMode;
    matchMode = null;
    localEngine = null;
    if (prevType === 'campaign') {
      spSubTab = 'campaign';
      campaignStep = 'select';
      showScreen('singleplayer', true);
    } else if (prevType === 'quick') {
      spSubTab = 'quick';
      showScreen('singleplayer', true);
    } else if (prevType === 'custom') {
      showScreen('custom', true);
    } else {
      showScreen('title', true);
    }
  }

  function triggerRematch() {
    if (matchMode === 'online') {
      if (ws && ws.readyState === 1 && currentRoom && currentRoom.hostId === myClientId) {
        ws.send(JSON.stringify({ type: 'start_game' }));
      }
      return;
    }
    if (lastLocalMatchCfg) startLocalMatch(lastLocalMatchCfg);
  }

  // =========================================================================
  // 8. ZERO-REFLOW SLIM IN-GAME HUD + SKULL SLAM KO + BOSS DODGE BANNER
  // =========================================================================
  let hudRefs = {};
  let bdbActiveShown = false;
  let bdbLastPattern = '';
  let bdbLastTimerStr = '';
  let pdToastTimer1 = 0;
  let pdToastTimer2 = 0;

  function hideBossDodgeUI() {
    bdbActiveShown = false;
    bdbLastPattern = '';
    bdbLastTimerStr = '';
    const b = $('boss-dodge-banner');
    if (b) b.classList.add('hidden');
    if (pdToastTimer1) { clearTimeout(pdToastTimer1); pdToastTimer1 = 0; }
    if (pdToastTimer2) { clearTimeout(pdToastTimer2); pdToastTimer2 = 0; }
    const t = $('perfect-dodge-toast');
    if (t) { t.classList.add('hidden'); t.classList.remove('fading'); }
  }

  function showPerfectDodgeToast(healedPct) {
    const t = $('perfect-dodge-toast');
    const txt = $('perfect-dodge-text');
    if (!t || !txt) return;
    if (pdToastTimer1) { clearTimeout(pdToastTimer1); pdToastTimer1 = 0; }
    if (pdToastTimer2) { clearTimeout(pdToastTimer2); pdToastTimer2 = 0; }
    txt.textContent = `PERFECT DODGE! -${Math.round(healedPct || 35)}% SÁT THƯƠNG`;
    t.classList.remove('hidden', 'fading');
    triggerReflowAnim(t, 'perfect-dodge-toast');
    pdToastTimer1 = setTimeout(() => { t.classList.add('fading'); }, 2050);
    pdToastTimer2 = setTimeout(() => { t.classList.add('hidden'); t.classList.remove('fading'); }, 2420);
  }

  function updateHud(snap) {
    if (!snap || !snap.players) return;

    // Stage 10 Boss Dodge Intermission top-center banner
    const bi = snap.bossIntermission;
    const biActive = !!(bi && bi.active);
    const bdbEl = $('boss-dodge-banner');
    if (bdbEl) {
      if (biActive !== bdbActiveShown) {
        bdbActiveShown = biActive;
        bdbEl.classList.toggle('hidden', !biActive);
      }
      if (biActive) {
        const pat = cleanText(bi.patternName || 'PHA NÉ ĐÒN');
        if (pat !== bdbLastPattern) {
          bdbLastPattern = pat;
          $('bdb-pattern').textContent = pat;
        }
        const rem = Math.max(0, Number(bi.timer) || 0);
        const dur = Math.max(0.1, Number(bi.duration) || 8.0);
        const tStr = `${rem.toFixed(1)}s`;
        if (tStr !== bdbLastTimerStr) {
          bdbLastTimerStr = tStr;
          $('bdb-timer').textContent = tStr;
        }
        $('bdb-bar-fill').style.width = `${Math.max(0, Math.min(100, (rem / dur) * 100))}%`;
      }
    }

    const container = $('hud-players');
    const rosterKey = snap.players.map((p) => p.id).join(',');
    if (hudRefs.__rosterKey !== rosterKey) {
      hudRefs = { __rosterKey: rosterKey };
      container.innerHTML = '';
      const localIds = getLocalHumanIds(snap);

      snap.players.forEach((p) => {
        const isLocalHuman = localIds.includes(p.id);
        const card = document.createElement('div');
        card.className = `gm3-hud-card ${isLocalHuman ? 'player-card' : 'bot-card'}${p.isBoss ? ' boss-card' : ''}`;
        card.style.setProperty('--card-accent', p.team === 1 ? '#3b82f6' : p.team === 2 ? '#ef4444' : (p.color || '#22e5ff'));

        const teamHtml = p.team === 1
          ? '<span class="hud-team-tag t1">XANH</span>'
          : p.team === 2
            ? '<span class="hud-team-tag t2">ĐỎ</span>'
            : '';

        const bossIcoHtml = p.isBoss
          ? '<img class="hud-ico" src="/assets/icons/icon_boss.png?v=11" alt="" />'
          : '';

        const perkId = p.perk && p.perk !== 'none' ? p.perk : '';
        const perkName = perkId && PERKS[perkId] ? PERKS[perkId].name : '';
        const perkHtml = perkId
          ? `<span class="hud-perk-chip" title="Perk: ${escapeAttr(perkName)}"><img src="/assets/icons/perk_${perkId}.png?v=11" alt="${escapeAttr(perkName)}" onerror="this.parentElement.style.display='none'" /></span>`
          : '';

        const gearRowHtml = isLocalHuman
          ? `
          <div class="hud-gear-row">
            <div class="hud-skill-wrap">
              <div class="hud-skill-top">
                <img class="hud-ico" src="/assets/icons/ui_skill.png?v=11" alt="" />
                <span class="hud-skill-txt">Sẵn</span>
              </div>
              <div class="hud-skill-bar"><div class="hud-skill-fill"></div></div>
            </div>
            <div class="hud-pu-badge hidden"></div>
            <span class="hud-bombs">
              <img class="hud-ico" src="/assets/icons/ui_bomb.png?v=11" alt="" />
              <span class="hud-bombs-num">${p.bombsLeft ?? 3}</span>
            </span>
          </div>`
          : `<div class="hud-pu-badge bot-pu hidden"></div>`;

        card.innerHTML = `
          <div class="hud-ko-overlay">
            <img src="/assets/icons/ui_skull.png?v=11" alt="KO" />
            <span>KO</span>
          </div>
          <div class="hud-card-top">
            <div class="hud-avatar" style="background:${p.color || '#22e5ff'}"></div>
            <div class="hud-name-col">
              <div class="hud-pname">${bossIcoHtml}<span>${escapeAttr(cleanText(p.name))}</span>${teamHtml}</div>
            </div>
            ${perkHtml}
            <div class="hud-stocks">
              <span class="hud-stocks-num">${p.stocks}</span>
              <img class="hud-ico heart" src="/assets/icons/ui_heart.png?v=11" alt="" />
            </div>
          </div>
          <div class="hud-dmg-row">
            <div class="hud-dmg-pct">0%</div>
            <div class="hud-dmg-track"><div class="hud-dmg-fill"></div></div>
          </div>
          ${gearRowHtml}
        `;

        container.appendChild(card);
        hudRefs[p.id] = {
          card,
          isLocalHuman,
          stocksNum: card.querySelector('.hud-stocks-num'),
          dmg: card.querySelector('.hud-dmg-pct'),
          dmgFill: card.querySelector('.hud-dmg-fill'),
          skillTxt: card.querySelector('.hud-skill-txt'),
          skillFill: card.querySelector('.hud-skill-fill'),
          puBadge: card.querySelector('.hud-pu-badge'),
          bombsNum: card.querySelector('.hud-bombs-num'),
          lastStocks: null,
          lastDmg: null,
          lastSkillKey: null,
          lastPuKey: null,
          lastBombs: null,
          wasDead: false
        };
      });
    }

    snap.players.forEach((p) => {
      const r = hudRefs[p.id];
      if (!r) return;

      if (r.lastStocks !== p.stocks) {
        const isNowDead = p.stocks <= 0;
        r.lastStocks = p.stocks;
        r.stocksNum.textContent = String(Math.max(0, p.stocks));
        r.card.classList.toggle('eliminated', isNowDead);
        if (isNowDead && !r.wasDead) {
          r.wasDead = true;
          triggerReflowAnim(r.card, 'ko-slam');
        } else if (!isNowDead) {
          r.wasDead = false;
          r.card.classList.remove('ko-slam');
        }
      }

      const dmg = Math.round(p.damage || 0);
      if (r.lastDmg !== dmg) {
        r.lastDmg = dmg;
        const c = getDamageColor(dmg);
        r.dmg.textContent = `${dmg}%`;
        r.dmg.style.color = c;
        r.dmg.classList.toggle('danger', dmg >= 220);
        r.dmgFill.style.width = `${Math.min(100, (dmg / 300) * 100)}%`;
        r.dmgFill.style.background = c;
      }

      if (r.skillTxt && r.skillFill) {
        const cd = Math.max(0, p.skillCooldown || 0);
        const maxCd = Math.max(0.1, p.skillMaxCooldown || 5);
        const pct = cd <= 0 ? 100 : Math.round(((maxCd - cd) / maxCd) * 100);
        const skillKey = cd <= 0 ? 'READY' : `${cd.toFixed(1)}|${pct}`;
        if (r.lastSkillKey !== skillKey) {
          r.lastSkillKey = skillKey;
          r.skillTxt.textContent = cd <= 0 ? 'Sẵn' : `${cd.toFixed(1)}s`;
          r.skillFill.style.width = `${pct}%`;
          r.skillFill.style.background = cd <= 0
            ? 'linear-gradient(90deg, #22e5ff, #8ce99a)'
            : 'linear-gradient(90deg, #339af0, #22b8cf)';
        }
      }

      const fx = p.fx || {};
      const activePu = fx.shield ? 'shield'
        : fx.jet ? 'jetpack'
          : fx.speed ? 'speed'
            : fx.invis ? 'invis'
              : fx.lowgrav ? 'lowgrav'
                : '';
      if (r.puBadge && r.lastPuKey !== activePu) {
        r.lastPuKey = activePu;
        if (!activePu) {
          r.puBadge.classList.add('hidden');
        } else {
          r.puBadge.classList.remove('hidden');
          r.puBadge.innerHTML = `<img src="/assets/icons/pu_${activePu}.png?v=11" alt="${activePu}" onerror="this.style.display='none'" />`;
        }
      }

      if (r.bombsNum) {
        const bombs = p.bombsLeft ?? 0;
        if (r.lastBombs !== bombs) {
          r.lastBombs = bombs;
          r.bombsNum.textContent = String(bombs);
        }
      }
    });
  }

  // =========================================================================
  // 9. POST-GAME SUMMARY DOSSIER (Gun Mayhem 3 Manila-Paper Style)
  // =========================================================================
  function showPostGameDossier(snap) {
    if (winnerShown || !snap.winner) return;
    winnerShown = true;
    isPaused = false;
    modals.pause.classList.add('hidden');

    const winner = snap.winner;
    const isTeamWin = winner.team && snap.mode === 'tdm';
    $('pg-banner').textContent = `${cleanText(winner.name)} CHIẾN THẮNG!`;

    let showNextStage = false;
    let subMsg = '';
    const isCampaignMatch = (matchMode === 'campaign' || matchMode === 'online') && !!activeCampaignStage;
    if (isCampaignMatch) {
      const localIds = getLocalHumanIds(snap);
      const playerWon = !!(winner && (winner.team === 1 || localIds.includes(winner.id)));

      if (playerWon) {
        if (activeCampaignStage.id >= campaignUnlocked && activeCampaignStage.id < TOTAL_STAGES) {
          campaignUnlocked = activeCampaignStage.id + 1;
          LS.set('km_campaign_unlocked', campaignUnlocked);
          subMsg = `MÀN ${campaignUnlocked} ĐÃ ĐƯỢC MỞ KHÓA!`;
        } else if (activeCampaignStage.id === TOTAL_STAGES) {
          subMsg = `CHÚC MỪNG BẠN ĐÃ PHÁ ĐẢO TOÀN BỘ ${TOTAL_STAGES} MÀN CAMPAIGN!`;
          if (!endingCutscenePlayed && window.CAMPAIGN_STORY && window.CAMPAIGN_STORY.stages && window.CAMPAIGN_STORY.stages.ending) {
            endingCutscenePlayed = true;
            playCutscene('ending', () => {
              safeAudio('swellEndingOst');
              showEpilogueCard();
            });
            return;
          }
        } else {
          subMsg = `Hoàn thành Màn ${activeCampaignStage.id}!`;
        }
        const canAdvance = matchMode !== 'online' || (currentRoom && currentRoom.hostId === myClientId);
        showNextStage = activeCampaignStage.id < TOTAL_STAGES && !!canAdvance;
      } else {
        subMsg = `Thất bại ở Màn ${activeCampaignStage.id} — Thử lại hoặc đổi Perk & Vũ khí!`;
      }
    }
    $('pg-subbanner').textContent = subMsg;

    const colsEl = $('pg-columns');
    colsEl.innerHTML = '';

    const ranked = [...snap.players].sort((a, b) => {
      const ptsA = (a.stats && a.stats.points) || (a.kills * 100 + a.stocks * 50);
      const ptsB = (b.stats && b.stats.points) || (b.kills * 100 + b.stocks * 50);
      return (b.stocks - a.stocks) || (ptsB - ptsA) || (b.kills - a.kills);
    });

    ranked.forEach((p, idx) => {
      const st = p.stats || {};
      const kills = st.kills ?? p.kills ?? 0;
      const deaths = st.deaths ?? Math.max(0, ((lastLocalMatchCfg && lastLocalMatchCfg.stocks) || 5) - p.stocks);
      const kd = deaths === 0 ? kills.toFixed(2) : (kills / deaths).toFixed(2);
      const shotsFired = st.shotsFired ?? 0;
      const shotsHit = st.shotsHit ?? 0;
      const acc = shotsFired > 0 ? `${Math.min(100, Math.round((shotsHit / shotsFired) * 100))}%` : '--';
      const pickups = st.pickups ?? 0;
      const points = st.points ?? (kills * 150 + pickups * 35 + p.stocks * 80);

      const isWinnerCol = (winner.id && p.id === winner.id) || (isTeamWin && p.team === winner.team) || idx === 0;
      const col = document.createElement('div');
      col.className = `dossier-col${isWinnerCol ? ' winner-col' : ''}`;
      col.style.setProperty('--col-color', p.color || '#f77f00');

      const rankHtml = idx === 0
        ? '<img class="ui-ico xs" src="/assets/icons/ui_trophy.png?v=11" alt="#1" />'
        : `#${idx + 1}`;

      col.innerHTML = `
        <div class="dcol-head">
          <span class="dcol-rank">${rankHtml}</span>
          <span class="dcol-name">${escapeAttr(cleanText(p.name))}</span>
        </div>
        <div class="dcol-stat"><span>KILLS</span><strong>${kills}</strong></div>
        <div class="dcol-stat"><span>DEATHS</span><strong>${deaths}</strong></div>
        <div class="dcol-stat"><span>K/D</span><strong>${kd}</strong></div>
        <div class="dcol-stat"><span>ACCURACY</span><strong>${acc}</strong></div>
        <div class="dcol-stat"><span>PICKUPS</span><strong>${pickups}</strong></div>
        <div class="dcol-points"><span>POINTS</span><strong>${points}</strong></div>
      `;
      colsEl.appendChild(col);
    });

    const isOnlineGuest = matchMode === 'online' && currentRoom && currentRoom.hostId !== myClientId;
    $('btn-pg-next').classList.toggle('hidden', !showNextStage);
    $('btn-pg-rematch').classList.toggle('hidden', !!isOnlineGuest);
    modals.postgame.classList.remove('hidden');
    triggerReflowAnim(modals.postgame.querySelector('.dossier-wrapper'), 'modal-pop');
  }

  $('btn-pg-next').addEventListener('click', () => {
    safeAudio('playClick');
    if (activeCampaignStage && activeCampaignStage.id < TOTAL_STAGES) {
      if (matchMode === 'online' && ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'next_campaign_stage', campaignStageId: activeCampaignStage.id + 1 }));
      } else {
        launchCampaignStage(activeCampaignStage.id + 1);
      }
    }
  });
  $('btn-pg-rematch').addEventListener('click', () => {
    safeAudio('playClick');
    triggerRematch();
  });
  $('btn-pg-continue').addEventListener('click', () => {
    safeAudio('playClick');
    exitMatchToMenu();
  });

  // =========================================================================
  // 10. ZERO-GC 60–144 FPS GAME & RENDER LOOP (Fixed 60Hz Sim + VSync Toggle)
  // =========================================================================
  let vsyncEnabled = LS.get('km_vsync', '1') !== '0';
  let loopGen = 0;
  const uncappedChannel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;

  function setVsyncEnabled(val) {
    vsyncEnabled = !!val;
    LS.set('km_vsync', vsyncEnabled ? '1' : '0');
    syncSettingsUI();
    restartFrameLoop();
  }

  if ($('btn-set-vsync-on')) {
    $('btn-set-vsync-on').addEventListener('click', () => { safeAudio('playClick'); setVsyncEnabled(true); });
  }
  if ($('btn-set-vsync-off')) {
    $('btn-set-vsync-off').addEventListener('click', () => { safeAudio('playClick'); setVsyncEnabled(false); });
  }

  const FIXED_DT = 1 / 60;
  const MAX_SIM_STEPS = 3;
  let simAccum = 0;
  let attractAccum = 0;
  let hudAccum = 0;
  let lastTime = performance.now();
  let lastRenderTime = 0;

  // Rolling FPS counter (updates DOM at most every 500ms when enabled)
  const fpsCounterEl = $('fps-counter');
  let fpsFrameCount = 0;
  let fpsWindowStart = performance.now();

  // Zero-GC reusable position caches for in-place interpolation
  const localPrevPlayers = Object.create(null);
  const localPrevBullets = Object.create(null);
  const attractPrevPlayers = Object.create(null);
  const attractPrevBullets = Object.create(null);
  const onlinePrevPlayers = Object.create(null);
  const onlinePrevBullets = Object.create(null);
  let onlineSnapTime = 0;
  let onlineSnapInterval = 1000 / 30;

  // Reusable coordinate save buffers (zero allocations per frame!)
  const savedPlayerCoords = [];
  const savedBulletCoords = [];
  const reusableLocalIds = [];
  const renderOpts = { camera: { x: 780, y: 440, zoom: 1 }, isAttract: false, localPlayerIds: reusableLocalIds, timeSec: 0 };

  function clearPrevPositions(pCache, bCache) {
    for (const k in pCache) delete pCache[k];
    for (const k in bCache) delete bCache[k];
  }

  function capturePrevPositions(snap, pCache, bCache) {
    if (!snap) return;
    const players = snap.players;
    if (players) {
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        let slot = pCache[p.id];
        if (!slot) {
          slot = { x: p.x, y: p.y };
          pCache[p.id] = slot;
        } else {
          slot.x = p.x;
          slot.y = p.y;
        }
      }
    }
    const bullets = snap.bullets;
    if (bullets) {
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        const key = b.id != null ? b.id : i;
        let slot = bCache[key];
        if (!slot) {
          slot = { x: b.x, y: b.y };
          bCache[key] = slot;
        } else {
          slot.x = b.x;
          slot.y = b.y;
        }
      }
    }
  }

  function renderInterpolated(snap, pCache, bCache, alpha, dt, isAttract, timeSec) {
    if (!snap || !rendererReady || !renderer) return;

    const doInterp = (alpha >= 0 && alpha < 0.96) || (!isAttract && matchMode === 'online');
    let pCount = 0;
    let bCount = 0;

    if (doInterp) {
      const players = snap.players;
      if (players) {
        pCount = players.length;
        for (let i = 0; i < pCount; i++) {
          const p = players[i];
          let sv = savedPlayerCoords[i];
          if (!sv) { sv = { x: p.x, y: p.y, facing: p.facing }; savedPlayerCoords[i] = sv; }
          else { sv.x = p.x; sv.y = p.y; sv.facing = p.facing; }
          if (!isAttract && matchMode === 'online' && predPlayer.active && p.id === myClientId && p.alive) {
            p.x = predPlayer.x;
            p.y = predPlayer.y;
            p.facing = predPlayer.facing;
          } else {
            const prev = pCache[p.id];
            if (prev) {
              const dx = p.x - prev.x;
              const dy = p.y - prev.y;
              // Skip teleport/respawn jumps so sprites never streak across the map
              if (dx * dx + dy * dy < 48400) {
                p.x = prev.x + dx * alpha;
                p.y = prev.y + dy * alpha;
              }
            }
          }
        }
      }
      const bullets = snap.bullets;
      if (bullets) {
        bCount = bullets.length;
        for (let i = 0; i < bCount; i++) {
          const b = bullets[i];
          let sv = savedBulletCoords[i];
          if (!sv) { sv = { x: b.x, y: b.y }; savedBulletCoords[i] = sv; }
          else { sv.x = b.x; sv.y = b.y; }
          const key = b.id != null ? b.id : i;
          const prev = bCache[key];
          if (prev) {
            const dx = b.x - prev.x;
            const dy = b.y - prev.y;
            if (dx * dx + dy * dy < 62500) {
              b.x = prev.x + dx * alpha;
              b.y = prev.y + dy * alpha;
            }
          }
        }
      }
    }

    // Reuse localPlayerIds array without allocating
    reusableLocalIds.length = 0;
    if (!isAttract && snap.players) {
      if (matchMode === 'online') {
        if (myClientId) reusableLocalIds.push(myClientId);
      } else {
        for (let i = 0; i < snap.players.length; i++) {
          if (!snap.players[i].isBot) reusableLocalIds.push(snap.players[i].id);
        }
      }
    }

    updateCamera(snap, dt, isAttract);
    renderOpts.camera.x = cam.x;
    renderOpts.camera.y = cam.y;
    renderOpts.camera.zoom = cam.zoom;
    renderOpts.isAttract = isAttract;
    renderOpts.timeSec = timeSec;

    renderer.renderFrame(snap, dt, renderOpts);

    // Restore exact physics coordinates immediately after GPU draw
    if (doInterp) {
      const players = snap.players;
      for (let i = 0; i < pCount; i++) {
        players[i].x = savedPlayerCoords[i].x;
        players[i].y = savedPlayerCoords[i].y;
        if (savedPlayerCoords[i].facing !== undefined) players[i].facing = savedPlayerCoords[i].facing;
      }
      const bullets = snap.bullets;
      for (let i = 0; i < bCount; i++) {
        bullets[i].x = savedBulletCoords[i].x;
        bullets[i].y = savedBulletCoords[i].y;
      }
    }
  }

  function scheduleNextTick(gen) {
    if (gen !== loopGen) return;
    if (document.hidden) {
      setTimeout(() => loop(performance.now(), gen), 100);
      return;
    }
    if (vsyncEnabled) {
      requestAnimationFrame((t) => loop(t, gen));
      return;
    }
    // VSync OFF: high-precision uncapped/paced loop (respects fpsCap; Auto caps safely at 240 FPS)
    const targetFps = fpsCap === 'auto' ? 240 : Math.max(30, Number(fpsCap) || 144);
    const minFrameMs = 1000 / targetFps;
    const remaining = minFrameMs - (performance.now() - lastRenderTime);
    if (remaining > 2.2) {
      setTimeout(() => loop(performance.now(), gen), Math.max(1, Math.floor(remaining - 1.5)));
    } else if (uncappedChannel) {
      uncappedChannel.port1.onmessage = () => loop(performance.now(), gen);
      uncappedChannel.port2.postMessage(null);
    } else {
      setTimeout(() => loop(performance.now(), gen), 0);
    }
  }

  function restartFrameLoop() {
    loopGen++;
    fpsFrameCount = 0;
    fpsWindowStart = performance.now();
    lastRenderTime = performance.now();
    scheduleNextTick(loopGen);
  }

  function loop(now, gen) {
    if (gen !== loopGen) return;
    scheduleNextTick(gen);

    // Optional FPS cap
    const targetCap = fpsCap === 'auto' ? (vsyncEnabled ? 0 : 240) : (Number(fpsCap) || 0);
    if (targetCap > 0 && now - lastRenderTime < (1000 / targetCap) - (vsyncEnabled ? 1.5 : 0.35)) {
      return;
    }
    lastRenderTime = now;

    if (fpsCounterEl && showFps) {
      fpsCounterEl.classList.toggle('in-menu', activeScreen !== 'game' && activeScreen !== 'title');
    }

    const dt = Math.min(0.05, Math.max(0.0001, (now - lastTime) / 1000));
    lastTime = now;
    const timeSec = now * 0.001;

    // Rolling FPS counter (updates DOM only every 500ms when enabled)
    if (showFps && fpsCounterEl) {
      fpsFrameCount++;
      const elapsed = now - fpsWindowStart;
      if (elapsed >= 500) {
        const fps = Math.round((fpsFrameCount * 1000) / elapsed);
        fpsCounterEl.textContent = `${fps} FPS`;
        fpsFrameCount = 0;
        fpsWindowStart = now;
      }
    }

    if (activeScreen === 'title') {
      if (attractEngine) {
        attractAccum += dt;
        let stepped = false;
        let steps = 0;
        while (attractAccum >= FIXED_DT && steps < MAX_SIM_STEPS) {
          if (steps === 0) capturePrevPositions(attractSnapshot, attractPrevPlayers, attractPrevBullets);
          attractEngine.step(FIXED_DT);
          const evts = attractEngine.consumeEvents();
          if (evts.length) handleGameEvents(evts, attractSnapshot, true);
          attractAccum -= FIXED_DT;
          stepped = true;
          steps++;
        }
        if (attractAccum > FIXED_DT * MAX_SIM_STEPS) attractAccum = 0;

        if (stepped) {
          attractSnapshot = attractEngine.getSnapshot();
        }

        attractTimer += dt;
        if (attractSnapshot && attractSnapshot.winner) {
          attractEndDelay += dt;
          if (attractEndDelay >= 2.5) {
            clearPrevPositions(attractPrevPlayers, attractPrevBullets);
            attractAccum = 0;
            startAttractBattle(true);
          }
        } else if (attractTimer >= 35) {
          clearPrevPositions(attractPrevPlayers, attractPrevBullets);
          attractAccum = 0;
          startAttractBattle(true);
        }

        const alpha = attractAccum / FIXED_DT;
        renderInterpolated(attractSnapshot, attractPrevPlayers, attractPrevBullets, alpha, dt, true, timeSec);
      }
    } else if (activeScreen === 'game') {
      let renderAlpha = 1;
      let pCache = localPrevPlayers;
      let bCache = localPrevBullets;

      if (matchMode === 'online') {
        pCache = onlinePrevPlayers;
        bCache = onlinePrevBullets;
        if (!isPaused && !winnerShown) {
          const inp = readP1Input(false);
          if (ws && ws.readyState === 1) {
            const encoded = JSON.stringify(inp);
            if (encoded !== lastInputSent) {
              lastInputSent = encoded;
              ws.send(JSON.stringify({ type: 'input', input: inp }));
            }
          }
          stepPredPlayer(dt, inp, currentSnapshot);
        }
        if (onlineSnapTime > 0) {
          // Gentle extrapolation up to 1.18 eliminates micro-freezes on 5-15ms packet jitter
          renderAlpha = Math.min(1.18, Math.max(0, (now - onlineSnapTime) / Math.max(12, onlineSnapInterval)));
        }
      } else if (localEngine && !isPaused && !cutsceneActive) {
        simAccum += dt;
        let stepped = false;
        let steps = 0;
        const playersRef = currentSnapshot && currentSnapshot.players;
        let hasP1 = false;
        let hasP2 = false;
        if (playersRef) {
          for (let i = 0; i < playersRef.length; i++) {
            const pl = playersRef[i];
            if (!pl.isBot) {
              if (pl.id === 'p1') hasP1 = true;
              else if (pl.id === 'p2') hasP2 = true;
            }
          }
        }

        while (simAccum >= FIXED_DT && steps < MAX_SIM_STEPS) {
          if (steps === 0) capturePrevPositions(currentSnapshot, localPrevPlayers, localPrevBullets);
          if (hasP1) localEngine.setInput('p1', readP1Input(hasP2));
          if (hasP2) localEngine.setInput('p2', readP2Input());
          localEngine.step(FIXED_DT);
          const evts = localEngine.consumeEvents();
          if (evts.length) handleGameEvents(evts, currentSnapshot, false);
          simAccum -= FIXED_DT;
          stepped = true;
          steps++;
        }
        if (simAccum > FIXED_DT * MAX_SIM_STEPS) simAccum = 0;

        // Call getSnapshot() AT MOST ONCE per frame!
        if (stepped) {
          currentSnapshot = localEngine.getSnapshot();
        }
        renderAlpha = simAccum / FIXED_DT;
      }

      renderInterpolated(currentSnapshot, pCache, bCache, renderAlpha, dt, false, timeSec);

      if (currentSnapshot) {
        hudAccum += dt;
        if (hudAccum >= 0.05) {
          hudAccum = 0;
          updateHud(currentSnapshot);
          tickKillFeed(currentSnapshot, now);
        }
        if (currentSnapshot.winner && !winnerShown) {
          updateHud(currentSnapshot);
          showPostGameDossier(currentSnapshot);
        }
      }
    }
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  async function boot() {
    await initPixiRenderer();
    startAttractBattle(false);
    safeAudio('setAttractSilent', true);
    safeAudio('setMusicContext', 'title');
    syncAudioUI();
    syncSettingsUI();
    syncAllProfileLoadoutUI();
    syncMultiplayerLoadoutUI();

    try {
      const inviteCode = new URLSearchParams(location.search).get('room');
      if (inviteCode) showScreen('multiplayer', false);
    } catch { /* noop */ }

    restartFrameLoop();
  }

  boot();
})();
