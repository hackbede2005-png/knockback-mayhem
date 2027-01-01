(function () {
  // === PARTICLEFX STUDIO + ANIME OVERDRIVE FLIPBOOK VFX ENGINE ===
  // - 29 genuine ParticleFX Studio animated transparent RGBA spritesheets (repacked <=1260px in /assets/particlefx/)
  //   loaded dynamically via /assets/particlefx/manifest.json + 2 compact CC0 complements
  // - Clean multi-frame anime sequences (star_0..9, burst_0..8, dome_0..4, bolt_0..9) + tapered proj_*
  //   (ZERO static cut-off single-frame sprites!)
  // - 21 Kenney CC0 tinted particles + procedural Mach rings, brass shell casings, branching lightning & ice crystals
  // - ZERO ctx.shadowBlur — silky 60 FPS with 3 bots!

  const KENNEY_NAMES = [
    'fire_01', 'flame_01', 'flame_03', 'smoke_04', 'smoke_07',
    'spark_01', 'spark_04', 'spark_06', 'star_04', 'star_08',
    'circle_02', 'circle_05', 'magic_02', 'magic_05',
    'muzzle_01', 'muzzle_04', 'slash_01', 'slash_02',
    'light_01', 'scorch_01', 'twirl_02'
  ];

  // ONLY clean multi-frame sequences & tapered directional projectiles (ZERO static cut-off sprites!)
  const ANIME_NAMES = [
    'proj_ice', 'proj_laser', 'proj_acid', 'proj_lightning', 'proj_void', 'proj_fire',
    'star_0', 'star_1', 'star_2', 'star_3', 'star_4', 'star_5', 'star_6', 'star_7', 'star_8', 'star_9',
    'bolt_0', 'bolt_1', 'bolt_2', 'bolt_3', 'bolt_4', 'bolt_5', 'bolt_6', 'bolt_7', 'bolt_8', 'bolt_9',
    'burst_0', 'burst_1', 'burst_2', 'burst_3', 'burst_4', 'burst_5', 'burst_6', 'burst_7', 'burst_8',
    'dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'
  ];

  const rawKenney = {};
  const rawAnime = {};
  const tintCache = {};
  const flipbookDefs = {};

  KENNEY_NAMES.forEach((name) => {
    const img = new Image();
    img.src = `/assets/vfx/${name}.png`;
    rawKenney[name] = img;
  });

  ANIME_NAMES.forEach((name) => {
    const img = new Image();
    img.src = `/assets/anime_vfx/${name}.png`;
    rawAnime[name] = img;
  });

  function registerFlipbooksFromManifest(data) {
    const map = (data && data.effects && typeof data.effects === 'object') ? data.effects : data;
    if (!map || typeof map !== 'object') return;
    for (const [key, cfg] of Object.entries(map)) {
      if (!cfg || typeof cfg !== 'object' || !cfg.file) continue;
      const cols = Math.max(1, Number(cfg.cols) || 1);
      const rows = Math.max(1, Number(cfg.rows) || 1);
      const frames = Math.max(1, Number(cfg.frames) || (cols * rows));
      const startFrame = Math.max(0, Math.min(frames - 1, Number(cfg.startFrame) || 0));
      const endFrame = Math.max(startFrame, Math.min(frames - 1, cfg.endFrame != null ? Number(cfg.endFrame) : frames - 1));
      const fps = Math.max(1, Number(cfg.fps) || 24);
      const additive = !!cfg.additive;
      const src = cfg.file.startsWith('/') ? cfg.file : `/assets/particlefx/${cfg.file}`;

      const prev = flipbookDefs[key];
      let img;
      if (prev && prev._src === src) {
        img = prev.img;
      } else {
        img = new Image();
        img.src = src;
      }

      const cellW = Number(cfg.cellW) || 0;
      const cellH = Number(cfg.cellH) || 0;
      flipbookDefs[key] = {
        key,
        file: cfg.file,
        _src: src,
        cols,
        rows,
        frames,
        startFrame,
        endFrame,
        fps,
        additive,
        cellW,
        cellH,
        aspect: Number(cfg.aspect) || (cellW && cellH ? cellW / cellH : 1),
        img
      };
    }
  }

  function loadParticleFXManifest() {
    if (typeof fetch !== 'function') return Promise.resolve();
    return fetch('/assets/particlefx/manifest.json?v=9')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) registerFlipbooksFromManifest(data);
      })
      .catch(() => {});
  }

  loadParticleFXManifest();

  function getFlipbook(key) {
    const def = flipbookDefs[key];
    if (!def || !def.img || !def.img.complete || def.img.naturalWidth === 0) return null;
    return def;
  }

  function getAnimeImg(name) {
    const img = rawAnime[name];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  function getTintedKenney(name, color) {
    const img = rawKenney[name];
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    const key = `k_${name}_${color}`;
    if (tintCache[key]) return tintCache[key];

    const size = 64;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, size, size);
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, size, size);

    if (Object.keys(tintCache).length > 240) {
      for (const k of Object.keys(tintCache).slice(0, 60)) delete tintCache[k];
    }
    tintCache[key] = off;
    return off;
  }

  function getTintedAnimeSlash(name, color) {
    const img = getAnimeImg(name);
    if (!img) return null;
    if (!color || color === 'none') return img;
    const key = `as_${name}_${color}`;
    if (tintCache[key]) return tintCache[key];

    const w = Math.min(200, img.naturalWidth);
    const h = Math.round(img.naturalHeight * (w / img.naturalWidth));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, w, h);
    octx.globalCompositeOperation = 'source-atop';
    octx.globalAlpha = 0.72;
    octx.fillStyle = color;
    octx.fillRect(0, 0, w, h);
    octx.globalCompositeOperation = 'lighter';
    octx.globalAlpha = 0.45;
    octx.drawImage(img, 0, 0, w, h);

    if (Object.keys(tintCache).length > 240) {
      for (const k of Object.keys(tintCache).slice(0, 60)) delete tintCache[k];
    }
    tintCache[key] = off;
    return off;
  }

  class VFXManager {
    constructor() {
      this.particles = [];
      this.flashes = [];
      this.novas = [];
      this.bolts = [];
      this.crystals = [];
      this.anims = [];      // Multi-frame anime sequences
      this.flipbooks = [];  // ParticleFX Studio multi-frame grid spritesheets
      this.rings = [];      // Crisp procedural Mach cones / shock ripples
      this.casings = [];    // Spinning brass / shotgun shell casings
      this.quality = 'high';
      this.slashCounter = 0;
    }

    reloadManifest() {
      return loadParticleFXManifest();
    }

    getFlipbookKeys() {
      return Object.keys(flipbookDefs);
    }

    getFlipbookDef(key) {
      return getFlipbook(key);
    }

    getSprite(name) {
      return getAnimeImg(name);
    }

    setQuality(q) {
      this.quality = q === 'turbo' ? 'turbo' : 'high';
      const maxP = this.quality === 'turbo' ? 75 : 185;
      const maxF = this.quality === 'turbo' ? 24 : 52;
      if (this.particles.length > maxP) this.particles.splice(0, this.particles.length - maxP);
      if (this.flipbooks.length > maxF) this.flipbooks.splice(0, this.flipbooks.length - maxF);
    }

    clear() {
      this.particles.length = 0;
      this.flashes.length = 0;
      this.novas.length = 0;
      this.bolts.length = 0;
      this.crystals.length = 0;
      this.anims.length = 0;
      this.flipbooks.length = 0;
      this.rings.length = 0;
      this.casings.length = 0;
    }

    // === FLIPBOOK SPRITESHEET PLAYER (preserves natural cell aspect ratio automatically!) ===
    spawnFlipbook(key, opts = {}) {
      let def = flipbookDefs[key];
      if (!def && opts.fallback) {
        key = opts.fallback;
        def = flipbookDefs[key];
      }
      if (!def) return false;
      const maxF = this.quality === 'turbo' ? 24 : 52;
      if (this.flipbooks.length >= maxF) this.flipbooks.shift();

      const startFrame = opts.startFrame != null ? opts.startFrame : def.startFrame;
      const endFrame = opts.endFrame != null ? opts.endFrame : def.endFrame;
      const activeCount = Math.max(1, endFrame - startFrame + 1);
      const fps = opts.fps || def.fps || 24;
      const life = opts.life || (activeCount / fps);

      const aspect = def.aspect || (def.cellW && def.cellH ? def.cellW / def.cellH : 1);
      let w, h;
      if (opts.size != null) {
        if (aspect >= 1) { w = opts.size; h = opts.size / aspect; }
        else { h = opts.size; w = opts.size * aspect; }
      } else if (opts.w != null && opts.h != null) {
        w = opts.w; h = opts.h;
      } else if (opts.w != null) {
        w = opts.w; h = opts.w / aspect;
      } else if (opts.h != null) {
        h = opts.h; w = opts.h * aspect;
      } else {
        w = 180; h = 180 / aspect;
      }

      this.flipbooks.push({
        key,
        x: opts.x || 0,
        y: opts.y || 0,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        w,
        h,
        anchorX: opts.anchorX ?? 0.5,
        anchorY: opts.anchorY ?? 0.5,
        facing: opts.facing || 1,
        rot: opts.rot || 0,
        vrot: opts.vrot || 0,
        startFrame,
        endFrame,
        life,
        maxLife: life,
        scaleFrom: opts.scaleFrom ?? 0.94,
        scaleTo: opts.scaleTo ?? 1.12,
        additive: opts.additive != null ? opts.additive : def.additive,
        alpha: opts.alpha ?? 0.98
      });
      return true;
    }

    // Continuously looping flipbook drawn inline for moving entities (shields, black holes!)
    drawLoopingFlipbook(ctx, key, x, y, size, timeSec, opts = {}) {
      const def = getFlipbook(key);
      if (!def) return false;
      const start = opts.startFrame != null ? opts.startFrame : def.startFrame;
      const end = opts.endFrame != null ? opts.endFrame : def.endFrame;
      const count = Math.max(1, end - start + 1);
      const fps = opts.fps || def.fps || 24;
      const frame = start + (Math.floor(Math.max(0, timeSec) * fps) % count);
      const col = frame % def.cols;
      const row = Math.floor(frame / def.cols);
      const fw = def.img.naturalWidth / def.cols;
      const fh = def.img.naturalHeight / def.rows;
      const additive = opts.additive != null ? opts.additive : def.additive;
      const aspect = fw / fh;
      let w, h;
      if (opts.w != null && opts.h != null) {
        w = opts.w; h = opts.h;
      } else if (aspect >= 1) {
        w = size; h = size / aspect;
      } else {
        h = size; w = size * aspect;
      }

      ctx.save();
      ctx.translate(x, y);
      if (opts.rot) ctx.rotate(opts.rot);
      if (opts.facing && opts.facing < 0) ctx.scale(-1, 1);
      ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
      ctx.globalAlpha = opts.alpha ?? 0.94;
      const ax = opts.anchorX ?? 0.5;
      const ay = opts.anchorY ?? 0.5;
      ctx.drawImage(def.img, col * fw, row * fh, fw, fh, -w * ax, -h * ay, w, h);
      ctx.restore();
      return true;
    }

    spawnAnim(opts) {
      if (this.anims.length > 40) this.anims.shift();
      this.anims.push({
        x: opts.x,
        y: opts.y,
        frames: opts.frames,
        w: opts.w || 160,
        h: opts.h || 160,
        anchorY: opts.anchorY ?? 0.5,
        facing: opts.facing || 1,
        rot: opts.rot || 0,
        life: opts.life || 0.36,
        maxLife: opts.life || 0.36,
        scaleFrom: opts.scaleFrom ?? 0.72,
        scaleTo: opts.scaleTo ?? 1.25,
        additive: opts.additive !== false,
        alpha: opts.alpha ?? 0.94,
        tint: opts.tint || null
      });
    }

    spawnRing(x, y, { r0 = 10, r1 = 80, color = '#ffffff', width = 4, life = 0.24, stretchX = 1, stretchY = 1, rot = 0, additive = true, alpha = 0.85 } = {}) {
      if (this.rings.length > 38) this.rings.shift();
      this.rings.push({ x, y, r0, r1, color, width, life, maxLife: life, stretchX, stretchY, rot, additive, alpha });
    }

    spawnCasing(x, y, facing, color = '#e9c46a', len = 7, thick = 3) {
      if (this.quality === 'turbo') return;
      if (this.casings.length > 34) this.casings.shift();
      this.casings.push({
        x, y,
        vx: -facing * (65 + Math.random() * 95) + (Math.random() - 0.5) * 35,
        vy: -165 - Math.random() * 110,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 14),
        color, len, thick,
        life: 0.75 + Math.random() * 0.25,
        maxLife: 1.0
      });
    }

    spawnParticle(opts) {
      const maxP = this.quality === 'turbo' ? 75 : 185;
      if (this.particles.length >= maxP) this.particles.shift();
      this.particles.push({
        x: opts.x, y: opts.y,
        vx: opts.vx || 0, vy: opts.vy || 0,
        gravity: opts.gravity ?? 260,
        size: opts.size || 26,
        endSize: opts.endSize ?? (opts.size || 26) * 1.35,
        rot: opts.rot ?? Math.random() * Math.PI * 2,
        vrot: opts.vrot ?? (Math.random() - 0.5) * 5,
        life: opts.life || 0.4,
        maxLife: opts.life || 0.4,
        sprite: opts.sprite || 'spark_01',
        color: opts.color || '#ffd166',
        alpha: opts.alpha ?? 0.85,
        additive: opts.additive !== false,
        useRot: !!opts.useRot
      });
    }

    spawnBurst(x, y, { sprite = 'spark_01', color = '#ffd166', count = 9, speed = 240, size = 24, life = 0.42, gravity = 220, additive = true, alpha = 0.85 } = {}) {
      const actualCount = this.quality === 'turbo' ? Math.max(3, Math.ceil(count * 0.45)) : count;
      for (let i = 0; i < actualCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.3 + Math.random() * 0.85) * speed;
        this.spawnParticle({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 35, gravity,
          size: size * (0.75 + Math.random() * 0.65),
          life: life * (0.7 + Math.random() * 0.5),
          sprite, color, additive, alpha
        });
      }
    }

    spawnCone(x, y, facing, { sprite = 'spark_01', color = '#ffd166', count = 8, spread = 0.45, minSpeed = 160, maxSpeed = 380, size = 22, endSize = 6, life = 0.26, gravity = 160, additive = true, alpha = 0.88 } = {}) {
      const n = this.quality === 'turbo' ? Math.max(2, Math.ceil(count * 0.4)) : count;
      for (let i = 0; i < n; i++) {
        const a = (Math.random() - 0.5) * spread * 2;
        const sp = minSpeed + Math.random() * (maxSpeed - minSpeed);
        this.spawnParticle({
          x, y,
          vx: Math.cos(a) * sp * facing,
          vy: Math.sin(a) * sp,
          gravity, size: size * (0.7 + Math.random() * 0.55), endSize,
          life: life * (0.7 + Math.random() * 0.5),
          sprite, color, additive, alpha
        });
      }
    }

    // === 22-WEAPON DISTINCT MUZZLE & SHOOT VFX ===
    spawnMuzzle(x, y, facing, vfx, color, glow, weaponId) {
      if (this.flashes.length > 26) this.flashes.shift();
      const bigGun = vfx === 'buckshot' || vfx === 'rocket' || vfx === 'rail' || vfx === 'glacier' || vfx === 'grenade' || vfx === 'plasma';
      this.flashes.push({
        x, y, facing,
        sprite: bigGun ? 'muzzle_04' : 'muzzle_01',
        color: glow || color || '#ffd166',
        size: bigGun ? 64 : 44,
        life: 0.09, maxLife: 0.09
      });

      // Genuine ParticleFX Studio directional muzzle flashes!
      if (vfx === 'ray' || vfx === 'plasma' || vfx === 'acid') {
        this.spawnFlipbook('plasma_muzzle', {
          x, y, facing,
          w: vfx === 'plasma' ? 145 : 105,
          anchorX: 0.12, anchorY: 0.5,
          life: 0.20, scaleFrom: 0.9, scaleTo: 1.15
        });
      } else if (vfx === 'buckshot' || vfx === 'rocket' || vfx === 'rail' || vfx === 'grenade' || vfx === 'gatling' || vfx === 'scrap' || vfx === 'magma' || vfx === 'fire') {
        this.spawnFlipbook('muzzle_flash', {
          x: x - facing * 4, y, facing,
          w: bigGun ? 150 : (vfx === 'gatling' ? 88 : 112),
          anchorX: 0.22, anchorY: 0.42,
          life: bigGun ? 0.28 : 0.20,
          scaleFrom: 0.85, scaleTo: 1.18
        });
      }

      if (vfx === 'buckshot') {
        // Pirate Shotgun: HUGE directional blast + powder smoke + red shell casing + shock ring!
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: 46, color: '#ffe66d', width: 4.5, life: 0.18, stretchX: 0.45, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#ffd166', count: 11, spread: 0.42, minSpeed: 240, maxSpeed: 460, size: 22, life: 0.22, gravity: 120 });
        this.spawnCone(x + facing * 6, y, facing, { sprite: 'smoke_04', color: '#cccccc', count: 5, spread: 0.35, minSpeed: 70, maxSpeed: 165, size: 26, endSize: 48, life: 0.38, gravity: -40, additive: false, alpha: 0.42 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#e63946', 9, 4);
      } else if (vfx === 'rail') {
        // Arctic Sniper: Supersonic Mach vapor cones + ice-white spark lance + gleaming brass casing!
        this.spawnRing(x + facing * 12, y, { r0: 6, r1: 60, color: '#e0fbfc', width: 5, life: 0.24, stretchX: 0.35, stretchY: 1.25 });
        this.spawnRing(x + facing * 34, y, { r0: 4, r1: 40, color: '#90e0ef', width: 3.5, life: 0.20, stretchX: 0.35, stretchY: 1.1 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: '#e0fbfc', count: 10, spread: 0.18, minSpeed: 300, maxSpeed: 540, size: 24, life: 0.24, gravity: 0 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#ffd166', 10, 3);
      } else if (vfx === 'glacier') {
        // Glacier Sniper: Crystalline Mach ice ring + ice shard pop!
        this.spawnFlipbook('ice_burst', { x: x + facing * 10, y, size: 75, life: 0.26 });
        this.spawnRing(x + facing * 10, y, { r0: 8, r1: 52, color: '#90e0ef', width: 4.5, life: 0.24, stretchX: 0.4, stretchY: 1.2 });
        this.spawnCone(x, y, facing, { sprite: 'star_08', color: '#caf0f8', count: 9, spread: 0.24, minSpeed: 220, maxSpeed: 420, size: 26, life: 0.30, gravity: 35 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#a8dadc', 10, 3);
      } else if (vfx === 'grenade') {
        // Hazard Launcher: Heavy thump ring + pressurized smoke + hazard yellow sparks!
        this.spawnRing(x + facing * 8, y, { r0: 8, r1: 48, color: '#ffb703', width: 5, life: 0.22, stretchX: 0.5, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#8d99ae', count: 6, spread: 0.36, minSpeed: 80, maxSpeed: 190, size: 28, endSize: 52, life: 0.42, gravity: -35, additive: false, alpha: 0.45 });
        this.spawnCone(x, y, facing, { sprite: 'spark_01', color: '#ffb703', count: 8, spread: 0.4, minSpeed: 180, maxSpeed: 340, size: 22, life: 0.24, gravity: 220 });
      } else if (vfx === 'rocket') {
        // Shark RPG: Forward shock cone + roaring fiery BACKBLAST behind shooter!
        this.spawnRing(x + facing * 10, y, { r0: 10, r1: 58, color: '#ffca3a', width: 5.5, life: 0.24, stretchX: 0.45, stretchY: 1.2 });
        this.spawnFlipbook('explosion_fire', { x: x - facing * 42, y, size: 88, life: 0.30, alpha: 0.8 });
        this.spawnCone(x - facing * 42, y, -facing, { sprite: 'fire_01', color: '#ff6b35', count: 9, spread: 0.42, minSpeed: 160, maxSpeed: 340, size: 32, endSize: 12, life: 0.28, gravity: -40 });
        this.spawnCone(x - facing * 42, y, -facing, { sprite: 'smoke_04', color: '#aaaaaa', count: 7, spread: 0.45, minSpeed: 100, maxSpeed: 240, size: 30, endSize: 58, life: 0.45, gravity: -50, additive: false, alpha: 0.45 });
      } else if (vfx === 'gatling') {
        // Crimson Minigun: Rapid hot crimson-gold spark jet + spinning brass casings!
        this.spawnCone(x, y, facing, { sprite: 'spark_01', color: '#ffbe0b', count: 5, spread: 0.34, minSpeed: 220, maxSpeed: 400, size: 19, life: 0.16, gravity: 140 });
        this.spawnCasing(x - facing * 16, y - 2, facing, '#ffbe0b', 7, 2.5);
      } else if (vfx === 'scrap') {
        // Wasteland AK: Gritty amber-orange sparks + gunsmoke + brass AK casing!
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#f4a261', count: 6, spread: 0.32, minSpeed: 200, maxSpeed: 370, size: 21, life: 0.20, gravity: 180 });
        this.spawnCasing(x - facing * 16, y - 4, facing, '#e9c46a', 8, 2.8);
      } else if (vfx === 'water') {
        // Shark Rifle: Pressurized aqua water jet spray + foam ring!
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: 38, color: '#90e0ef', width: 3.5, life: 0.18, stretchX: 0.5, stretchY: 1.1 });
        this.spawnCone(x, y, facing, { sprite: 'circle_02', color: '#00b4d8', count: 7, spread: 0.36, minSpeed: 170, maxSpeed: 340, size: 18, endSize: 6, life: 0.26, gravity: 280 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: '#caf0f8', count: 4, spread: 0.25, minSpeed: 200, maxSpeed: 350, size: 16, life: 0.20, gravity: 180 });
      } else if (vfx === 'fire' || vfx === 'magma') {
        this.spawnCone(x, y, facing, { sprite: 'flame_01', color: '#ff5400', count: 7, spread: 0.38, minSpeed: 140, maxSpeed: 280, size: 30, endSize: 10, life: 0.30, gravity: -140 });
        if (vfx === 'magma') this.spawnCasing(x - facing * 16, y - 3, facing, '#ff9f1c', 8, 2.8);
      } else if (vfx === 'ice') {
        this.spawnRing(x + facing * 6, y, { r0: 5, r1: 34, color: '#caf0f8', width: 3, life: 0.18 });
        this.spawnCone(x, y, facing, { sprite: 'star_04', color: '#caf0f8', count: 6, spread: 0.36, minSpeed: 140, maxSpeed: 290, size: 22, life: 0.30, gravity: 40 });
      } else if (vfx === 'acid') {
        this.spawnCone(x, y, facing, { sprite: 'smoke_07', color: '#80ed99', count: 6, spread: 0.36, minSpeed: 120, maxSpeed: 240, size: 24, life: 0.30, gravity: 240 });
      } else if (vfx === 'void') {
        this.spawnRing(x + facing * 6, y, { r0: 30, r1: 6, color: '#c77dff', width: 3.5, life: 0.20 });
        this.spawnCone(x, y, facing, { sprite: 'magic_02', color: '#c77dff', count: 6, spread: 0.4, minSpeed: 130, maxSpeed: 260, size: 26, life: 0.30, gravity: 0 });
      } else if (vfx === 'ray' || vfx === 'plasma' || vfx === 'lightning') {
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: vfx === 'plasma' ? 50 : 36, color: color || '#00f5d4', width: 4, life: 0.20, stretchX: 0.5, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: glow || color || '#00f5d4', count: 7, spread: 0.35, minSpeed: 180, maxSpeed: 360, size: 24, life: 0.24, gravity: 0 });
        if (vfx === 'lightning') {
          this.spawnLightning(x, y, x + facing * (55 + Math.random() * 45), y + (Math.random() - 0.5) * 45, { color: '#ffee32', width: 2.6, life: 0.14, branches: 1 });
        }
      } else {
        this.spawnCone(x, y, facing, { sprite: 'spark_01', color: glow || '#ffd166', count: 5, spread: 0.35, minSpeed: 160, maxSpeed: 300, size: 20, life: 0.22, gravity: 180 });
      }
    }

    // === MULTI-FRAME PARTICLEFX SWORD & CLAW SLASHES (ALL 5 MELEE WEAPONS — ZERO CROPPED EDGES!) ===
    spawnSlash(x, y, facing, range, color, glow, vfx) {
      const sz = Math.max(155, (range || 70) * 2.35);
      // Ferocious fiery beast claw slash for Magma Fang & Viking Axe; razor anime sword arc for Steel/Void/Gold!
      const fbKey = (vfx === 'fire' || vfx === 'heavy') ? 'beast_claw_slash' : 'slash_anime';

      this.spawnFlipbook(fbKey, {
        x: x + facing * 14,
        y: y - 4,
        facing,
        size: sz,
        life: 0.26,
        scaleFrom: 0.88,
        scaleTo: 1.18,
        alpha: 0.98
      });

      // Clean uncropped Kenney tinted slash arc particle for unmistakable per-blade color distinction!
      const slashSprite = (this.slashCounter++ % 2 === 0) ? 'slash_01' : 'slash_02';
      const bladeColor = vfx === 'fire' ? '#ff5400'
        : vfx === 'void' ? '#c77dff'
        : vfx === 'gold' ? '#ffd60a'
        : vfx === 'heavy' ? '#ff9f1c'
        : (glow || color || '#4cc9f0');
      this.spawnParticle({
        x: x + facing * 14,
        y: y - 4,
        vx: facing * 35,
        vy: 0,
        gravity: 0,
        size: sz * 0.72,
        endSize: sz * 0.96,
        rot: facing > 0 ? -0.35 : Math.PI + 0.35,
        vrot: facing * 3.8,
        life: 0.20,
        sprite: slashSprite,
        color: bladeColor,
        alpha: 0.82,
        additive: true,
        useRot: true
      });

      if (vfx === 'gold') {
        this.spawnFlipbook('gold_burst', { x: x + facing * 14, y, size: 120, life: 0.28, alpha: 0.9 });
      } else if (vfx === 'void') {
        this.spawnRing(x + facing * 14, y, { r0: 14, r1: 68, color: '#c77dff', width: 4.5, life: 0.22 });
      } else if (vfx === 'heavy') {
        this.spawnRing(x + facing * 16, y, { r0: 14, r1: 74, color: '#ff9f1c', width: 5, life: 0.22 });
      }

      const sp = vfx === 'fire' ? 'flame_01' : vfx === 'void' ? 'magic_02' : vfx === 'gold' ? 'star_08' : 'spark_06';
      this.spawnCone(x, y, facing, { sprite: sp, color: glow || color, count: 9, spread: 0.65, minSpeed: 160, maxSpeed: 340, size: 26, life: 0.28, gravity: 70 });
    }

    // === DRAMATIC 22-WEAPON SKILL ACTIVATION VFX (ALL 29 PARTICLEFX STUDIO SHEETS!) ===
    spawnSkill(x, y, vfx, color, glow, weaponId, facing = 1) {
      // Crisp ParticleFX Energy Shockwave + anime starburst activation pop!
      this.spawnFlipbook('shockwave', { x, y, size: 185, life: 0.34, scaleFrom: 0.75, scaleTo: 1.32 });
      this.spawnFlipbook('hit_spark', { x, y: y - 4, size: 155, life: 0.28 });

      if (weaponId === 'dragon_pistol') {
        // Dragon Pistol: Roaring ParticleFX Dragon Fire Cone shooting forward from muzzle!
        this.spawnFlipbook('dragon_fire_cone', {
          x: x + facing * 16, y: y - 4, facing,
          w: 280, anchorX: 0.14, anchorY: 0.56,
          life: 0.72, scaleFrom: 0.9, scaleTo: 1.2
        });
        this.spawnBurst(x + facing * 40, y, { sprite: 'flame_03', color: '#ff6b35', count: 14, speed: 300, size: 36, life: 0.45, gravity: -120 });
      } else if (weaponId === 'magma_fang') {
        // Magma Fang: Fire Dash (Flash Step + Fire Pillar + Beast Claw Slash!)
        this.spawnFlipbook('flash_step', { x, y, facing, w: 220, anchorX: 0.2, life: 0.32 });
        this.spawnFlipbook('fire_vortex', { x, y: y + 20, h: 240, anchorY: 0.88, life: 0.68 });
        this.spawnFlipbook('beast_claw_slash', { x: x + facing * 28, y, facing, size: 195, life: 0.30 });
      } else if (vfx === 'fire' || vfx === 'magma') {
        // Magma AR Meteor Rain: Towering Fire Pillar + Crisp Fire Blast!
        this.spawnFlipbook('fire_vortex', { x, y: y + 22, h: 260, anchorY: 0.88, life: 0.78 });
        this.spawnFlipbook('explosion_fire', { x: x + facing * 24, y, size: 195, life: 0.48 });
      } else if (vfx === 'acid') {
        // Toxic SMG Acid Storm: Huge Billowing ParticleFX Poison Nova!
        this.spawnFlipbook('explosion_toxic', { x: x + facing * 20, y: y + 8, w: 290, anchorY: 0.68, life: 0.74 });
      } else if (vfx === 'water') {
        // Shark Rifle Dash Bite: Water Tornado + Flash Step Dash!
        this.spawnFlipbook('flash_step', { x, y, facing, w: 230, anchorX: 0.2, life: 0.32 });
        this.spawnFlipbook('water_splash', { x: x + facing * 42, y: y + 24, h: 255, anchorY: 0.86, life: 0.74 });
      } else if (vfx === 'lightning') {
        // Tesla Gun Thunder Storm: Chain Lightning Web + Electric Dome!
        this.spawnFlipbook('explosion_electric', { x, y, w: 260, life: 0.48 });
        this.spawnAnim({ x, y: y + 22, frames: ['dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'], w: 235, h: 185, anchorY: 0.9, life: 0.44, additive: true });
      } else if (vfx === 'plasma' || vfx === 'ray') {
        // Plasma Cannon Hyper Beam / Ray Gun Shock Pulse: Plasma Rifle Burst + Chain Lightning + Electric Dome!
        this.spawnFlipbook('plasma_muzzle', { x: x + facing * 12, y, facing, w: 245, anchorX: 0.1, life: 0.34 });
        this.spawnFlipbook('explosion_electric', { x: x + facing * 26, y, w: 220, life: 0.38 });
        this.spawnAnim({ x, y: y + 22, frames: ['dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'], w: 220, h: 175, anchorY: 0.9, life: 0.42, additive: true });
      } else if (vfx === 'ice' || vfx === 'glacier') {
        // Frost Pistol / Frost Bow / Glacier Sniper: Ice Block Shatter + Cel Ice Shards + Frost Wave!
        this.spawnFlipbook('ice_block_shatter', { x, y, w: 240, life: 0.56 });
        if (vfx === 'glacier') {
          this.spawnFlipbook('cel_ice_shards', { x: x + facing * 34, y: y + 22, w: 220, anchorY: 0.82, life: 0.58 });
        }
      } else if (vfx === 'void') {
        // Void Rifle Black Hole / Void Blade Blink Slash: Flash Step + Void Collapse Implosion!
        if (weaponId === 'void_blade') {
          this.spawnFlipbook('flash_step', { x: x - facing * 40, y, facing, w: 250, anchorX: 0.25, life: 0.34 });
        }
        this.spawnFlipbook('void_collapse', { x, y, size: 250, life: 0.68 });
      } else if (vfx === 'gold') {
        // Pharaoh Dagger Golden Whirlwind: Cyclone Whirlwind + Gold Burst!
        this.spawnFlipbook('whirlwind', { x, y: y + 12, w: 280, anchorY: 0.65, life: 0.62 });
        this.spawnFlipbook('gold_burst', { x, y, size: 260, life: 0.52 });
      } else if (vfx === 'buckshot' || vfx === 'rocket' || vfx === 'grenade') {
        // Pirate Cannon / Shark Mega Rocket / Hazard Grenade Barrage: Bomb Blast + Smoke Cone!
        this.spawnFlipbook('explosion_fire', { x: x + facing * 24, y, size: 190, life: 0.45 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#cccccc', count: 8, spread: 0.5, minSpeed: 100, maxSpeed: 240, size: 32, endSize: 60, life: 0.48, gravity: -45, additive: false, alpha: 0.48 });
      } else if (vfx === 'gatling' || vfx === 'scrap') {
        // Crimson Minigun Overdrive / Wasteland AK Scrap Storm: Huge Rifle Muzzle + Brass Shower!
        this.spawnFlipbook('muzzle_flash', { x: x + facing * 12, y, facing, w: 220, anchorX: 0.2, anchorY: 0.44, life: 0.34 });
        this.spawnFlipbook('whirlwind', { x, y: y + 10, w: 195, life: 0.42, alpha: 0.72 });
        for (let k = 0; k < 6; k++) this.spawnCasing(x - facing * 10, y - 4, facing, vfx === 'gatling' ? '#ffbe0b' : '#f4a261', 8, 3);
      } else if (vfx === 'rail') {
        // Arctic Sniper Armor-Piercing Rail Beam: Flash Step + Mach Shock Cones + Plasma Splash!
        this.spawnFlipbook('flash_step', { x: x + facing * 24, y, facing, w: 270, anchorX: 0.15, life: 0.34 });
        this.spawnRing(x + facing * 24, y, { r0: 10, r1: 115, color: '#e0fbfc', width: 6, life: 0.30, stretchX: 0.35, stretchY: 1.35 });
        this.spawnRing(x + facing * 64, y, { r0: 6, r1: 78, color: '#90e0ef', width: 4, life: 0.26, stretchX: 0.35, stretchY: 1.2 });
      } else if (vfx === 'steel' || vfx === 'heavy') {
        // Tactical Knife Fan / Viking Axe Cyclone: Slash + Whirlwind!
        this.spawnFlipbook(vfx === 'heavy' ? 'beast_claw_slash' : 'slash_anime', { x: x + facing * 18, y, facing, size: 215, life: 0.30 });
        this.spawnFlipbook('whirlwind', { x, y: y + 10, w: 205, life: 0.45 });
      }

      const sp = vfx === 'fire' || vfx === 'magma' ? 'flame_03'
        : vfx === 'ice' || vfx === 'glacier' ? 'star_08'
        : vfx === 'acid' ? 'smoke_07'
        : vfx === 'void' ? 'twirl_02'
        : vfx === 'water' ? 'circle_02'
        : 'magic_05';
      this.spawnBurst(x, y, { sprite: sp, color: glow || color || '#ffd166', count: 14, speed: 285, size: 36, life: 0.44, gravity: 45, alpha: 0.82 });
    }

    spawnNova(x, y, radius, color, glow, vfx) {
      const sz = (radius || 140) * 2.2;
      if (vfx === 'ice') {
        this.spawnFlipbook('ice_block_shatter', { x, y, w: sz, life: 0.58 });
        this.spawnFlipbook('ice_burst', { x, y, size: sz * 0.85, life: 0.48 });
      } else if (vfx === 'water') {
        this.spawnFlipbook('water_splash', { x, y: y + 22, h: sz * 1.05, anchorY: 0.86, life: 0.68 });
        this.spawnRing(x, y, { r0: 14, r1: radius || 130, color: '#90e0ef', width: 5.5, life: 0.34 });
      } else if (vfx === 'ray' || vfx === 'lightning') {
        this.spawnFlipbook('explosion_electric', { x, y, w: sz, life: 0.46 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.9, life: 0.38 });
      } else if (vfx === 'fire') {
        this.spawnFlipbook('explosion_fire', { x, y, size: sz * 0.98, life: 0.52 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.9, life: 0.40 });
      } else if (vfx === 'void') {
        this.spawnFlipbook('void_collapse', { x, y, size: sz, life: 0.66 });
      } else if (vfx === 'gold') {
        this.spawnFlipbook('whirlwind', { x, y: y + 10, w: sz * 1.05, life: 0.58 });
        this.spawnFlipbook('gold_burst', { x, y, size: sz, life: 0.52 });
      } else {
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.92, life: 0.38 });
        this.novas.push({ x, y, maxR: radius || 140, sprite: 'circle_05', color: color || '#48cae4', glow: glow || color, life: 0.40, maxLife: 0.40 });
      }
      const pSprite = vfx === 'ice' ? 'star_04' : vfx === 'fire' ? 'fire_01' : vfx === 'void' ? 'magic_02' : vfx === 'water' ? 'circle_02' : 'spark_04';
      this.spawnBurst(x, y, { sprite: pSprite, color: glow || color, count: 14, speed: 300, size: 32, life: 0.44, gravity: 40, alpha: 0.8 });
    }

    // === HUGE ANIME SKY LIGHTNING STRIKE (ParticleFX Anime Lightning Strike + 10-frame Bolt + Electric Dome!) ===
    spawnSkyLightning(x, y) {
      this.spawnFlipbook('lightning_strike', {
        x, y: y + 26,
        size: 330,
        anchorY: 0.78,
        life: 0.62
      });
      this.spawnAnim({
        x, y: y + 26,
        frames: ['bolt_0', 'bolt_1', 'bolt_2', 'bolt_3', 'bolt_4', 'bolt_5', 'bolt_6', 'bolt_7', 'bolt_8', 'bolt_9'],
        w: 205, h: 430, anchorY: 0.96, life: 0.46, scaleFrom: 0.9, scaleTo: 1.15, additive: true
      });
      this.spawnFlipbook('explosion_electric', { x, y, w: 230, life: 0.42 });
      this.spawnBurst(x, y, { sprite: 'spark_04', color: '#9bf6ff', count: 14, speed: 320, size: 34, life: 0.42, gravity: 40 });
    }

    // === ANIMATED CEL-SHADED ICE PILLAR ERUPTION (Frost Bow Băng Trụ!) ===
    spawnIcePillar(x, y) {
      this.spawnFlipbook('cel_ice_shards', {
        x, y: y + 18,
        w: 215,
        anchorY: 0.80,
        life: 0.68
      });
      this.spawnFlipbook('ice_burst', {
        x, y: y - 18,
        size: 135,
        life: 0.45
      });
      this.spawnIceCrystals(x, y, { radius: 98, count: 5, up: true });
    }

    // === DISTINCT PER-ELEMENT IMPACT / HIT VFX ===
    spawnHit(x, y, vfx, color, strong) {
      // Crisp ParticleFX single-hit impacts tailored to every damage type!
      if (vfx === 'ice' || vfx === 'glacier') {
        this.spawnFlipbook('ice_burst', { x, y, size: strong ? 165 : 112, life: 0.36 });
        if (strong) this.spawnFlipbook('ice_block_shatter', { x, y, w: 170, life: 0.46 });
      } else if (vfx === 'fire' || vfx === 'magma') {
        this.spawnFlipbook('explosion_fire', { x, y, size: strong ? 155 : 105, life: 0.36 });
      } else if (vfx === 'acid') {
        this.spawnFlipbook('poison_hit', { x, y, size: strong ? 155 : 110, life: 0.40 });
      } else if (vfx === 'plasma' || vfx === 'ray' || vfx === 'ray_big' || vfx === 'water') {
        this.spawnFlipbook('plasma_splash', { x, y, w: strong ? 185 : 130, life: 0.36 });
      } else if (vfx === 'lightning') {
        this.spawnFlipbook('explosion_electric', { x, y, w: strong ? 175 : 120, life: 0.32 });
      } else if (vfx === 'void' || vfx === 'void_orb') {
        this.spawnFlipbook('void_collapse', { x, y, size: strong ? 165 : 115, life: 0.42 });
      } else {
        // Normal gunfire / steel / buckshot / minigun / AK / sniper crisp ParticleFX Bullet Hit Spark!
        this.spawnFlipbook('bullet_hit_spark', { x, y, size: strong ? 165 : 115, life: 0.28 });
      }

      if (strong) {
        this.spawnFlipbook('hit_spark', { x, y, size: 175, life: 0.30 });
        this.spawnRing(x, y, { r0: 10, r1: 68, color: color || '#ffd166', width: 4.5, life: 0.22 });
      }

      const sp = vfx === 'ice' || vfx === 'glacier' ? 'star_04'
        : vfx === 'fire' || vfx === 'magma' ? 'flame_01'
        : vfx === 'acid' ? 'smoke_07'
        : vfx === 'void' ? 'magic_02'
        : vfx === 'water' ? 'circle_02'
        : 'spark_06';
      this.spawnBurst(x, y, {
        sprite: sp, color: color || '#ffd166',
        count: strong ? 11 : 5, speed: strong ? 305 : 190,
        size: strong ? 30 : 21, life: strong ? 0.35 : 0.23, gravity: 120, alpha: 0.88
      });
    }

    // === ELEMENTAL & OVERLOAD NUKE MULTI-FRAME EXPLOSIONS ===
    spawnExplosion(x, y, radius, color = '#ff595e', isOverload = false, vfx = 'fire') {
      const sz = (radius || 140) * (isOverload ? 2.45 : 2.15);

      if (isOverload) {
        // >300% OVERLOAD KO: GIGANTIC ParticleFX Nuke Mushroom Cloud + Lightning Kill Finisher!
        this.spawnFlipbook('nuke_overload', { x, y: y + 48, h: sz * 0.95, anchorY: 0.88, life: 1.05, scaleFrom: 0.85, scaleTo: 1.25 });
        this.spawnFlipbook('lightning_kill', { x, y: y + 26, h: sz * 0.85, anchorY: 0.82, life: 0.82 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 1.1, life: 0.52, scaleFrom: 0.7, scaleTo: 1.45 });
        this.spawnRing(x, y, { r0: 25, r1: sz * 0.72, color: '#ff1e42', width: 9, life: 0.48 });
      } else if (vfx === 'ko') {
        // Dramatic Lightning Kill Finisher + Anime Blast!
        this.spawnFlipbook('lightning_kill', { x, y: y + 24, h: 320, anchorY: 0.82, life: 0.78 });
        this.spawnFlipbook('explosion_fire', { x, y, size: sz * 0.9, life: 0.56 });
        this.spawnFlipbook('shockwave', { x, y, size: sz, life: 0.42 });
      } else if (vfx === 'acid') {
        this.spawnFlipbook('explosion_toxic', { x, y: y + 8, w: sz * 1.1, anchorY: 0.65, life: 0.68 });
      } else if (vfx === 'plasma' || vfx === 'lightning' || vfx === 'ray') {
        this.spawnFlipbook('explosion_electric', { x, y, w: sz * 1.05, life: 0.48 });
        this.spawnFlipbook('plasma_splash', { x, y, w: sz * 0.95, life: 0.44 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.40 });
      } else if (vfx === 'ice' || vfx === 'glacier') {
        this.spawnFlipbook('ice_block_shatter', { x, y, w: sz, life: 0.62 });
        this.spawnFlipbook('ice_burst', { x, y, size: sz * 0.85, life: 0.50 });
        this.spawnIceCrystals(x, y, { radius: (radius || 120) * 0.8, count: 10, up: false });
      } else if (vfx === 'void' || vfx === 'void_orb') {
        this.spawnFlipbook('void_collapse', { x, y, size: sz * 1.05, life: 0.72 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.42 });
      } else if (vfx === 'explosion' || vfx === 'grenade' || vfx === 'rocket' || vfx === 'mega_rocket' || vfx === 'cannon') {
        // Bombs, Hazard Grenades, Shark RPG, Pirate Cannon: Cinematic ParticleFX Bomb Blast + Anime Shockwave!
        this.spawnFlipbook('bomb_blast', { x, y, size: sz * 1.05, life: 0.72, scaleFrom: 0.82, scaleTo: 1.25 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.40 });
      } else {
        // Fire / Magma Meteors: Crisp ParticleFX Anime Blast + Fire Pillar!
        this.spawnFlipbook('explosion_fire', { x, y, size: sz, life: 0.60, scaleFrom: 0.82, scaleTo: 1.24 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.40 });
      }

      const fireCol = vfx === 'void' || vfx === 'void_orb' ? '#c77dff'
        : vfx === 'plasma' || vfx === 'lightning' ? '#00f5d4'
        : vfx === 'acid' ? '#80ed99'
        : color;
      this.spawnBurst(x, y, { sprite: 'fire_01', color: fireCol, count: isOverload ? 18 : 9, speed: isOverload ? 420 : 280, size: isOverload ? 52 : 38, life: 0.46, gravity: -80, alpha: 0.82 });
      this.spawnBurst(x, y, { sprite: 'flame_03', color: '#ffd166', count: isOverload ? 12 : 7, speed: isOverload ? 310 : 210, size: isOverload ? 42 : 30, life: 0.36, gravity: -60, alpha: 0.84 });
    }

    spawnJump(x, y, isDouble) {
      if (isDouble) {
        this.spawnFlipbook('whirlwind', { x, y: y - 4, w: 96, life: 0.30, alpha: 0.82 });
        this.spawnRing(x, y, { r0: 6, r1: 38, color: '#90e0ef', width: 3.5, life: 0.22, stretchX: 1.3, stretchY: 0.45 });
      }
      this.spawnBurst(x, y, {
        sprite: isDouble ? 'circle_02' : 'smoke_04',
        color: isDouble ? '#90e0ef' : '#e9ecef',
        count: 5, speed: 115, size: isDouble ? 24 : 20, life: 0.26, gravity: 40, additive: isDouble, alpha: 0.55
      });
    }

    // === ALL-WEAPON PROJECTILE TRAILS ===
    spawnTrail(b) {
      const chance = this.quality === 'turbo' ? 0.16 : 0.40;
      if (Math.random() > chance) return;

      if (b.vfx === 'fire' || b.vfx === 'magma') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.08, vy: -25, gravity: -90, size: b.explosive ? 32 : 22, endSize: 7, life: 0.24, sprite: 'flame_01', color: b.color, alpha: 0.75 });
        if (b.explosive) {
          this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.05, vy: -15, gravity: -50, size: 22, endSize: 40, life: 0.32, sprite: 'smoke_04', color: '#444444', alpha: 0.32, additive: false });
        }
      } else if (b.vfx === 'ice' || b.vfx === 'glacier') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 15, gravity: 40, size: b.vfx === 'glacier' ? 22 : 18, endSize: 5, life: 0.24, sprite: 'star_04', color: '#caf0f8', alpha: 0.75 });
      } else if (b.vfx === 'water') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.06, vy: 10, gravity: 180, size: 17, endSize: 6, life: 0.24, sprite: 'circle_02', color: '#90e0ef', alpha: 0.68 });
      } else if (b.vfx === 'acid') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 35, gravity: 180, size: 18, endSize: 6, life: 0.26, sprite: 'smoke_07', color: '#80ed99', alpha: 0.65 });
      } else if (b.vfx === 'void' || b.vfx === 'void_orb') {
        this.spawnParticle({ x: b.x + (Math.random() - 0.5) * 18, y: b.y + (Math.random() - 0.5) * 18, vx: 0, vy: 0, gravity: 0, size: b.vfx === 'void_orb' ? 32 : 24, endSize: 8, life: 0.26, sprite: 'magic_02', color: '#c77dff', alpha: 0.72 });
      } else if (b.vfx === 'rocket' || b.vfx === 'mega_rocket' || b.vfx === 'cannon' || b.vfx === 'grenade') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.1, vy: -15, gravity: -45, size: b.vfx === 'mega_rocket' ? 34 : 24, endSize: 44, life: 0.36, sprite: 'smoke_04', color: '#cccccc', alpha: 0.36, additive: false });
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.05, vy: 0, gravity: 0, size: b.vfx === 'mega_rocket' ? 30 : 20, endSize: 7, life: 0.20, sprite: 'fire_01', color: b.vfx === 'grenade' ? '#ffb703' : '#ff9f1c', alpha: 0.8 });
      } else if (b.vfx === 'rail') {
        this.spawnRing(b.x, b.y, { r0: 3, r1: 20, color: '#e0fbfc', width: 2.2, life: 0.16, stretchX: 0.4, stretchY: 1.1 });
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 0, gravity: 0, size: 16, endSize: 4, life: 0.18, sprite: 'light_01', color: '#e0fbfc', alpha: 0.72 });
      } else if (b.vfx === 'buckshot' || b.vfx === 'gatling' || b.vfx === 'scrap') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.04, vy: (Math.random() - 0.5) * 30, gravity: 90, size: 14, endSize: 4, life: 0.15, sprite: 'spark_01', color: b.glow || b.color, alpha: 0.65 });
      } else if (b.vfx === 'plasma' || b.vfx === 'ray' || b.vfx === 'ray_big' || b.vfx === 'lightning') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 0, gravity: 0, size: 22, endSize: 6, life: 0.18, sprite: b.vfx === 'lightning' ? 'spark_04' : 'light_01', color: b.color, alpha: 0.7 });
      } else if (b.vfx === 'knife_throw' || b.vfx === 'axe_spin') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 0, gravity: 0, size: b.vfx === 'axe_spin' ? 28 : 18, endSize: 6, life: 0.18, sprite: 'twirl_02', color: b.glow || '#4cc9f0', alpha: 0.65 });
      }
    }

    spawnLightning(x1, y1, x2, y2, { color = '#9bf6ff', core = '#ffffff', width = 4.5, life = 0.24, branches = 2 } = {}) {
      if (this.bolts.length > 20) this.bolts.shift();
      this.bolts.push({ x1, y1, x2, y2, color, core, width, life, maxLife: life, branches: this.quality === 'turbo' ? 0 : branches, path: null, reroll: 0 });
      this.spawnBurst(x2, y2, { sprite: 'spark_04', color, count: 6, speed: 240, size: 24, life: 0.28, gravity: 0 });
    }

    buildBoltPath(x1, y1, x2, y2, jitter, depth) {
      const pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
      let amp = jitter;
      for (let d = 0; d < depth; d++) {
        const next = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const dx = b.x - a.x, dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const off = (Math.random() - 0.5) * amp;
          next.push({ x: mx + (-dy / len) * off, y: my + (dx / len) * off });
          next.push(b);
        }
        pts.length = 0;
        for (const p of next) pts.push(p);
        amp *= 0.55;
      }
      return pts;
    }

    spawnIceCrystals(x, y, { radius = 95, count = 9, up = false } = {}) {
      const n = this.quality === 'turbo' ? Math.ceil(count * 0.5) : count;
      for (let i = 0; i < n; i++) {
        const ang = up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.5 : (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const len = radius * (0.55 + Math.random() * 0.5);
        this.crystals.push({
          x, y, ang, len, w: 9 + Math.random() * 7,
          grow: 0.11, hold: 0.24 + Math.random() * 0.12, fade: 0.32,
          t: -Math.random() * 0.05, shattered: false,
          tint: Math.random() < 0.5 ? '#caf0f8' : '#90e0ef'
        });
      }
      this.spawnBurst(x, y, { sprite: 'star_08', color: '#caf0f8', count: 8, speed: 240, size: 28, life: 0.4, gravity: 30 });
    }

    drawProcedural(ctx, dt) {
      if (this.casings.length) {
        ctx.save();
        for (let i = this.casings.length - 1; i >= 0; i--) {
          const c = this.casings[i];
          c.life -= dt;
          if (c.life <= 0) { this.casings.splice(i, 1); continue; }
          c.vy += 820 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vrot * dt;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.globalAlpha = Math.min(1, c.life * 2.5);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.len * 0.5, -c.thick * 0.5, c.len, c.thick);
          ctx.fillStyle = '#fff3b0';
          ctx.fillRect(-c.len * 0.5, -c.thick * 0.5, c.len * 0.35, c.thick * 0.6);
          ctx.restore();
        }
        ctx.restore();
      }

      if (this.rings.length) {
        ctx.save();
        for (let i = this.rings.length - 1; i >= 0; i--) {
          const rg = this.rings[i];
          rg.life -= dt;
          if (rg.life <= 0) { this.rings.splice(i, 1); continue; }
          const prog = 1 - rg.life / rg.maxLife;
          const ease = 1 - Math.pow(1 - prog, 2.2);
          const r = rg.r0 + (rg.r1 - rg.r0) * ease;
          ctx.save();
          ctx.globalCompositeOperation = rg.additive ? 'lighter' : 'source-over';
          ctx.translate(rg.x, rg.y);
          if (rg.rot) ctx.rotate(rg.rot);
          ctx.scale(rg.stretchX, rg.stretchY);
          ctx.globalAlpha = (1 - prog) * rg.alpha;
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = Math.max(1, rg.width * (1 - prog * 0.65));
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      if (this.bolts.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = this.bolts.length - 1; i >= 0; i--) {
          const b = this.bolts[i];
          b.life -= dt;
          if (b.life <= 0) { this.bolts.splice(i, 1); continue; }
          b.reroll -= dt;
          if (!b.path || b.reroll <= 0) {
            b.reroll = 0.045;
            const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
            b.path = this.buildBoltPath(b.x1, b.y1, b.x2, b.y2, Math.min(72, len * 0.28), 5);
            b.branchPaths = [];
            for (let k = 0; k < b.branches; k++) {
              const idx = Math.floor(b.path.length * (0.25 + Math.random() * 0.5));
              const o = b.path[idx];
              const a = Math.atan2(b.y2 - b.y1, b.x2 - b.x1) + (Math.random() - 0.5) * 1.6;
              const bl = len * (0.18 + Math.random() * 0.2);
              b.branchPaths.push(this.buildBoltPath(o.x, o.y, o.x + Math.cos(a) * bl, o.y + Math.sin(a) * bl, bl * 0.35, 3));
            }
          }
          const a = Math.min(1, (b.life / b.maxLife) * 1.6);
          const strokePath = (pts, w, col, alpha) => {
            ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
            for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          };
          strokePath(b.path, b.width * 4.4, b.color, a * 0.24);
          strokePath(b.path, b.width * 1.9, b.color, a * 0.78);
          strokePath(b.path, b.width * 0.75, b.core, a);
          for (const bp of b.branchPaths) {
            strokePath(bp, b.width * 1.25, b.color, a * 0.62);
            strokePath(bp, b.width * 0.45, b.core, a * 0.9);
          }
        }
        ctx.restore();
      }

      if (this.crystals.length) {
        ctx.save();
        for (let i = this.crystals.length - 1; i >= 0; i--) {
          const c = this.crystals[i];
          c.t += dt;
          if (c.t < 0) continue;
          const total = c.grow + c.hold + c.fade;
          if (c.t >= total) {
            if (!c.shattered) this.spawnBurst(c.x + Math.cos(c.ang) * c.len * 0.6, c.y + Math.sin(c.ang) * c.len * 0.6, { sprite: 'star_04', color: '#caf0f8', count: 3, speed: 150, size: 15, life: 0.3, gravity: 220 });
            this.crystals.splice(i, 1);
            continue;
          }
          let scale = 1, alpha = 1;
          if (c.t < c.grow) scale = c.t / c.grow;
          else if (c.t > c.grow + c.hold) alpha = 1 - (c.t - c.grow - c.hold) / c.fade;
          const L = c.len * scale;
          ctx.save();
          ctx.translate(c.x, c.y); ctx.rotate(c.ang);
          ctx.globalAlpha = alpha * 0.92; ctx.fillStyle = c.tint; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -c.w * 0.5); ctx.lineTo(L * 0.72, -c.w * 0.9 * scale); ctx.lineTo(L, 0);
          ctx.lineTo(L * 0.72, c.w * 0.9 * scale); ctx.lineTo(0, c.w * 0.5); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    drawFlipbookPass(ctx, dt, additivePass) {
      for (let i = this.flipbooks.length - 1; i >= 0; i--) {
        const fb = this.flipbooks[i];
        if (fb.additive !== additivePass) continue;
        fb.life -= dt;
        if (fb.life <= 0) { this.flipbooks.splice(i, 1); continue; }
        fb.x += fb.vx * dt;
        fb.y += fb.vy * dt;
        fb.rot += fb.vrot * dt;

        const def = getFlipbook(fb.key);
        if (!def) continue;

        const prog = Math.max(0, Math.min(0.9999, 1 - fb.life / fb.maxLife));
        const activeCount = Math.max(1, fb.endFrame - fb.startFrame + 1);
        const frame = fb.startFrame + Math.min(activeCount - 1, Math.floor(prog * activeCount));
        const col = frame % def.cols;
        const row = Math.floor(frame / def.cols);
        const fw = def.img.naturalWidth / def.cols;
        const fh = def.img.naturalHeight / def.rows;

        const sc = fb.scaleFrom + (fb.scaleTo - fb.scaleFrom) * Math.min(1, prog * 1.25);
        const fadeOut = prog > 0.82 ? (1 - prog) / 0.18 : 1;

        ctx.save();
        ctx.translate(fb.x, fb.y);
        if (fb.rot) ctx.rotate(fb.rot);
        ctx.scale(fb.facing * sc, sc);
        ctx.globalAlpha = Math.max(0, fadeOut * fb.alpha);
        ctx.drawImage(
          def.img,
          col * fw, row * fh, fw, fh,
          -fb.w * (fb.anchorX ?? 0.5), -fb.h * fb.anchorY, fb.w, fb.h
        );
        ctx.restore();
      }
    }

    updateAndDraw(ctx, dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.gravity * dt; pt.rot += pt.vrot * dt; pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // PASS 1: Non-additive pass (smoke + crisp anime/cel-shaded ParticleFX Studio flipbooks!)
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (pt.additive) continue;
        const prog = 1 - pt.life / pt.maxLife;
        const sz = pt.size + (pt.endSize - pt.size) * prog;
        const sp = getTintedKenney(pt.sprite, pt.color);
        ctx.globalAlpha = (1 - prog) * pt.alpha;
        if (sp) ctx.drawImage(sp, pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
      }
      this.drawFlipbookPass(ctx, dt, false);
      for (let i = this.anims.length - 1; i >= 0; i--) {
        const an = this.anims[i];
        if (an.additive) continue;
        an.life -= dt;
        if (an.life <= 0) { this.anims.splice(i, 1); continue; }
        const prog = 1 - an.life / an.maxLife;
        const fIdx = Math.min(an.frames.length - 1, Math.floor(prog * an.frames.length));
        const img = an.tint ? getTintedAnimeSlash(an.frames[fIdx], an.tint) : getAnimeImg(an.frames[fIdx]);
        if (!img) continue;
        const sc = an.scaleFrom + (an.scaleTo - an.scaleFrom) * Math.min(1, prog * 1.4);
        const fadeOut = prog > 0.65 ? (1 - prog) / 0.35 : 1;
        ctx.save();
        ctx.translate(an.x, an.y);
        if (an.rot) ctx.rotate(an.rot);
        ctx.scale(an.facing * sc, sc);
        ctx.globalAlpha = fadeOut * an.alpha;
        ctx.drawImage(img, -an.w * 0.5, -an.h * an.anchorY, an.w, an.h);
        ctx.restore();
      }
      ctx.restore();

      // PASS 2: Additive ('lighter') pass for luminous flipbooks, anime bolts/domes, muzzle flashes & sparks!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      this.drawFlipbookPass(ctx, dt, true);

      for (let i = this.anims.length - 1; i >= 0; i--) {
        const an = this.anims[i];
        if (!an.additive) continue;
        an.life -= dt;
        if (an.life <= 0) { this.anims.splice(i, 1); continue; }
        const prog = 1 - an.life / an.maxLife;
        const fIdx = Math.min(an.frames.length - 1, Math.floor(prog * an.frames.length));
        const img = an.tint ? getTintedAnimeSlash(an.frames[fIdx], an.tint) : getAnimeImg(an.frames[fIdx]);
        if (!img) continue;
        const sc = an.scaleFrom + (an.scaleTo - an.scaleFrom) * Math.min(1, prog * 1.35);
        const fadeOut = prog > 0.68 ? (1 - prog) / 0.32 : 1;
        ctx.save();
        ctx.translate(an.x, an.y);
        if (an.rot) ctx.rotate(an.rot);
        ctx.scale(an.facing * sc, sc);
        ctx.globalAlpha = fadeOut * an.alpha;
        ctx.drawImage(img, -an.w * 0.5, -an.h * an.anchorY, an.w, an.h);
        ctx.restore();
      }

      for (let i = this.novas.length - 1; i >= 0; i--) {
        const nv = this.novas[i];
        nv.life -= dt;
        if (nv.life <= 0) { this.novas.splice(i, 1); continue; }
        const prog = 1 - nv.life / nv.maxLife;
        const r = Math.max(12, nv.maxR * prog);
        const sp = getTintedKenney(nv.sprite, nv.color);
        ctx.globalAlpha = (1 - prog) * 0.72;
        if (sp) ctx.drawImage(sp, nv.x - r, nv.y - r, r * 2, r * 2);
      }

      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const fl = this.flashes[i];
        fl.life -= dt;
        if (fl.life <= 0) { this.flashes.splice(i, 1); continue; }
        const sp = getTintedKenney(fl.sprite, fl.color);
        if (!sp) continue;
        ctx.save();
        ctx.translate(fl.x, fl.y); ctx.scale(fl.facing, 1);
        ctx.globalAlpha = fl.life / fl.maxLife;
        ctx.drawImage(sp, -fl.size * 0.3, -fl.size * 0.5, fl.size, fl.size);
        ctx.restore();
      }

      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (!pt.additive) continue;
        const prog = 1 - pt.life / pt.maxLife;
        const sz = pt.size + (pt.endSize - pt.size) * prog;
        const sp = getTintedKenney(pt.sprite, pt.color);
        if (!sp) continue;
        ctx.globalAlpha = (1 - prog) * pt.alpha;
        if (pt.useRot) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.drawImage(sp, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        } else {
          ctx.drawImage(sp, pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
        }
      }

      ctx.restore();
      this.drawProcedural(ctx, dt);
    }
  }

  window.GameVFX = new VFXManager();
})();
