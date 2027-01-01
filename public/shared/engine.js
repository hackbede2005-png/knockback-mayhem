(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KnockbackEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 1100;
  const H = 650;
  const GRAVITY = 1540;
  const MOVE_ACCEL = 3200;
  const AIR_ACCEL = 1900;
  const MAX_SPEED = 292;
  const GROUND_FRICTION = 3800;
  const AIR_FRICTION = 480;
  const JUMP_VY = -645;
  const DOUBLE_JUMP_VY = -595;
  const PLAYER_W = 34;
  const PLAYER_H = 44;
  const SKILL_PROJ_SPEED_SCALE = 0.82;

  const WEAPON_SUBCATEGORIES = {
    melee: { id: 'melee', label: 'Cận Chiến' },
    pistol: { id: 'pistol', label: 'Súng Lục' },
    shotgun: { id: 'shotgun', label: 'Shotgun' },
    tactical: { id: 'tactical', label: 'Chiến Thuật' },
    special: { id: 'special', label: 'Đặc Biệt' },
    smg: { id: 'smg', label: 'Tiểu Liên SMG' },
    ar: { id: 'ar', label: 'Súng Trường AR' },
    sniper: { id: 'sniper', label: 'Bắn Tỉa' },
    heavy: { id: 'heavy', label: 'Hạng Nặng' },
    exotic: { id: 'exotic', label: 'Dị Năng / Sci-Fi' }
  };

  // Theme palette & casing defaults for all 100 weapons
  const THEME_STYLE = {
    magma:     { color: '#ff5400', glow: '#ffbd00', vfx: 'magma',     casing: 'brass',      burn: 1.8 },
    toxic:     { color: '#80ed99', glow: '#38b000', vfx: 'acid',      casing: 'green_acid', slow: 1.3 },
    steampunk: { color: '#d4a373', glow: '#ff9f1c', vfx: 'scrap',     casing: 'steam_bolt' },
    cyberpunk: { color: '#ff2a85', glow: '#00f5d4', vfx: 'ray',       casing: 'cyan_cell' },
    shark:     { color: '#00b4d8', glow: '#90e0ef', vfx: 'water',     casing: 'brass' },
    dragon:    { color: '#ff6b35', glow: '#ffd166', vfx: 'fire',      casing: 'brass',      burn: 1.6 },
    frost:     { color: '#48cae4', glow: '#caf0f8', vfx: 'ice',       casing: 'cyan_cell',  slow: 1.8 },
    desert:    { color: '#f4a261', glow: '#e9c46a', vfx: 'scrap',     casing: 'brass' },
    graffiti:  { color: '#ff5d8f', glow: '#ffbe0b', vfx: 'gatling',   casing: 'graffiti' },
    gold:      { color: '#ffd60a', glow: '#fff3b0', vfx: 'gold',      casing: 'gold_shell' },
    jungle:    { color: '#52b788', glow: '#b7e4c7', vfx: 'steel',     casing: 'brass' },
    scifi:     { color: '#00f5d4', glow: '#9bf6ff', vfx: 'plasma',    casing: 'cyan_cell' }
  };

  function makeWeapon(def) {
    const ts = THEME_STYLE[def.theme] || THEME_STYLE.dragon;
    const isMelee = def.category === 'melee';
    return {
      id: def.id,
      category: def.category,
      subCategory: def.subCategory || def.category,
      theme: def.theme || 'dragon',
      name: def.name,
      skillName: def.skillName || 'Kỹ Năng Đặc Biệt',
      skillType: def.skillType || (isMelee ? 'melee_dash' : 'bullet_storm'),
      skillCD: def.skillCD || (isMelee ? 4.5 : 5.8),
      vfx: def.vfx || ts.vfx,
      casingType: def.casingType !== undefined ? def.casingType : (isMelee ? 'none' : ts.casing),
      fireRate: def.fireRate || 0.25,
      speed: def.speed || (isMelee ? 0 : 720),
      range: def.range || (isMelee ? 70 : 0),
      knockback: def.knockback || 240,
      damage: def.damage || 11,
      pellets: def.pellets || 1,
      spread: def.spread != null ? def.spread : 0.03,
      recoil: def.recoil != null ? def.recoil : (isMelee ? 0 : 50),
      ammo: def.ammo !== undefined ? def.ammo : (def.category === 'pistol' || isMelee ? Infinity : 24),
      color: def.color || ts.color,
      glow: def.glow || ts.glow,
      bulletSize: def.bulletSize || 6.5,
      scale: def.scale || (isMelee ? 0.17 : def.category === 'pistol' ? 0.16 : 0.21),
      explosive: !!def.explosive,
      blastRadius: def.blastRadius || 0,
      arc: !!def.arc,
      bounce: !!def.bounce,
      chain: def.chain || 0,
      freeze: !!def.freeze,
      burn: def.burn !== undefined ? def.burn : (ts.burn || 0),
      slow: def.slow !== undefined ? def.slow : (ts.slow || 0),
      isCrateMelee: !!def.isCrateMelee,
      isShield: !!def.isShield,
      harpoon: !!def.harpoon
    };
  }

  // === ALL 100 WEAPONS (10 Melee + 10 Pistols + 80 Primary Crate Weapons) ===
  const WEAPON_LIST = [
    // --- 10 MELEE (Slot 1) ---
    { id: 'mel_dragon_fang',     category: 'melee', subCategory: 'melee', theme: 'dragon',    name: 'Nanh Rồng Lửa',       skillName: 'Lướt Chém Lửa',      skillType: 'melee_dash',  skillCD: 4.5, fireRate: 0.32, range: 72, knockback: 420, damage: 16, burn: 2.2 },
    { id: 'mel_cyber_katana',    category: 'melee', subCategory: 'melee', theme: 'cyberpunk', name: 'Katana Cyber',        skillName: 'Tốc Biến Chém',      skillType: 'blink_slash', skillCD: 4.6, fireRate: 0.28, range: 78, knockback: 430, damage: 17 },
    { id: 'mel_frost_crystal',   category: 'melee', subCategory: 'melee', theme: 'frost',     name: 'Kiếm Băng Tinh',      skillName: 'Băng Trụ Chém',      skillType: 'ice_nova',    skillCD: 4.8, fireRate: 0.30, range: 74, knockback: 400, damage: 15, slow: 2.4 },
    { id: 'mel_magma_machete',   category: 'melee', subCategory: 'melee', theme: 'magma',     name: 'Dao Rựa Dung Nham',   skillName: 'Ném Rựa Lửa',        skillType: 'axe_throw',   skillCD: 5.0, fireRate: 0.42, range: 76, knockback: 520, damage: 21, burn: 2.4 },
    { id: 'mel_steam_bowie',     category: 'melee', subCategory: 'melee', theme: 'steampunk', name: 'Dao Bowie Hơi Nước',  skillName: 'Phi Dao Hơi Nước',   skillType: 'knife_fan',   skillCD: 4.2, fireRate: 0.26, range: 68, knockback: 360, damage: 14 },
    { id: 'mel_toxic_knuckle',   category: 'melee', subCategory: 'melee', theme: 'toxic',     name: 'Đấm Thép Độc Dược',   skillName: 'Cú Đấm Axit',        skillType: 'melee_dash',  skillCD: 4.3, fireRate: 0.22, range: 60, knockback: 380, damage: 13, slow: 2.0 },
    { id: 'mel_gold_rapier',     category: 'melee', subCategory: 'melee', theme: 'gold',      name: 'Kiếm Liễu Hoàng Kim', skillName: 'Lốc Xoáy Vàng',      skillType: 'whirlwind',   skillCD: 4.8, fireRate: 0.26, range: 76, knockback: 390, damage: 15 },
    { id: 'mel_shark_tooth',     category: 'melee', subCategory: 'melee', theme: 'shark',     name: 'Răng Cá Mập',         skillName: 'Cú Đớp Sóng Biển',   skillType: 'dash_strike', skillCD: 4.6, fireRate: 0.30, range: 70, knockback: 430, damage: 16 },
    { id: 'mel_graffiti_balisong', category: 'melee', subCategory: 'melee', theme: 'graffiti', name: 'Dao Bướm Graffiti',   skillName: 'Phi Dao Liên Hoàn',  skillType: 'knife_fan',   skillCD: 4.0, fireRate: 0.23, range: 64, knockback: 340, damage: 12 },
    { id: 'mel_jungle_survival', category: 'melee', subCategory: 'melee', theme: 'jungle',    name: 'Dao Sinh Tồn Rừng',   skillName: 'Chém Xoáy Rừng',     skillType: 'whirlwind',   skillCD: 4.4, fireRate: 0.28, range: 68, knockback: 380, damage: 15 },

    // --- 10 PISTOLS (Slot 2 starter sidearm) ---
    { id: 'pis_gold_deagle',     category: 'pistol', subCategory: 'pistol', theme: 'gold',      name: 'Desert Eagle Vàng',  skillName: 'Đạn Xuyên Hoàng Kim', skillType: 'pierce_beam', skillCD: 5.5, fireRate: 0.42, speed: 740, knockback: 340, damage: 16, recoil: 85, bulletSize: 7.5 },
    { id: 'pis_cyber_neon',      category: 'pistol', subCategory: 'pistol', theme: 'cyberpunk', name: 'Súng Lục Neon',      skillName: 'Xung Chấn Neon',      skillType: 'pierce_beam', skillCD: 5.2, fireRate: 0.28, speed: 730, knockback: 260, damage: 11, recoil: 42 },
    { id: 'pis_magma_1911',      category: 'pistol', subCategory: 'pistol', theme: 'magma',     name: 'M1911 Dung Nham',    skillName: 'Loạt Đạn Lửa',        skillType: 'fire_fan',    skillCD: 5.2, fireRate: 0.30, speed: 680, knockback: 270, damage: 12, recoil: 50, burn: 1.8 },
    { id: 'pis_toxic_revolver',  category: 'pistol', subCategory: 'pistol', theme: 'toxic',     name: 'Ổ Quay Axit',        skillName: 'Bão Đạn Axit',        skillType: 'acid_spray',  skillCD: 5.4, fireRate: 0.36, speed: 700, knockback: 290, damage: 13, recoil: 62, slow: 1.6 },
    { id: 'pis_steam_flint',     category: 'pistol', subCategory: 'pistol', theme: 'steampunk', name: 'Súng Kíp Hơi Nước',  skillName: 'Phát Bắn Đại Bác',    skillType: 'cannon_blast',skillCD: 5.6, fireRate: 0.48, speed: 660, knockback: 360, damage: 16, recoil: 95, bulletSize: 8 },
    { id: 'pis_dragon_head',     category: 'pistol', subCategory: 'pistol', theme: 'dragon',    name: 'Súng Rồng Lửa',      skillName: 'Hơi Thở Rồng',        skillType: 'fire_fan',    skillCD: 5.0, fireRate: 0.30, speed: 670, knockback: 265, damage: 11, recoil: 50, burn: 1.5 },
    { id: 'pis_frost_icicle',    category: 'pistol', subCategory: 'pistol', theme: 'frost',     name: 'Súng Lục Băng Giá',  skillName: 'Vòng Băng Giá',       skillType: 'ice_nova',    skillCD: 5.4, fireRate: 0.28, speed: 690, knockback: 240, damage: 10, recoil: 42, slow: 1.8 },
    { id: 'pis_shark_fin',       category: 'pistol', subCategory: 'pistol', theme: 'shark',     name: 'Súng Vây Cá Mập',    skillName: 'Cú Đớp Cá Mập',       skillType: 'dash_strike', skillCD: 5.2, fireRate: 0.27, speed: 720, knockback: 250, damage: 11, recoil: 45 },
    { id: 'pis_graffiti_rev',    category: 'pistol', subCategory: 'pistol', theme: 'graffiti',  name: 'Ổ Quay Graffiti',    skillName: 'Mưa Đạn Sơn',         skillType: 'bullet_storm',skillCD: 5.2, fireRate: 0.34, speed: 700, knockback: 280, damage: 13, recoil: 58 },
    { id: 'pis_scifi_plasma',    category: 'pistol', subCategory: 'pistol', theme: 'scifi',     name: 'Súng Lục Plasma',    skillName: 'Xung Chấn Lực',       skillType: 'pierce_beam', skillCD: 5.5, fireRate: 0.32, speed: 740, knockback: 280, damage: 12, recoil: 46, casingType: 'cyan_cell' },

    // --- 10 SHOTGUNS (Primary) ---
    { id: 'sg_magma_pump',     category: 'primary', subCategory: 'shotgun', theme: 'magma',     name: 'Shotgun Dung Nham',    skillName: 'Pháo Dung Nham',      skillType: 'cannon_blast', skillCD: 6.0, fireRate: 0.68, speed: 620, knockback: 225, damage: 8.5, pellets: 6, spread: 0.28, recoil: 210, ammo: 12, casingType: 'red_shell', burn: 2.0 },
    { id: 'sg_toxic_bio',      category: 'primary', subCategory: 'shotgun', theme: 'toxic',     name: 'Shotgun Axit Sinh Học',skillName: 'Bão Axit Tỏa',        skillType: 'acid_spray',   skillCD: 5.8, fireRate: 0.62, speed: 610, knockback: 205, damage: 7.5, pellets: 6, spread: 0.30, recoil: 195, ammo: 14, casingType: 'green_acid', slow: 1.6 },
    { id: 'sg_steam_double',   category: 'primary', subCategory: 'shotgun', theme: 'steampunk', name: 'Shotgun Hai Nòng',     skillName: 'Đại Bác Đôi',         skillType: 'cannon_blast', skillCD: 6.0, fireRate: 0.72, speed: 640, knockback: 255, damage: 9.5, pellets: 7, spread: 0.32, recoil: 245, ammo: 10, casingType: 'red_shell' },
    { id: 'sg_cyber_spas',     category: 'primary', subCategory: 'shotgun', theme: 'cyberpunk', name: 'SPAS-12 Cyber',        skillName: 'Sóng Xung Kích',      skillType: 'sonic_blast',  skillCD: 5.8, fireRate: 0.56, speed: 660, knockback: 210, damage: 8.0, pellets: 6, spread: 0.26, recoil: 190, ammo: 14, casingType: 'cyan_cell' },
    { id: 'sg_shark_tac',      category: 'primary', subCategory: 'shotgun', theme: 'shark',     name: 'Shotgun Cá Mập',       skillName: 'Sóng Thần Đẩy Lùi',   skillType: 'dash_strike',  skillCD: 5.8, fireRate: 0.60, speed: 650, knockback: 220, damage: 8.0, pellets: 6, spread: 0.27, recoil: 200, ammo: 14, casingType: 'red_shell' },
    { id: 'sg_dragon_lever',   category: 'primary', subCategory: 'shotgun', theme: 'dragon',    name: 'Shotgun Rồng Lửa',     skillName: 'Hơi Thở Lửa Rộng',    skillType: 'fire_fan',     skillCD: 5.6, fireRate: 0.58, speed: 635, knockback: 215, damage: 8.0, pellets: 6, spread: 0.28, recoil: 195, ammo: 14, casingType: 'red_shell', burn: 1.8 },
    { id: 'sg_frost_icicle',   category: 'primary', subCategory: 'shotgun', theme: 'frost',     name: 'Shotgun Băng Tinh',    skillName: 'Bão Băng Nổ',         skillType: 'ice_nova',     skillCD: 6.0, fireRate: 0.64, speed: 645, knockback: 215, damage: 8.0, pellets: 6, spread: 0.27, recoil: 195, ammo: 12, casingType: 'cyan_cell', slow: 2.0 },
    { id: 'sg_desert_auto',    category: 'primary', subCategory: 'shotgun', theme: 'desert',    name: 'Shotgun Bão Cát',      skillName: 'Bão Đạn Cát',         skillType: 'bullet_storm', skillCD: 5.8, fireRate: 0.44, speed: 630, knockback: 185, damage: 6.5, pellets: 5, spread: 0.29, recoil: 165, ammo: 16, casingType: 'red_shell' },
    { id: 'sg_graffiti_sawed', category: 'primary', subCategory: 'shotgun', theme: 'graffiti',  name: 'Cưa Nòng Graffiti',    skillName: 'Nổ Sơn Rực Rỡ',       skillType: 'cannon_blast', skillCD: 5.6, fireRate: 0.66, speed: 600, knockback: 245, damage: 9.0, pellets: 7, spread: 0.34, recoil: 230, ammo: 10, casingType: 'graffiti' },
    { id: 'sg_gold_drum',      category: 'primary', subCategory: 'shotgun', theme: 'gold',      name: 'Shotgun Trống Vàng',   skillName: 'Mưa Đạn Hoàng Kim',   skillType: 'bullet_storm', skillCD: 6.0, fireRate: 0.42, speed: 650, knockback: 195, damage: 7.0, pellets: 5, spread: 0.26, recoil: 170, ammo: 18, casingType: 'gold_shell' },

    // --- 10 TACTICAL RIFLES (Primary) ---
    { id: 'tac_cyber_tavor',   category: 'primary', subCategory: 'tactical', theme: 'cyberpunk', name: 'Tavor Cyber',         skillName: 'Xung Tia Tavor',      skillType: 'pierce_beam',  skillCD: 5.5, fireRate: 0.16, speed: 750, knockback: 210, damage: 10.0, spread: 0.04, recoil: 52, ammo: 30 },
    { id: 'tac_rusty_ak',      category: 'primary', subCategory: 'tactical', theme: 'desert',    name: 'AK Phế Liệu',         skillName: 'Bão Phế Liệu',        skillType: 'bullet_storm', skillCD: 5.5, fireRate: 0.145,speed: 720, knockback: 205, damage: 9.5,  spread: 0.07, recoil: 56, ammo: 34 },
    { id: 'tac_desert_scar',   category: 'primary', subCategory: 'tactical', theme: 'desert',    name: 'SCAR Chiến Thuật',    skillName: 'Loạt Đạn Xuyên',      skillType: 'pierce_beam',  skillCD: 5.8, fireRate: 0.19, speed: 770, knockback: 240, damage: 11.5, spread: 0.03, recoil: 62, ammo: 26 },
    { id: 'tac_jungle_fal',    category: 'primary', subCategory: 'tactical', theme: 'jungle',    name: 'FAL Rừng Sâu',        skillName: 'Phát Bắn Mãnh Lực',   skillType: 'pierce_beam',  skillCD: 5.8, fireRate: 0.22, speed: 790, knockback: 265, damage: 13.0, spread: 0.025,recoil: 68, ammo: 24 },
    { id: 'tac_toxic_qbz',     category: 'primary', subCategory: 'tactical', theme: 'toxic',     name: 'QBZ Độc Dược',        skillName: 'Bão Đạn Độc',         skillType: 'acid_spray',   skillCD: 5.5, fireRate: 0.15, speed: 730, knockback: 195, damage: 9.5,  spread: 0.05, recoil: 48, ammo: 32, slow: 1.4 },
    { id: 'tac_steam_rifle',   category: 'primary', subCategory: 'tactical', theme: 'steampunk', name: 'Súng Trường Hơi Nước',skillName: 'Mưa Đạn Đồng',        skillType: 'meteor_rain',  skillCD: 6.0, fireRate: 0.20, speed: 740, knockback: 245, damage: 12.0, spread: 0.035,recoil: 64, ammo: 26 },
    { id: 'tac_dragon_ar',     category: 'primary', subCategory: 'tactical', theme: 'dragon',    name: 'Súng Chiến Thuật Rồng',skillName: 'Mưa Lửa Rồng',       skillType: 'fire_fan',     skillCD: 5.8, fireRate: 0.17, speed: 740, knockback: 220, damage: 11.0, spread: 0.04, recoil: 58, ammo: 28, burn: 1.8 },
    { id: 'tac_shark_bullpup', category: 'primary', subCategory: 'tactical', theme: 'shark',     name: 'Bullpup Cá Mập',      skillName: 'Xung Kích Đại Dương', skillType: 'dash_strike',  skillCD: 5.4, fireRate: 0.15, speed: 760, knockback: 200, damage: 9.5,  spread: 0.045,recoil: 50, ammo: 32 },
    { id: 'tac_gold_m4',       category: 'primary', subCategory: 'tactical', theme: 'gold',      name: 'M4 Hoàng Kim',        skillName: 'Loạt Đạn Vàng',       skillType: 'bullet_storm', skillCD: 5.6, fireRate: 0.145,speed: 765, knockback: 215, damage: 10.5, spread: 0.035,recoil: 52, ammo: 32 },
    { id: 'tac_magma_g3',      category: 'primary', subCategory: 'tactical', theme: 'magma',     name: 'G3 Dung Nham',        skillName: 'Mưa Thiên Thạch',     skillType: 'meteor_rain',  skillCD: 6.0, fireRate: 0.21, speed: 750, knockback: 255, damage: 12.5, spread: 0.035,recoil: 68, ammo: 24, burn: 2.0 },

    // --- 10 SPECIAL / HYBRID (Primary) ---
    { id: 'sp_cyber_skorpion',   category: 'primary', subCategory: 'special', theme: 'cyberpunk', name: 'Skorpion Cyber',        skillName: 'Bão Đạn Neon',       skillType: 'bullet_storm',  skillCD: 5.2, fireRate: 0.095, speed: 710, knockback: 140, damage: 6.5, spread: 0.09, recoil: 30, ammo: 44 },
    { id: 'sp_dual_graffiti_uzi',category: 'primary', subCategory: 'special', theme: 'graffiti',  name: 'Song Súng Uzi Graffiti',skillName: 'Bão Song Nòng',      skillType: 'bullet_storm',  skillCD: 5.4, fireRate: 0.085, speed: 700, knockback: 115, damage: 4.8, pellets: 2, spread: 0.12, recoil: 34, ammo: 56, casingType: 'graffiti' },
    { id: 'sp_steam_quad',       category: 'primary', subCategory: 'special', theme: 'steampunk', name: 'Súng Tứ Nòng Hơi Nước', skillName: 'Tứ Nòng Hủy Diệt',   skillType: 'cannon_blast',  skillCD: 6.2, fireRate: 0.52,  speed: 650, knockback: 220, damage: 8.5, pellets: 4, spread: 0.16, recoil: 170, ammo: 16, casingType: 'steam_bolt' },
    { id: 'sp_dragon_carbine',   category: 'primary', subCategory: 'special', theme: 'dragon',    name: 'Carbine Lửa Rồng',      skillName: 'Hỏa Cầu Liên Hoàn',  skillType: 'fire_fan',      skillCD: 5.5, fireRate: 0.18,  speed: 730, knockback: 225, damage: 11.0, spread: 0.04, recoil: 56, ammo: 28, burn: 2.0 },
    { id: 'sp_jungle_crossbow',  category: 'primary', subCategory: 'special', theme: 'jungle',    name: 'Nỏ Săn Rừng Sâu',       skillName: 'Loạt Tên Xuyên',     skillType: 'knife_fan',     skillCD: 5.5, fireRate: 0.50,  speed: 890, knockback: 350, damage: 17.0, spread: 0.01, recoil: 75, ammo: 14, casingType: 'none' },
    { id: 'sp_magma_chainsaw',   category: 'primary', subCategory: 'special', theme: 'magma',     name: 'Cưa Xích Dung Nham',    skillName: 'Sóng Lưỡi Cưa Lửa',  skillType: 'chainsaw_wave', skillCD: 5.2, fireRate: 0.09,  range: 74, knockback: 185, damage: 7.5, ammo: 45, isCrateMelee: true, casingType: 'none', burn: 2.0, vfx: 'fire' },
    { id: 'sp_dragon_axe',       category: 'primary', subCategory: 'special', theme: 'dragon',    name: 'Rìu Xương Rồng',        skillName: 'Ném Rìu Boomerang',  skillType: 'boomerang_axe', skillCD: 4.8, fireRate: 0.44,  range: 86, knockback: 540, damage: 24.0, ammo: 20, isCrateMelee: true, casingType: 'none', burn: 1.8, vfx: 'heavy' },
    { id: 'sp_toxic_shield',     category: 'primary', subCategory: 'special', theme: 'toxic',     name: 'Khiên Chống Bạo Động',  skillName: 'Húc Khiên Độc Dược', skillType: 'shield_bash',   skillCD: 5.0, fireRate: 0.30,  speed: 690, knockback: 260, damage: 11.5, spread: 0.03, recoil: 38, ammo: 32, isShield: true, casingType: 'green_acid', slow: 1.6 },
    { id: 'sp_shark_compact',    category: 'primary', subCategory: 'special', theme: 'shark',     name: 'Súng Gọn Cá Mập',       skillName: 'Lướt Sóng Xung Kích',skillType: 'dash_strike',   skillCD: 5.2, fireRate: 0.14,  speed: 740, knockback: 185, damage: 8.5, spread: 0.06, recoil: 42, ammo: 34 },
    { id: 'sp_scifi_carbine',    category: 'primary', subCategory: 'special', theme: 'scifi',     name: 'Carbine Khoa Học',      skillName: 'Cầu Năng Lượng',     skillType: 'void_orb',      skillCD: 6.0, fireRate: 0.22,  speed: 760, knockback: 250, damage: 12.5, spread: 0.03, recoil: 52, ammo: 26, casingType: 'cyan_cell' },

    // --- 10 SMGs (Primary) ---
    { id: 'smg_graffiti_uzi',   category: 'primary', subCategory: 'smg', theme: 'graffiti',  name: 'Uzi Graffiti',       skillName: 'Bão Sơn Tốc Độ',     skillType: 'bullet_storm', skillCD: 5.4, fireRate: 0.095, speed: 690, knockback: 140, damage: 6.2, spread: 0.10, recoil: 26, ammo: 44 },
    { id: 'smg_magma_mac10',    category: 'primary', subCategory: 'smg', theme: 'magma',     name: 'MAC-10 Dung Nham',   skillName: 'Cơn Lốc Lửa',        skillType: 'fire_fan',     skillCD: 5.4, fireRate: 0.09,  speed: 685, knockback: 135, damage: 6.0, spread: 0.11, recoil: 28, ammo: 46, burn: 1.5 },
    { id: 'smg_toxic_mp5',      category: 'primary', subCategory: 'smg', theme: 'toxic',     name: 'MP5 Axit Độc',       skillName: 'Bão Axit',           skillType: 'acid_spray',   skillCD: 5.5, fireRate: 0.105, speed: 700, knockback: 145, damage: 6.5, spread: 0.09, recoil: 28, ammo: 42, slow: 1.3 },
    { id: 'smg_cyber_mp7',      category: 'primary', subCategory: 'smg', theme: 'cyberpunk', name: 'MP7 Cyber',          skillName: 'Tia Xung MP7',       skillType: 'pierce_beam',  skillCD: 5.4, fireRate: 0.10,  speed: 730, knockback: 150, damage: 6.8, spread: 0.07, recoil: 28, ammo: 42 },
    { id: 'smg_steam_scoped',   category: 'primary', subCategory: 'smg', theme: 'steampunk', name: 'Tiểu Liên Hơi Nước', skillName: 'Bão Đạn Hơi',        skillType: 'bullet_storm', skillCD: 5.5, fireRate: 0.115, speed: 710, knockback: 160, damage: 7.2, spread: 0.06, recoil: 32, ammo: 38 },
    { id: 'smg_dragon_mp5',     category: 'primary', subCategory: 'smg', theme: 'dragon',    name: 'MP5 Hỏa Long',       skillName: 'Hơi Thở Rồng',       skillType: 'fire_fan',     skillCD: 5.4, fireRate: 0.105, speed: 705, knockback: 150, damage: 6.8, spread: 0.08, recoil: 30, ammo: 40, burn: 1.6 },
    { id: 'smg_frost_vector',   category: 'primary', subCategory: 'smg', theme: 'frost',     name: 'Vector Băng Giá',    skillName: 'Vòng Băng Cấp Tốc',  skillType: 'ice_nova',     skillCD: 5.5, fireRate: 0.088, speed: 720, knockback: 135, damage: 6.0, spread: 0.08, recoil: 26, ammo: 46, slow: 1.5 },
    { id: 'smg_shark_p90',      category: 'primary', subCategory: 'smg', theme: 'shark',     name: 'P90 Cá Mập',         skillName: 'Cơn Sóng P90',       skillType: 'bullet_storm', skillCD: 5.5, fireRate: 0.092, speed: 725, knockback: 140, damage: 6.2, spread: 0.08, recoil: 28, ammo: 50 },
    { id: 'smg_scifi_bizon',    category: 'primary', subCategory: 'smg', theme: 'scifi',     name: 'Bizon Plasma',       skillName: 'Xung Plasma Liên',   skillType: 'void_orb',     skillCD: 5.8, fireRate: 0.10,  speed: 735, knockback: 145, damage: 6.5, spread: 0.08, recoil: 28, ammo: 52 },
    { id: 'smg_gold_tommy',     category: 'primary', subCategory: 'smg', theme: 'gold',      name: 'Tommy Gun Hoàng Kim',skillName: 'Mưa Đạn Trùm',       skillType: 'bullet_storm', skillCD: 5.6, fireRate: 0.098, speed: 715, knockback: 155, damage: 7.0, spread: 0.09, recoil: 32, ammo: 48 },

    // --- 10 ASSAULT RIFLES (Primary) ---
    { id: 'ar_dragon_ak',       category: 'primary', subCategory: 'ar', theme: 'dragon',    name: 'AK Hỏa Long',        skillName: 'Mưa Lửa Rồng',       skillType: 'fire_fan',     skillCD: 5.8, fireRate: 0.15, speed: 735, knockback: 215, damage: 10.5, spread: 0.06, recoil: 58, ammo: 32, burn: 1.8 },
    { id: 'ar_cyber_m4',        category: 'primary', subCategory: 'ar', theme: 'cyberpunk', name: 'M4A1 Cyber',         skillName: 'Tia Xuyên Cyber',    skillType: 'pierce_beam',  skillCD: 5.6, fireRate: 0.14, speed: 760, knockback: 205, damage: 10.0, spread: 0.04, recoil: 48, ammo: 34 },
    { id: 'ar_shark_aug',       category: 'primary', subCategory: 'ar', theme: 'shark',     name: 'AUG Cá Mập',         skillName: 'Cú Đớp Cá Mập',      skillType: 'dash_strike',  skillCD: 5.4, fireRate: 0.15, speed: 765, knockback: 200, damage: 9.5,  spread: 0.045,recoil: 48, ammo: 32 },
    { id: 'ar_desert_scar',     category: 'primary', subCategory: 'ar', theme: 'desert',    name: 'SCAR Sa Mạc',        skillName: 'Đạn Xuyên Bão Cát',  skillType: 'pierce_beam',  skillCD: 5.8, fireRate: 0.175,speed: 760, knockback: 235, damage: 11.5, spread: 0.035,recoil: 60, ammo: 28 },
    { id: 'ar_toxic_famas',     category: 'primary', subCategory: 'ar', theme: 'toxic',     name: 'FAMAS Axit',         skillName: 'Bão Axit FAMAS',     skillType: 'acid_spray',   skillCD: 5.5, fireRate: 0.13, speed: 745, knockback: 185, damage: 8.8,  spread: 0.055,recoil: 45, ammo: 34, slow: 1.4 },
    { id: 'ar_frost_g36',       category: 'primary', subCategory: 'ar', theme: 'frost',     name: 'G36 Băng Tinh',      skillName: 'Băng Trụ G36',       skillType: 'ice_pillars',  skillCD: 5.8, fireRate: 0.15, speed: 750, knockback: 205, damage: 10.0, spread: 0.045,recoil: 50, ammo: 32, slow: 1.7 },
    { id: 'ar_steam_l85',       category: 'primary', subCategory: 'ar', theme: 'steampunk', name: 'L85 Hơi Nước',       skillName: 'Bão Đạn Hơi Nước',   skillType: 'bullet_storm', skillCD: 5.6, fireRate: 0.16, speed: 740, knockback: 215, damage: 10.5, spread: 0.045,recoil: 54, ammo: 30 },
    { id: 'ar_magma_ak74',      category: 'primary', subCategory: 'ar', theme: 'magma',     name: 'AK-74 Dung Nham',    skillName: 'Mưa Thiên Thạch',    skillType: 'meteor_rain',  skillCD: 6.0, fireRate: 0.165,speed: 730, knockback: 225, damage: 11.0, spread: 0.055,recoil: 62, ammo: 30, burn: 2.0 },
    { id: 'ar_gold_m16',        category: 'primary', subCategory: 'ar', theme: 'gold',      name: 'M16 Hoàng Kim',      skillName: 'Loạt Đạn Hoàng Kim', skillType: 'bullet_storm', skillCD: 5.6, fireRate: 0.145,speed: 765, knockback: 215, damage: 10.5, spread: 0.035,recoil: 50, ammo: 32 },
    { id: 'ar_graffiti_ak',     category: 'primary', subCategory: 'ar', theme: 'graffiti',  name: 'AK Graffiti',        skillName: 'Bão Sơn Đường Phố',  skillType: 'bullet_storm', skillCD: 5.5, fireRate: 0.145,speed: 735, knockback: 210, damage: 10.0, spread: 0.065,recoil: 56, ammo: 34 },

    // --- 10 SNIPERS (Primary) ---
    { id: 'sn_jungle_ghillie',  category: 'primary', subCategory: 'sniper', theme: 'jungle',    name: 'Bắn Tỉa Ngụy Trang', skillName: 'Tia Xuyên Rừng',      skillType: 'hyper_beam',  skillCD: 6.4, fireRate: 0.84, speed: 1180, knockback: 530, damage: 25, spread: 0.004, recoil: 210, ammo: 8, vfx: 'rail' },
    { id: 'sn_cyber_barrett',   category: 'primary', subCategory: 'sniper', theme: 'cyberpunk', name: 'Barrett Cyber',      skillName: 'Hyper Railgun',       skillType: 'hyper_beam',  skillCD: 6.6, fireRate: 0.92, speed: 1240, knockback: 580, damage: 28, spread: 0.003, recoil: 240, ammo: 7, vfx: 'rail' },
    { id: 'sn_dragon_svd',      category: 'primary', subCategory: 'sniper', theme: 'dragon',    name: 'SVD Hỏa Long',       skillName: 'Đạn Rồng Nổ',         skillType: 'mega_rocket', skillCD: 6.2, fireRate: 0.72, speed: 1120, knockback: 490, damage: 23, spread: 0.006, recoil: 190, ammo: 10, burn: 2.2, vfx: 'rail' },
    { id: 'sn_frost_crystal',   category: 'primary', subCategory: 'sniper', theme: 'frost',     name: 'Bắn Tỉa Băng Tinh',  skillName: 'Băng Tiễn Vỡ Vụn',    skillType: 'shatter_shot',skillCD: 6.4, fireRate: 0.85, speed: 1180, knockback: 540, damage: 25, spread: 0.004, recoil: 215, ammo: 8, slow: 2.4, vfx: 'glacier' },
    { id: 'sn_steam_marksman',  category: 'primary', subCategory: 'sniper', theme: 'steampunk', name: 'Xạ Thủ Hơi Nước',    skillName: 'Tia Xuyên Đồng',      skillType: 'hyper_beam',  skillCD: 6.3, fireRate: 0.80, speed: 1150, knockback: 520, damage: 24, spread: 0.005, recoil: 205, ammo: 9, vfx: 'rail' },
    { id: 'sn_toxic_bio',       category: 'primary', subCategory: 'sniper', theme: 'toxic',     name: 'Bắn Tỉa Sinh Học',   skillName: 'Đạn Axit Vỡ Vụn',     skillType: 'shatter_shot',skillCD: 6.4, fireRate: 0.84, speed: 1160, knockback: 520, damage: 24, spread: 0.005, recoil: 205, ammo: 8, slow: 2.2, vfx: 'acid' },
    { id: 'sn_gold_sun',        category: 'primary', subCategory: 'sniper', theme: 'gold',      name: 'Bắn Tỉa Thái Dương', skillName: 'Tia Thái Dương',      skillType: 'hyper_beam',  skillCD: 6.5, fireRate: 0.88, speed: 1220, knockback: 565, damage: 27, spread: 0.003, recoil: 225, ammo: 8, vfx: 'rail' },
    { id: 'sn_shark_sniper',    category: 'primary', subCategory: 'sniper', theme: 'shark',     name: 'Bắn Tỉa Cá Mập',     skillName: 'Mũi Tên Đại Dương',   skillType: 'hyper_beam',  skillCD: 6.4, fireRate: 0.82, speed: 1190, knockback: 535, damage: 25, spread: 0.004, recoil: 210, ammo: 8, vfx: 'rail' },
    { id: 'sn_magma_lava',      category: 'primary', subCategory: 'sniper', theme: 'magma',     name: 'Bắn Tỉa Dung Nham',  skillName: 'Tia Dung Nham',       skillType: 'hyper_beam',  skillCD: 6.6, fireRate: 0.90, speed: 1200, knockback: 560, damage: 27, spread: 0.004, recoil: 230, ammo: 8, burn: 2.5, vfx: 'rail' },
    { id: 'sn_desert_wrapped',  category: 'primary', subCategory: 'sniper', theme: 'desert',    name: 'Bắn Tỉa Sa Mạc',     skillName: 'Xuyên Giáp Bão Cát',  skillType: 'hyper_beam',  skillCD: 6.3, fireRate: 0.82, speed: 1180, knockback: 530, damage: 25, spread: 0.004, recoil: 210, ammo: 8, vfx: 'rail' },

    // --- 10 HEAVY / LMG / LAUNCHERS (Primary) ---
    { id: 'hv_steam_minigun',   category: 'primary', subCategory: 'heavy', theme: 'steampunk', name: 'Súng 6 Nòng Hơi Nước', skillName: 'Quá Tải 6 Nòng',     skillType: 'bullet_storm',    skillCD: 6.0, fireRate: 0.074, speed: 750, knockback: 135, damage: 5.5, spread: 0.13, recoil: 58, ammo: 70, vfx: 'gatling' },
    { id: 'hv_magma_saw',       category: 'primary', subCategory: 'heavy', theme: 'magma',     name: 'Đại Liên Dung Nham',   skillName: 'Mưa Thiên Thạch',    skillType: 'meteor_rain',     skillCD: 6.2, fireRate: 0.11,  speed: 730, knockback: 175, damage: 8.5, spread: 0.09, recoil: 52, ammo: 52, burn: 1.8 },
    { id: 'hv_dragon_winged',   category: 'primary', subCategory: 'heavy', theme: 'dragon',    name: 'Pháo Rồng Có Cánh',    skillName: 'Tên Lửa Hỏa Long',   skillType: 'mega_rocket',     skillCD: 6.8, fireRate: 0.95,  speed: 455, knockback: 620, damage: 30, spread: 0.02, recoil: 250, ammo: 6, explosive: true, blastRadius: 135, vfx: 'rocket', burn: 2.2 },
    { id: 'hv_toxic_lmg',       category: 'primary', subCategory: 'heavy', theme: 'toxic',     name: 'Trung Liên Axit',      skillName: 'Bão Axit Hạng Nặng', skillType: 'acid_spray',      skillCD: 6.0, fireRate: 0.115, speed: 725, knockback: 170, damage: 8.2, spread: 0.08, recoil: 48, ammo: 50, slow: 1.5 },
    { id: 'hv_scifi_railgun',   category: 'primary', subCategory: 'heavy', theme: 'scifi',     name: 'Pháo Railgun Khoa Học',skillName: 'Hyper Beam',         skillType: 'hyper_beam',      skillCD: 6.8, fireRate: 0.78,  speed: 1200,knockback: 560, damage: 28, spread: 0.006,recoil: 230, ammo: 9, vfx: 'plasma', casingType: 'cyan_cell' },
    { id: 'hv_shark_gl',        category: 'primary', subCategory: 'heavy', theme: 'shark',     name: 'Phóng Lựu Cá Mập',     skillName: 'Bão Lựu Đạn',        skillType: 'grenade_barrage', skillCD: 6.5, fireRate: 0.76,  speed: 465, knockback: 540, damage: 24, spread: 0.04, recoil: 185, ammo: 8, explosive: true, blastRadius: 125, arc: true, vfx: 'grenade', casingType: 'none' },
    { id: 'hv_graffiti_rpg',    category: 'primary', subCategory: 'heavy', theme: 'graffiti',  name: 'Bazooka Graffiti',     skillName: 'Tên Lửa Hủy Diệt',   skillType: 'mega_rocket',     skillCD: 7.0, fireRate: 1.02,  speed: 445, knockback: 640, damage: 32, spread: 0.02, recoil: 260, ammo: 5, explosive: true, blastRadius: 145, vfx: 'rocket', casingType: 'none' },
    { id: 'hv_frost_minigun',   category: 'primary', subCategory: 'heavy', theme: 'frost',     name: 'Súng 6 Nòng Băng',     skillName: 'Bão Đạn Băng Giá',   skillType: 'ice_pillars',     skillCD: 6.2, fireRate: 0.076, speed: 750, knockback: 135, damage: 5.5, spread: 0.12, recoil: 56, ammo: 68, slow: 1.5, vfx: 'ice' },
    { id: 'hv_gold_m249',       category: 'primary', subCategory: 'heavy', theme: 'gold',      name: 'M249 Hoàng Kim',       skillName: 'Bão Đạn Hoàng Kim',  skillType: 'bullet_storm',    skillCD: 6.0, fireRate: 0.105, speed: 745, knockback: 170, damage: 8.5, spread: 0.08, recoil: 50, ammo: 56 },
    { id: 'hv_cyber_lmg',       category: 'primary', subCategory: 'heavy', theme: 'cyberpunk', name: 'Trung Liên Cyber',     skillName: 'Xung Chấn Đại Liên', skillType: 'pierce_beam',     skillCD: 6.0, fireRate: 0.11,  speed: 755, knockback: 175, damage: 8.5, spread: 0.07, recoil: 48, ammo: 54 },

    // --- 10 SCI-FI / EXOTIC (Primary) ---
    { id: 'ex_alien_raygun',    category: 'primary', subCategory: 'exotic', theme: 'scifi',     name: 'Súng Tia Ngoài Hành Tinh', skillName: 'Hố Đen Hư Không',   skillType: 'void_orb',        skillCD: 6.4, fireRate: 0.24, speed: 680, knockback: 265, damage: 13.5, spread: 0.03, recoil: 55, ammo: 24, vfx: 'void', casingType: 'cyan_cell' },
    { id: 'ex_steam_tesla',     category: 'primary', subCategory: 'exotic', theme: 'steampunk', name: 'Súng Sét Tesla',           skillName: 'Bão Sét Thiên Lôi', skillType: 'lightning_storm', skillCD: 6.5, fireRate: 0.22, speed: 920, knockback: 205, damage: 9.5,  spread: 0.02, recoil: 45, ammo: 28, chain: 2, vfx: 'lightning', casingType: 'cyan_cell' },
    { id: 'ex_steam_harpoon',   category: 'primary', subCategory: 'exotic', theme: 'steampunk', name: 'Súng Lao Xích Hơi Nước',   skillName: 'Móc Xích Kéo Bạo',  skillType: 'harpoon_pull',    skillCD: 5.8, fireRate: 0.62, speed: 820, knockback: 220, damage: 18.0, spread: 0.01, recoil: 70, ammo: 14, harpoon: true, vfx: 'harpoon', casingType: 'none', bulletSize: 8.5 },
    { id: 'ex_scifi_pulse',     category: 'primary', subCategory: 'exotic', theme: 'scifi',     name: 'Pháo Xung Plasma',         skillName: 'Hyper Beam',        skillType: 'hyper_beam',      skillCD: 6.8, fireRate: 0.54, speed: 580, knockback: 450, damage: 22.0, spread: 0.02, recoil: 160, ammo: 12, explosive: true, blastRadius: 105, vfx: 'plasma', casingType: 'cyan_cell', bulletSize: 10 },
    { id: 'ex_frost_freezer',   category: 'primary', subCategory: 'exotic', theme: 'frost',     name: 'Súng Phun Băng Giá',       skillName: 'Băng Trụ Khổng Lồ', skillType: 'ice_pillars',     skillCD: 6.0, fireRate: 0.13, speed: 540, knockback: 145, damage: 6.5,  spread: 0.16, recoil: 24, ammo: 42, slow: 2.6, freeze: true, vfx: 'ice', casingType: 'none', bulletSize: 8.5 },
    { id: 'ex_dragon_flamer',   category: 'primary', subCategory: 'exotic', theme: 'dragon',    name: 'Súng Phun Lửa Rồng',       skillName: 'Biển Lửa Hủy Diệt', skillType: 'fire_fan',        skillCD: 5.8, fireRate: 0.095,speed: 490, knockback: 125, damage: 5.8,  spread: 0.20, recoil: 20, ammo: 52, burn: 2.6, vfx: 'fire', casingType: 'none', bulletSize: 9.5 },
    { id: 'ex_toxic_crossbow',  category: 'primary', subCategory: 'exotic', theme: 'toxic',     name: 'Nỏ Độc Dược',              skillName: 'Loạt Tên Độc',      skillType: 'acid_spray',      skillCD: 5.8, fireRate: 0.52, speed: 870, knockback: 335, damage: 16.0, spread: 0.01, recoil: 75, ammo: 14, slow: 2.3, vfx: 'acid', casingType: 'none' },
    { id: 'ex_cyber_sonic',     category: 'primary', subCategory: 'exotic', theme: 'cyberpunk', name: 'Pháo Sóng Âm Cyber',       skillName: 'Đại Sóng Âm Thanh', skillType: 'sonic_blast',     skillCD: 6.2, fireRate: 0.58, speed: 650, knockback: 560, damage: 18.0, spread: 0.02, recoil: 185, ammo: 12, vfx: 'sonic', casingType: 'none', bulletSize: 12 },
    { id: 'ex_gold_musket',     category: 'primary', subCategory: 'exotic', theme: 'gold',      name: 'Súng Hỏa Mai Hoàng Kim',   skillName: 'Phát Bắn Hoàng Đế', skillType: 'cannon_blast',    skillCD: 6.0, fireRate: 0.72, speed: 940, knockback: 520, damage: 25.0, spread: 0.01, recoil: 185, ammo: 10, vfx: 'gold', casingType: 'gold_shell', bulletSize: 8.5 },
    { id: 'ex_toxic_sludge',    category: 'primary', subCategory: 'exotic', theme: 'toxic',     name: 'Pháo Bùn Axit',            skillName: 'Mưa Bùn Độc',       skillType: 'acid_spray',      skillCD: 6.0, fireRate: 0.56, speed: 500, knockback: 380, damage: 17.5, spread: 0.06, recoil: 115, ammo: 14, arc: true, bounce: true, explosive: true, blastRadius: 95, slow: 2.2, vfx: 'acid', casingType: 'green_acid', bulletSize: 9.5 }
  ];

  const WEAPONS = {};
  for (const def of WEAPON_LIST) {
    WEAPONS[def.id] = makeWeapon(def);
  }

  // Legacy 22-weapon ID fallback map so old browser localStorage saves NEVER crash!
  const LEGACY_WEAPON_MAP = {
    magma_fang: 'mel_dragon_fang',
    tactical_knife: 'mel_jungle_survival',
    viking_axe: 'mel_magma_machete',
    void_blade: 'mel_cyber_katana',
    pharaoh_dagger: 'mel_gold_rapier',
    dragon_pistol: 'pis_dragon_head',
    frost_pistol: 'pis_frost_icicle',
    ray_gun: 'pis_scifi_plasma',
    toxic_smg: 'smg_toxic_mp5',
    pirate_shotgun: 'sg_steam_double',
    void_rifle: 'ex_alien_raygun',
    shark_rifle: 'ar_shark_aug',
    magma_ar: 'ar_magma_ak74',
    arctic_sniper: 'sn_frost_crystal',
    hazard_launcher: 'hv_shark_gl',
    shark_rpg: 'hv_graffiti_rpg',
    crimson_minigun: 'hv_steam_minigun',
    plasma_cannon: 'ex_scifi_pulse',
    glacier_sniper: 'sn_frost_crystal',
    tesla_gun: 'ex_steam_tesla',
    frost_bow: 'ex_toxic_crossbow',
    wasteland_ak: 'tac_rusty_ak'
  };

  function resolveWeaponId(id, expectedCategory = null, fallback = null) {
    const mapped = LEGACY_WEAPON_MAP[id] || id;
    const w = WEAPONS[mapped];
    if (w && (!expectedCategory || w.category === expectedCategory)) {
      return w.id;
    }
    if (fallback && WEAPONS[fallback]) return fallback;
    if (expectedCategory === 'melee') return 'mel_dragon_fang';
    if (expectedCategory === 'pistol') return 'pis_dragon_head';
    return 'pis_dragon_head';
  }

  // === 48-OUTFIT CATALOG (16 Hats + 16 Shirts + 16 Faces, matching pixi-renderer.js #60) ===
  const OUTFITS = {
    hats: [
      { id: 'none',          name: 'Không đội mũ' },
      { id: 'top_hat',       name: 'Mũ Ảo Thuật' },
      { id: 'straw_hat',     name: 'Mũ Rơm Hải Tặc' },
      { id: 'crown',         name: 'Vương Miện Vàng' },
      { id: 'viking',        name: 'Mũ Chiến Viking' },
      { id: 'cyber_helm',    name: 'Mũ Giáp Cyber' },
      { id: 'ninja_band',    name: 'Băng Trán Ninja' },
      { id: 'cowboy',        name: 'Mũ Cao Bồi' },
      { id: 'pirate',        name: 'Mũ Thuyền Trưởng' },
      { id: 'beanie',        name: 'Mũ Len Đường Phố' },
      { id: 'halo',          name: 'Vòng Thiên Thần' },
      { id: 'devil_horns',   name: 'Sừng Ác Quỷ' },
      { id: 'chef',          name: 'Mũ Đầu Bếp' },
      { id: 'pilot_goggles', name: 'Kính Phi Công' },
      { id: 'samurai',       name: 'Mũ Kabuto Samurai' },
      { id: 'santa',         name: 'Mũ Giáng Sinh' }
    ],
    shirts: [
      { id: 'none',         name: 'Mặc định' },
      { id: 'tuxedo',       name: 'Vest Lịch Lãm' },
      { id: 'red_gi',       name: 'Võ Phục Đỏ' },
      { id: 'cyber_jacket', name: 'Áo Khoác Cyber' },
      { id: 'camo_vest',    name: 'Áo Giáp Rằn Ri' },
      { id: 'hoodie',       name: 'Áo Hoodie' },
      { id: 'royal_cape',   name: 'Áo Choàng Hoàng Gia' },
      { id: 'pirate_coat',  name: 'Áo Khoác Hải Tặc' },
      { id: 'armor_plate',  name: 'Giáp Thép Chiến Binh' },
      { id: 'flame_tee',    name: 'Áo Lửa Rực Cháy' },
      { id: 'toxic_hazmat', name: 'Đồ Phòng Độc' },
      { id: 'steam_vest',   name: 'Áo Gi-lê Hơi Nước' },
      { id: 'ninja_suit',   name: 'Trang Phục Ninja' },
      { id: 'gold_trim',    name: 'Áo Viền Hoàng Kim' },
      { id: 'neon_stripes', name: 'Áo Sọc Neon' },
      { id: 'frost_parka',  name: 'Áo Khoác Băng Giá' }
    ],
    faces: [
      { id: 'classic',     name: 'Cổ Điển' },
      { id: 'angry',       name: 'Giận Dữ' },
      { id: 'cool_shades', name: 'Kính Râm Ngầu' },
      { id: 'cyber_visor', name: 'Kính Cyber' },
      { id: 'happy_grin',  name: 'Cười Tươi' },
      { id: 'smirk',       name: 'Cười Nhếch Mép' },
      { id: 'scarred',     name: 'Vết Sẹo Chiến Binh' },
      { id: 'cyclops',     name: 'Mắt Laser' },
      { id: 'star_eyes',   name: 'Mắt Ngôi Sao' },
      { id: 'ninja_mask',  name: 'Khẩu Trang Ninja' },
      { id: 'mustache',    name: 'Ria Mép Quý Ông' },
      { id: 'bandana',     name: 'Khăn Che Mặt' },
      { id: 'wink',        name: 'Nháy Mắt' },
      { id: 'determined',  name: 'Quyết Tâm' },
      { id: 'skull_paint', name: 'Mặt Nạ Đầu Lâu' },
      { id: 'visor_smile', name: 'Kính Cười Neon' }
    ]
  };

  const HAT_ID_SET = new Set(OUTFITS.hats.map((h) => h.id));
  const SHIRT_ID_SET = new Set(OUTFITS.shirts.map((s) => s.id));
  const FACE_ID_SET = new Set(OUTFITS.faces.map((f) => f.id));

  const LEGACY_HAT_MAP = {
    fedora: 'top_hat',
    bowler: 'beanie',
    bandana: 'ninja_band'
  };

  function resolveOutfit(val, set, legacyMap, fallback) {
    const mapped = (legacyMap && legacyMap[val]) || val;
    return set.has(mapped) ? mapped : fallback;
  }

  const POWERUPS = {
    jetpack: { label: 'Phản Lực', color: '#4cc9f0' },
    shield: { label: 'Khiên', color: '#90e0ef' },
    speed: { label: 'Tăng Tốc', color: '#ffd166' },
    invis: { label: 'Tàng Hình', color: '#c77dff' },
    lowgrav: { label: 'Nhảy Cao 3 Tầng', color: '#80ed99' },
    heal: { label: 'Hồi 50% Sát Thương', color: '#ff8fab' },
    bombs: { label: '+3 Bom', color: '#ff9f1c' },
    life: { label: '+1 MẠNG', color: '#ffe066' }
  };
  const POWERUP_KINDS = ['jetpack', 'shield', 'speed', 'invis', 'lowgrav', 'heal', 'bombs'];

  const PISTOL_IDS = Object.values(WEAPONS).filter((w) => w.category === 'pistol').map((w) => w.id);
  const PRIMARY_IDS = Object.values(WEAPONS).filter((w) => w.category === 'primary').map((w) => w.id);
  const MELEE_IDS = Object.values(WEAPONS).filter((w) => w.category === 'melee').map((w) => w.id);

  const KB_CURVE_POINTS = [
    [0, 0.42],
    [50, 0.65],
    [80, 0.82],
    [100, 1.00],
    [150, 1.45],
    [200, 1.95],
    [250, 2.55],
    [299, 3.10]
  ];

  function getKnockbackScale(damagePct) {
    const pct = Math.max(0, Math.min(299, Number(damagePct) || 0));
    for (let i = 0; i < KB_CURVE_POINTS.length - 1; i++) {
      const [x0, y0] = KB_CURVE_POINTS[i];
      const [x1, y1] = KB_CURVE_POINTS[i + 1];
      if (pct <= x1) {
        const t = (pct - x0) / (x1 - x0);
        return y0 + (y1 - y0) * t;
      }
    }
    return 3.10;
  }

  const BOT_DIFFICULTIES = {
    easy: {
      id: 'easy',
      label: 'Dễ',
      defaultLevel: 2,
      desc: 'Phản xạ chậm, ngắm thoáng, ít dùng kỹ năng & bom.',
      reactionTime: 0.34,
      aimToleranceY: 88,
      shootChance: 0.45,
      skillChance: 0.008,
      bombChance: 0.005,
      crateHuntRange: 250,
      powerupHuntRange: 200,
      dodgeChance: 0.12,
      meleeSwitchDist: 55,
      ledgeMargin: 105,
      jumpCooldown: 0.52,
      smartRecovery: true
    },
    normal: {
      id: 'normal',
      label: 'Bình thường',
      defaultLevel: 5,
      desc: 'Bắn chuẩn, hồi nền tốt, biết dùng kỹ năng & nhặt hòm.',
      reactionTime: 0.16,
      aimToleranceY: 66,
      shootChance: 0.80,
      skillChance: 0.036,
      bombChance: 0.018,
      crateHuntRange: 520,
      powerupHuntRange: 420,
      dodgeChance: 0.45,
      meleeSwitchDist: 80,
      ledgeMargin: 150,
      jumpCooldown: 0.32,
      smartRecovery: true
    },
    hard: {
      id: 'hard',
      label: 'Khó (Siêu khôn)',
      defaultLevel: 9,
      desc: 'Cứu mép cực gắt, né bom/đạn/sét, săn hòm & power-up, phối hợp đội.',
      reactionTime: 0.04,
      aimToleranceY: 50,
      shootChance: 0.96,
      skillChance: 0.085,
      bombChance: 0.038,
      crateHuntRange: 780,
      powerupHuntRange: 700,
      dodgeChance: 0.90,
      meleeSwitchDist: 98,
      ledgeMargin: 210,
      jumpCooldown: 0.18,
      smartRecovery: true
    }
  };

  function getAiParamsForLevel(aiLevel, isBoss = false) {
    const lvl = Math.max(1, Math.min(10, Math.round(Number(aiLevel) || 5)));
    const t = (lvl - 1) / 9;
    return {
      aiLevel: lvl,
      reactionTime: 0.36 - t * 0.34,
      aimToleranceY: 92 - t * 44,
      shootChance: Math.min(0.99, 0.42 + t * 0.56 + (isBoss ? 0.05 : 0)),
      skillChance: (0.006 + t * 0.084) * (isBoss ? 1.55 : 1),
      bombChance: 0.005 + t * 0.035,
      crateHuntRange: 240 + t * 580,
      powerupHuntRange: 200 + t * 540,
      dodgeChance: Math.min(0.96, 0.10 + t * 0.84),
      meleeSwitchDist: 52 + t * 50,
      ledgeMargin: 105 + t * 105,
      jumpCooldown: 0.52 - t * 0.35,
      edgeAwareness: lvl >= 2,
      smartRecovery: true,
      jumpGaps: lvl >= 3
    };
  }

  const PERKS = {
    none: {
      id: 'none',
      name: 'Không chọn',
      label: 'Không chọn',
      desc: 'Chiến đấu tiêu chuẩn không kỹ năng bổ trợ.',
      icon: null,
      color: '#94a3b8'
    },
    triple_jump: {
      id: 'triple_jump',
      name: 'Nhảy 3 Tầng',
      label: 'Nhảy 3 Tầng',
      desc: '+1 lần nhảy trên không giúp cứu mép & không chiến cực đỉnh.',
      icon: '/assets/icons/perk_triple_jump.png',
      color: '#38bdf8'
    },
    extra_ammo: {
      id: 'extra_ammo',
      name: 'Băng Đạn Khủng',
      label: 'Băng Đạn Khủng',
      desc: '+40% đạn vũ khí chính và +1 bom khởi đầu.',
      icon: '/assets/icons/perk_extra_ammo.png',
      color: '#facc15'
    },
    fast_skill: {
      id: 'fast_skill',
      name: 'Hồi Chiêu Nhanh',
      label: 'Hồi Chiêu Nhanh',
      desc: 'Giảm 30% thời gian hồi chiêu kỹ năng vũ khí.',
      icon: '/assets/icons/perk_fast_skill.png',
      color: '#a855f7'
    },
    heavy_armor: {
      id: 'heavy_armor',
      name: 'Giáp Hạng Nặng',
      label: 'Giáp Hạng Nặng',
      desc: 'Giảm 22% lực đẩy lùi (knockback) nhận vào.',
      icon: '/assets/icons/perk_heavy_armor.png',
      color: '#fb923c'
    },
    speed_demon: {
      id: 'speed_demon',
      name: 'Tốc Độ Ánh Sáng',
      label: 'Tốc Độ Ánh Sáng',
      desc: '+18% tốc độ di chuyển trên mặt đất & trên không.',
      icon: '/assets/icons/perk_speed_demon.png',
      color: '#2dd4bf'
    },
    random_weapon: {
      id: 'random_weapon',
      name: 'Vũ Khí Ngẫu Nhiên',
      label: 'Vũ Khí Ngẫu Nhiên',
      desc: 'Bắt đầu với 1 vũ khí chính ngẫu nhiên ngay lập tức!',
      icon: '/assets/icons/perk_random_weapon.png',
      color: '#f43f5e'
    }
  };
  const PERK_IDS = Object.keys(PERKS);

  function getWeaponStats(weaponOrId) {
    const w = typeof weaponOrId === 'string'
      ? WEAPONS[resolveWeaponId(weaponOrId)]
      : weaponOrId;
    if (!w) {
      return { damage: 0, knockback: 0, fireRate: 0, ammo: 0, reload: 0 };
    }
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
    const pellets = w.pellets || 1;
    const effDamage = (w.damage || 10) * (pellets > 1 ? Math.min(pellets, 4.5) : 1);
    const effKB = (w.knockback || 200) * (pellets > 1 ? 1 + (pellets - 1) * 0.25 : 1);
    const sps = 1 / Math.max(0.05, w.fireRate || 0.3);

    const damage = clamp((effDamage / 42) * 100, 12, 100);
    const knockback = clamp((effKB / 640) * 100, 15, 100);
    const fireRate = clamp((Math.sqrt(sps) / Math.sqrt(14)) * 100, 15, 100);
    const ammo = (w.category === 'melee' || w.ammo === Infinity || w.ammo == null)
      ? 100
      : clamp((Math.sqrt(w.ammo) / Math.sqrt(70)) * 100, 18, 98);
    const reload = clamp(((8.5 - (w.skillCD || 5.5)) / 4.5) * 100, 25, 100);

    return { damage, knockback, fireRate, ammo, reload };
  }

  // 10 Distinct Campaign Challenges = 10 Unique Maps (Story-Accurate Outfits, Allies, FFA & Boss Apocalypse)
  const CAMPAIGN_STAGES = [
    {
      id: 1,
      name: 'Màn 1 — Khởi Động Anh Đào',
      subtitle: 'Tỉnh dậy dưới tán anh đào và đối mặt chốt gác đầu tiên',
      mapId: 'sakura',
      stocks: 4,
      coopStocks: 3,
      difficulty: 'easy',
      aiLevel: 2,
      mode: 'tdm',
      rulesText: '1 vs 1 • Bạn 4 mạng vs Scout 3 mạng (AI Dễ) • Vũ khí khởi đầu thân thiện • Đẩy đối thủ khỏi sàn hoặc quá tải 300%!',
      bossMusic: false,
      modifiers: {
        cratesEnabled: true,
        allowedWeapons: [
          'smg_graffiti_uzi', 'smg_toxic_mp5', 'smg_shark_p90', 'smg_dragon_mp5',
          'tac_rusty_ak', 'tac_cyber_tavor', 'tac_gold_m4',
          'sg_dragon_lever', 'sg_desert_auto', 'ar_cyber_m4', 'ar_gold_m16'
        ]
      },
      enemies: [
        {
          id: 'bot_1',
          name: 'Scout',
          isBot: true,
          difficulty: 'easy',
          aiLevel: 2,
          stocks: 3,
          team: 2,
          color: '#aacc00',
          hat: 'ninja_band',
          shirt: 'red_gi',
          face: 'determined',
          meleeWeapon: 'mel_jungle_survival',
          pistolWeapon: 'pis_dragon_head'
        }
      ]
    },
    {
      id: 2,
      name: 'Màn 2 — Cối Xay Gió',
      subtitle: 'Phá vỡ chốt chặn hỏa lực giữa cánh đồng mùa thu',
      mapId: 'windmill',
      stocks: 4,
      coopStocks: 3,
      difficulty: 'normal',
      aiLevel: 4,
      mode: 'tdm',
      rulesText: 'Đấu súng tiêu chuẩn • Bạn 4 mạng vs Sheriff & Scout (3 mạng, AI Bình thường) • Săn hòm vũ khí trên các cây cầu gỗ!',
      bossMusic: false,
      modifiers: { cratesEnabled: true },
      enemies: [
        {
          id: 'bot_1',
          name: 'Sheriff',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 4,
          stocks: 3,
          team: 2,
          color: '#ff7b00',
          hat: 'cowboy',
          shirt: 'steam_vest',
          face: 'smirk',
          meleeWeapon: 'mel_magma_machete',
          pistolWeapon: 'pis_steam_flint'
        },
        {
          id: 'bot_2',
          name: 'Scout',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 4,
          stocks: 3,
          team: 2,
          color: '#00b4d8',
          hat: 'beanie',
          shirt: 'hoodie',
          face: 'happy_grin',
          meleeWeapon: 'mel_graffiti_balisong',
          pistolWeapon: 'pis_graffiti_rev'
        }
      ]
    },
    {
      id: 3,
      name: 'Màn 3 — Đỉnh Núi Mây',
      subtitle: 'Trận chiến Chỉ Bom trên vách đá giàn gỗ treo',
      mapId: 'cloud_peak',
      stocks: 2,
      coopStocks: 2,
      difficulty: 'normal',
      aiLevel: 4,
      mode: 'tdm',
      rulesText: 'CHỈ DÙNG BOM! Bạn 2 mạng vs Monk & Aviator (2 mạng, AI Bình thường) • Bom vô hạn kíp nổ 1.2s • Không dùng súng!',
      bossMusic: false,
      modifiers: { bombsOnly: true, cratesEnabled: false },
      enemies: [
        {
          id: 'bot_1',
          name: 'Monk',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 4,
          stocks: 2,
          team: 2,
          color: '#00b4d8',
          hat: 'straw_hat',
          shirt: 'red_gi',
          face: 'cool_shades',
          meleeWeapon: 'mel_cyber_katana',
          pistolWeapon: 'pis_frost_icicle'
        },
        {
          id: 'bot_2',
          name: 'Aviator',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 4,
          stocks: 2,
          team: 2,
          color: '#aacc00',
          hat: 'pilot_goggles',
          shirt: 'camo_vest',
          face: 'determined',
          meleeWeapon: 'mel_steam_bowie',
          pistolWeapon: 'pis_dragon_head'
        }
      ]
    },
    {
      id: 4,
      name: 'Màn 4 — Đỉnh Băng Cực Quang',
      subtitle: 'Sát cánh 2 vs 2 cùng đồng đội Ren giữa bão tuyết',
      mapId: 'aurora_ice',
      stocks: 5,
      coopStocks: 4,
      difficulty: 'normal',
      aiLevel: 5,
      mode: 'tdm',
      rulesText: '2 vs 2 • Bạn & Đồng Đội Ren (Đội 1) vs Frost Viking & Cryo Halo (Đội 2, AI Bình thường) • Không bắn nhầm đồng đội!',
      bossMusic: false,
      modifiers: {
        cratesEnabled: true,
        allowedWeapons: [
          'sg_frost_icicle', 'sg_shark_tac', 'ar_frost_g36', 'ar_shark_aug',
          'smg_frost_vector', 'smg_shark_p90', 'sn_frost_crystal', 'sn_shark_sniper',
          'ex_frost_freezer', 'tac_shark_bullpup'
        ]
      },
      allies: [
        {
          id: 'ally_ren',
          name: 'Ren',
          isBot: true,
          isAlly: true,
          difficulty: 'normal',
          aiLevel: 6,
          stocks: 4,
          team: 1,
          color: '#6495b8',
          hat: 'pilot_goggles',
          shirt: 'frost_parka',
          face: 'scarred',
          meleeWeapon: 'mel_cyber_katana',
          pistolWeapon: 'pis_frost_icicle'
        }
      ],
      enemies: [
        {
          id: 'bot_1',
          name: 'Frost Viking',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 5,
          stocks: 3,
          team: 2,
          color: '#00b4d8',
          hat: 'viking',
          shirt: 'frost_parka',
          face: 'scarred',
          meleeWeapon: 'mel_frost_crystal',
          pistolWeapon: 'pis_frost_icicle'
        },
        {
          id: 'bot_2',
          name: 'Cryo Halo',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 5,
          stocks: 3,
          team: 2,
          color: '#c77dff',
          hat: 'halo',
          shirt: 'frost_parka',
          face: 'star_eyes',
          meleeWeapon: 'mel_gold_rapier',
          pistolWeapon: 'pis_scifi_plasma'
        }
      ]
    },
    {
      id: 5,
      name: 'Màn 5 — Nhà Máy Độc Dược',
      subtitle: 'Cùng Ren đột nhập phòng thí nghiệm ký ức bị niêm phong',
      mapId: 'toxic_factory',
      stocks: 5,
      coopStocks: 4,
      difficulty: 'easy',
      aiLevel: 2,
      mode: 'tdm',
      rulesText: '2 vs 2 • Bạn & Đồng Đội Ren (Đội 1) vs Chem-1 & Chem-2 (Đội 2, AI Dễ) • Phá vòng vây phòng thí nghiệm!',
      bossMusic: false,
      modifiers: { cratesEnabled: true },
      allies: [
        {
          id: 'ally_ren',
          name: 'Ren',
          isBot: true,
          isAlly: true,
          difficulty: 'normal',
          aiLevel: 5,
          stocks: 4,
          team: 1,
          color: '#6495b8',
          hat: 'pilot_goggles',
          shirt: 'frost_parka',
          face: 'scarred',
          meleeWeapon: 'mel_cyber_katana',
          pistolWeapon: 'pis_frost_icicle'
        }
      ],
      enemies: [
        {
          id: 'bot_1',
          name: 'Chem-1',
          isBot: true,
          difficulty: 'easy',
          aiLevel: 2,
          stocks: 3,
          team: 2,
          color: '#80ed99',
          hat: 'cyber_helm',
          shirt: 'toxic_hazmat',
          face: 'cyber_visor',
          meleeWeapon: 'mel_toxic_knuckle',
          pistolWeapon: 'pis_toxic_revolver'
        },
        {
          id: 'bot_2',
          name: 'Chem-2',
          isBot: true,
          difficulty: 'easy',
          aiLevel: 2,
          stocks: 3,
          team: 2,
          color: '#38b000',
          hat: 'ninja_band',
          shirt: 'toxic_hazmat',
          face: 'ninja_mask',
          meleeWeapon: 'mel_toxic_knuckle',
          pistolWeapon: 'pis_toxic_revolver'
        }
      ]
    },
    {
      id: 6,
      name: 'Màn 6 — Di Tích Sa Mạc',
      subtitle: 'Bóng ma tàng hình ẩn hiện giữa bão cát cổ thành',
      mapId: 'desert_ruins',
      stocks: 5,
      coopStocks: 4,
      difficulty: 'normal',
      aiLevel: 5,
      mode: 'tdm',
      rulesText: 'Bot địch tàng hình mờ 80%, chỉ lộ rõ khi bắn hoặc trúng đòn! • Bạn 5 mạng vs Mirage-A & Mirage-B (3 mạng)',
      bossMusic: false,
      modifiers: { invisBots: true, cratesEnabled: true },
      enemies: [
        {
          id: 'bot_1',
          name: 'Mirage-A',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 5,
          stocks: 3,
          team: 2,
          color: '#d4a373',
          hat: 'ninja_band',
          shirt: 'ninja_suit',
          face: 'ninja_mask',
          meleeWeapon: 'mel_gold_rapier',
          pistolWeapon: 'pis_gold_deagle'
        },
        {
          id: 'bot_2',
          name: 'Mirage-B',
          isBot: true,
          difficulty: 'normal',
          aiLevel: 5,
          stocks: 3,
          team: 2,
          color: '#c77dff',
          hat: 'samurai',
          shirt: 'ninja_suit',
          face: 'bandana',
          meleeWeapon: 'mel_magma_machete',
          pistolWeapon: 'pis_steam_flint'
        }
      ]
    },
    {
      id: 7,
      name: 'Màn 7 — Trạm Không Gian',
      subtitle: 'Hỗn chiến 1v1v1 Không Trọng Lực ngoài quỹ đạo',
      mapId: 'space_station',
      stocks: 5,
      coopStocks: 4,
      difficulty: 'hard',
      aiLevel: 8,
      mode: 'ffa',
      ffa: true,
      rulesText: 'HỖN CHIẾN 1v1v1 + KHÔNG TRỌNG LỰC! Astro-07 & Drifter bắn lẫn nhau và bắn cả bạn • AI Khó • 5 mạng',
      bossMusic: false,
      modifiers: { lowGravAll: true, cratesEnabled: true },
      enemies: [
        {
          id: 'bot_1',
          name: 'Astro-07',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 8,
          stocks: 3,
          team: 2,
          color: '#00b4d8',
          hat: 'cyber_helm',
          shirt: 'cyber_jacket',
          face: 'cyber_visor',
          meleeWeapon: 'mel_cyber_katana',
          pistolWeapon: 'pis_scifi_plasma'
        },
        {
          id: 'bot_2',
          name: 'Drifter',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 8,
          stocks: 3,
          team: 3,
          color: '#ff9f1c',
          hat: 'pilot_goggles',
          shirt: 'steam_vest',
          face: 'cool_shades',
          meleeWeapon: 'mel_shark_tooth',
          pistolWeapon: 'pis_cyber_neon'
        }
      ]
    },
    {
      id: 8,
      name: 'Màn 8 — Núi Lửa Phun Trào',
      subtitle: 'Hỗn chiến 1v1v1v1 giữa mưa thiên thạch dung nham!',
      mapId: 'volcano',
      stocks: 5,
      coopStocks: 4,
      difficulty: 'hard',
      aiLevel: 8,
      mode: 'ffa',
      ffa: true,
      rulesText: 'HỖN CHIẾN 1v1v1v1 + NÚI LỬA PHUN TRÀO! Né mưa thiên thạch dung nham rơi từ bầu trời • 3 Bot AI Khó',
      bossMusic: false,
      modifiers: { weather: 'volcano_eruption', cratesEnabled: true },
      enemies: [
        {
          id: 'bot_1',
          name: 'Pyro Demon',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 8,
          stocks: 3,
          team: 2,
          color: '#ff5400',
          hat: 'devil_horns',
          shirt: 'flame_tee',
          face: 'angry',
          meleeWeapon: 'mel_dragon_fang',
          pistolWeapon: 'pis_magma_1911'
        },
        {
          id: 'bot_2',
          name: 'Iron Viking',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 8,
          stocks: 3,
          team: 3,
          color: '#ff4d6d',
          hat: 'viking',
          shirt: 'armor_plate',
          face: 'scarred',
          meleeWeapon: 'mel_magma_machete',
          pistolWeapon: 'pis_dragon_head'
        },
        {
          id: 'bot_3',
          name: 'Ash Merc',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 8,
          stocks: 3,
          team: 4,
          color: '#94a3b8',
          hat: 'samurai',
          shirt: 'camo_vest',
          face: 'skull_paint',
          meleeWeapon: 'mel_steam_bowie',
          pistolWeapon: 'pis_steam_flint'
        }
      ]
    },
    {
      id: 9,
      name: 'Màn 9 — Đột Kích Neon',
      subtitle: '1 vs 3 Cận Vệ Tinh Nhuệ giữa đô thị Cyberpunk',
      mapId: 'cyberpunk',
      stocks: 6,
      coopStocks: 4,
      difficulty: 'hard',
      aiLevel: 9,
      mode: 'tdm',
      rulesText: '1 vs 3 Cận Vệ Tinh Nhuệ! Bạn 6 mạng vs Phantom, Baron & Ronin (2 mạng, AI Khó Cấp 9)!',
      bossMusic: false,
      modifiers: { cratesEnabled: true },
      enemies: [
        {
          id: 'bot_1',
          name: 'Phantom',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 9,
          stocks: 2,
          team: 2,
          color: '#c77dff',
          hat: 'cyber_helm',
          shirt: 'cyber_jacket',
          face: 'cyber_visor',
          meleeWeapon: 'mel_cyber_katana',
          pistolWeapon: 'pis_cyber_neon'
        },
        {
          id: 'bot_2',
          name: 'Baron',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 9,
          stocks: 2,
          team: 2,
          color: '#00b4d8',
          hat: 'top_hat',
          shirt: 'tuxedo',
          face: 'cool_shades',
          meleeWeapon: 'mel_gold_rapier',
          pistolWeapon: 'pis_gold_deagle'
        },
        {
          id: 'bot_3',
          name: 'Ronin',
          isBot: true,
          difficulty: 'hard',
          aiLevel: 9,
          stocks: 2,
          team: 2,
          color: '#ff7b00',
          hat: 'samurai',
          shirt: 'neon_stripes',
          face: 'visor_smile',
          meleeWeapon: 'mel_dragon_fang',
          pistolWeapon: 'pis_scifi_plasma'
        }
      ]
    },
    {
      id: 10,
      name: 'Màn 10 — BOSS CUỐI: OVERLORD KAEL',
      subtitle: 'Đại Boss giông bão tận thế trên Đền Thiên Đường',
      mapId: 'sky_temple',
      stocks: 6,
      coopStocks: 4,
      difficulty: 'hard',
      aiLevel: 10,
      mode: 'tdm',
      rulesText: 'TRẬN BOSS CUỐI! Bạn 6 mạng vs OVERLORD KAEL 3 mạng • Bão gió giật, Cầu Plasma, Sét Thiên Lôi & Phase 2 Mưa Thiên Thạch!',
      bossMusic: true,
      modifiers: {
        weather: 'boss_apocalypse',
        bossWeather: 'boss_apocalypse',
        bossLightning: true,
        fastCrates: true,
        cratesEnabled: true,
        allowedWeapons: [
          'hv_graffiti_rpg',
          'hv_dragon_winged',
          'hv_steam_minigun',
          'hv_scifi_railgun',
          'ex_scifi_pulse',
          'ex_steam_tesla',
          'ex_cyber_sonic',
          'sn_cyber_barrett',
          'sp_dragon_axe',
          'sp_magma_chainsaw'
        ]
      },
      enemies: [
        {
          id: 'boss_overlord',
          name: 'OVERLORD KAEL',
          isBot: true,
          isBoss: true,
          difficulty: 'hard',
          aiLevel: 10,
          team: 2,
          stocks: 3,
          color: '#b91c1c',
          hat: 'crown',
          hatColor: '#ffd60a',
          shirt: 'royal_cape',
          face: 'cyber_visor',
          meleeWeapon: 'mel_dragon_fang',
          pistolWeapon: 'pis_gold_deagle',
          startPrimary: 'hv_dragon_winged',
          kbResist: 0.35,
          skillCdMult: 0.65
        }
      ]
    }
  ];

  function buildCampaignMatchConfig(stageId, humanPlayers) {
    const sid = Number(stageId) || 1;
    const st = CAMPAIGN_STAGES.find((s) => s.id === sid) || CAMPAIGN_STAGES[0];
    const rawHumans = Array.isArray(humanPlayers) && humanPlayers.length > 0
      ? humanPlayers.slice(0, 4)
      : [{ id: 'p1', name: 'Player 1' }];
    const humanCount = Math.max(1, Math.min(4, rawHumans.length));
    const playerStocks = humanCount === 1 ? (st.stocks || 5) : (st.coopStocks || 3);
    const stageMode = st.ffa || st.mode === 'ffa' ? 'ffa' : 'tdm';

    const roster = [];
    rawHumans.forEach((h, idx) => {
      const preset = CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length];
      roster.push({
        id: h.id || `p_${idx + 1}`,
        name: h.name || `Player ${idx + 1}`,
        isBot: false,
        isAlly: false,
        team: stageMode === 'ffa' ? (idx + 1) : 1,
        stocks: playerStocks,
        color: h.color || preset.color,
        hat: h.hat !== undefined ? h.hat : preset.hat,
        hatColor: h.hatColor || preset.hatColor,
        shirt: h.shirt !== undefined ? h.shirt : preset.shirt,
        face: h.face !== undefined ? h.face : preset.face,
        meleeWeapon: h.meleeWeapon || 'mel_dragon_fang',
        pistolWeapon: h.pistolWeapon || 'pis_dragon_head',
        perk: h.perk || 'none'
      });
    });

    // Spawn temporary Ally Bot(s) (e.g., Ren in Stages 4 & 5) on Team 1!
    if (Array.isArray(st.allies) && st.allies.length > 0 && humanCount <= 2) {
      st.allies.forEach((al) => {
        roster.push({
          ...al,
          isBot: true,
          isAlly: true,
          team: 1,
          stocks: al.stocks || playerStocks
        });
      });
    }

    let enemyStocks = 3;
    st.enemies.forEach((en, idx) => {
      let scaledStocks = en.stocks || 3;
      if (humanCount >= 2) {
        if (st.modifiers && st.modifiers.bombsOnly) {
          scaledStocks = Math.min(3, (en.stocks || 2) + (humanCount - 1));
        } else {
          scaledStocks = (en.stocks || 3) + (humanCount - 1) * (en.isBoss ? 2 : 1);
        }
      }
      if (idx === 0) enemyStocks = scaledStocks;
      roster.push({
        ...en,
        isBot: true,
        isAlly: false,
        team: stageMode === 'ffa' ? (en.team || (humanCount + idx + 1)) : 2,
        stocks: scaledStocks
      });
    });

    if (humanCount >= 3 && !st.bossMusic && st.enemies.length < 3 && stageMode === 'tdm') {
      const baseEn = st.enemies[0] || {};
      const extraStocks = Math.max(2, baseEn.stocks || 2);
      roster.push({
        id: 'bot_coop_extra',
        name: 'Viện Binh Tinh Nhuệ',
        isBot: true,
        isAlly: false,
        team: 2,
        difficulty: st.difficulty,
        aiLevel: st.aiLevel,
        stocks: extraStocks,
        color: '#ff595e',
        hat: 'cyber_helm',
        shirt: 'armor_plate',
        face: 'determined',
        meleeWeapon: baseEn.meleeWeapon || 'mel_dragon_fang',
        pistolWeapon: baseEn.pistolWeapon || 'pis_dragon_head'
      });
    }

    const engineOpts = {
      mapId: st.mapId,
      stocks: playerStocks,
      mode: stageMode,
      botDifficulty: st.difficulty,
      campaignStage: st.id,
      ...(st.modifiers || {})
    };

    return { stage: st, engineOpts, roster, playerStocks, enemyStocks };
  }

  const BOSS_HEAVY_WEAPONS = ['hv_dragon_winged', 'hv_graffiti_rpg', 'hv_steam_minigun', 'ex_scifi_pulse', 'ex_cyber_sonic', 'hv_scifi_railgun'];

  // Expanded 1560x880 widescreen arena size for all 10 art maps
  const MAPS = {
    sakura: {
      id: 'sakura',
      name: 'Cây Hoa Anh Đào',
      theme: 'sakura',
      w: 1560,
      h: 880,
      image: '/assets/maps/sakura_tree.png',
      icon: '/assets/icons/map_sakura.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 335, y: 163, w: 360, h: 16, pass: true },
        { x: 718, y: 215, w: 226, h: 16, pass: true },
        { x: 1092, y: 168, w: 164, h: 16, pass: true },
        { x: 250, y: 312, w: 164, h: 16, pass: true },
        { x: 460, y: 312, w: 145, h: 16, pass: true },
        { x: 1060, y: 306, w: 316, h: 16, pass: true },
        { x: 172, y: 447, w: 335, h: 16, pass: true },
        { x: 655, y: 444, w: 328, h: 18, pass: true },
        { x: 1146, y: 449, w: 312, h: 16, pass: true },
        { x: 78, y: 603, w: 304, h: 16, pass: true },
        { x: 1209, y: 594, w: 285, h: 16, pass: true },
        { x: 421, y: 722, w: 460, h: 22, pass: false },
        { x: 1053, y: 744, w: 258, h: 20, pass: false }
      ],
      spawns: [
        { x: 335, y: 375 },
        { x: 1280, y: 375 },
        { x: 815, y: 370 },
        { x: 510, y: 100 }
      ]
    },
    volcano: {
      id: 'volcano',
      name: 'Núi Lửa Dung Nham',
      theme: 'volcano',
      w: 1560,
      h: 880,
      image: '/assets/maps/volcano.png',
      icon: '/assets/icons/map_volcano.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 115, y: 235, w: 245, h: 16, pass: true },
        { x: 925, y: 278, w: 300, h: 18, pass: true },
        { x: 350, y: 382, w: 225, h: 16, pass: true },
        { x: 1340, y: 398, w: 215, h: 16, pass: true },
        { x: 565, y: 515, w: 390, h: 18, pass: true },
        { x: 1200, y: 530, w: 265, h: 16, pass: true },
        { x: 0, y: 622, w: 310, h: 20, pass: false },
        { x: 750, y: 660, w: 430, h: 20, pass: false },
        { x: 325, y: 710, w: 265, h: 20, pass: false },
        { x: 1185, y: 755, w: 345, h: 20, pass: false }
      ],
      spawns: [
        { x: 460, y: 315 },
        { x: 1075, y: 210 },
        { x: 760, y: 445 },
        { x: 1330, y: 460 }
      ]
    },
    aurora_ice: {
      id: 'aurora_ice',
      name: 'Đỉnh Băng Cực Quang',
      theme: 'aurora_ice',
      w: 1560,
      h: 880,
      image: '/assets/maps/aurora_ice.png',
      icon: '/assets/icons/map_aurora_ice.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 845, y: 310, w: 220, h: 16, pass: true },
        { x: 88, y: 332, w: 315, h: 16, pass: true },
        { x: 1145, y: 382, w: 320, h: 16, pass: true },
        { x: 578, y: 412, w: 195, h: 16, pass: true },
        { x: 410, y: 465, w: 210, h: 14, pass: true },
        { x: 110, y: 525, w: 375, h: 16, pass: true },
        { x: 1055, y: 525, w: 280, h: 16, pass: true },
        { x: 535, y: 590, w: 545, h: 20, pass: false },
        { x: 330, y: 665, w: 310, h: 20, pass: false },
        { x: 920, y: 665, w: 295, h: 20, pass: false },
        { x: 1245, y: 668, w: 225, h: 16, pass: true },
        { x: 585, y: 725, w: 310, h: 20, pass: false }
      ],
      spawns: [
        { x: 250, y: 265 },
        { x: 1300, y: 315 },
        { x: 780, y: 520 },
        { x: 955, y: 240 }
      ]
    },
    toxic_factory: {
      id: 'toxic_factory',
      name: 'Nhà Máy Độc Dược',
      theme: 'toxic_factory',
      w: 1560,
      h: 880,
      image: '/assets/maps/toxic_factory.png',
      icon: '/assets/icons/map_toxic_factory.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 0, y: 208, w: 125, h: 16, pass: true },
        { x: 528, y: 198, w: 500, h: 16, pass: true },
        { x: 1218, y: 218, w: 342, h: 16, pass: true },
        { x: 995, y: 440, w: 245, h: 16, pass: true },
        { x: 1235, y: 436, w: 325, h: 16, pass: true },
        { x: 0, y: 458, w: 315, h: 18, pass: true },
        { x: 602, y: 502, w: 360, h: 18, pass: true },
        { x: 1210, y: 652, w: 285, h: 18, pass: false },
        { x: 538, y: 718, w: 562, h: 22, pass: false }
      ],
      spawns: [
        { x: 170, y: 390 },
        { x: 1380, y: 370 },
        { x: 780, y: 435 },
        { x: 780, y: 130 }
      ]
    },
    cyberpunk: {
      id: 'cyberpunk',
      name: 'Thành Phố Cyberpunk',
      theme: 'cyberpunk',
      w: 1560,
      h: 880,
      image: '/assets/maps/cyberpunk.png',
      icon: '/assets/icons/map_cyberpunk.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 345, y: 158, w: 500, h: 16, pass: true },
        { x: 1165, y: 310, w: 265, h: 16, pass: true },
        { x: 0, y: 340, w: 245, h: 16, pass: true },
        { x: 350, y: 376, w: 255, h: 16, pass: true },
        { x: 635, y: 405, w: 130, h: 14, pass: true },
        { x: 1185, y: 468, w: 245, h: 16, pass: true },
        { x: 0, y: 515, w: 455, h: 18, pass: true },
        { x: 675, y: 565, w: 435, h: 18, pass: true },
        { x: 1190, y: 658, w: 365, h: 18, pass: true },
        { x: 245, y: 705, w: 345, h: 20, pass: false },
        { x: 662, y: 752, w: 525, h: 22, pass: false }
      ],
      spawns: [
        { x: 240, y: 445 },
        { x: 1300, y: 400 },
        { x: 890, y: 495 },
        { x: 475, y: 310 }
      ]
    },
    space_station: {
      id: 'space_station',
      name: 'Trạm Không Gian',
      theme: 'space_station',
      w: 1560,
      h: 880,
      image: '/assets/maps/space_station.png',
      icon: '/assets/icons/map_space_station.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 1185, y: 258, w: 215, h: 16, pass: true },
        { x: 548, y: 368, w: 218, h: 16, pass: true },
        { x: 885, y: 410, w: 230, h: 16, pass: true },
        { x: 82, y: 422, w: 332, h: 16, pass: true },
        { x: 1148, y: 426, w: 315, h: 16, pass: true },
        { x: 512, y: 552, w: 590, h: 18, pass: true },
        { x: 185, y: 575, w: 190, h: 16, pass: true },
        { x: 1222, y: 645, w: 225, h: 18, pass: false },
        { x: 408, y: 718, w: 745, h: 22, pass: false }
      ],
      spawns: [
        { x: 245, y: 355 },
        { x: 1300, y: 360 },
        { x: 780, y: 485 },
        { x: 655, y: 300 }
      ]
    },
    windmill: {
      id: 'windmill',
      name: 'Cối Xay Gió Mùa Thu',
      theme: 'windmill',
      w: 1560,
      h: 880,
      image: '/assets/maps/windmill.png',
      icon: '/assets/icons/map_windmill.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 120, y: 302, w: 145, h: 16, pass: true },
        { x: 1255, y: 395, w: 268, h: 16, pass: true },
        { x: 765, y: 418, w: 225, h: 16, pass: true },
        { x: 445, y: 425, w: 350, h: 14, pass: true },
        { x: 82, y: 455, w: 388, h: 16, pass: true },
        { x: 1278, y: 622, w: 280, h: 18, pass: false },
        { x: 648, y: 625, w: 405, h: 18, pass: true },
        { x: 445, y: 640, w: 220, h: 14, pass: true },
        { x: 165, y: 685, w: 285, h: 20, pass: false },
        { x: 578, y: 775, w: 565, h: 22, pass: false }
      ],
      spawns: [
        { x: 270, y: 385 },
        { x: 1380, y: 325 },
        { x: 850, y: 555 },
        { x: 620, y: 355 }
      ]
    },
    sky_temple: {
      id: 'sky_temple',
      name: 'Đền Thiên Đường',
      theme: 'sky_temple',
      w: 1560,
      h: 880,
      image: '/assets/maps/sky_temple.png',
      icon: '/assets/icons/map_sky_temple.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 598, y: 130, w: 365, h: 16, pass: true },
        { x: 288, y: 198, w: 228, h: 16, pass: true },
        { x: 1045, y: 198, w: 226, h: 16, pass: true },
        { x: 850, y: 326, w: 202, h: 16, pass: true },
        { x: 782, y: 458, w: 204, h: 16, pass: true },
        { x: 1092, y: 464, w: 336, h: 16, pass: true },
        { x: 576, y: 478, w: 142, h: 16, pass: true },
        { x: 112, y: 492, w: 440, h: 18, pass: true },
        { x: 1020, y: 514, w: 290, h: 16, pass: true },
        { x: 955, y: 558, w: 308, h: 16, pass: true },
        { x: 100, y: 602, w: 100, h: 14, pass: true },
        { x: 1354, y: 602, w: 94, h: 14, pass: true },
        { x: 190, y: 630, w: 120, h: 14, pass: true },
        { x: 320, y: 630, w: 920, h: 22, pass: false },
        { x: 1248, y: 630, w: 118, h: 14, pass: true },
        { x: 916, y: 784, w: 220, h: 16, pass: true }
      ],
      spawns: [
        { x: 330, y: 420 },
        { x: 1240, y: 395 },
        { x: 780, y: 555 },
        { x: 780, y: 70 }
      ]
    },
    desert_ruins: {
      id: 'desert_ruins',
      name: 'Di Tích Sa Mạc',
      theme: 'desert_ruins',
      w: 1560,
      h: 880,
      image: '/assets/maps/desert_ruins.png',
      icon: '/assets/icons/map_desert_ruins.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 60, y: 118, w: 210, h: 16, pass: true },
        { x: 465, y: 174, w: 162, h: 16, pass: true },
        { x: 28, y: 346, w: 416, h: 18, pass: true },
        { x: 1198, y: 366, w: 338, h: 18, pass: true },
        { x: 328, y: 452, w: 268, h: 16, pass: true },
        { x: 998, y: 452, w: 312, h: 16, pass: true },
        { x: 568, y: 466, w: 464, h: 14, pass: true },
        { x: 1225, y: 532, w: 285, h: 16, pass: true },
        { x: 28, y: 650, w: 552, h: 22, pass: false },
        { x: 640, y: 658, w: 278, h: 20, pass: false },
        { x: 980, y: 650, w: 528, h: 22, pass: false }
      ],
      spawns: [
        { x: 220, y: 280 },
        { x: 1350, y: 300 },
        { x: 780, y: 400 },
        { x: 780, y: 585 }
      ]
    },
    cloud_peak: {
      id: 'cloud_peak',
      name: 'Đỉnh Núi Mây',
      theme: 'cloud_peak',
      w: 1560,
      h: 880,
      image: '/assets/maps/cloud_peak.png',
      icon: '/assets/icons/map_cloud_peak.png',
      hidePlatformBoxes: true,
      platforms: [
        { x: 400, y: 238, w: 312, h: 18, pass: true },
        { x: 852, y: 238, w: 600, h: 18, pass: true },
        { x: 68, y: 362, w: 496, h: 16, pass: true },
        { x: 648, y: 438, w: 266, h: 16, pass: true },
        { x: 982, y: 468, w: 350, h: 16, pass: true },
        { x: 24, y: 530, w: 540, h: 16, pass: true },
        { x: 1122, y: 606, w: 274, h: 16, pass: true },
        { x: 574, y: 688, w: 412, h: 20, pass: false },
        { x: 50, y: 702, w: 566, h: 20, pass: false },
        { x: 944, y: 702, w: 382, h: 20, pass: false }
      ],
      spawns: [
        { x: 310, y: 295 },
        { x: 1150, y: 175 },
        { x: 780, y: 375 },
        { x: 780, y: 620 }
      ]
    }
  };

  const CHARACTER_PRESETS = [
    { color: '#d91ee6', hat: 'top_hat',    hatColor: '#f8f9fa', shirt: 'cyber_jacket', face: 'classic' },
    { color: '#aacc00', hat: 'beanie',     hatColor: '#2b2d42', shirt: 'hoodie',       face: 'smirk' },
    { color: '#00b4d8', hat: 'ninja_band', hatColor: '#ff595e', shirt: 'ninja_suit',   face: 'determined' },
    { color: '#ff7b00', hat: 'crown',      hatColor: '#ffd60a', shirt: 'royal_cape',   face: 'cool_shades' }
  ];

  function createEmptyInput() {
    return {
      left: false,
      right: false,
      jump: false,
      down: false,
      shoot: false,
      bomb: false,
      skill: false,
      slot1: false,
      slot2: false,
      swap: false
    };
  }

  function createEmptyStats() {
    return {
      kills: 0,
      deaths: 0,
      shotsFired: 0,
      shotsHit: 0,
      pickups: 0,
      damageDealt: 0,
      points: 0
    };
  }

  class GameEngine {
    constructor(options = {}) {
      this.mapId = 'sakura';
      this.map = MAPS.sakura;
      this.mapW = this.map.w || W;
      this.mapH = this.map.h || H;
      this.platforms = [];
      this.spawns = [];
      this.stocks = 5;
      this.mode = 'ffa';
      this.mirrored = false;
      this.cratesEnabled = true;
      this.allowedWeapons = null;
      this.botDifficulty = 'normal';
      this.bombsOnly = false;
      this.invisBots = false;
      this.lowGravAll = false;
      this.startDamage = 0;
      this.fastCrates = false;
      this.campaignStage = null;
      this.weather = null;
      this.bossWeather = null;
      this.bossLightning = false;
      this.bossPhase = 1;
      this.paused = false;

      this.players = [];
      this.bullets = [];
      this.bombs = [];
      this.crates = [];
      this.beams = [];
      this.bossTelegraphs = [];
      this.bossLightningTimer = 4.2;
      this.weatherHazards = [];
      this.weatherTimer = 2.8;
      this.plasmaOrbTimer = 4.2;
      this.bossMeteorTimer = 2.8;
      this.windForce = 0;
      this.windTimer = 4.5;
      this.windGustTimer = 0;
      this.windDir = 1;
      this.bossIntermission = null;
      this.bossIntermissionCycle = 0;
      this.events = [];
      this.killFeed = [];
      this.nextEntityId = 1;
      this.nextBulletId = 1;
      this.nextShotId = 1;
      this.crateTimer = 6;
      this.powerups = [];
      this.powerTimer = 15;
      this.lifeSpawned = false;
      this.time = 0;
      this.winner = null;
      this.started = false;

      this.applyOptions(options, true);
    }

    applyOptions(options = {}, isInit = false) {
      let stageObj = null;
      if (options.campaignStage != null) {
        const sid = typeof options.campaignStage === 'object' ? options.campaignStage.id : Number(options.campaignStage);
        stageObj = CAMPAIGN_STAGES.find((s) => s.id === sid) || null;
        this.campaignStage = stageObj ? stageObj.id : null;
      } else if (isInit) {
        this.campaignStage = null;
      } else if ('campaignStage' in options) {
        this.campaignStage = null;
      }

      const stageMods = stageObj?.modifiers || {};
      const pick = (key, fallback) => {
        if (options[key] !== undefined) return options[key];
        if (stageMods[key] !== undefined) return stageMods[key];
        if (stageObj && stageObj[key] !== undefined) return stageObj[key];
        return fallback;
      };

      const targetMapId = pick('mapId', this.mapId);
      this.mapId = MAPS[targetMapId] ? targetMapId : 'sakura';
      this.map = MAPS[this.mapId];
      this.mapW = this.map.w || W;
      this.mapH = this.map.h || H;

      this.stocks = Math.max(1, Math.min(20, Number(pick('stocks', this.stocks)) || 5));
      const modeVal = pick('mode', this.mode);
      this.mode = modeVal === 'tdm' ? 'tdm' : 'ffa';
      this.mirrored = !!pick('mirrored', isInit ? false : this.mirrored);
      this.cratesEnabled = pick('cratesEnabled', isInit ? true : this.cratesEnabled) !== false;

      const rawAllowed = pick('allowedWeapons', isInit ? null : this.allowedWeapons);
      if (Array.isArray(rawAllowed) && rawAllowed.length > 0) {
        const valid = rawAllowed
          .map((id) => LEGACY_WEAPON_MAP[id] || id)
          .filter((id) => WEAPONS[id] && WEAPONS[id].category === 'primary');
        this.allowedWeapons = valid.length > 0 ? valid : null;
      } else {
        this.allowedWeapons = null;
      }

      const diffVal = pick('botDifficulty', pick('difficulty', isInit ? 'normal' : this.botDifficulty));
      this.botDifficulty = BOT_DIFFICULTIES[diffVal] ? diffVal : 'normal';

      this.bombsOnly = !!pick('bombsOnly', isInit ? false : this.bombsOnly);
      this.invisBots = !!pick('invisBots', isInit ? false : this.invisBots);
      this.lowGravAll = !!pick('lowGravAll', isInit ? false : this.lowGravAll);
      this.startDamage = Math.max(0, Math.min(280, Number(pick('startDamage', isInit ? 0 : this.startDamage)) || 0));
      this.fastCrates = !!pick('fastCrates', isInit ? false : this.fastCrates);
      this.bossWeather = pick('bossWeather', isInit ? null : null) || null;
      this.weather = pick('weather', isInit ? null : null) || this.bossWeather || null;
      this.bossLightning = !!pick('bossLightning', isInit ? false : false);

      if (this.mirrored) {
        this.platforms = this.map.platforms.map((p) => ({
          ...p,
          x: this.mapW - p.x - p.w
        }));
        this.spawns = this.map.spawns.map((s) => ({
          x: this.mapW - s.x,
          y: s.y
        }));
      } else {
        this.platforms = this.map.platforms.map((p) => ({ ...p }));
        this.spawns = this.map.spawns.map((s) => ({ ...s }));
      }
    }

    getAllowedPrimaryIds() {
      return this.allowedWeapons && this.allowedWeapons.length > 0 ? this.allowedWeapons : PRIMARY_IDS;
    }

    getMaxJumps(p) {
      let jumps = 2;
      if (p.perk === 'triple_jump') jumps += 1;
      if (this.lowGravAll || p.fx.lowgrav > 0) jumps += 1;
      return Math.min(jumps, 4);
    }

    getAmmoForWeapon(p, weaponId) {
      const w = WEAPONS[weaponId];
      if (!w) return 0;
      if (w.ammo === Infinity || w.category !== 'primary') return w.ammo || 0;
      return p.perk === 'extra_ammo' ? Math.ceil(w.ammo * 1.4) : w.ammo;
    }

    getStartBombs(p) {
      if (this.bombsOnly) return 99;
      return p.perk === 'extra_ammo' ? 4 : 3;
    }

    getSkillCooldown(p, w) {
      let cd = w?.skillCD || 5.5;
      if (p.perk === 'fast_skill') cd *= 0.7;
      if (p.isBoss) cd *= (p.skillCdMult || 0.65);
      return Math.max(1.2, Math.round(cd * 100) / 100);
    }

    isTeammate(a, b) {
      if (!a || !b || a.id === b.id) return false;
      return this.mode === 'tdm' && a.team > 0 && b.team > 0 && a.team === b.team;
    }

    isTeammateById(attackerId, target) {
      if (!attackerId || !target || attackerId === target.id) return false;
      if (this.mode !== 'tdm') return false;
      const attacker = this.players.find((pl) => pl.id === attackerId);
      return this.isTeammate(attacker, target);
    }

    assignStartingPrimary(p, forcedWeaponId = null) {
      if (this.bombsOnly) {
        p.primaryWeapon = null;
        p.primaryAmmo = 0;
        return;
      }
      if (forcedWeaponId) {
        const resolved = LEGACY_WEAPON_MAP[forcedWeaponId] || forcedWeaponId;
        if (WEAPONS[resolved]?.category === 'primary') {
          p.primaryWeapon = resolved;
          p.primaryAmmo = this.getAmmoForWeapon(p, resolved);
          return;
        }
      }
      if (p.isBoss) {
        const pool = BOSS_HEAVY_WEAPONS.filter((id) => WEAPONS[id]);
        const chosen = pool[Math.floor(Math.random() * pool.length)] || 'hv_dragon_winged';
        p.primaryWeapon = chosen;
        p.primaryAmmo = this.getAmmoForWeapon(p, chosen);
        return;
      }
      if (p.perk === 'random_weapon') {
        const pool = this.getAllowedPrimaryIds();
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        if (chosen) {
          p.primaryWeapon = chosen;
          p.primaryAmmo = this.getAmmoForWeapon(p, chosen);
          return;
        }
      }
      p.primaryWeapon = null;
      p.primaryAmmo = 0;
    }

    computeInvisAlpha(p) {
      if (p.fx.invis > 0) return 0.16;
      if (this.invisBots && p.isBot) {
        if (p.invisRevealTimer > 0) return 1.0;
        let alpha = 0.185 + Math.sin(this.time * 7.5 + (p.aiState?.phase || 0)) * 0.065;
        // Periodic sonar shimmer pulse every 2.6s (0.45s pulse up to 0.55)
        const cycle = (this.time + (p.aiState?.phase || 0) * 0.35) % 2.6;
        if (cycle < 0.45) {
          const pulse = 0.185 + Math.sin((cycle / 0.45) * Math.PI) * 0.365;
          if (pulse > alpha) alpha = pulse;
        }
        // High-speed movement shimmer
        if (Math.hypot(p.vx, p.vy) > 250 && alpha < 0.42) {
          alpha = 0.42;
        }
        return alpha;
      }
      return 1.0;
    }

    revealInvisBot(p, duration = 0.55) {
      if (this.invisBots && p && p.isBot) {
        p.invisRevealTimer = Math.max(p.invisRevealTimer || 0, duration);
      }
    }

    pushKillFeed(text) {
      this.killFeed.push({ text, time: this.time });
      if (this.killFeed.length > 5) {
        this.killFeed.splice(0, this.killFeed.length - 5);
      }
    }

    reset(roster, options = {}) {
      this.applyOptions(options, false);
      this.players = [];
      this.bullets = [];
      this.bombs = [];
      this.crates = [];
      this.beams = [];
      this.bossTelegraphs = [];
      this.bossLightningTimer = 3.6;
      this.weatherHazards = [];
      this.weatherTimer = 2.6;
      this.plasmaOrbTimer = 4.0;
      this.bossMeteorTimer = 2.6;
      this.windForce = 0;
      this.windTimer = 4.5;
      this.windGustTimer = 0;
      this.windDir = 1;
      this.bossIntermission = null;
      this.bossIntermissionCycle = 0;
      this.bossPhase = 1;
      this.paused = false;
      this.nextBulletId = 1;
      this.events = [];
      this.killFeed = [];
      this.crateTimer = this.fastCrates ? 2.0 : 6;
      this.powerups = [];
      this.powerTimer = 15;
      this.lifeSpawned = false;
      this.time = 0;
      this.winner = null;
      this.started = true;

      const stageObj = this.campaignStage != null
        ? CAMPAIGN_STAGES.find((s) => s.id === this.campaignStage)
        : null;

      roster.forEach((entry, idx) => {
        const baseSpawn = this.spawns[idx % this.spawns.length];
        const wrapLayer = Math.floor(idx / this.spawns.length);
        const spawnX = Math.max(100, Math.min(this.mapW - 100, baseSpawn.x + (wrapLayer > 0 ? (idx % 2 === 0 ? 48 : -48) * wrapLayer : 0)));
        const spawnY = Math.max(50, baseSpawn.y - wrapLayer * 28);
        const preset = CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length];
        const meleeId = resolveWeaponId(entry.meleeWeapon, 'melee', MELEE_IDS[idx % MELEE_IDS.length]);
        const pistolId = resolveWeaponId(entry.pistolWeapon, 'pistol', PISTOL_IDS[idx % PISTOL_IDS.length]);
        const perk = PERKS[entry.perk] ? entry.perk : 'none';
        const diff = entry.isBot
          ? (BOT_DIFFICULTIES[entry.difficulty] ? entry.difficulty : this.botDifficulty)
          : null;
        const aiLevel = entry.isBot
          ? Math.max(1, Math.min(10, Math.round(
              entry.aiLevel != null
                ? Number(entry.aiLevel)
                : (entry.isBoss ? 10 : (stageObj?.aiLevel || BOT_DIFFICULTIES[diff]?.defaultLevel || 5))
            )))
          : null;
        const team = Number(entry.team) > 0
          ? Number(entry.team)
          : (this.mode === 'tdm' ? (entry.isBot ? 2 : 1) : 0);

        // Randomize cool outfits on bots when not explicitly set
        const randHat = OUTFITS.hats[1 + Math.floor(Math.random() * (OUTFITS.hats.length - 1))].id;
        const randShirt = OUTFITS.shirts[1 + Math.floor(Math.random() * (OUTFITS.shirts.length - 1))].id;
        const randFace = OUTFITS.faces[Math.floor(Math.random() * OUTFITS.faces.length)].id;

        const hat = entry.hat !== undefined
          ? resolveOutfit(entry.hat, HAT_ID_SET, LEGACY_HAT_MAP, preset.hat)
          : (entry.isBot ? randHat : preset.hat);
        const shirt = entry.shirt !== undefined
          ? resolveOutfit(entry.shirt, SHIRT_ID_SET, null, 'none')
          : (entry.isBot ? randShirt : preset.shirt);
        const face = entry.face !== undefined
          ? resolveOutfit(entry.face, FACE_ID_SET, null, 'classic')
          : (entry.isBot ? randFace : preset.face);

        const initStocks = entry.stocks != null ? Math.max(1, Number(entry.stocks)) : this.stocks;
        const p = {
          id: entry.id,
          name: entry.name || `Player ${idx + 1}`,
          isBot: !!entry.isBot,
          isAlly: !!entry.isAlly,
          isBoss: !!entry.isBoss,
          vanished: false,
          bossPhase: 1,
          bossRage: false,
          kbResist: entry.kbResist != null ? Number(entry.kbResist) : (entry.isBoss ? 0.35 : 0),
          skillCdMult: entry.skillCdMult != null ? Number(entry.skillCdMult) : (entry.isBoss ? 0.65 : 1),
          difficulty: diff,
          aiLevel,
          perk,
          team,
          color: entry.color || preset.color,
          hat,
          hatColor: entry.hatColor || preset.hatColor,
          shirt,
          face,
          x: spawnX,
          y: spawnY,
          vx: 0,
          vy: 0,
          facing: idx % 2 === 0 ? 1 : -1,
          onGround: false,
          jumpsLeft: 2,
          dropTimer: 0,
          meleeWeapon: meleeId,
          pistolWeapon: pistolId,
          primaryWeapon: null,
          primaryAmmo: 0,
          activeSlot: 'gun',
          fireCooldown: 0,
          bombCooldown: 0,
          skillCooldown: 0,
          skillMaxCooldown: 5,
          meleeAnim: 0,
          recoilAnim: 0,
          slowTimer: 0,
          burnTimer: 0,
          burnTick: 0,
          burnBy: null,
          bombsLeft: 3,
          fx: { jetpack: 0, shield: 0, speed: 0, invis: 0, lowgrav: 0 },
          shieldHits: 0,
          jetting: false,
          invisRevealTimer: 0,
          invisAlpha: 1,
          damage: this.startDamage,
          stocks: initStocks,
          maxStocks: initStocks,
          alive: true,
          respawnTimer: 0,
          invulnTimer: 1.5,
          hitStreak: 0,
          hitStreakTimer: 0,
          lastHitBy: null,
          kills: 0,
          stats: createEmptyStats(),
          countedShotIds: new Set(),
          input: createEmptyInput(),
          prevJump: false,
          prevBomb: false,
          prevSkill: false,
          prevSwap: false,
          aiState: {
            jumpCD: 0,
            strafeDir: idx % 2 === 0 ? 1 : -1,
            strafeTimer: 0,
            decisionTimer: 0,
            dodgeCD: 0,
            dropCD: 0,
            phase: idx * 1.9 + Math.random() * 3
          }
        };

        p.jumpsLeft = this.getMaxJumps(p);
        p.bombsLeft = this.getStartBombs(p);
        this.assignStartingPrimary(p, entry.startPrimary || null);
        p.invisAlpha = this.computeInvisAlpha(p);
        this.players.push(p);
      });
    }

    getActiveWeaponId(p) {
      if (p.activeSlot === 'melee') return p.meleeWeapon;
      return p.primaryWeapon || p.pistolWeapon;
    }

    setInput(playerId, input) {
      const p = this.players.find((pl) => pl.id === playerId);
      if (!p || p.isBot) return;
      p.input.left = !!input.left;
      p.input.right = !!input.right;
      p.input.jump = !!input.jump;
      p.input.down = !!input.down;
      p.input.shoot = !!input.shoot;
      p.input.bomb = !!input.bomb;
      p.input.skill = !!input.skill;
      p.input.slot1 = !!input.slot1;
      p.input.slot2 = !!input.slot2;
      p.input.swap = !!input.swap;
    }

    pushEvent(evt) {
      this.events.push(evt);
    }

    consumeEvents() {
      const out = this.events;
      this.events = [];
      return out;
    }

    recordShotHit(attackerId, shotId) {
      if (!attackerId || !shotId) return;
      const attacker = this.players.find((pl) => pl.id === attackerId);
      if (!attacker) return;
      if (!attacker.countedShotIds.has(shotId)) {
        attacker.countedShotIds.add(shotId);
        attacker.stats.shotsHit += 1;
        if (attacker.countedShotIds.size > 64) {
          const first = attacker.countedShotIds.values().next().value;
          attacker.countedShotIds.delete(first);
        }
      }
    }

    eliminatePlayer(p, reason = 'ko') {
      if (!p.alive) return;
      p.alive = false;
      p.stocks = Math.max(0, p.stocks - 1);
      p.respawnTimer = 1.65;
      p.stats.deaths += 1;

      let killer = null;
      if (p.lastHitBy) {
        const candidate = this.players.find((pl) => pl.id === p.lastHitBy);
        if (candidate && candidate.id !== p.id) {
          killer = candidate;
          killer.kills += 1;
          killer.stats.kills += 1;
          killer.stats.points += reason === 'overload' ? 150 : 100;
        }
      }

      if (killer) {
        this.pushKillFeed(
          reason === 'overload'
            ? `OVERLOAD! ${killer.name} làm nổ tung ${p.name} (300%+)!`
            : `${killer.name} hạ gục ${p.name}`
        );
      } else {
        this.pushKillFeed(
          reason === 'overload'
            ? `OVERLOAD! ${p.name} nổ tung vì quá tải!`
            : `${p.name} rơi khỏi sàn đấu`
        );
      }

      this.pushEvent({
        type: reason === 'overload' ? 'overload_ko' : 'ko',
        playerId: p.id,
        killerId: killer ? killer.id : null,
        name: p.name,
        x: Math.max(40, Math.min(this.mapW - 40, p.x)),
        y: Math.max(40, Math.min(this.mapH - 40, p.y)),
        color: p.color
      });
    }

    checkWinner() {
      if (this.winner || this.players.length < 2) return;
      const remaining = this.players.filter((p) => p.stocks > 0);

      if (this.mode === 'tdm') {
        if (remaining.length === 0) {
          this.winner = { id: null, name: 'Hòa!', color: '#ffffff', team: 0 };
          this.pushEvent({ type: 'win', winner: this.winner });
          return;
        }
        const teamKeys = new Set(remaining.map((p) => (p.team > 0 ? `t_${p.team}` : `p_${p.id}`)));
        if (teamKeys.size <= 1) {
          const sorted = [...remaining].sort((a, b) => {
            if (b.stats.points !== a.stats.points) return b.stats.points - a.stats.points;
            return b.kills - a.kills;
          });
          const mvp = sorted[0];
          const winTeam = mvp.team > 0 ? mvp.team : 0;
          const teamMembers = this.players.filter((p) => winTeam > 0 && p.team === winTeam);
          if (this.campaignStage) {
            if (winTeam === 1) {
              const humans = this.players.filter((p) => !p.isBot && p.team === 1);
              this.winner = {
                id: humans.length === 1 ? humans[0].id : 'team_1',
                name: humans.length === 1 ? humans[0].name : 'ĐỘI CHIẾN BINH',
                color: '#22e5ff',
                team: 1,
                members: humans.map((h) => h.id)
              };
            } else {
              const boss = this.players.find((p) => p.isBoss && p.team === 2);
              this.winner = {
                id: boss ? boss.id : 'team_2',
                name: boss ? boss.name : 'ĐỘI QUÂN ĐỊCH',
                color: '#ff595e',
                team: 2,
                members: teamMembers.map((m) => m.id)
              };
            }
            this.pushEvent({ type: 'win', winner: this.winner });
            return;
          }
          const displayName = winTeam > 0 && teamMembers.length > 1
            ? `Đội ${winTeam}`
            : mvp.name;
          const teamColor = winTeam === 1 ? '#38bdf8' : winTeam === 2 ? '#ff595e' : mvp.color;
          this.winner = {
            id: mvp.id,
            name: displayName,
            color: teamColor,
            team: winTeam,
            members: teamMembers.map((m) => m.id)
          };
          this.pushEvent({ type: 'win', winner: this.winner });
        }
        return;
      }

      if (remaining.length <= 1) {
        this.winner = remaining[0]
          ? {
              id: remaining[0].id,
              name: remaining[0].name,
              color: remaining[0].color,
              team: remaining[0].team
            }
          : { id: null, name: 'Hòa!', color: '#ffffff', team: 0 };
        this.pushEvent({ type: 'win', winner: this.winner });
      }
    }

    snapToPlatformSurface(x, nearY) {
      const cx = Math.max(110, Math.min(this.mapW - 110, x));
      let bestY = null;
      let bestDiff = Infinity;
      for (const plat of this.platforms) {
        if (cx >= plat.x + 12 && cx <= plat.x + plat.w - 12) {
          const diff = plat.y >= nearY - 25 ? (plat.y - nearY) : Math.abs(plat.y - nearY) + 180;
          if (diff < bestDiff) {
            bestDiff = diff;
            bestY = plat.y;
          }
        }
      }
      if (bestY != null) return { x: cx, y: bestY };
      const fallback = this.findSafePlatformCenter(cx, nearY);
      return { x: fallback.x, y: fallback.y };
    }

    updateBossLightning(dt) {
      for (let i = this.bossTelegraphs.length - 1; i >= 0; i--) {
        const tg = this.bossTelegraphs[i];
        tg.timer -= dt;
        if (tg.timer <= 0) {
          this.pushEvent({ type: 'boss_lightning', x: tg.x, y: tg.y });
          for (const p of this.players) {
            if (!p.alive || p.isBoss || p.invulnTimer > 0) continue;
            const dx = p.x - tg.x;
            const dy = p.y - tg.y;
            const dist = Math.hypot(dx, dy);
            const inColumn = Math.abs(dx) <= 78 && p.y <= tg.y + 40 && p.y >= tg.y - 160;
            if (dist <= 95 || inColumn) {
              const dir = Math.sign(dx) || (Math.random() < 0.5 ? 1 : -1);
              this.applyHit(
                p,
                tg.ownerId,
                dir * 460,
                -350,
                24,
                p.x,
                p.y,
                { vfx: 'lightning', color: '#9bf6ff' }
              );
            }
          }
          this.bossTelegraphs.splice(i, 1);
        }
      }

      if (!this.bossLightning || this.winner) return;
      const boss = this.players.find((p) => p.isBoss && p.alive);
      if (!boss) return;

      this.bossLightningTimer -= dt;
      if (this.bossLightningTimer <= 0) {
        const isPhase2 = !!(boss.bossRage || this.bossPhase >= 2);
        this.bossLightningTimer = isPhase2 ? (2.8 + Math.random() * 1.2) : (4.5 + Math.random() * 1.7);
        const targets = this.players.filter((p) => p.alive && !p.isBoss);
        if (targets.length === 0) return;

        const strikeCount = isPhase2 ? (Math.random() < 0.45 ? 3 : 4) : (Math.random() < 0.55 ? 2 : 3);
        const telegraphDur = isPhase2 ? 0.95 : 1.1;
        const usedXs = [];
        for (let s = 0; s < strikeCount; s++) {
          const t = targets[s % targets.length];
          let targetX;
          if (s === 0) {
            targetX = t.x + Math.max(-110, Math.min(110, t.vx * 0.4));
          } else {
            const sign = s % 2 === 1 ? 1 : -1;
            targetX = t.x + sign * (135 + Math.random() * 120);
          }
          const snapped = this.snapToPlatformSurface(targetX, t.y + PLAYER_H / 2);
          if (usedXs.some((ux) => Math.abs(ux - snapped.x) < 75)) {
            const altPlat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
            snapped.x = altPlat.x + 25 + Math.random() * Math.max(10, altPlat.w - 50);
            snapped.y = altPlat.y;
          }
          usedXs.push(snapped.x);
          this.bossTelegraphs.push({
            id: this.nextEntityId++,
            ownerId: boss.id,
            x: snapped.x,
            y: snapped.y,
            timer: telegraphDur,
            maxTimer: telegraphDur
          });
        }
      }
    }

    setPaused(val) {
      this.paused = !!val;
    }

    isPaused() {
      return !!this.paused;
    }

    pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    startBossIntermission(boss, forcedPattern = null) {
      if (!boss || !boss.isBoss || this.winner) return;
      if (this.bossIntermission && this.bossIntermission.active) return;

      const patterns = [
        { id: 'lightning_sweep', name: 'BÃO SÉT QUÉT SÂN' },
        { id: 'laser_grid', name: 'LƯỚI LASER HỦY DIỆT' },
        { id: 'meteor_storm', name: 'MƯA THIÊN THẠCH KHẢI HUYỀN' }
      ];
      let chosen;
      if (forcedPattern) {
        chosen = patterns.find((pt) => pt.id === forcedPattern) || patterns[2];
      } else {
        chosen = patterns[this.bossIntermissionCycle % patterns.length];
        this.bossIntermissionCycle += 1;
      }

      boss.vanished = true;
      boss.alive = true;
      boss.vx = 0;
      boss.vy = 0;
      boss.x = this.mapW / 2;
      boss.y = -260;
      boss.invulnTimer = 8.5;

      this.bossIntermission = {
        active: true,
        pattern: chosen.id,
        patternName: chosen.name,
        timer: 8.0,
        duration: 8.0,
        subTimer: 0.2,
        waveIdx: 0,
        playerHitMap: Object.create(null)
      };

      this.pushEvent({
        type: 'boss_intermission_start',
        pattern: chosen.id,
        patternName: chosen.name,
        duration: 8.0
      });
    }

    updateBossIntermission(dt) {
      const inter = this.bossIntermission;
      if (!inter || !inter.active) return;
      const boss = this.players.find((p) => p.isBoss);
      if (!boss || this.winner) {
        inter.active = false;
        if (boss) boss.vanished = false;
        return;
      }

      boss.vanished = true;
      boss.vx = 0;
      boss.vy = 0;
      boss.x = this.mapW / 2;
      boss.y = -260;

      inter.timer -= dt;
      inter.subTimer -= dt;

      if (inter.timer > 0.8 && inter.subTimer <= 0) {
        if (inter.pattern === 'lightning_sweep') {
          inter.subTimer = 1.55;
          const count = 4 + (inter.waveIdx % 2);
          const leftToRight = inter.waveIdx % 2 === 0;
          const safeGapIdx = 1 + Math.floor(Math.random() * Math.max(1, count - 1));
          const span = this.mapW - 300;
          const step = span / (count + 1);
          for (let k = 0; k <= count; k++) {
            if (k === safeGapIdx) continue;
            const rawX = 150 + step * (k + 0.5);
            const lx = leftToRight ? rawX : (this.mapW - rawX);
            const delay = k * 0.08;
            this.weatherHazards.push({
              id: this.nextEntityId++,
              type: 'sweep_lightning',
              ownerId: boss.id,
              x: lx,
              y: 0,
              targetX: lx,
              targetY: this.mapH,
              x1: lx, y1: 0, x2: lx, y2: this.mapH,
              width: 62,
              vx: 0, vy: 0,
              radius: 34,
              telegraph: 0.95 + delay,
              maxTelegraph: 0.95 + delay,
              active: false,
              activeTimer: 0.28,
              exploded: false,
              hitIds: []
            });
          }
          inter.waveIdx += 1;
        } else if (inter.pattern === 'laser_grid') {
          inter.subTimer = 1.65;
          const targets = this.players.filter((p) => p.alive && !p.isBoss && !p.vanished);
          const refY = targets.length > 0 ? targets[0].y : (this.mapH * 0.55);
          const horizY = Math.max(160, Math.min(this.mapH - 180, refY));
          this.weatherHazards.push({
            id: this.nextEntityId++,
            type: 'boss_laser',
            ownerId: boss.id,
            x: 0, y: horizY, targetX: this.mapW, targetY: horizY,
            x1: 0, y1: horizY, x2: this.mapW, y2: horizY,
            width: 26, vx: 0, vy: 0, radius: 26,
            telegraph: 0.95, maxTelegraph: 0.95,
            active: false, activeTimer: 0.28, exploded: false, hitIds: []
          });
          const diagFlip = inter.waveIdx % 2 === 0;
          const dx1 = diagFlip ? 60 : this.mapW - 60;
          const dy1 = 80;
          const dx2 = diagFlip ? this.mapW - 60 : 60;
          const dy2 = this.mapH - 100;
          this.weatherHazards.push({
            id: this.nextEntityId++,
            type: 'boss_laser',
            ownerId: boss.id,
            x: dx1, y: dy1, targetX: dx2, targetY: dy2,
            x1: dx1, y1: dy1, x2: dx2, y2: dy2,
            width: 26, vx: 0, vy: 0, radius: 26,
            telegraph: 0.95, maxTelegraph: 0.95,
            active: false, activeTimer: 0.28, exploded: false, hitIds: []
          });
          const orbCount = 1 + (inter.waveIdx % 2);
          for (let o = 0; o < orbCount; o++) {
            const ox = 260 + Math.random() * (this.mapW - 520);
            const oy = 220 + Math.random() * 340;
            this.weatherHazards.push({
              id: this.nextEntityId++,
              type: 'plasma_orb',
              ownerId: boss.id,
              startX: ox, startY: oy, x: ox, y: oy, targetX: ox, targetY: oy,
              vx: 0, vy: 0, radius: 90,
              telegraph: 1.4, maxTelegraph: 1.4,
              active: false, activeTimer: 0, exploded: false
            });
          }
          inter.waveIdx += 1;
        } else {
          inter.subTimer = 0.62;
          const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
          const targetX = plat.x + 25 + Math.random() * Math.max(10, plat.w - 50);
          const targetY = plat.y;
          const startX = targetX + (Math.random() - 0.5) * 200;
          const startY = -120;
          this.weatherHazards.push({
            id: this.nextEntityId++,
            type: 'boss_meteor',
            ownerId: boss.id,
            startX, startY, x: startX, y: startY, targetX, targetY,
            vx: (targetX - startX) / 0.95, vy: (targetY - startY) / 0.95,
            radius: 88, telegraph: 0.95, maxTelegraph: 0.95,
            active: false, activeTimer: 0, exploded: false
          });
          this.windDir = inter.waveIdx % 2 === 0 ? 1 : -1;
          this.windGustTimer = 1.8;
          inter.waveIdx += 1;
        }
      }

      if (inter.timer <= 0) {
        inter.active = false;
        boss.vanished = false;
        const center = this.snapToPlatformSurface(this.mapW / 2, this.mapH * 0.72);
        boss.x = center.x;
        boss.y = center.y - PLAYER_H / 2;
        boss.vx = 0;
        boss.vy = 0;
        boss.invulnTimer = 0.8;

        this.pushEvent({ type: 'boss_slam', x: boss.x, y: boss.y });
        this.pushEvent({ type: 'boss_intermission_end', pattern: inter.pattern });

        for (const p of this.players) {
          if (!p.alive || p.isBoss || p.vanished || p.invulnTimer > 0) continue;
          const dx = p.x - boss.x;
          const dy = p.y - boss.y;
          if (Math.hypot(dx, dy) < 140) {
            const dir = Math.sign(dx) || 1;
            p.vx += dir * 320;
            p.vy = Math.min(p.vy, -240);
            p.onGround = false;
          }
        }

        for (const p of this.players) {
          if (!p.alive || p.isBot) continue;
          if (!inter.playerHitMap[p.id]) {
            p.damage = Math.max(0, p.damage - 35);
            this.pushEvent({
              type: 'perfect_dodge',
              playerId: p.id,
              name: p.name,
              healed: 35
            });
          }
        }
      }
    }

    updateWeatherHazards(dt) {
      for (let i = this.weatherHazards.length - 1; i >= 0; i--) {
        const hz = this.weatherHazards[i];
        if (hz.type === 'sweep_lightning' || hz.type === 'boss_laser') {
          if (!hz.active) {
            hz.telegraph -= dt;
            if (hz.telegraph <= 0) {
              hz.telegraph = 0;
              hz.active = true;
              if (hz.type === 'sweep_lightning') {
                this.pushEvent({ type: 'lightning_strike', x: hz.x, y: this.mapH * 0.5 });
              }
            }
          }
          if (hz.active) {
            hz.activeTimer -= dt;
            for (const p of this.players) {
              if (!p.alive || p.isBoss || p.vanished || p.invulnTimer > 0) continue;
              if (hz.hitIds && hz.hitIds.includes(p.id)) continue;
              let hit = false;
              if (hz.type === 'sweep_lightning') {
                hit = Math.abs(p.x - hz.x) < (hz.width || 62) * 0.55;
              } else {
                const d = this.pointToSegmentDist(p.x, p.y, hz.x1, hz.y1, hz.x2, hz.y2);
                hit = d < (hz.width || 26) * 0.6 + 18;
              }
              if (hit) {
                if (hz.hitIds) hz.hitIds.push(p.id);
                const dir = Math.sign(p.x - (hz.x || this.mapW / 2)) || (Math.random() < 0.5 ? 1 : -1);
                this.applyHit(
                  p,
                  hz.ownerId || null,
                  dir * 420,
                  -330,
                  hz.type === 'sweep_lightning' ? 18 : 20,
                  p.x,
                  p.y,
                  { vfx: 'lightning', color: '#ff2a4b' }
                );
              }
            }
            if (hz.activeTimer <= 0) {
              hz.exploded = true;
              this.weatherHazards.splice(i, 1);
            }
          }
          continue;
        }

        hz.telegraph -= dt;
        if (hz.type === 'meteor' || hz.type === 'boss_meteor') {
          const progress = Math.max(0, Math.min(1, 1 - hz.telegraph / hz.maxTelegraph));
          hz.x = hz.startX + (hz.targetX - hz.startX) * progress;
          hz.y = hz.startY + (hz.targetY - hz.startY) * progress;
        }
        if (hz.telegraph <= 0) {
          hz.exploded = true;
          if (hz.type === 'meteor' || hz.type === 'boss_meteor') {
            this.pushEvent({
              type: 'meteor_impact',
              x: hz.targetX,
              y: hz.targetY,
              radius: hz.radius,
              isBoss: hz.type === 'boss_meteor'
            });
            for (const p of this.players) {
              if (!p.alive || p.invulnTimer > 0) continue;
              if (hz.type === 'boss_meteor' && p.isBoss) continue;
              const dx = p.x - hz.targetX;
              const dy = p.y - hz.targetY;
              const dist = Math.hypot(dx, dy);
              if (dist <= hz.radius) {
                const factor = 1 - (dist / hz.radius) * 0.45;
                const dir = Math.sign(dx) || (Math.random() < 0.5 ? 1 : -1);
                this.applyHit(
                  p,
                  hz.ownerId || null,
                  dir * 440 * factor,
                  -340 * factor,
                  22 * factor,
                  p.x,
                  p.y,
                  { vfx: 'magma', color: hz.type === 'boss_meteor' ? '#ff1e42' : '#ff5400', burn: 1.5 }
                );
              }
            }
          } else if (hz.type === 'plasma_orb') {
            this.pushEvent({
              type: 'plasma_orb_detonate',
              x: hz.x,
              y: hz.y,
              radius: hz.radius
            });
            this.pushEvent({
              type: 'explosion',
              x: hz.x,
              y: hz.y,
              radius: hz.radius,
              vfx: 'plasma',
              color: '#ff2a4b'
            });
            for (const p of this.players) {
              if (!p.alive || p.isBoss || p.invulnTimer > 0) continue;
              const dx = p.x - hz.x;
              const dy = p.y - hz.y;
              const dist = Math.hypot(dx, dy);
              if (dist <= hz.radius) {
                const factor = 1 - (dist / hz.radius) * 0.45;
                const ang = Math.atan2(dy - 15, dx);
                this.applyHit(
                  p,
                  hz.ownerId || null,
                  Math.cos(ang) * 460 * factor,
                  Math.sin(ang) * 380 * factor - 120,
                  20 * factor,
                  p.x,
                  p.y,
                  { vfx: 'plasma', color: '#ff2a4b' }
                );
              }
            }
          }
          this.weatherHazards.splice(i, 1);
        }
      }

      if (this.winner) {
        this.windForce = 0;
        return;
      }

      // 2. Stage 8: Volcano Eruption falling magma meteors
      if (this.weather === 'volcano_eruption') {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0 && this.weatherHazards.length < 3) {
          this.weatherTimer = 2.6 + Math.random() * 1.4;
          const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
          const targetX = plat.x + 25 + Math.random() * Math.max(10, plat.w - 50);
          const targetY = plat.y;
          const startX = targetX + (Math.random() - 0.5) * 180;
          const startY = -120;
          this.weatherHazards.push({
            id: this.nextEntityId++,
            type: 'meteor',
            ownerId: null,
            startX,
            startY,
            x: startX,
            y: startY,
            targetX,
            targetY,
            vx: (targetX - startX) / 1.1,
            vy: (targetY - startY) / 1.1,
            radius: 85,
            telegraph: 1.1,
            maxTelegraph: 1.1,
            exploded: false
          });
        }
      }

      // 3. Stage 10: Boss Apocalypse (Howling Wind Gusts + Overload Plasma Orbs + Phase 2 Sky-Fire Meteors)
      if (this.weather === 'boss_apocalypse') {
        const boss = this.players.find((p) => p.isBoss && p.alive);
        const ownerId = boss ? boss.id : null;

        // (a) Periodic Howling Wind Gusts
        if (this.windGustTimer > 0) {
          this.windGustTimer -= dt;
          const gustPeak = this.bossPhase >= 2 ? 210 : 165;
          const gustPhase = Math.sin(Math.max(0, Math.min(1, this.windGustTimer / 2.6)) * Math.PI);
          this.windForce = this.windDir * gustPeak * gustPhase;
        } else {
          this.windForce *= Math.pow(0.08, dt);
          if (Math.abs(this.windForce) < 2) this.windForce = 0;
          this.windTimer -= dt;
          if (this.windTimer <= 0) {
            this.windTimer = this.bossPhase >= 2 ? (4.4 + Math.random() * 1.4) : (5.6 + Math.random() * 1.6);
            this.windGustTimer = 2.6;
            this.windDir = Math.random() < 0.5 ? -1 : 1;
          }
        }

        if (Math.abs(this.windForce) > 5) {
          for (const p of this.players) {
            if (!p.alive || p.isBoss) continue;
            p.vx += this.windForce * (p.onGround ? 0.55 : 0.85) * dt;
          }
        }

        // (b) Floating crackling Overload Plasma Orbs
        this.plasmaOrbTimer -= dt;
        if (this.plasmaOrbTimer <= 0 && boss && this.weatherHazards.length < 4) {
          this.plasmaOrbTimer = this.bossPhase >= 2 ? (3.4 + Math.random() * 1.2) : (4.6 + Math.random() * 1.5);
          const targets = this.players.filter((p) => p.alive && !p.isBoss);
          const t = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : null;
          const ox = t ? Math.max(140, Math.min(this.mapW - 140, t.x + (Math.random() - 0.5) * 160)) : (250 + Math.random() * (this.mapW - 500));
          const oy = t ? Math.max(140, Math.min(this.mapH - 180, t.y - 35)) : (220 + Math.random() * 340);
          this.weatherHazards.push({
            id: this.nextEntityId++,
            type: 'plasma_orb',
            ownerId,
            startX: ox,
            startY: oy,
            x: ox,
            y: oy,
            targetX: ox,
            targetY: oy,
            vx: 0,
            vy: 0,
            radius: 95,
            telegraph: 1.4,
            maxTelegraph: 1.4,
            exploded: false
          });
        }

        // (d) Phase 2 Sky-Fire Meteors
        if (this.bossPhase >= 2 && boss) {
          this.bossMeteorTimer -= dt;
          if (this.bossMeteorTimer <= 0 && this.weatherHazards.length < 5) {
            this.bossMeteorTimer = 2.4 + Math.random() * 1.1;
            const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
            const targetX = plat.x + 25 + Math.random() * Math.max(10, plat.w - 50);
            const targetY = plat.y;
            const startX = targetX + (Math.random() - 0.5) * 180;
            const startY = -120;
            this.weatherHazards.push({
              id: this.nextEntityId++,
              type: 'boss_meteor',
              ownerId,
              startX,
              startY,
              x: startX,
              y: startY,
              targetX,
              targetY,
              vx: (targetX - startX) / 1.0,
              vy: (targetY - startY) / 1.0,
              radius: 90,
              telegraph: 1.0,
              maxTelegraph: 1.0,
              exploded: false
            });
          }
        }
      } else {
        this.windForce = 0;
      }
    }

    step(dt) {
      if (!this.started || this.paused) return;
      const clampedDt = Math.min(dt, 0.05);
      this.time += clampedDt;

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= clampedDt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }

      for (const p of this.players) {
        if (p.isBot && p.alive && !p.vanished && !this.winner) {
          this.updateBot(p, clampedDt);
        }
      }

      for (const p of this.players) {
        if (p.vanished) continue;
        this.updatePlayer(p, clampedDt);
      }

      this.updateBullets(clampedDt);
      this.updateBombs(clampedDt);
      this.updateCrates(clampedDt);
      this.updatePowerups(clampedDt);
      this.updateBossIntermission(clampedDt);
      this.updateBossLightning(clampedDt);
      this.updateWeatherHazards(clampedDt);
      this.checkWinner();
    }

    updatePlayer(p, dt) {
      if (p.hitStreakTimer > 0) {
        p.hitStreakTimer -= dt;
        if (p.hitStreakTimer <= 0) p.hitStreak = 0;
      }

      if (!p.alive) {
        if (p.stocks > 0) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            const spawn = this.spawns[Math.floor(Math.random() * this.spawns.length)];
            p.x = spawn.x;
            p.y = Math.max(45, spawn.y - 90);
            p.vx = 0;
            p.vy = 0;
            p.damage = this.startDamage;
            p.activeSlot = 'gun';
            p.bombsLeft = this.getStartBombs(p);
            p.slowTimer = 0;
            p.burnTimer = 0;
            p.burnBy = null;
            p.fx = { jetpack: 0, shield: 0, speed: 0, invis: 0, lowgrav: 0 };
            p.shieldHits = 0;
            p.jumpsLeft = this.getMaxJumps(p);
            p.invisRevealTimer = 0.8;
            this.assignStartingPrimary(p, null);
            p.invisAlpha = this.computeInvisAlpha(p);
            p.alive = true;
            p.invulnTimer = 2.0;
            p.lastHitBy = null;
            this.pushEvent({ type: 'respawn', playerId: p.id, x: p.x, y: p.y, color: p.color });
            if (p.isBoss && this.weather === 'boss_apocalypse' && !this.winner) {
              const enteringPhase2 = !p.bossRage && p.stocks <= Math.ceil((p.maxStocks || 3) * 0.5);
              if (enteringPhase2) {
                p.bossRage = true;
                p.bossPhase = 2;
                this.bossPhase = 2;
                this.pushEvent({ type: 'boss_phase2', x: p.x, y: p.y, playerId: p.id });
                this.pushKillFeed('OVERLORD KAEL BƯỚC VÀO PHASE 2: CUỒNG NỘ THIÊN LÔI!');
                this.startBossIntermission(p, 'meteor_storm');
              } else {
                this.startBossIntermission(p, null);
              }
            }
          }
        }
        return;
      }

      if (p.invulnTimer > 0) p.invulnTimer -= dt;
      if (p.invisRevealTimer > 0) p.invisRevealTimer = Math.max(0, p.invisRevealTimer - dt);

      // Boss Phase 2 Rage trigger (fires ONCE when Boss drops to <= half stocks or 1 stock @ >= 100%)
      if (p.isBoss && !p.bossRage && (p.stocks <= Math.ceil((p.maxStocks || 3) * 0.5) || (p.stocks === 1 && p.damage >= 100))) {
        p.bossRage = true;
        p.bossPhase = 2;
        this.bossPhase = 2;
        this.bossLightningTimer = Math.min(this.bossLightningTimer, 0.8);
        this.pushEvent({ type: 'boss_phase2', x: p.x, y: p.y, playerId: p.id });
        this.pushKillFeed('OVERLORD KAEL BƯỚC VÀO PHASE 2: CUỒNG NỘ THIÊN LÔI!');
        if (this.weather === 'boss_apocalypse') {
          this.startBossIntermission(p, 'meteor_storm');
        }
      }

      const bossFireMult = p.bossRage ? 1.15 : 1.0;
      if (p.fireCooldown > 0) p.fireCooldown -= dt * (p.fx.speed > 0 ? 1.55 : 1) * bossFireMult;
      for (const k of ['shield', 'speed', 'invis', 'lowgrav']) {
        if (p.fx[k] > 0) p.fx[k] = Math.max(0, p.fx[k] - dt);
      }
      if (p.fx.jetpack > 0 && !p.jetting) p.fx.jetpack = Math.max(0, p.fx.jetpack - dt * 0.12);
      if (p.fx.shield <= 0) p.shieldHits = 0;
      if (p.bombCooldown > 0) p.bombCooldown -= dt;
      if (p.skillCooldown > 0) p.skillCooldown = Math.max(0, p.skillCooldown - dt);
      if (p.dropTimer > 0) p.dropTimer -= dt;
      if (p.meleeAnim > 0) p.meleeAnim = Math.max(0, p.meleeAnim - dt);
      if (p.recoilAnim > 0) p.recoilAnim = Math.max(0, p.recoilAnim - dt);
      if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);

      if (p.burnTimer > 0) {
        p.burnTimer = Math.max(0, p.burnTimer - dt);
        p.burnTick -= dt;
        if (p.burnTick <= 0) {
          p.burnTick = 0.4;
          p.damage += 2;
          if (p.burnBy && p.burnBy !== p.id) {
            const burner = this.players.find((pl) => pl.id === p.burnBy);
            if (burner) {
              burner.stats.damageDealt += 2;
              burner.stats.points += 4;
            }
          }
          this.pushEvent({ type: 'burn_tick', x: p.x, y: p.y - 8 });
          if (p.damage >= 300) {
            this.eliminatePlayer(p, 'overload');
            return;
          }
        }
      }

      const inp = p.input;

      if (inp.slot1) p.activeSlot = 'melee';
      if (inp.slot2) p.activeSlot = 'gun';
      const swapPressed = inp.swap && !p.prevSwap;
      p.prevSwap = inp.swap;
      if (swapPressed) {
        p.activeSlot = p.activeSlot === 'melee' ? 'gun' : 'melee';
      }

      const speedMult =
        (p.slowTimer > 0 ? 0.62 : 1.0) *
        (p.fx.speed > 0 ? 1.38 : 1.0) *
        (p.perk === 'speed_demon' ? 1.18 : 1.0) *
        (p.bossRage ? 1.15 : 1.0);
      const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      const accel = (p.onGround ? MOVE_ACCEL : AIR_ACCEL) * speedMult;
      const maxSpd = MAX_SPEED * speedMult;

      if (moveDir !== 0) {
        p.facing = moveDir;
        const reversingOnGround = p.onGround && p.vx !== 0 && Math.sign(p.vx) === -moveDir;
        const effAccel = reversingOnGround ? accel * 1.9 : accel;
        const alreadyFastSameDir = Math.sign(p.vx) === moveDir && Math.abs(p.vx) > maxSpd;
        if (alreadyFastSameDir) {
          const dampRate = p.onGround ? GROUND_FRICTION * 0.85 : accel * 0.75;
          p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx) - maxSpd, dampRate * dt);
        } else {
          p.vx += moveDir * effAccel * dt;
          if (Math.sign(p.vx) === moveDir && Math.abs(p.vx) > maxSpd) {
            p.vx = moveDir * maxSpd;
          }
        }
      } else {
        const friction = p.onGround ? GROUND_FRICTION : AIR_FRICTION;
        if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction * dt;
      }

      if (inp.down && p.onGround) {
        p.dropTimer = 0.22;
        p.onGround = false;
        p.y += 4;
      }

      const maxJumps = this.getMaxJumps(p);
      const jumpPressed = inp.jump && !p.prevJump;
      p.prevJump = inp.jump;
      if (jumpPressed && p.jumpsLeft > 0) {
        const isFirst = p.onGround || p.jumpsLeft >= maxJumps;
        p.vy = isFirst ? JUMP_VY : DOUBLE_JUMP_VY;
        p.onGround = false;
        p.jumpsLeft -= 1;
        this.pushEvent({ type: 'jump', x: p.x, y: p.y + PLAYER_H / 2, double: !isFirst });
      }

      p.jetting = false;
      if (p.fx.jetpack > 0 && inp.jump && !p.onGround && !jumpPressed) {
        p.jetting = true;
        p.fx.jetpack = Math.max(0, p.fx.jetpack - dt);
        p.vy = Math.max(p.vy - 3200 * dt, -400);
        if (Math.random() < 0.7) this.pushEvent({ type: 'jet', x: p.x - p.facing * 6, y: p.y + PLAYER_H / 2 });
      }

      const gravMult = (this.lowGravAll || p.fx.lowgrav > 0) ? 0.55 : 1.0;
      p.vy += GRAVITY * gravMult * dt;
      if (p.vy > 1100) p.vy = 1100;

      const wasOnGround = p.onGround;
      const prevVy = p.vy;
      const prevBottom = p.y + PLAYER_H / 2;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.onGround = false;
      const newBottom = p.y + PLAYER_H / 2;
      const halfW = PLAYER_W / 2 - 4;
      if (p.vy >= 0) {
        for (const plat of this.platforms) {
          if (plat.pass && p.dropTimer > 0) continue;
          const withinX = p.x + halfW > plat.x && p.x - halfW < plat.x + plat.w;
          if (withinX && prevBottom <= plat.y + 10 && newBottom >= plat.y) {
            p.y = plat.y - PLAYER_H / 2;
            p.vy = 0;
            p.onGround = true;
            p.jumpsLeft = this.getMaxJumps(p);
            break;
          }
        }
      }

      if (!wasOnGround && p.onGround && prevVy > 160) {
        this.pushEvent({
          type: 'land',
          x: p.x,
          y: p.y + PLAYER_H / 2,
          vy: Math.round(prevVy)
        });
      }

      const bombPressed = inp.bomb && !p.prevBomb;
      p.prevBomb = inp.bomb;
      const skillPressed = inp.skill && !p.prevSkill;
      p.prevSkill = inp.skill;

      if (this.bombsOnly) {
        p.bombsLeft = 99;
        if ((bombPressed || inp.shoot) && p.bombCooldown <= 0 && !this.winner) {
          this.throwBomb(p);
        }
      } else {
        if (inp.shoot && p.fireCooldown <= 0 && !this.winner) {
          if (p.activeSlot === 'melee') this.performMeleeAttack(p);
          else this.fireWeapon(p);
        }

        if (skillPressed && p.skillCooldown <= 0 && !this.winner) {
          this.useWeaponSkill(p);
        }

        if (bombPressed && p.bombCooldown <= 0 && p.bombsLeft > 0 && !this.winner) {
          this.throwBomb(p);
        }
      }

      p.invisAlpha = this.computeInvisAlpha(p);

      if (p.x < -160 || p.x > this.mapW + 160 || p.y > this.mapH + 140 || p.y < -300) {
        this.eliminatePlayer(p, 'ko');
      }
    }

    performMeleeAttack(p, overrideWeapon = null) {
      const w = overrideWeapon || WEAPONS[p.meleeWeapon] || WEAPONS.mel_dragon_fang;
      p.fireCooldown = w.fireRate;
      p.meleeAnim = w.id === 'sp_magma_chainsaw' ? 0.14 : 0.22;
      p.stats.shotsFired += 1;
      const shotId = this.nextShotId++;
      this.revealInvisBot(p, 0.55);

      const hitX = p.x + p.facing * ((w.range || 70) * 0.58);
      const hitY = p.y;
      this.pushEvent({
        type: 'slash',
        weaponId: w.id,
        vfx: w.vfx,
        x: hitX,
        y: hitY,
        facing: p.facing,
        range: w.range || 70,
        color: w.color,
        glow: w.glow
      });

      for (const other of this.players) {
        if (!other.alive || other.id === p.id || other.invulnTimer > 0) continue;
        if (this.isTeammate(p, other)) continue;
        const bossPad = other.isBoss ? 16 : 0;
        const dx = other.x - p.x;
        const dy = other.y - p.y;
        const inFront = dx * p.facing >= -14 && Math.abs(dx) <= (w.range || 70) + 16 + bossPad;
        if (inFront && Math.abs(dy) <= 48 + bossPad) {
          this.recordShotHit(p.id, shotId);
          const upKb = w.id === 'sp_magma_chainsaw' ? -95 : -210;
          this.applyHit(other, p.id, p.facing * w.knockback, upKb, w.damage, other.x, other.y, w);
        }
      }
    }

    fireWeapon(p) {
      const weaponId = this.getActiveWeaponId(p);
      const w = WEAPONS[weaponId] || WEAPONS.pis_dragon_head;

      // Special Crate Melee Weapons (sp_magma_chainsaw & sp_dragon_axe)
      if (w.isCrateMelee) {
        this.performMeleeAttack(p, w);
        if (p.primaryWeapon) {
          p.primaryAmmo -= 1;
          if (p.primaryAmmo <= 0) {
            p.primaryWeapon = null;
            p.primaryAmmo = 0;
            this.pushEvent({ type: 'ammo_empty', x: p.x, y: p.y - 28 });
          }
        }
        return;
      }

      p.fireCooldown = w.fireRate;
      p.recoilAnim = 0.14;
      p.stats.shotsFired += 1;
      const shotId = this.nextShotId++;
      this.revealInvisBot(p, 0.55);

      const muzzleX = p.x + p.facing * 28;
      const muzzleY = p.y - 2;

      for (let i = 0; i < (w.pellets || 1); i++) {
        const angle = (Math.random() - 0.5) * (w.spread || 0.02);
        const vx = Math.cos(angle) * w.speed * p.facing;
        const vy = Math.sin(angle) * w.speed + (w.arc ? -170 : 0);
        this.bullets.push({
          id: this.nextBulletId++,
          shotId,
          ownerId: p.id,
          weaponId: w.id,
          vfx: w.vfx,
          x: muzzleX,
          y: muzzleY,
          vx,
          vy,
          gravity: w.arc ? 760 : 0,
          knockback: w.knockback,
          damage: w.damage,
          color: w.color,
          glow: w.glow,
          size: w.bulletSize,
          explosive: !!w.explosive,
          blastRadius: w.blastRadius || 0,
          bounce: !!w.bounce,
          bouncesLeft: w.bounce ? 2 : 0,
          harpoon: !!w.harpoon,
          slow: w.slow || 0,
          burn: w.burn || 0,
          pierce: false,
          shatter: false,
          pullVoid: false,
          boomerang: false,
          chain: w.chain || 0,
          freeze: !!w.freeze,
          life: w.arc ? 2.5 : (w.id === 'ex_dragon_flamer' || w.id === 'ex_frost_freezer' ? 0.55 : 2.3)
        });
      }

      p.vx -= p.facing * (w.recoil || 40);

      this.pushEvent({
        type: 'shoot',
        weaponId: w.id,
        vfx: w.vfx,
        casingType: w.casingType || 'none',
        x: muzzleX,
        y: muzzleY,
        facing: p.facing,
        color: w.color,
        glow: w.glow
      });

      if (p.primaryWeapon) {
        p.primaryAmmo -= 1;
        if (p.primaryAmmo <= 0) {
          p.primaryWeapon = null;
          p.primaryAmmo = 0;
          this.pushEvent({ type: 'ammo_empty', x: p.x, y: p.y - 28 });
        }
      }
    }

    useWeaponSkill(p) {
      const weaponId = this.getActiveWeaponId(p);
      const w = WEAPONS[weaponId];
      if (!w) return;
      const cd = this.getSkillCooldown(p, w);
      p.skillCooldown = cd;
      p.skillMaxCooldown = cd;
      p.stats.shotsFired += 1;
      const shotId = this.nextShotId++;
      this.revealInvisBot(p, 0.75);

      const mx = p.x + p.facing * 28;
      const my = p.y - 2;
      const sp = SKILL_PROJ_SPEED_SCALE;
      const st = w.skillType || 'bullet_storm';

      this.pushEvent({
        type: 'skill',
        weaponId: w.id,
        skillName: w.skillName,
        vfx: w.vfx,
        x: p.x,
        y: p.y,
        facing: p.facing,
        color: w.color,
        glow: w.glow
      });

      if (st === 'fire_fan') {
        for (let i = -2; i <= 2; i++) {
          const a = i * 0.14;
          this.bullets.push({
            id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'fire',
            x: mx, y: my, vx: Math.cos(a) * 740 * sp * p.facing, vy: Math.sin(a) * 740 * sp,
            gravity: 0, knockback: 310, damage: 14, color: w.color, glow: w.glow,
            size: 10, explosive: false, burn: 2.5, life: 1.45
          });
        }
      } else if (st === 'ice_nova') {
        this.pushEvent({ type: 'nova', x: p.x, y: p.y, radius: 185, color: '#48cae4', glow: '#caf0f8', vfx: 'ice' });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          const dist = Math.hypot(other.x - p.x, other.y - p.y);
          if (dist < 185) {
            const ang = Math.atan2(other.y - p.y - 20, other.x - p.x);
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, Math.cos(ang) * 520, Math.sin(ang) * 420 - 140, 18, other.x, other.y, { slow: 3.0, vfx: 'ice', color: '#48cae4' });
          }
        }
      } else if (st === 'pierce_beam') {
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'ray_big',
          x: mx, y: my, vx: 760 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 540, damage: 24, color: w.color, glow: '#ffffff',
          size: 16, pierce: true, life: 2.1
        });
      } else if (st === 'acid_spray') {
        for (let i = -3; i <= 3; i++) {
          const a = i * 0.11;
          this.bullets.push({
            id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'acid',
            x: mx, y: my, vx: Math.cos(a) * 700 * sp * p.facing, vy: Math.sin(a) * 700 * sp,
            gravity: 220, knockback: 230, damage: 11, color: '#80ed99', glow: '#38b000',
            size: 8.5, slow: 2.5, life: 1.6
          });
        }
      } else if (st === 'cannon_blast') {
        p.vx -= p.facing * 240;
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'cannon',
          x: mx, y: my, vx: 650 * sp * p.facing, vy: -90,
          gravity: 340, knockback: 700, damage: 30, color: w.color, glow: w.glow,
          size: 14, explosive: true, blastRadius: 155, life: 2.3
        });
      } else if (st === 'void_orb') {
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'void_orb',
          x: mx, y: my, vx: 400 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 620, damage: 28, color: '#c77dff', glow: '#5a189a',
          size: 16, explosive: true, blastRadius: 170, pullVoid: true, life: 1.8
        });
      } else if (st === 'dash_strike') {
        p.vx = p.facing * 760;
        p.vy = -120;
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        this.pushEvent({ type: 'nova', x: p.x + p.facing * 45, y: p.y, radius: 120, color: w.color, glow: w.glow, vfx: 'water' });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          const dx = other.x - p.x;
          if (dx * p.facing > -20 && Math.abs(dx) < 180 && Math.abs(other.y - p.y) < 70) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 620, -280, 24, other.x, other.y, { vfx: w.vfx, color: w.color });
          }
        }
      } else if (st === 'meteor_rain') {
        for (let i = 0; i < 4; i++) {
          this.bullets.push({
            id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'magma',
            x: mx, y: my - 8, vx: (290 + i * 120) * sp * p.facing, vy: -350 - i * 45,
            gravity: 900, knockback: 460, damage: 18, color: w.color, glow: w.glow,
            size: 9.5, explosive: true, blastRadius: 100, burn: 2.5, life: 2.2
          });
        }
      } else if (st === 'hyper_beam') {
        const endX = p.facing > 0 ? this.mapW + 80 : -80;
        this.beams.push({
          x1: mx, y1: my, x2: endX, y2: my,
          color: w.color,
          glow: w.glow,
          width: 28,
          life: 0.32,
          maxLife: 0.32
        });
        p.vx -= p.facing * 240;
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          const inDir = (other.x - mx) * p.facing > 0;
          if (inDir && Math.abs(other.y - my) < 42 + (other.isBoss ? 14 : 0)) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 680, -200, 32, other.x, other.y, { vfx: w.vfx, color: w.color });
          }
        }
      } else if (st === 'grenade_barrage') {
        for (let i = 0; i < 3; i++) {
          const f = 1.15 + i * 0.1;
          this.bombs.push({
            id: this.nextEntityId++, shotId, ownerId: p.id,
            x: mx, y: my - 6, vx: (330 + i * 105) * p.facing, vy: -300 - i * 45,
            fuse: f, maxFuse: f, hitCooldown: 0
          });
        }
      } else if (st === 'mega_rocket') {
        p.vx -= p.facing * 300;
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'mega_rocket',
          x: mx, y: my, vx: 480 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 820, damage: 38, color: w.color, glow: w.glow,
          size: 16, explosive: true, blastRadius: 200, life: 2.6
        });
      } else if (st === 'shatter_shot') {
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: w.vfx,
          x: mx, y: my, vx: 1260 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 600, damage: 28, color: w.color, glow: '#ffffff',
          size: 11, shatter: true, slow: 3.0, life: 1.9
        });
      } else if (st === 'lightning_storm') {
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.hypot(other.x - p.x, other.y - p.y) < 620) {
            this.pushEvent({ type: 'lightning', x1: other.x + (Math.random() - 0.5) * 80, y1: other.y - 520, x2: other.x, y2: other.y, big: true });
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, (Math.sign(other.x - p.x) || p.facing) * 260, -420, 20, other.x, other.y, { vfx: 'lightning', color: '#9bf6ff' });
          }
        }
        this.pushEvent({ type: 'nova', x: p.x, y: p.y, radius: 110, color: '#9bf6ff', glow: '#ffee32', vfx: 'ray' });
      } else if (st === 'ice_pillars') {
        const xs = [];
        for (let i = 1; i <= 5; i++) xs.push(p.x + p.facing * i * 85);
        this.pushEvent({ type: 'ice_pillars', xs, y: p.y + PLAYER_H / 2 });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.abs(other.y - p.y) < 130 && xs.some((x) => Math.abs(other.x - x) < 55)) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 140, -620, 18, other.x, other.y, { slow: 3.0, vfx: 'ice', color: '#90e0ef' });
            this.pushEvent({ type: 'ice_burst', x: other.x, y: other.y });
          }
        }
      } else if (st === 'chainsaw_wave') {
        // Piercing flaming sawblade wave
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'fire',
          x: mx, y: my, vx: 720 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 520, damage: 24, color: '#ff5400', glow: '#ffbd00',
          size: 16, pierce: true, burn: 2.6, life: 1.5
        });
      } else if (st === 'boomerang_axe') {
        // Spinning Boomerang Dragon Bone Axe that flies out and curves back!
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'boomerang_axe',
          x: mx, y: my - 4, vx: 760 * sp * p.facing, vy: -45,
          gravity: 0, knockback: 560, damage: 26, color: '#ff6b35', glow: '#ffd166',
          size: 18, pierce: true, boomerang: true, age: 0, returnTime: 0.48, life: 1.45
        });
      } else if (st === 'shield_bash') {
        // Toxic Riot Shield Bash shockwave!
        p.vx = p.facing * 640;
        p.vy = -90;
        this.pushEvent({ type: 'nova', x: p.x + p.facing * 42, y: p.y, radius: 155, color: '#80ed99', glow: '#38b000', vfx: 'acid' });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.hypot(other.x - (p.x + p.facing * 42), other.y - p.y) < 155) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 610, -250, 22, other.x, other.y, { slow: 2.6, vfx: 'acid', color: '#80ed99' });
          }
        }
      } else if (st === 'harpoon_pull') {
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'harpoon',
          x: mx, y: my, vx: 980 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 260, damage: 22, color: '#d4a373', glow: '#ff9f1c',
          size: 12, harpoon: true, life: 1.5
        });
      } else if (st === 'sonic_blast') {
        p.vx -= p.facing * 260;
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'sonic',
          x: mx, y: my, vx: 680 * sp * p.facing, vy: 0,
          gravity: 0, knockback: 740, damage: 24, color: '#ff2a85', glow: '#00f5d4',
          size: 22, pierce: true, life: 1.25
        });
      } else if (st === 'melee_dash') {
        p.vx = p.facing * 720;
        p.vy = -130;
        p.meleeAnim = 0.3;
        this.pushEvent({ type: 'nova', x: p.x + p.facing * 40, y: p.y, radius: 125, color: w.color, glow: w.glow, vfx: w.vfx });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.hypot(other.x - (p.x + p.facing * 45), other.y - p.y) < 130) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 590, -260, 24, other.x, other.y, { burn: w.burn || 0, slow: w.slow || 0, vfx: w.vfx, color: w.color });
          }
        }
      } else if (st === 'knife_fan') {
        for (let i = -1; i <= 1; i++) {
          this.bullets.push({
            id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'knife_throw',
            x: mx, y: my + i * 8, vx: 900 * sp * p.facing, vy: i * 95 * sp,
            gravity: 120, knockback: 310, damage: 14, color: w.color, glow: w.glow,
            size: 8, life: 1.5
          });
        }
      } else if (st === 'axe_throw') {
        this.bullets.push({
          id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: 'axe_spin',
          x: mx, y: my - 4, vx: 660 * sp * p.facing, vy: -140,
          gravity: 420, knockback: 640, damage: 28, color: w.color, glow: w.glow,
          size: 15, pierce: true, life: 1.85
        });
      } else if (st === 'blink_slash') {
        const startX = p.x;
        p.x = Math.max(70, Math.min(this.mapW - 70, p.x + p.facing * 185));
        p.vy = -120;
        p.meleeAnim = 0.28;
        this.beams.push({ x1: startX, y1: p.y, x2: p.x, y2: p.y, color: w.color, glow: w.glow, width: 22, life: 0.24, maxLife: 0.24 });
        this.pushEvent({ type: 'nova', x: p.x, y: p.y, radius: 135, color: w.color, glow: w.glow, vfx: 'void' });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.hypot(other.x - p.x, other.y - p.y) < 135) {
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, p.facing * 600, -240, 24, other.x, other.y, { vfx: w.vfx, color: w.color });
          }
        }
      } else if (st === 'whirlwind') {
        p.vy = -270;
        p.meleeAnim = 0.3;
        this.pushEvent({ type: 'nova', x: p.x, y: p.y, radius: 160, color: w.color, glow: w.glow, vfx: w.vfx });
        for (const other of this.players) {
          if (!other.alive || other.id === p.id || other.invulnTimer > 0 || this.isTeammate(p, other)) continue;
          if (Math.hypot(other.x - p.x, other.y - p.y) < 160) {
            const dir = Math.sign(other.x - p.x) || p.facing;
            this.recordShotHit(p.id, shotId);
            this.applyHit(other, p.id, dir * 420, -560, 22, other.x, other.y, { vfx: w.vfx, color: w.color });
          }
        }
      } else {
        // Default: bullet_storm
        p.vx -= p.facing * 190;
        for (let i = -4; i <= 4; i++) {
          const a = i * 0.075;
          this.bullets.push({
            id: this.nextBulletId++, shotId, ownerId: p.id, weaponId, vfx: w.vfx,
            x: mx, y: my, vx: Math.cos(a) * 860 * sp * p.facing, vy: Math.sin(a) * 860 * sp,
            gravity: 0, knockback: 210, damage: 8, color: w.color, glow: w.glow,
            size: 6, life: 1.35
          });
        }
      }
    }

    chainLightning(first, bullet) {
      let from = first;
      const hit = new Set([first.id]);
      for (let n = 0; n < bullet.chain; n++) {
        let next = null;
        let best = 300;
        for (const o of this.players) {
          if (!o.alive || o.id === bullet.ownerId || hit.has(o.id) || o.invulnTimer > 0) continue;
          if (this.isTeammateById(bullet.ownerId, o)) continue;
          const d = Math.hypot(o.x - from.x, o.y - from.y);
          if (d < best) { best = d; next = o; }
        }
        if (!next) break;
        hit.add(next.id);
        this.pushEvent({ type: 'lightning', x1: from.x, y1: from.y, x2: next.x, y2: next.y });
        this.applyHit(next, bullet.ownerId, (Math.sign(next.x - from.x) || 1) * 150, -140, bullet.damage * 0.7, next.x, next.y, { vfx: 'lightning', color: '#9bf6ff' });
        from = next;
      }
    }

    throwBomb(p) {
      p.bombCooldown = this.bombsOnly ? 0.45 : 0.72;
      if (!this.bombsOnly) {
        p.bombsLeft = Math.max(0, p.bombsLeft - 1);
      }
      p.stats.shotsFired += 1;
      const shotId = this.nextShotId++;
      this.revealInvisBot(p, 0.55);

      this.bombs.push({
        id: this.nextEntityId++,
        shotId,
        ownerId: p.id,
        x: p.x + p.facing * 16,
        y: p.y - 10,
        vx: p.facing * 420 + p.vx * 0.3,
        vy: -315,
        fuse: 1.2,
        maxFuse: 1.2,
        hitCooldown: 0
      });
      this.pushEvent({ type: 'throw', x: p.x, y: p.y });
    }

    updateBullets(dt) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        const prevY = b.y;
        b.vy += (b.gravity || 0) * dt;

        // Boomerang Axe return curve
        if (b.boomerang) {
          b.age = (b.age || 0) + dt;
          if (b.age >= (b.returnTime || 0.48)) {
            const owner = this.players.find((pl) => pl.id === b.ownerId);
            if (owner && owner.alive) {
              const dx = owner.x - b.x;
              const dy = owner.y - b.y;
              const d = Math.hypot(dx, dy) || 1;
              b.vx += (dx / d) * 2400 * dt;
              b.vy += (dy / d) * 2400 * dt;
              const spd = Math.hypot(b.vx, b.vy);
              if (spd > 760) {
                b.vx = (b.vx / spd) * 760;
                b.vy = (b.vy / spd) * 760;
              }
              if (d < 34 && b.age > (b.returnTime || 0.48) + 0.15) {
                b.life = 0;
              }
            }
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        // Bouncing acid sludge blobs on platforms
        if (b.bounce && b.bouncesLeft > 0 && b.vy > 0) {
          for (const plat of this.platforms) {
            if (b.x > plat.x && b.x < plat.x + plat.w && prevY <= plat.y + 6 && b.y + b.size >= plat.y) {
              b.y = plat.y - b.size;
              b.vy = -Math.abs(b.vy) * 0.62;
              b.vx *= 0.85;
              b.bouncesLeft -= 1;
              break;
            }
          }
        }

        if (b.pullVoid) {
          for (const p of this.players) {
            if (!p.alive || p.id === b.ownerId || p.invulnTimer > 0) continue;
            if (this.isTeammateById(b.ownerId, p)) continue;
            const dx = b.x - p.x;
            const dy = b.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d > 10 && d < 195) {
              p.vx += (dx / d) * 680 * dt;
              p.vy += (dy / d) * 460 * dt;
            }
          }
        }

        let remove = b.life <= 0 || b.x < -150 || b.x > this.mapW + 150 || b.y < -220 || b.y > this.mapH + 180;
        if (remove && b.explosive && b.life <= 0) {
          this.explode(b.x, b.y, b.blastRadius, b.knockback, b.damage, b.ownerId, b.vfx, b.color, b.shotId);
        }

        if (!remove) {
          for (const p of this.players) {
            if (!p.alive || p.id === b.ownerId || p.invulnTimer > 0) continue;
            if (this.isTeammateById(b.ownerId, p)) continue;
            if (b.hitIds && b.hitIds.includes(p.id)) continue;
            const hitScale = p.isBoss ? 1.35 : 1.0;
            if (
              Math.abs(b.x - p.x) < (PLAYER_W / 2) * hitScale + b.size &&
              Math.abs(b.y - p.y) < (PLAYER_H / 2) * hitScale + b.size
            ) {
              if (b.explosive) {
                this.explode(b.x, b.y, b.blastRadius, b.knockback, b.damage, b.ownerId, b.vfx, b.color, b.shotId);
                remove = true;
                break;
              } else {
                this.recordShotHit(b.ownerId, b.shotId);
                if (b.harpoon) {
                  // Harpoon yanks target TOWARD shooter!
                  const owner = this.players.find((pl) => pl.id === b.ownerId);
                  const pullDir = owner ? (Math.sign(owner.x - p.x) || -(Math.sign(b.vx) || 1)) : -(Math.sign(b.vx) || 1);
                  this.applyHit(p, b.ownerId, pullDir * 480, -220, b.damage, b.x, b.y, b);
                } else {
                  const dir = Math.sign(b.vx) || 1;
                  this.applyHit(p, b.ownerId, dir * b.knockback, -Math.min(240, b.knockback * 0.35), b.damage, b.x, b.y, b);
                }
                if (b.chain) this.chainLightning(p, b);
                if (b.freeze) this.pushEvent({ type: 'ice_burst', x: p.x, y: p.y });
                if (b.shatter) {
                  for (let s = 0; s < 6; s++) {
                    const ang = (Math.PI * 2 * s) / 6;
                    this.bullets.push({
                      id: this.nextBulletId++, shotId: b.shotId, ownerId: b.ownerId, weaponId: b.weaponId, vfx: b.vfx || 'ice',
                      x: b.x, y: b.y, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
                      gravity: 0, knockback: 210, damage: 8, color: b.color || '#90e0ef', glow: '#ffffff',
                      size: 6, slow: 1.5, hitIds: [p.id], life: 0.55
                    });
                  }
                }
                if (b.pierce) {
                  if (!b.hitIds) b.hitIds = [];
                  b.hitIds.push(p.id);
                } else {
                  remove = true;
                  break;
                }
              }
            }
          }
        }

        if (remove) this.bullets.splice(i, 1);
      }
    }

    applyHit(target, attackerId, kbX, kbY, damage, hitX, hitY, effectSource = {}) {
      if (!target.alive || target.vanished) return;
      if (attackerId && this.isTeammateById(attackerId, target)) return;

      if (this.bossIntermission && this.bossIntermission.active && !target.isBot) {
        this.bossIntermission.playerHitMap[target.id] = true;
      }

      this.revealInvisBot(target, 0.7);

      // Riot Shield (sp_toxic_shield) frontal guard: -45% damage & knockback from front!
      const activeW = WEAPONS[this.getActiveWeaponId(target)];
      if (activeW?.isShield) {
        const hitFromFront = (hitX - target.x) * target.facing >= -6 || (kbX !== 0 && Math.sign(kbX) === -target.facing);
        if (hitFromFront) {
          damage *= 0.55;
          kbX *= 0.55;
          kbY *= 0.55;
          this.pushEvent({ type: 'shield_hit', x: target.x + target.facing * 16, y: target.y });
        }
      }

      if (target.fx.shield > 0) {
        damage *= 0.3;
        kbX *= 0.12;
        kbY *= 0.12;
        target.shieldHits -= 1;
        this.pushEvent({ type: 'shield_hit', x: target.x, y: target.y });
        if (target.shieldHits <= 0) {
          target.fx.shield = 0;
          this.pushEvent({ type: 'shield_break', x: target.x, y: target.y });
        }
      }

      if (target.perk === 'heavy_armor') {
        kbX *= 0.78;
        kbY *= 0.78;
      }
      if (target.isBoss && target.kbResist > 0) {
        const resistMult = Math.max(0.2, 1 - target.kbResist);
        kbX *= resistMult;
        kbY *= resistMult;
      }

      target.damage += damage;
      target.lastHitBy = attackerId;

      if (attackerId && attackerId !== target.id) {
        const attacker = this.players.find((pl) => pl.id === attackerId);
        if (attacker) {
          attacker.stats.damageDealt += damage;
          attacker.stats.points += Math.round(damage * 2);
        }
      }

      if (target.damage >= 300) {
        this.eliminatePlayer(target, 'overload');
        return;
      }

      const scale = getKnockbackScale(target.damage);
      target.vx += kbX * scale;
      target.vy = Math.min(target.vy, 0) + kbY * scale;
      target.onGround = false;
      target.hitStreak += 1;
      target.hitStreakTimer = 1.6;

      if (effectSource.slow) target.slowTimer = Math.max(target.slowTimer, effectSource.slow);
      if (effectSource.burn) {
        target.burnTimer = Math.max(target.burnTimer, effectSource.burn);
        target.burnTick = 0.35;
        target.burnBy = attackerId;
      }

      this.pushEvent({
        type: 'hit',
        x: hitX,
        y: hitY,
        vfx: effectSource.vfx || 'default',
        color: effectSource.color || '#ffbe0b',
        targetId: target.id,
        streak: target.hitStreak,
        damage: Math.round(target.damage),
        strong: Math.abs(kbX * scale) > 440
      });
    }

    explode(x, y, radius, power, damage, ownerId, vfx = 'explosion', color = '#ff595e', shotId = null) {
      this.pushEvent({ type: 'explosion', x, y, radius, vfx, color });
      for (const p of this.players) {
        if (!p.alive || p.invulnTimer > 0) continue;
        if (ownerId && this.isTeammateById(ownerId, p)) continue;
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius) {
          const factor = 1 - (dist / radius) * 0.55;
          const angle = Math.atan2(dy - 25, dx);
          const kbX = Math.cos(angle) * power * factor;
          const kbY = Math.sin(angle) * power * factor - 140;
          if (ownerId && ownerId !== p.id && shotId) {
            this.recordShotHit(ownerId, shotId);
          }
          this.applyHit(p, ownerId, kbX, kbY, damage * factor, p.x, p.y, { vfx, color });
        }
      }
    }

    updateBombs(dt) {
      for (let i = this.bombs.length - 1; i >= 0; i--) {
        const bm = this.bombs[i];
        bm.fuse -= dt;
        if (bm.hitCooldown > 0) bm.hitCooldown -= dt;
        bm.vy += GRAVITY * 0.85 * dt;
        const prevY = bm.y;
        bm.x += bm.vx * dt;
        bm.y += bm.vy * dt;

        if (bm.vy >= 0) {
          for (const plat of this.platforms) {
            if (bm.x > plat.x && bm.x < plat.x + plat.w && prevY <= plat.y + 4 && bm.y + 8 >= plat.y) {
              bm.y = plat.y - 8;
              if (bm.vy > 75) {
                bm.vy = -bm.vy * 0.44;
                bm.vx *= 0.70;
              } else {
                bm.vy = 0;
                bm.vx *= Math.pow(0.06, dt);
                if (Math.abs(bm.vx) < 8) bm.vx = 0;
              }
              break;
            }
          }
        }

        if (bm.hitCooldown <= 0 && bm.fuse > 0) {
          for (const p of this.players) {
            if (!p.alive || p.id === bm.ownerId || p.invulnTimer > 0) continue;
            if (this.isTeammateById(bm.ownerId, p)) continue;
            const hitR = p.isBoss ? 36 : 26;
            if (Math.hypot(p.x - bm.x, p.y - bm.y) < hitR) {
              const pushDir = Math.sign(p.x - bm.x) || Math.sign(bm.vx) || 1;
              bm.vx = -pushDir * Math.max(95, Math.abs(bm.vx) * 0.45);
              bm.vy = -175;
              bm.hitCooldown = 0.25;
              p.vx += pushDir * 95;
              p.vy = Math.min(p.vy, -75);
              break;
            }
          }
        }

        if (bm.fuse <= 0) {
          this.explode(bm.x, bm.y, 140, 640, 26, bm.ownerId, 'explosion', '#ff595e', bm.shotId);
          this.bombs.splice(i, 1);
        } else if (bm.y > this.mapH + 180) {
          this.bombs.splice(i, 1);
        }
      }
    }

    updatePowerups(dt) {
      this.powerTimer -= dt;
      if (this.powerTimer <= 0 && this.powerups.length < 2 && !this.winner) {
        this.powerTimer = 17 + Math.random() * 3;
        const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
        let kind;
        if (!this.lifeSpawned && Math.random() < 0.03) {
          kind = 'life';
          this.lifeSpawned = true;
        } else {
          kind = POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
        }
        this.powerups.push({
          id: this.nextEntityId++,
          kind,
          x: plat.x + 30 + Math.random() * Math.max(10, plat.w - 60),
          y: -30,
          vy: 0,
          life: kind === 'life' ? 24 : 18
        });
      }

      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const u = this.powerups[i];
        u.life -= dt;
        u.vy = Math.min(300, u.vy + 650 * dt);
        const prevBottom = u.y + 14;
        u.y += u.vy * dt;
        for (const plat of this.platforms) {
          if (u.x > plat.x && u.x < plat.x + plat.w && prevBottom <= plat.y + 8 && u.y + 14 >= plat.y) {
            u.y = plat.y - 14;
            u.vy = 0;
            break;
          }
        }
        let picked = false;
        for (const p of this.players) {
          if (!p.alive) continue;
          const pad = p.isBoss ? 12 : 0;
          if (Math.abs(p.x - u.x) < 32 + pad && Math.abs(p.y - u.y) < 36 + pad) {
            this.applyPowerup(p, u.kind, u.x, u.y);
            picked = true;
            break;
          }
        }
        if (picked || u.life <= 0 || u.y > this.mapH + 120) {
          if (u.kind === 'life' && !picked) this.lifeSpawned = false;
          this.powerups.splice(i, 1);
        }
      }
    }

    applyPowerup(p, kind, x, y) {
      const def = POWERUPS[kind];
      if (kind === 'jetpack') p.fx.jetpack = 6;
      else if (kind === 'shield') { p.fx.shield = 6; p.shieldHits = 3; }
      else if (kind === 'speed') p.fx.speed = 7;
      else if (kind === 'invis') p.fx.invis = 4.5;
      else if (kind === 'lowgrav') { p.fx.lowgrav = 8; p.jumpsLeft = Math.max(p.jumpsLeft, this.getMaxJumps(p)); }
      else if (kind === 'heal') p.damage = Math.round(p.damage * 0.5);
      else if (kind === 'bombs') p.bombsLeft = this.bombsOnly ? 99 : Math.min(p.perk === 'extra_ammo' ? 7 : 6, p.bombsLeft + 3);
      else if (kind === 'life') p.stocks = Math.min(9, p.stocks + 1);
      p.stats.pickups += 1;
      p.stats.points += 25;
      this.pushEvent({ type: 'powerup', kind, x, y, label: def.label, color: def.color, playerId: p.id });
    }

    updateCrates(dt) {
      if (this.cratesEnabled && !this.bombsOnly) {
        const maxCrates = this.fastCrates ? 4 : 2;
        this.crateTimer -= dt;
        if (this.crateTimer <= 0 && this.crates.length < maxCrates && !this.winner) {
          this.crateTimer = this.fastCrates ? (4.2 + Math.random() * 2.0) : (12 + Math.random() * 3);
          const plat = this.platforms[Math.floor(Math.random() * this.platforms.length)];
          const pool = this.getAllowedPrimaryIds();
          const weaponId = pool[Math.floor(Math.random() * pool.length)];
          this.crates.push({
            id: this.nextEntityId++,
            x: plat.x + 30 + Math.random() * Math.max(10, plat.w - 60),
            y: -30,
            vy: 0,
            weaponId,
            life: 18
          });
        }
      }

      for (let i = this.crates.length - 1; i >= 0; i--) {
        const c = this.crates[i];
        c.life -= dt;
        c.vy = Math.min(350, c.vy + 700 * dt);
        const prevBottom = c.y + 16;
        c.y += c.vy * dt;

        for (const plat of this.platforms) {
          if (c.x > plat.x && c.x < plat.x + plat.w && prevBottom <= plat.y + 8 && c.y + 16 >= plat.y) {
            c.y = plat.y - 16;
            c.vy = 0;
            break;
          }
        }

        let picked = false;
        for (const p of this.players) {
          if (!p.alive) continue;
          const pad = p.isBoss ? 12 : 0;
          if (Math.abs(p.x - c.x) < 34 + pad && Math.abs(p.y - c.y) < 38 + pad) {
            const w = WEAPONS[c.weaponId];
            if (w && !this.bombsOnly) {
              p.primaryWeapon = w.id;
              p.primaryAmmo = this.getAmmoForWeapon(p, w.id);
              p.activeSlot = 'gun';
              p.bombsLeft = Math.min(p.perk === 'extra_ammo' ? 5 : 4, p.bombsLeft + 1);
              p.stats.pickups += 1;
              p.stats.points += 25;
              this.pushEvent({ type: 'pickup', x: c.x, y: c.y, label: w.name, color: w.color, playerId: p.id });
            }
            picked = true;
            break;
          }
        }

        if (picked || c.life <= 0 || c.y > this.mapH + 120) {
          this.crates.splice(i, 1);
        }
      }
    }

    hasPlatformBelow(x, y) {
      for (const plat of this.platforms) {
        if (x >= plat.x - 8 && x <= plat.x + plat.w + 8 && plat.y >= y - 12) {
          return true;
        }
      }
      return false;
    }

    getStandingPlatform(bot) {
      if (!bot.onGround) return null;
      const feetY = bot.y + PLAYER_H / 2;
      for (const plat of this.platforms) {
        if (bot.x >= plat.x - 16 && bot.x <= plat.x + plat.w + 16 && Math.abs(feetY - plat.y) <= 14) {
          return plat;
        }
      }
      return null;
    }

    findSafePlatformCenter(x, y) {
      let best = null;
      let bestScore = Infinity;
      for (const plat of this.platforms) {
        const cx = Math.max(plat.x + 28, Math.min(plat.x + plat.w - 28, x));
        const dist = Math.hypot(cx - x, (plat.y - 36) - y) - plat.w * 0.14;
        if (dist < bestScore) {
          bestScore = dist;
          best = { x: cx, y: plat.y, plat };
        }
      }
      return best || { x: this.mapW / 2, y: this.mapH / 2, plat: null };
    }

    findJumpablePlatformAhead(bot, dir) {
      const feetY = bot.y + PLAYER_H / 2;
      for (const plat of this.platforms) {
        const edgeX = dir > 0 ? plat.x : plat.x + plat.w;
        const dx = (edgeX - bot.x) * dir;
        const dy = feetY - plat.y;
        if (dx > 18 && dx < 265 && dy < 200 && dy > -260) {
          return plat;
        }
      }
      return null;
    }

    findStepUpPlatform(bot, goal) {
      const feetY = bot.y + PLAYER_H / 2;
      let best = null;
      let bestScore = Infinity;
      for (const plat of this.platforms) {
        const rise = feetY - plat.y;
        if (rise > 25 && rise < 270) {
          const cx = Math.max(plat.x + 24, Math.min(plat.x + plat.w - 24, goal.x));
          const distBot = Math.abs(cx - bot.x);
          const distGoal = Math.hypot(cx - goal.x, plat.y - goal.y);
          const score = distBot * 0.9 + distGoal * 0.65;
          if (score < bestScore) {
            bestScore = score;
            best = { x: cx, y: plat.y, plat };
          }
        }
      }
      return best;
    }

    updateBot(bot, dt) {
      const diffKey = BOT_DIFFICULTIES[bot.difficulty] ? bot.difficulty : this.botDifficulty;
      const lvl = bot.aiLevel || (bot.isBoss ? 10 : (BOT_DIFFICULTIES[diffKey]?.defaultLevel || 5));
      const cfg = getAiParamsForLevel(lvl, bot.isBoss);
      const isSmart = lvl >= 6 || bot.isBoss;
      const isLow = lvl <= 2 && !bot.isBoss;

      bot.aiState.jumpCD = Math.max(0, (bot.aiState.jumpCD || 0) - dt);
      bot.aiState.dodgeCD = Math.max(0, (bot.aiState.dodgeCD || 0) - dt);
      bot.aiState.dropCD = Math.max(0, (bot.aiState.dropCD || 0) - dt);
      bot.aiState.strafeTimer = (bot.aiState.strafeTimer || 0) - dt;
      if (bot.aiState.strafeTimer <= 0) {
        bot.aiState.strafeTimer = 0.65 + Math.random() * 1.0;
        bot.aiState.strafeDir = Math.random() < 0.5 ? -1 : 1;
      }

      if (isLow) {
        bot.aiState.decisionTimer = (bot.aiState.decisionTimer || 0) - dt;
        if (bot.aiState.decisionTimer > 0 && bot.onGround && bot.x > 160 && bot.x < this.mapW - 160) {
          return;
        }
        bot.aiState.decisionTimer = cfg.reactionTime * (0.65 + Math.random() * 0.5);
      }

      const inp = createEmptyInput();
      const curPlat = this.getStandingPlatform(bot);
      const feetY = bot.y + PLAYER_H / 2;
      const margin = cfg.ledgeMargin;
      const inDangerX = bot.x < margin || bot.x > this.mapW - margin;
      const inDangerY = bot.y > this.mapH - (isSmart ? 180 : 140);
      const overAbyss = !bot.onGround && !this.hasPlatformBelow(bot.x, feetY);

      if (inDangerX || inDangerY || (overAbyss && (bot.vy > 40 || bot.y > this.mapH - 320))) {
        const safe = this.findSafePlatformCenter(bot.x, bot.y);
        const targetX = (bot.x < 90 || bot.x > this.mapW - 90) ? this.mapW / 2 : safe.x;
        if (bot.x < targetX - 14) inp.right = true;
        else if (bot.x > targetX + 14) inp.left = true;
        else if (bot.x < this.mapW / 2) inp.right = true;
        else inp.left = true;

        if (bot.fx.jetpack > 0 && !bot.onGround && (bot.vy > -50 || bot.y > safe.y - 25)) {
          inp.jump = true;
        } else if ((bot.vy > 10 || inDangerY || bot.y > safe.y - 18) && bot.jumpsLeft > 0 && bot.aiState.jumpCD <= 0) {
          inp.jump = true;
          bot.aiState.jumpCD = cfg.jumpCooldown;
        }
        bot.input = inp;
        return;
      }

      let target = null;
      let bestScore = Infinity;
      for (const other of this.players) {
        if (!other.alive || other.id === bot.id) continue;
        if (this.isTeammate(bot, other)) continue;
        const d = Math.hypot(other.x - bot.x, other.y - bot.y);
        const score = isSmart ? d - Math.min(130, other.damage * 0.45) : d;
        if (score < bestScore) {
          bestScore = score;
          target = other;
        }
      }
      const targetDist = target ? Math.hypot(target.x - bot.x, target.y - bot.y) : Infinity;

      let dodging = false;
      if (!bot.isBoss && this.bossTelegraphs.length > 0) {
        for (const tg of this.bossTelegraphs) {
          if (Math.abs(tg.x - bot.x) < 125 && Math.abs(tg.y - feetY) < 150) {
            const awayDir = bot.x >= tg.x ? 1 : -1;
            const preferredDir = this.hasPlatformBelow(bot.x + awayDir * 55, feetY) ? awayDir : -awayDir;
            if (preferredDir > 0) inp.right = true;
            else inp.left = true;
            if (tg.timer < 0.45 && bot.aiState.jumpCD <= 0 && bot.jumpsLeft > 0) {
              inp.jump = true;
              bot.aiState.jumpCD = cfg.jumpCooldown;
            }
            dodging = true;
            break;
          }
        }
      }

      if (!dodging && this.bombs.length > 0) {
        for (const bm of this.bombs) {
          if (this.isTeammateById(bm.ownerId, bot)) continue;
          const bd = Math.hypot(bm.x - bot.x, bm.y - bot.y);
          if (bm.fuse < 0.9 && bd < (isSmart ? 175 : 140)) {
            const awayDir = bot.x >= bm.x ? 1 : -1;
            const safeDir = this.hasPlatformBelow(bot.x + awayDir * 55, feetY) ? awayDir : -awayDir;
            if (safeDir > 0) inp.right = true;
            else inp.left = true;
            if (bm.fuse < 0.5 && bot.aiState.jumpCD <= 0 && bot.jumpsLeft > 0) {
              inp.jump = true;
              bot.aiState.jumpCD = cfg.jumpCooldown;
            }
            dodging = true;
            break;
          }
        }
      }

      if (!dodging && bot.aiState.dodgeCD <= 0 && this.bullets.length > 0) {
        for (const b of this.bullets) {
          if (b.ownerId === bot.id || this.isTeammateById(b.ownerId, bot)) continue;
          const dx = bot.x - b.x;
          const dy = bot.y - b.y;
          const approaching = Math.sign(b.vx) === Math.sign(dx) && Math.abs(b.vx) > 80;
          if (approaching && Math.abs(dx) < (isSmart ? 235 : 155) && Math.abs(dy) < 44) {
            if (Math.random() < cfg.dodgeChance) {
              if (bot.aiState.jumpCD <= 0 && bot.jumpsLeft > 0) {
                inp.jump = true;
                bot.aiState.jumpCD = cfg.jumpCooldown;
              } else if (curPlat && curPlat.pass && this.hasPlatformBelow(bot.x, feetY + 18)) {
                inp.down = true;
              }
              bot.aiState.dodgeCD = isSmart ? 0.18 : 0.45;
              dodging = true;
              break;
            }
          }
        }
      }

      let goal = target;
      let grabbingItem = false;

      if (this.powerups.length > 0 && cfg.powerupHuntRange > 0) {
        let bestPU = null;
        let bestPuScore = cfg.powerupHuntRange;
        for (const u of this.powerups) {
          if (!this.hasPlatformBelow(u.x, u.y)) continue;
          const ud = Math.hypot(u.x - bot.x, u.y - bot.y);
          let bonus = 0;
          if (u.kind === 'life') bonus = 320;
          else if (u.kind === 'heal' && bot.damage > 55) bonus = 220;
          else if (u.kind === 'shield' || u.kind === 'jetpack') bonus = 130;
          if (ud - bonus < bestPuScore) {
            bestPuScore = ud - bonus;
            bestPU = u;
          }
        }
        if (bestPU) {
          goal = bestPU;
          grabbingItem = true;
        }
      }

      const wantsCrate = !this.bombsOnly && (!bot.primaryWeapon || (isSmart && bot.primaryAmmo <= 3));
      if (!grabbingItem && wantsCrate && this.crates.length > 0) {
        let bestCrate = null;
        let bestCrateD = cfg.crateHuntRange;
        for (const c of this.crates) {
          if (!this.hasPlatformBelow(c.x, c.y)) continue;
          const cd = Math.hypot(c.x - bot.x, c.y - bot.y);
          if (cd < bestCrateD) {
            bestCrateD = cd;
            bestCrate = c;
          }
        }
        if (bestCrate) {
          goal = bestCrate;
          grabbingItem = true;
        }
      }

      if (goal && !dodging) {
        let navTarget = goal;
        const rawDy = goal.y - bot.y;

        if (rawDy < -72) {
          const stepPlat = this.findStepUpPlatform(bot, goal);
          if (stepPlat) {
            if (stepPlat.plat && !stepPlat.plat.pass && Math.abs(bot.x - stepPlat.x) < stepPlat.plat.w * 0.45) {
              const leftEdge = stepPlat.plat.x - 26;
              const rightEdge = stepPlat.plat.x + stepPlat.plat.w + 26;
              navTarget = {
                x: Math.abs(bot.x - leftEdge) < Math.abs(bot.x - rightEdge) ? leftEdge : rightEdge,
                y: stepPlat.y
              };
            } else {
              navTarget = stepPlat;
            }
          }
        }

        const dx = navTarget.x - bot.x;
        const dy = goal.y - bot.y;

        if (grabbingItem || navTarget !== goal) {
          if (dx > 18) inp.right = true;
          else if (dx < -18) inp.left = true;
        } else if (this.bombsOnly) {
          if (Math.abs(dx) > 300) {
            if (dx > 0) inp.right = true;
            else inp.left = true;
          } else if (Math.abs(dx) < 130) {
            if (dx > 0) inp.left = true;
            else inp.right = true;
          } else {
            if (dx > 0 && bot.facing < 0) inp.right = true;
            else if (dx < 0 && bot.facing > 0) inp.left = true;
          }
        } else {
          const primaryW = bot.primaryWeapon ? WEAPONS[bot.primaryWeapon] : null;
          if (!primaryW?.isCrateMelee && targetDist < cfg.meleeSwitchDist) inp.slot1 = true;
          else inp.slot2 = true;

          const activeW = WEAPONS[this.getActiveWeaponId(bot)];
          let idealRange = 290;
          if (activeW?.category === 'melee' || activeW?.isCrateMelee) idealRange = 46;
          else if (activeW?.subCategory === 'shotgun') idealRange = 160;
          else if (activeW?.subCategory === 'sniper') idealRange = 430;
          else if (activeW?.explosive) idealRange = 350;

          if (Math.abs(dx) > idealRange) {
            if (dx > 0) inp.right = true;
            else inp.left = true;
          } else if (Math.abs(dx) < 82 && activeW?.category !== 'melee' && !activeW?.isCrateMelee) {
            if (dx > 0) inp.left = true;
            else inp.right = true;
          } else {
            if (dx > 0 && bot.facing < 0) inp.right = true;
            else if (dx < 0 && bot.facing > 0) inp.left = true;
            else if (isSmart && Math.abs(dy) < 42 && Math.random() < 0.24) {
              if (bot.aiState.strafeDir > 0) inp.right = true;
              else inp.left = true;
            }
          }
        }

        if (cfg.edgeAwareness && curPlat) {
          const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          if (moveDir !== 0) {
            const leadX = bot.x + moveDir * 44;
            const pastEdge = moveDir > 0 ? leadX > curPlat.x + curPlat.w - 6 : leadX < curPlat.x + 6;
            if (pastEdge) {
              const dropSafe = this.hasPlatformBelow(leadX, feetY + 14);
              if (!dropSafe) {
                const across = cfg.jumpGaps ? this.findJumpablePlatformAhead(bot, moveDir) : null;
                if (across && (goal.x - bot.x) * moveDir > 40) {
                  if (bot.aiState.jumpCD <= 0) {
                    inp.jump = true;
                    bot.aiState.jumpCD = cfg.jumpCooldown;
                  }
                } else {
                  inp.right = false;
                  inp.left = false;
                  if (moveDir > 0) inp.left = true;
                  else inp.right = true;
                }
              }
            }
          }
        }

        if (dy < -55 && bot.aiState.jumpCD <= 0 && bot.jumpsLeft > 0) {
          const nearStep = navTarget === goal || Math.abs(navTarget.x - bot.x) < 130;
          if (nearStep) {
            inp.jump = true;
            bot.aiState.jumpCD = cfg.jumpCooldown;
          }
        } else if (
          dy > 78 &&
          curPlat &&
          curPlat.pass &&
          bot.aiState.dropCD <= 0 &&
          this.hasPlatformBelow(bot.x, feetY + 18) &&
          Math.random() < (isSmart ? 0.24 : 0.12)
        ) {
          inp.down = true;
          bot.aiState.dropCD = 0.55;
        }
      }

      if (target) {
        const tdx = target.x - bot.x;
        const tdy = target.y - bot.y;
        const facingTarget = (tdx >= 0 && bot.facing > 0) || (tdx < 0 && bot.facing < 0);

        if (this.bombsOnly) {
          if (facingTarget && Math.abs(tdx) < 460 && Math.abs(tdy) < 165 && bot.bombCooldown <= 0) {
            if (Math.random() < (isLow ? 0.18 : isSmart ? 0.65 : 0.38)) {
              inp.bomb = true;
            }
          }
        } else {
          if (facingTarget && Math.abs(tdy) < cfg.aimToleranceY && Math.abs(tdx) < 780) {
            if (Math.random() < cfg.shootChance) {
              inp.shoot = true;
            }
            if (bot.skillCooldown <= 0) {
              const wId = this.getActiveWeaponId(bot);
              const w = WEAPONS[wId];
              const goodSkillDist = (w?.category === 'melee' || w?.isCrateMelee)
                ? Math.abs(tdx) < 220
                : (w?.skillType === 'ice_nova' ? targetDist < 180 : Math.abs(tdx) < 620);
              if (goodSkillDist && Math.random() < cfg.skillChance) {
                inp.skill = true;
              }
            }
          }

          if (
            facingTarget &&
            bot.bombsLeft > 0 &&
            Math.abs(tdx) > 130 &&
            Math.abs(tdx) < 400 &&
            Math.abs(tdy) < 110 &&
            Math.random() < cfg.bombChance
          ) {
            inp.bomb = true;
          }
        }
      }

      bot.input = inp;
    }

    getSnapshot(includeStatic = true) {
      const snap = {
        mapId: this.mapId,
        mapW: this.mapW,
        mapH: this.mapH,
        time: this.time,
        winner: this.winner,
        mode: this.mode,
        mirrored: this.mirrored,
        campaignStage: this.campaignStage,
        bombsOnly: this.bombsOnly,
        lowGravAll: this.lowGravAll,
        invisBots: this.invisBots,
        cratesEnabled: this.cratesEnabled,
        weather: this.weather,
        bossWeather: this.bossWeather || this.weather,
        windForce: Math.round(this.windForce),
        paused: this.paused,
        bossPhase: this.bossPhase || 1,
        bossIntermission: this.bossIntermission && this.bossIntermission.active ? {
          active: true,
          pattern: this.bossIntermission.pattern,
          patternName: this.bossIntermission.patternName,
          timer: Math.round(this.bossIntermission.timer * 100) / 100,
          duration: this.bossIntermission.duration
        } : null,
        weatherHazards: this.weatherHazards.map((hz) => ({
          id: hz.id,
          type: hz.type,
          x: Math.round(hz.x),
          y: Math.round(hz.y),
          x1: hz.x1 != null ? Math.round(hz.x1) : undefined,
          y1: hz.y1 != null ? Math.round(hz.y1) : undefined,
          x2: hz.x2 != null ? Math.round(hz.x2) : undefined,
          y2: hz.y2 != null ? Math.round(hz.y2) : undefined,
          width: hz.width || 0,
          active: !!hz.active,
          targetX: Math.round(hz.targetX),
          targetY: Math.round(hz.targetY),
          vx: Math.round(hz.vx),
          vy: Math.round(hz.vy),
          radius: hz.radius,
          telegraph: Math.round(hz.telegraph * 100) / 100,
          maxTelegraph: hz.maxTelegraph,
          exploded: !!hz.exploded
        })),
        bossTelegraphs: this.bossTelegraphs.map((tg) => ({
          id: tg.id,
          x: Math.round(tg.x),
          y: Math.round(tg.y),
          timer: Math.round(tg.timer * 100) / 100,
          maxTimer: tg.maxTimer
        })),
        killFeed: this.killFeed.map((k) => ({
          text: k.text,
          time: Math.round(k.time * 10) / 10
        })),
        players: this.players.map((p) => ({
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          isAlly: !!p.isAlly,
          isBoss: p.isBoss,
          vanished: !!p.vanished,
          bossPhase: p.bossPhase || 1,
          bossRage: !!p.bossRage,
          team: p.team,
          perk: p.perk,
          difficulty: p.difficulty,
          aiLevel: p.aiLevel,
          invisAlpha: Math.round(p.invisAlpha * 100) / 100,
          stealthAlpha: this.invisBots && p.isBot ? 0.20 : 1.0,
          stealthRevealTimer: Math.round((p.invisRevealTimer || 0) * 100) / 100,
          color: p.color,
          hat: p.hat,
          hatColor: p.hatColor,
          shirt: p.shirt,
          face: p.face,
          x: Math.round(p.x * 10) / 10,
          y: Math.round(p.y * 10) / 10,
          vx: Math.round(p.vx),
          vy: Math.round(p.vy),
          facing: p.facing,
          onGround: p.onGround,
          meleeWeapon: p.meleeWeapon,
          pistolWeapon: p.pistolWeapon,
          primaryWeapon: p.primaryWeapon,
          primaryAmmo: p.primaryAmmo,
          activeSlot: p.activeSlot,
          activeWeapon: this.getActiveWeaponId(p),
          skillCooldown: Math.round(p.skillCooldown * 10) / 10,
          skillMaxCooldown: p.skillMaxCooldown,
          meleeAnim: Math.round(p.meleeAnim * 100) / 100,
          recoilAnim: Math.round(p.recoilAnim * 100) / 100,
          slow: p.slowTimer > 0,
          fx: {
            jet: p.fx.jetpack > 0,
            jetFuel: Math.round(p.fx.jetpack * 10) / 10,
            jetting: p.jetting,
            shield: p.fx.shield > 0,
            shieldHits: p.shieldHits,
            speed: p.fx.speed > 0,
            invis: p.fx.invis > 0,
            lowgrav: p.fx.lowgrav > 0 || this.lowGravAll
          },
          burn: p.burnTimer > 0,
          bombsLeft: this.bombsOnly ? 99 : p.bombsLeft,
          damage: Math.round(p.damage),
          stocks: p.stocks,
          alive: p.alive,
          invuln: p.invulnTimer > 0,
          kills: p.kills,
          stats: {
            kills: p.stats.kills,
            deaths: p.stats.deaths,
            shotsFired: p.stats.shotsFired,
            shotsHit: p.stats.shotsHit,
            pickups: p.stats.pickups,
            damageDealt: Math.round(p.stats.damageDealt),
            points: Math.round(p.stats.points)
          }
        })),
        bullets: this.bullets.map((b) => ({
          id: b.id,
          ownerId: b.ownerId,
          weaponId: b.weaponId,
          theme: (WEAPONS[b.weaponId] && WEAPONS[b.weaponId].theme) || '',
          x: Math.round(b.x),
          y: Math.round(b.y),
          vx: Math.round(b.vx),
          vy: Math.round(b.vy),
          vfx: b.vfx,
          color: b.color,
          glow: b.glow,
          size: b.size,
          explosive: b.explosive
        })),
        bombs: this.bombs.map((bm) => ({
          x: Math.round(bm.x),
          y: Math.round(bm.y),
          vx: Math.round(bm.vx),
          vy: Math.round(bm.vy),
          fuse: Math.round(bm.fuse * 100) / 100,
          maxFuse: bm.maxFuse,
          timer: Math.round(bm.fuse * 100) / 100
        })),
        powerups: this.powerups.map((u) => ({
          x: Math.round(u.x),
          y: Math.round(u.y),
          kind: u.kind,
          life: Math.round(u.life * 10) / 10
        })),
        crates: this.crates.map((c) => ({
          x: Math.round(c.x),
          y: Math.round(c.y),
          weaponId: c.weaponId
        })),
        beams: this.beams.map((bm) => ({
          x1: Math.round(bm.x1),
          y1: Math.round(bm.y1),
          x2: Math.round(bm.x2),
          y2: Math.round(bm.y2),
          color: bm.color,
          glow: bm.glow,
          width: bm.width,
          alpha: Math.max(0, bm.life / bm.maxLife)
        }))
      };
      if (includeStatic !== false) {
        snap.platforms = this.platforms;
      }
      return snap;
    }
  }

  return {
    W,
    H,
    PLAYER_W,
    PLAYER_H,
    WEAPONS,
    WEAPON_SUBCATEGORIES,
    LEGACY_WEAPON_MAP,
    resolveWeaponId,
    OUTFITS,
    PISTOL_IDS,
    POWERUPS,
    PRIMARY_IDS,
    MELEE_IDS,
    BOT_DIFFICULTIES,
    PERKS,
    PERK_IDS,
    CAMPAIGN_STAGES,
    buildCampaignMatchConfig,
    getWeaponStats,
    getKnockbackScale,
    MAPS,
    CHARACTER_PRESETS,
    GameEngine
  };
});
