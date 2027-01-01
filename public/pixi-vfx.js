(function () {
  // === PIXIJS v8 GPU FLIPBOOK & PARTICLE VFX ENGINE ===
  // - Loads /assets/particlefx/manifest.json (30 clean multi-frame transparent RGBA flipbooks)
  //   and pre-slices every sheet on GPU via PIXI.Texture({ source, frame }).
  // - Loads 21 Kenney CC0 particles (/assets/vfx/*.png) + 40 clean multi-frame anime sequences
  //   (proj_*, star_0..9, bolt_0..9, burst_0..8, dome_0..4 — ZERO cropped slash_0..5!).
  // - Native GPU sprite.tint & sprite.blendMode = 'add', pooled Sprites, single-pass procedural Graphics,
  //   plus Gun Mayhem 3 comic impact callouts (HIT!, KABOOM!, KO!, OVERLOAD!, +100).

  const KENNEY_NAMES = [
    'fire_01', 'flame_01', 'flame_03', 'smoke_04', 'smoke_07',
    'spark_01', 'spark_04', 'spark_06', 'star_04', 'star_08',
    'circle_02', 'circle_05', 'magic_02', 'magic_05',
    'muzzle_01', 'muzzle_04', 'slash_01', 'slash_02',
    'light_01', 'scorch_01', 'twirl_02'
  ];

  const ANIME_NAMES = [
    'proj_ice', 'proj_laser', 'proj_acid', 'proj_lightning', 'proj_void', 'proj_fire',
    'star_0', 'star_1', 'star_2', 'star_3', 'star_4', 'star_5', 'star_6', 'star_7', 'star_8', 'star_9',
    'bolt_0', 'bolt_1', 'bolt_2', 'bolt_3', 'bolt_4', 'bolt_5', 'bolt_6', 'bolt_7', 'bolt_8', 'bolt_9',
    'burst_0', 'burst_1', 'burst_2', 'burst_3', 'burst_4', 'burst_5', 'burst_6', 'burst_7', 'burst_8',
    'dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'
  ];

  const GRAFFITI_COLORS = ['#00f5d4', '#ff4d94', '#ffe66d', '#80ed99'];

  function toHexNum(col, fallback = 0xffffff) {
    if (typeof col === 'number' && Number.isFinite(col)) return col;
    if (typeof col !== 'string') return fallback;
    const s = col.trim();
    if (s.startsWith('#')) {
      const hex = s.slice(1);
      if (hex.length === 3) {
        return parseInt(hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2], 16);
      }
      const n = parseInt(hex.slice(0, 6), 16);
      return Number.isNaN(n) ? fallback : n;
    }
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      return ((Number(rgb[1]) & 255) << 16) | ((Number(rgb[2]) & 255) << 8) | (Number(rgb[3]) & 255);
    }
    return fallback;
  }

  class PixiVFXManager {
    constructor() {
      this.root = null;
      this.normalLayer = null;
      this.addLayer = null;
      this.procGfx = null;
      this.procAddGfx = null;
      this.calloutLayer = null;

      this.kenneyTextures = {};
      this.animeTextures = {};
      this.flipbooks = {}; // key -> { frames: Texture[], cols, rows, startFrame, endFrame, fps, additive, aspect, cellW, cellH }
      this.manifestConfigs = {}; // key -> raw manifest cfg for on-demand lazy GPU slicing
      this.loadingFlipbooks = new Set();

      this.spritePool = [];
      this.calloutPool = [];
      this.activeFlipbooks = [];
      this.activeAnims = [];
      this.activeParticles = [];
      this.activeFlashes = [];
      this.activeNovas = [];
      this.activeRings = [];
      this.activeCasings = [];
      this.activeBolts = [];
      this.activeCrystals = [];
      this.activeCallouts = [];

      this._procNormHad = false;
      this._procAddHad = false;
      this.arenaFlash = { color: 0xffffff, alpha: 0 };
      this._kbTimers = Object.create(null);
      this.quality = 'high';
      this.slashCounter = 0;
      this.preloaded = false;
      this._preloadPromise = null;
    }

    init(parentContainer) {
      if (!window.PIXI) return;
      if (this.root && this.root.parent === parentContainer) return;

      if (!this.root) {
        this.root = new PIXI.Container();
        this.normalLayer = new PIXI.Container();
        this.addLayer = new PIXI.Container();
        this.procGfx = new PIXI.Graphics();
        this.procAddGfx = new PIXI.Graphics();
        this.procAddGfx.blendMode = 'add';
        this.calloutLayer = new PIXI.Container();

        this.root.addChild(
          this.normalLayer,
          this.addLayer,
          this.procGfx,
          this.procAddGfx,
          this.calloutLayer
        );

        // Pre-allocate 16 reusable PIXI.Text callouts (ZERO per-hit allocation/destroy spikes at 144Hz!)
        for (let i = 0; i < 16; i++) {
          const txt = new PIXI.Text({
            text: 'HIT!',
            style: {
              fontFamily: '"Segoe UI Black", "Impact", "Arial Black", sans-serif',
              fontSize: 24,
              fontWeight: '900',
              fill: '#ffd166',
              stroke: { color: '#140800', width: 5, join: 'round' },
              align: 'center'
            }
          });
          txt.anchor.set(0.5, 0.5);
          txt.visible = false;
          this.calloutLayer.addChild(txt);
          this.calloutPool.push(txt);
        }
      }
      if (parentContainer) parentContainer.addChild(this.root);
    }

    async preload() {
      if (this._preloadPromise) return this._preloadPromise;
      this._preloadPromise = this._doPreload();
      return this._preloadPromise;
    }

    async _loadTextureSafe(url) {
      try {
        const tex = await PIXI.Assets.load(url);
        return tex || null;
      } catch (_) {
        return null;
      }
    }

    async _loadFlipbookKey(key) {
      if (this.flipbooks[key] || this.loadingFlipbooks.has(key)) return;
      const cfg = this.manifestConfigs[key];
      if (!cfg || !cfg.file) return;
      this.loadingFlipbooks.add(key);
      try {
        const srcUrl = cfg.file.startsWith('/') ? cfg.file : `/assets/particlefx/${cfg.file}`;
        const baseTex = await this._loadTextureSafe(srcUrl);
        if (!baseTex || !baseTex.source) return;

        const cols = Math.max(1, Number(cfg.cols) || 1);
        const rows = Math.max(1, Number(cfg.rows) || 1);
        const totalFrames = Math.max(1, Number(cfg.frames) || (cols * rows));
        const startFrame = Math.max(0, Math.min(totalFrames - 1, Number(cfg.startFrame) || 0));
        const endFrame = Math.max(startFrame, Math.min(totalFrames - 1, cfg.endFrame != null ? Number(cfg.endFrame) : totalFrames - 1));
        const fps = Math.max(1, Number(cfg.fps) || 24);
        const additive = !!cfg.additive;

        const fw = baseTex.width / cols;
        const fh = baseTex.height / rows;
        const frames = [];
        for (let f = 0; f < totalFrames; f++) {
          const c = f % cols;
          const r = Math.floor(f / cols);
          frames.push(new PIXI.Texture({
            source: baseTex.source,
            frame: new PIXI.Rectangle(c * fw, r * fh, fw, fh)
          }));
        }

        this.flipbooks[key] = {
          key,
          frames,
          cols,
          rows,
          startFrame,
          endFrame,
          fps,
          additive,
          cellW: fw,
          cellH: fh,
          aspect: Number(cfg.aspect) || (fw / fh)
        };
      } finally {
        this.loadingFlipbooks.delete(key);
      }
    }

    async _doPreload() {
      if (!window.PIXI) return;

      const jobs = [];

      // 1. Load 21 Kenney CC0 particles
      for (const name of KENNEY_NAMES) {
        jobs.push(
          this._loadTextureSafe(`/assets/vfx/${name}.png`).then((t) => {
            if (t) this.kenneyTextures[name] = t;
          })
        );
      }

      // 2. Load 40 clean anime multi-frame sequences & projectiles
      for (const name of ANIME_NAMES) {
        jobs.push(
          this._loadTextureSafe(`/assets/anime_vfx/${name}.png`).then((t) => {
            if (t) this.animeTextures[name] = t;
          })
        );
      }

      // 3. Fetch manifest.json: preload core combat sheets immediately, lazy-load extended sheets on demand!
      const CORE_KEYS = new Set([
        'explosion_fire', 'bomb_blast', 'nuke_overload', 'fire_vortex', 'dragon_fire_cone',
        'ice_burst', 'ice_block_shatter', 'cel_ice_shards', 'explosion_electric', 'lightning_strike',
        'lightning_kill', 'explosion_toxic', 'poison_hit', 'void_portal', 'void_collapse',
        'water_splash', 'whirlwind', 'slash_anime', 'beast_claw_slash', 'flash_step',
        'muzzle_flash', 'plasma_muzzle', 'plasma_splash', 'hit_spark', 'bullet_hit_spark',
        'shockwave', 'shield_bubble', 'heal_aura', 'gold_burst', 'steampunk_blast',
        'graffiti_splat', 'gold_sunburst'
      ]);

      jobs.push(
        fetch('/assets/particlefx/manifest.json?v=26')
          .then((r) => (r.ok ? r.json() : null))
          .then(async (data) => {
            const map = (data && data.effects && typeof data.effects === 'object') ? data.effects : data;
            if (!map || typeof map !== 'object') return;
            const coreJobs = [];
            for (const [key, cfg] of Object.entries(map)) {
              if (!cfg || !cfg.file) continue;
              this.manifestConfigs[key] = cfg;
              if (CORE_KEYS.has(key)) coreJobs.push(this._loadFlipbookKey(key));
            }
            await Promise.all(coreJobs);
          })
          .catch(() => {})
      );

      await Promise.all(jobs);
      this.preloaded = true;
    }

    isReady() {
      return this.preloaded;
    }

    getFlipbookKeys() {
      return Object.keys(this.flipbooks);
    }

    getFlipbookDef(key) {
      return this.flipbooks[key] || null;
    }

    getFlipbookFrame(key, timeSec, opts = {}) {
      const def = this.flipbooks[key];
      if (!def || !def.frames.length) return null;
      const start = opts.startFrame != null ? opts.startFrame : def.startFrame;
      const end = opts.endFrame != null ? opts.endFrame : def.endFrame;
      const count = Math.max(1, end - start + 1);
      const fps = opts.fps || def.fps || 24;
      const idx = start + (Math.floor(Math.max(0, timeSec) * fps) % count);
      return {
        texture: def.frames[Math.min(def.frames.length - 1, idx)],
        def
      };
    }

    getSpriteTexture(name) {
      return this.animeTextures[name] || null;
    }

    getKenneyTexture(name) {
      return this.kenneyTextures[name] || null;
    }

    setQuality(q) {
      this.quality = q === 'turbo' ? 'turbo' : 'high';
      const maxP = this.quality === 'turbo' ? 75 : 190;
      const maxF = this.quality === 'turbo' ? 24 : 52;
      while (this.activeParticles.length > maxP) this._releaseItem(this.activeParticles.shift());
      while (this.activeFlipbooks.length > maxF) this._releaseItem(this.activeFlipbooks.shift());
    }

    _acquireSprite(layer, texture) {
      let sp = this.spritePool.pop();
      if (!sp) {
        sp = new PIXI.Sprite(texture || PIXI.Texture.EMPTY);
      } else {
        sp.texture = texture || PIXI.Texture.EMPTY;
      }
      sp.visible = true;
      sp.alpha = 1;
      sp.tint = 0xffffff;
      sp.rotation = 0;
      sp.scale.set(1, 1);
      sp.anchor.set(0.5, 0.5);
      sp.blendMode = (layer === this.addLayer) ? 'add' : 'normal';
      if (sp.parent !== layer) layer.addChild(sp);
      return sp;
    }

    _releaseSprite(sp) {
      if (!sp) return;
      sp.visible = false;
      if (sp.parent) sp.parent.removeChild(sp);
      if (this.spritePool.length < 360) this.spritePool.push(sp);
      else sp.destroy();
    }

    _releaseItem(item) {
      if (item && item.sprite) {
        this._releaseSprite(item.sprite);
        item.sprite = null;
      }
    }

    clear() {
      for (const arr of [this.activeFlipbooks, this.activeAnims, this.activeParticles, this.activeFlashes, this.activeNovas]) {
        while (arr.length) this._releaseItem(arr.pop());
      }
      this.activeRings.length = 0;
      this.activeCasings.length = 0;
      this.activeBolts.length = 0;
      this.activeCrystals.length = 0;
      while (this.activeCallouts.length) {
        const c = this.activeCallouts.pop();
        if (c.textObj) {
          c.textObj.visible = false;
          this.calloutPool.push(c.textObj);
        }
      }
      if (this.procGfx) { this.procGfx.clear(); this._procNormHad = false; }
      if (this.procAddGfx) { this.procAddGfx.clear(); this._procAddHad = false; }
      this.arenaFlash.alpha = 0;
      this._kbTimers = Object.create(null);
    }

    // === REACTIVE ARENA LIGHTING FLASH (read by pixi-renderer.js every frame) ===
    triggerArenaFlash(color, alpha = 0.22) {
      this.arenaFlash.color = toHexNum(color, 0xffffff);
      this.arenaFlash.alpha = Math.min(0.45, Math.max(this.arenaFlash.alpha, alpha));
    }

    // === SMASH-BROS HIGH-KNOCKBACK LAUNCH SMOKE & FIRE PLUMES (ZERO-GC) ===
    spawnKnockbackTrail(player, speed, dt = 1 / 60) {
      if (!player || !player.alive || !this.normalLayer) return;
      const dmg = player.damage || 0;
      if (!((speed > 480 && dmg >= 75) || speed > 640)) return;

      const pid = player.id || 'p';
      const interval = this.quality === 'turbo' ? 0.042 : 0.022;
      const rem = (this._kbTimers[pid] || 0) - (dt > 0 ? dt : 1 / 60);
      if (rem > 0) {
        this._kbTimers[pid] = rem;
        return;
      }
      this._kbTimers[pid] = interval;

      const ang = Math.atan2(-(player.vy || 0), -(player.vx || 0));
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const px = player.x + cos * 12;
      const py = player.y + sin * 12;
      const jitterX = (Math.random() - 0.5) * 14;
      const jitterY = (Math.random() - 0.5) * 14;

      if (dmg >= 165) {
        // Danger damage: blazing Smash-style crimson-orange fire plume + dark smoke core + electric sparks
        this.spawnParticle({
          x: px + jitterX * 0.6, y: py + jitterY * 0.6,
          vx: cos * 45 + (Math.random() - 0.5) * 40,
          vy: sin * 45 - 22,
          gravity: -45,
          size: 26, endSize: 54,
          life: 0.34,
          sprite: 'smoke_07',
          color: '#3a2a2a',
          alpha: 0.56,
          additive: false
        });
        this.spawnParticle({
          x: px + jitterX * 0.4, y: py + jitterY * 0.4,
          vx: cos * 80 + (Math.random() - 0.5) * 55,
          vy: sin * 80 - 30,
          gravity: -85,
          size: 28, endSize: 10,
          life: 0.24,
          sprite: Math.random() < 0.5 ? 'flame_01' : 'fire_01',
          color: Math.random() < 0.5 ? '#ff2a4b' : '#ff7b00',
          alpha: 0.92,
          additive: true
        });
        if (this.quality !== 'turbo') {
          this.spawnParticle({
            x: px + jitterX, y: py + jitterY,
            vx: cos * 115 + (Math.random() - 0.5) * 90,
            vy: sin * 115 + (Math.random() - 0.5) * 90,
            gravity: 60,
            size: 18, endSize: 5,
            life: 0.18,
            sprite: Math.random() < 0.5 ? 'spark_04' : 'star_04',
            color: '#ffd166',
            alpha: 0.95,
            additive: true
          });
        }
      } else {
        // 75%-164% damage: thick dense white/amber launch smoke rings + bright orange embers
        this.spawnParticle({
          x: px + jitterX * 0.6, y: py + jitterY * 0.6,
          vx: cos * 38 + (Math.random() - 0.5) * 32,
          vy: sin * 38 - 18,
          gravity: -30,
          size: 22, endSize: 48,
          life: 0.34,
          sprite: Math.random() < 0.5 ? 'smoke_04' : 'smoke_07',
          color: Math.random() < 0.55 ? '#f3f4f6' : '#ffe5b4',
          alpha: 0.50,
          additive: false
        });
        this.spawnParticle({
          x: px + jitterX * 0.5, y: py + jitterY * 0.5,
          vx: cos * 75 + (Math.random() - 0.5) * 65,
          vy: sin * 75 + (Math.random() - 0.5) * 65,
          gravity: 40,
          size: 17, endSize: 5,
          life: 0.22,
          sprite: Math.random() < 0.5 ? 'flame_01' : 'spark_04',
          color: '#ff9f1c',
          alpha: 0.88,
          additive: true
        });
      }
    }

    // === STAGE 10 BOSS PHASE 2 TRANSFORMATION BURST ===
    spawnBossPhase2(x, y) {
      this.spawnFlipbook('divine_smite', { fallback: 'lightning_strike', x, y: y + 28, h: 390, anchorY: 0.82, life: 0.72, scaleFrom: 0.9, scaleTo: 1.25 });
      this.spawnFlipbook('emp_blast', { fallback: 'explosion_electric', x, y, size: 320, life: 0.56, scaleFrom: 0.75, scaleTo: 1.35 });
      this.spawnFlipbook('solar_flare', { fallback: 'gold_sunburst', x, y, size: 280, life: 0.60, scaleFrom: 0.8, scaleTo: 1.3 });
      this.spawnRing(x, y, { r0: 18, r1: 210, color: '#ff2a4b', width: 8, life: 0.44 });
      this.spawnRing(x, y, { r0: 12, r1: 165, color: '#ffd166', width: 6, life: 0.36 });

      const boltCount = this.quality === 'turbo' ? 3 : 6;
      for (let i = 0; i < boltCount; i++) {
        const ang = (i / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 135 + Math.random() * 85;
        this.spawnLightning(x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, {
          color: i % 2 === 0 ? '#ff2a4b' : '#ffd166',
          core: '#ffffff',
          width: 4.5,
          life: 0.34,
          branches: 2
        });
      }
      this.spawnBurst(x, y, { sprite: 'spark_04', color: '#ffd166', count: 16, speed: 360, size: 36, life: 0.46, gravity: 40 });
      this.spawnCallout(x, y - 50, 'PHASE 2!', '#ff2a4b', 1.38);
      this.triggerArenaFlash(0xff2a4b, 0.38);
    }

    // === KO EXPLOSION & ARENA FLASH ===
    spawnKO(x, y, color = '#ff2a4b') {
      this.spawnExplosion(x, y, 165, color || '#ff595e', false, 'ko');
    }

    // === STAGE 8 VOLCANIC METEOR & STAGE 10 BOSS SKY-FIRE METEOR IMPACT ===
    spawnMeteorImpact(x, y, isBoss = false) {
      const col = isBoss ? '#ff2a4b' : '#ff5400';
      const ringCol = isBoss ? '#ffd166' : '#ffbe0b';
      this.triggerArenaFlash(col, isBoss ? 0.30 : 0.26);
      this.spawnFlipbook('bomb_blast', { fallback: 'explosion_fire', x, y, size: isBoss ? 300 : 250, life: 0.68, scaleFrom: 0.85, scaleTo: 1.28 });
      this.spawnFlipbook(isBoss ? 'solar_flare' : 'lava_geyser', { fallback: 'fire_vortex', x, y: y + 18, h: isBoss ? 270 : 240, anchorY: 0.86, life: 0.64 });
      this.spawnFlipbook('shockwave', { x, y, size: isBoss ? 260 : 210, life: 0.42 });
      this.spawnRing(x, y, { r0: 16, r1: isBoss ? 165 : 130, color: col, width: 7, life: 0.36 });
      this.spawnRing(x, y, { r0: 10, r1: isBoss ? 120 : 95, color: ringCol, width: 4.5, life: 0.28 });
      this.spawnBurst(x, y, { sprite: 'flame_01', color: col, count: isBoss ? 16 : 12, speed: 340, size: 36, life: 0.46, gravity: -90, alpha: 0.9 });
      this.spawnBurst(x, y, { sprite: 'smoke_04', color: '#3a2a2a', count: 8, speed: 190, size: 34, life: 0.52, gravity: -45, additive: false, alpha: 0.48 });
    }

    // === STAGE 10 OVERLOAD PLASMA ORB DETONATION ===
    spawnPlasmaOrbDetonate(x, y) {
      this.triggerArenaFlash(0xff2a4b, 0.24);
      this.spawnFlipbook('emp_blast', { fallback: 'explosion_electric', x, y, size: 245, life: 0.48 });
      this.spawnFlipbook('explosion_electric', { x, y, w: 230, life: 0.42 });
      this.spawnRing(x, y, { r0: 14, r1: 140, color: '#ff2a4b', width: 6, life: 0.32 });
      this.spawnRing(x, y, { r0: 8, r1: 105, color: '#ffd166', width: 4, life: 0.26 });
      const bolts = this.quality === 'turbo' ? 2 : 4;
      for (let i = 0; i < bolts; i++) {
        const a = (i / bolts) * Math.PI * 2 + Math.random() * 0.5;
        this.spawnLightning(x, y, x + Math.cos(a) * 115, y + Math.sin(a) * 115, { color: '#ff2a4b', core: '#ffd166', width: 3.6, life: 0.24, branches: 1 });
      }
      this.spawnBurst(x, y, { sprite: 'spark_04', color: '#ffd166', count: 12, speed: 310, size: 30, life: 0.38, gravity: 30 });
    }

    // === STAGE 10 BOSS VANISH TELEPORT / RETURN SLAM ===
    spawnBossTeleport(x, y, isSlam = false) {
      this.triggerArenaFlash(0xff2a4b, isSlam ? 0.30 : 0.22);
      this.spawnFlipbook('divine_smite', { fallback: 'lightning_strike', x, y: y + 26, h: isSlam ? 380 : 320, anchorY: 0.84, life: 0.56, scaleFrom: 0.88, scaleTo: 1.22 });
      this.spawnRing(x, y, { r0: 14, r1: isSlam ? 175 : 115, color: '#ff2a4b', width: isSlam ? 7.5 : 5, life: 0.34, stretchX: isSlam ? 1.35 : 1, stretchY: isSlam ? 0.45 : 1 });
      this.spawnRing(x, y, { r0: 8, r1: isSlam ? 125 : 80, color: '#ffd166', width: 4, life: 0.26, stretchX: isSlam ? 1.25 : 1, stretchY: isSlam ? 0.45 : 1 });
      this.spawnBurst(x, y, { sprite: 'spark_04', color: isSlam ? '#ffd166' : '#ff2a4b', count: isSlam ? 16 : 10, speed: isSlam ? 340 : 250, size: 30, life: 0.40, gravity: isSlam ? 80 : -140 });
    }

    // === PERFECT DODGE GOLDEN HALO & UPWARD SPARKS ===
    spawnPerfectDodge(x, y) {
      this.spawnFlipbook('gold_sunburst', { fallback: 'gold_burst', x, y, size: 155, life: 0.42, alpha: 0.9 });
      this.spawnRing(x, y, { r0: 14, r1: 96, color: '#ffd700', width: 5.5, life: 0.34 });
      this.spawnRing(x, y, { r0: 10, r1: 68, color: '#ffffff', width: 3.5, life: 0.26 });
      const count = this.quality === 'turbo' ? 7 : 14;
      for (let i = 0; i < count; i++) {
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 44,
          y: y + (Math.random() - 0.5) * 26,
          vx: (Math.random() - 0.5) * 95,
          vy: -(120 + Math.random() * 190),
          gravity: -40,
          size: 20 + Math.random() * 12,
          endSize: 5,
          life: 0.42 + Math.random() * 0.22,
          sprite: i % 2 === 0 ? 'star_08' : 'spark_04',
          color: i % 3 === 0 ? '#ffffff' : '#ffd700',
          alpha: 0.95,
          additive: true
        });
      }
    }

    // === GUN MAYHEM 3 COMIC IMPACT CALLOUTS (POOLED — ZERO PER-EVENT ALLOCATION!) ===
    spawnCallout(x, y, text, color = '#ffd166', size = 24, tag = null) {
      if (!this.calloutLayer || !window.PIXI) return;
      const str = String(text);
      const pxSize = size > 0 && size < 6 ? Math.round(24 * size) : size;
      const strokeW = Math.max(4, Math.round(pxSize * 0.2));

      if (tag) {
        const existing = this.activeCallouts.find((c) => c.tag === tag);
        if (existing) {
          existing.x = x;
          existing.y = y;
          existing.life = 0.95;
          existing.maxLife = 0.95;
          existing.popT = 0;
          const tObj = existing.textObj;
          if (tObj.text !== str) tObj.text = str;
          if (tObj.style.fill !== color) tObj.style.fill = color;
          if (tObj.style.fontSize !== pxSize) tObj.style.fontSize = pxSize;
          return;
        }
      }

      let txt = this.calloutPool.pop();
      if (!txt) {
        if (this.activeCallouts.length) {
          const recycled = this.activeCallouts.shift();
          txt = recycled.textObj;
        } else {
          return;
        }
      }

      if (txt.text !== str) txt.text = str;
      if (txt.style.fill !== color) txt.style.fill = color;
      if (txt.style.fontSize !== pxSize) txt.style.fontSize = pxSize;
      if (txt.style.stroke && txt.style.stroke.width !== strokeW) txt.style.stroke.width = strokeW;
      txt.visible = true;
      txt.alpha = 1;
      txt.position.set(x, y);
      txt.rotation = (Math.random() - 0.5) * 0.14;
      txt.scale.set(0.65, 0.65);

      this.activeCallouts.push({
        x, y,
        vy: -56,
        life: 0.98,
        maxLife: 0.98,
        popT: 0,
        tag,
        textObj: txt
      });
    }

    // === FLIPBOOK SPRITESHEET PLAYER (GPU sub-textures + lazy on-demand loading!) ===
    spawnFlipbook(key, opts = {}) {
      if (!this.normalLayer) return false;
      let def = this.flipbooks[key];
      if (!def && this.manifestConfigs[key]) {
        // Trigger background GPU load for next time; immediately render fallback this frame!
        this._loadFlipbookKey(key);
      }
      if (!def && opts.fallback) {
        key = opts.fallback;
        def = this.flipbooks[key];
      }
      if (!def || !def.frames.length) return false;

      const maxF = this.quality === 'turbo' ? 24 : 52;
      if (this.activeFlipbooks.length >= maxF) this._releaseItem(this.activeFlipbooks.shift());

      const startFrame = opts.startFrame != null ? opts.startFrame : def.startFrame;
      const endFrame = opts.endFrame != null ? opts.endFrame : def.endFrame;
      const activeCount = Math.max(1, endFrame - startFrame + 1);
      const fps = opts.fps || def.fps || 24;
      const life = opts.life || (activeCount / fps);

      const aspect = def.aspect || (def.cellW / Math.max(1, def.cellH));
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

      const additive = opts.additive != null ? opts.additive : def.additive;
      const layer = additive ? this.addLayer : this.normalLayer;
      const firstTex = def.frames[Math.min(def.frames.length - 1, startFrame)];
      const sp = this._acquireSprite(layer, firstTex);
      sp.anchor.set(opts.anchorX ?? 0.5, opts.anchorY ?? 0.5);
      if (opts.tint != null) sp.tint = toHexNum(opts.tint, 0xffffff);

      this.activeFlipbooks.push({
        def,
        sprite: sp,
        x: opts.x || 0,
        y: opts.y || 0,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        w, h,
        facing: opts.facing || 1,
        rot: opts.rot || 0,
        vrot: opts.vrot || 0,
        startFrame,
        endFrame,
        life,
        maxLife: life,
        scaleFrom: opts.scaleFrom ?? 0.94,
        scaleTo: opts.scaleTo ?? 1.12,
        alpha: opts.alpha ?? 0.98
      });
      return true;
    }

    spawnAnim(opts) {
      if (!this.normalLayer || !opts.frames || !opts.frames.length) return;
      const firstTex = this.animeTextures[opts.frames[0]];
      if (!firstTex) return;
      if (this.activeAnims.length >= 36) this._releaseItem(this.activeAnims.shift());

      const additive = opts.additive !== false;
      const layer = additive ? this.addLayer : this.normalLayer;
      const sp = this._acquireSprite(layer, firstTex);
      sp.anchor.set(0.5, opts.anchorY ?? 0.5);
      if (opts.tint) sp.tint = toHexNum(opts.tint, 0xffffff);

      this.activeAnims.push({
        sprite: sp,
        frames: opts.frames,
        x: opts.x || 0,
        y: opts.y || 0,
        w: opts.w || 160,
        h: opts.h || 160,
        facing: opts.facing || 1,
        rot: opts.rot || 0,
        life: opts.life || 0.36,
        maxLife: opts.life || 0.36,
        scaleFrom: opts.scaleFrom ?? 0.72,
        scaleTo: opts.scaleTo ?? 1.25,
        alpha: opts.alpha ?? 0.94
      });
    }

    spawnRing(x, y, { r0 = 10, r1 = 80, color = '#ffffff', width = 4, life = 0.24, stretchX = 1, stretchY = 1, rot = 0, additive = true, alpha = 0.85 } = {}) {
      if (this.activeRings.length >= 40) this.activeRings.shift();
      this.activeRings.push({
        x, y, r0, r1,
        color: toHexNum(color, 0xffffff),
        width, life, maxLife: life,
        stretchX, stretchY, rot, additive, alpha
      });
    }

    spawnCasing(x, y, facing, color = '#e9c46a', len = 7, thick = 3) {
      if (this.quality === 'turbo') return;
      if (this.activeCasings.length >= 34) this.activeCasings.shift();
      this.activeCasings.push({
        x, y,
        vx: -facing * (65 + Math.random() * 95) + (Math.random() - 0.5) * 35,
        vy: -165 - Math.random() * 110,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 14),
        color: toHexNum(color, 0xe9c46a),
        len, thick,
        life: 0.75 + Math.random() * 0.25
      });
    }

    spawnParticle(opts) {
      if (!this.normalLayer) return;
      const tex = this.kenneyTextures[opts.sprite || 'spark_01'];
      if (!tex) return;
      const maxP = this.quality === 'turbo' ? 75 : 190;
      if (this.activeParticles.length >= maxP) this._releaseItem(this.activeParticles.shift());

      const additive = opts.additive !== false;
      const layer = additive ? this.addLayer : this.normalLayer;
      const sp = this._acquireSprite(layer, tex);
      sp.tint = toHexNum(opts.color || '#ffd166', 0xffd166);

      this.activeParticles.push({
        sprite: sp,
        x: opts.x || 0, y: opts.y || 0,
        vx: opts.vx || 0, vy: opts.vy || 0,
        gravity: opts.gravity ?? 260,
        size: opts.size || 26,
        endSize: opts.endSize ?? (opts.size || 26) * 1.35,
        rot: opts.rot ?? Math.random() * Math.PI * 2,
        vrot: opts.vrot ?? (Math.random() - 0.5) * 5,
        life: opts.life || 0.4,
        maxLife: opts.life || 0.4,
        alpha: opts.alpha ?? 0.85,
        texW: Math.max(1, tex.width),
        texH: Math.max(1, tex.height)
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

    spawnGraffitiBurst(x, y, count = 8, speed = 250, size = 24, life = 0.34) {
      const actualCount = this.quality === 'turbo' ? Math.max(3, Math.ceil(count * 0.45)) : count;
      for (let i = 0; i < actualCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.35 + Math.random() * 0.85) * speed;
        const col = GRAFFITI_COLORS[i % GRAFFITI_COLORS.length];
        this.spawnParticle({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, gravity: 240,
          size: size * (0.7 + Math.random() * 0.6), endSize: size * 0.45,
          life: life * (0.75 + Math.random() * 0.45),
          sprite: (i % 2 === 0) ? 'circle_02' : 'spark_06',
          color: col, additive: true, alpha: 0.9
        });
      }
    }

    // === 100-WEAPON / 12-THEME DISTINCT MUZZLE & SHOOT VFX (3-LAYER PUNCHY SIGNATURE) ===
    spawnMuzzle(x, y, facing, vfx, color, glow, weaponId) {
      const bigGun = vfx === 'buckshot' || vfx === 'rocket' || vfx === 'rail' || vfx === 'glacier' || vfx === 'grenade' || vfx === 'plasma' || vfx === 'musket' || vfx === 'sonic' || vfx === 'steampunk';
      const flashTex = this.kenneyTextures[bigGun ? 'muzzle_04' : 'muzzle_01'];
      if (flashTex && this.addLayer) {
        // Layer 1A: outer themed muzzle flash
        if (this.activeFlashes.length >= 26) this._releaseItem(this.activeFlashes.shift());
        const sp = this._acquireSprite(this.addLayer, flashTex);
        sp.anchor.set(0.3, 0.5);
        sp.tint = toHexNum(glow || color || '#ffd166', 0xffd166);
        const sz = bigGun ? 68 : 48;
        sp.position.set(x, y);
        sp.scale.set((sz / Math.max(1, flashTex.width)) * facing, sz / Math.max(1, flashTex.height));
        this.activeFlashes.push({ sprite: sp, life: 0.09, maxLife: 0.09 });

        // Layer 1B: hot white directional core flash for crisp arcade punch
        if (this.quality !== 'turbo') {
          if (this.activeFlashes.length >= 26) this._releaseItem(this.activeFlashes.shift());
          const coreSp = this._acquireSprite(this.addLayer, flashTex);
          coreSp.anchor.set(0.28, 0.5);
          coreSp.tint = 0xffffff;
          const coreSz = bigGun ? 40 : 26;
          coreSp.position.set(x + facing * 3, y);
          coreSp.scale.set((coreSz / Math.max(1, flashTex.width)) * facing, coreSz / Math.max(1, flashTex.height));
          this.activeFlashes.push({ sprite: coreSp, life: 0.055, maxLife: 0.055 });
        }
      }

      // Layer 2: universal directional micro-shockwave cone/ring
      this.spawnRing(x + facing * 6, y, {
        r0: 4, r1: bigGun ? 44 : 26,
        color: glow || color || '#ffffff',
        width: bigGun ? 4 : 2.6,
        life: bigGun ? 0.16 : 0.11,
        stretchX: 0.42, stretchY: 1.15, alpha: 0.72
      });

      if (vfx === 'ray' || vfx === 'plasma' || vfx === 'acid' || vfx === 'cyberpunk' || vfx === 'scifi' || vfx === 'toxic' || vfx === 'sludge') {
        this.spawnFlipbook('plasma_muzzle', {
          x, y, facing,
          w: (vfx === 'plasma' || vfx === 'scifi') ? 145 : 108,
          anchorX: 0.12, anchorY: 0.5,
          life: 0.20, scaleFrom: 0.9, scaleTo: 1.15
        });
      } else if (vfx === 'flamethrower' || vfx === 'dragon') {
        this.spawnFlipbook(vfx === 'flamethrower' ? 'flamethrower_stream' : 'dragon_fire_cone', {
          fallback: 'dragon_fire_cone',
          x: x + facing * 8, y, facing,
          w: 165, anchorX: 0.14, anchorY: 0.54,
          life: 0.28, scaleFrom: 0.85, scaleTo: 1.15
        });
      } else if (vfx === 'buckshot') {
        this.spawnFlipbook('muzzle_shotgun', { fallback: 'muzzle_flash', x: x - facing * 4, y, facing, w: 145, anchorX: 0.2, life: 0.24 });
      } else if (vfx === 'gatling') {
        this.spawnFlipbook('muzzle_minigun', { fallback: 'muzzle_flash', x: x - facing * 2, y, facing, w: 100, anchorX: 0.2, life: 0.16 });
      } else if (vfx === 'rail' || vfx === 'glacier') {
        this.spawnFlipbook('muzzle_sniper', { fallback: 'muzzle_flash', x: x - facing * 4, y, facing, w: 155, anchorX: 0.2, life: 0.26 });
      } else if (vfx === 'rocket' || vfx === 'grenade' || vfx === 'musket') {
        this.spawnFlipbook('muzzle_cannon', { fallback: 'muzzle_flash', x: x - facing * 4, y, facing, w: 160, anchorX: 0.2, life: 0.28 });
      } else if (vfx === 'crossbow') {
        this.spawnFlipbook('piercing_shot', { fallback: 'muzzle_flash', x: x + facing * 6, y, facing, w: 140, anchorX: 0.15, life: 0.22 });
      } else if (vfx === 'scrap' || vfx === 'magma' || vfx === 'fire' || vfx === 'steampunk' || vfx === 'desert' || vfx === 'gold' || vfx === 'akimbo' || vfx === 'graffiti') {
        this.spawnFlipbook('muzzle_flash', {
          x: x - facing * 4, y, facing,
          w: bigGun ? 150 : (vfx === 'akimbo' ? 90 : 112),
          anchorX: 0.22, anchorY: 0.42,
          life: bigGun ? 0.28 : 0.20,
          scaleFrom: 0.85, scaleTo: 1.18
        });
      }

      if (vfx === 'steampunk') {
        this.spawnFlipbook('steam_pipe_burst', { fallback: 'steampunk_blast', x: x + facing * 10, y, facing, size: 110, life: 0.28 });
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: 42, color: '#e9c46a', width: 4, life: 0.20, stretchX: 0.5, stretchY: 1.15 });
        this.spawnCone(x + facing * 4, y, facing, { sprite: 'smoke_04', color: '#d4a373', count: 6, spread: 0.42, minSpeed: 80, maxSpeed: 190, size: 26, endSize: 52, life: 0.42, gravity: -55, additive: false, alpha: 0.48 });
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#ffd166', count: 8, spread: 0.36, minSpeed: 200, maxSpeed: 380, size: 22, life: 0.22, gravity: 160 });
      } else if (vfx === 'graffiti' || vfx === 'akimbo') {
        this.spawnGraffitiBurst(x + facing * 10, y, 7, 230, 20, 0.26);
        this.spawnRing(x + facing * 8, y, { r0: 5, r1: 34, color: '#ff4d94', width: 3.5, life: 0.16, stretchX: 0.5, stretchY: 1.1 });
      } else if (vfx === 'gold' || vfx === 'musket') {
        this.spawnFlipbook('gold_sunburst', { fallback: 'gold_burst', x: x + facing * 10, y, size: 92, life: 0.26 });
        this.spawnCone(x, y, facing, { sprite: 'star_08', color: '#ffd700', count: 8, spread: 0.34, minSpeed: 180, maxSpeed: 360, size: 24, life: 0.28, gravity: 60 });
      } else if (vfx === 'cyberpunk' || vfx === 'scifi') {
        this.spawnFlipbook('ricochet_laser', { fallback: 'plasma_muzzle', x: x + facing * 10, y, facing, w: 120, anchorX: 0.15, life: 0.22 });
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: 42, color: '#ff4d94', width: 3.5, life: 0.18, stretchX: 0.45, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: '#00f5d4', count: 7, spread: 0.30, minSpeed: 220, maxSpeed: 400, size: 22, life: 0.22, gravity: 0 });
      } else if (vfx === 'sonic') {
        this.spawnFlipbook('sonic_wave', { fallback: 'shockwave', x: x + facing * 14, y, size: 110, life: 0.24 });
        this.spawnRing(x + facing * 12, y, { r0: 8, r1: 54, color: '#c77dff', width: 4.5, life: 0.22, stretchX: 0.4, stretchY: 1.25 });
        this.spawnRing(x + facing * 28, y, { r0: 6, r1: 42, color: '#00f5d4', width: 3.5, life: 0.20, stretchX: 0.4, stretchY: 1.15 });
      } else if (vfx === 'chainsaw') {
        this.spawnFlipbook('chainsaw_sparks', { fallback: 'beast_claw_slash', x: x + facing * 18, y, facing, size: 115, life: 0.20 });
        this.spawnCone(x + facing * 10, y, facing, { sprite: 'flame_01', color: '#ff5400', count: 7, spread: 0.55, minSpeed: 180, maxSpeed: 360, size: 26, life: 0.24, gravity: -90 });
        this.spawnCone(x + facing * 10, y, facing, { sprite: 'spark_06', color: '#ffd166', count: 7, spread: 0.60, minSpeed: 220, maxSpeed: 420, size: 20, life: 0.22, gravity: 240 });
      } else if (vfx === 'boomerang_axe') {
        this.spawnFlipbook('dragon_axe_wave', { fallback: 'beast_claw_slash', x: x + facing * 16, y, facing, size: 145, life: 0.26 });
        this.spawnCone(x, y, facing, { sprite: 'flame_01', color: '#ff6b35', count: 7, spread: 0.5, minSpeed: 160, maxSpeed: 320, size: 24, life: 0.26, gravity: -60 });
      } else if (vfx === 'harpoon') {
        this.spawnFlipbook('steam_pipe_burst', { fallback: 'muzzle_flash', x: x + facing * 8, y, facing, size: 95, life: 0.22 });
        this.spawnRing(x + facing * 10, y, { r0: 6, r1: 40, color: '#e9c46a', width: 4, life: 0.18, stretchX: 0.45, stretchY: 1.15 });
      } else if (vfx === 'riot_shield') {
        this.spawnFlipbook('riot_bash', { fallback: 'shockwave', x: x + facing * 12, y, size: 95, life: 0.22 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_07', color: '#80ed99', count: 5, spread: 0.35, minSpeed: 140, maxSpeed: 280, size: 22, life: 0.26, gravity: 160 });
      } else if (vfx === 'crossbow' || vfx === 'jungle') {
        this.spawnRing(x + facing * 6, y, { r0: 4, r1: 28, color: '#52b788', width: 3, life: 0.16, stretchX: 0.4, stretchY: 1.1 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: '#80ed99', count: 5, spread: 0.25, minSpeed: 200, maxSpeed: 360, size: 18, life: 0.22, gravity: 90 });
      } else if (vfx === 'desert') {
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#e9c46a', count: 5, spread: 0.36, minSpeed: 90, maxSpeed: 190, size: 22, endSize: 42, life: 0.32, gravity: -20, additive: false, alpha: 0.38 });
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#f4a261', count: 6, spread: 0.3, minSpeed: 200, maxSpeed: 380, size: 20, life: 0.20, gravity: 160 });
      } else if (vfx === 'cryo_beam' || vfx === 'frost') {
        this.spawnFlipbook('cryo_beam_fx', { fallback: 'ice_burst', x: x + facing * 10, y, facing, w: 130, anchorX: 0.15, life: 0.24 });
        this.spawnCone(x, y, facing, { sprite: 'star_04', color: '#caf0f8', count: 7, spread: 0.30, minSpeed: 170, maxSpeed: 340, size: 22, life: 0.28, gravity: 35 });
      } else if (vfx === 'sludge' || vfx === 'toxic') {
        this.spawnFlipbook('acid_brew', { fallback: 'poison_hit', x: x + facing * 10, y, size: 92, life: 0.26 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_07', color: '#80ed99', count: 7, spread: 0.40, minSpeed: 130, maxSpeed: 260, size: 26, life: 0.32, gravity: 240 });
      } else if (vfx === 'shark' || vfx === 'water') {
        this.spawnFlipbook('hydro_jet', { fallback: 'water_splash', x: x + facing * 10, y, facing, w: 120, anchorX: 0.15, life: 0.24 });
        this.spawnCone(x, y, facing, { sprite: 'circle_02', color: '#00b4d8', count: 7, spread: 0.36, minSpeed: 170, maxSpeed: 340, size: 18, endSize: 6, life: 0.26, gravity: 280 });
      } else if (vfx === 'lightning') {
        this.spawnFlipbook('tesla_muzzle', { fallback: 'plasma_muzzle', x: x + facing * 8, y, facing, w: 130, anchorX: 0.15, life: 0.22 });
        this.spawnLightning(x, y, x + facing * (55 + Math.random() * 45), y + (Math.random() - 0.5) * 45, { color: '#ffee32', width: 2.6, life: 0.14, branches: 1 });
      } else if (vfx === 'rail') {
        this.spawnFlipbook('railgun_beam', { fallback: 'muzzle_flash', x: x + facing * 10, y, facing, w: 175, anchorX: 0.12, life: 0.26 });
        this.spawnRing(x + facing * 12, y, { r0: 6, r1: 60, color: '#e0fbfc', width: 5, life: 0.24, stretchX: 0.35, stretchY: 1.25 });
        this.spawnRing(x + facing * 34, y, { r0: 4, r1: 40, color: '#90e0ef', width: 3.5, life: 0.20, stretchX: 0.35, stretchY: 1.1 });
        this.spawnCone(x, y, facing, { sprite: 'spark_04', color: '#e0fbfc', count: 10, spread: 0.18, minSpeed: 300, maxSpeed: 540, size: 24, life: 0.24, gravity: 0 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#ffd166', 10, 3);
      } else if (vfx === 'buckshot') {
        this.spawnRing(x + facing * 8, y, { r0: 6, r1: 46, color: '#ffe66d', width: 4.5, life: 0.18, stretchX: 0.45, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#ffd166', count: 11, spread: 0.42, minSpeed: 240, maxSpeed: 460, size: 22, life: 0.22, gravity: 120 });
        this.spawnCone(x + facing * 6, y, facing, { sprite: 'smoke_04', color: '#cccccc', count: 5, spread: 0.35, minSpeed: 70, maxSpeed: 165, size: 26, endSize: 48, life: 0.38, gravity: -40, additive: false, alpha: 0.42 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#e63946', 9, 4);
      } else if (vfx === 'glacier') {
        this.spawnFlipbook('ice_burst', { x: x + facing * 10, y, size: 75, life: 0.26 });
        this.spawnRing(x + facing * 10, y, { r0: 8, r1: 52, color: '#90e0ef', width: 4.5, life: 0.24, stretchX: 0.4, stretchY: 1.2 });
        this.spawnCone(x, y, facing, { sprite: 'star_08', color: '#caf0f8', count: 9, spread: 0.24, minSpeed: 220, maxSpeed: 420, size: 26, life: 0.30, gravity: 35 });
        this.spawnCasing(x - facing * 18, y - 4, facing, '#a8dadc', 10, 3);
      } else if (vfx === 'grenade') {
        this.spawnRing(x + facing * 8, y, { r0: 8, r1: 48, color: '#ffb703', width: 5, life: 0.22, stretchX: 0.5, stretchY: 1.15 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#8d99ae', count: 6, spread: 0.36, minSpeed: 80, maxSpeed: 190, size: 28, endSize: 52, life: 0.42, gravity: -35, additive: false, alpha: 0.45 });
        this.spawnCone(x, y, facing, { sprite: 'spark_01', color: '#ffb703', count: 8, spread: 0.4, minSpeed: 180, maxSpeed: 340, size: 22, life: 0.24, gravity: 220 });
      } else if (vfx === 'rocket') {
        this.spawnRing(x + facing * 10, y, { r0: 10, r1: 58, color: '#ffca3a', width: 5.5, life: 0.24, stretchX: 0.45, stretchY: 1.2 });
        this.spawnFlipbook('explosion_fire', { x: x - facing * 42, y, size: 88, life: 0.30, alpha: 0.8 });
        this.spawnCone(x - facing * 42, y, -facing, { sprite: 'fire_01', color: '#ff6b35', count: 9, spread: 0.42, minSpeed: 160, maxSpeed: 340, size: 32, endSize: 12, life: 0.28, gravity: -40 });
        this.spawnCone(x - facing * 42, y, -facing, { sprite: 'smoke_04', color: '#aaaaaa', count: 7, spread: 0.45, minSpeed: 100, maxSpeed: 240, size: 30, endSize: 58, life: 0.45, gravity: -50, additive: false, alpha: 0.45 });
      } else if (vfx === 'gatling') {
        this.spawnCone(x, y, facing, { sprite: 'spark_01', color: '#ffbe0b', count: 5, spread: 0.34, minSpeed: 220, maxSpeed: 400, size: 19, life: 0.16, gravity: 140 });
        this.spawnCasing(x - facing * 16, y - 2, facing, '#ffbe0b', 7, 2.5);
      } else if (vfx === 'scrap') {
        this.spawnCone(x, y, facing, { sprite: 'spark_06', color: '#f4a261', count: 6, spread: 0.32, minSpeed: 200, maxSpeed: 370, size: 21, life: 0.20, gravity: 180 });
        this.spawnCasing(x - facing * 16, y - 4, facing, '#e9c46a', 8, 2.8);
      } else if (vfx === 'water') {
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

    // === MULTI-FRAME SWORD & CLAW SLASHES (ALL 10 MELEE + CRATE MELEE — ZERO CROPPED EDGES!) ===
    spawnSlash(x, y, facing, range, color, glow, vfx) {
      const sz = Math.max(155, (range || 70) * 2.35);
      const fbKey = (vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'chainsaw') ? 'slash_blazing'
        : vfx === 'cyberpunk' ? 'slash_katana'
        : (vfx === 'frost' || vfx === 'ice') ? 'slash_frost'
        : (vfx === 'void' || vfx === 'graffiti') ? 'slash_shadow'
        : vfx === 'gold' ? 'slash_golden'
        : (vfx === 'shark' || vfx === 'toxic' || vfx === 'acid' || vfx === 'steampunk' || vfx === 'jungle') ? 'slash_twin_x'
        : (vfx === 'heavy' || vfx === 'boomerang_axe') ? 'beast_claw_slash'
        : 'slash_anime';
      const fallbackSlash = (vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'heavy' || vfx === 'chainsaw' || vfx === 'boomerang_axe')
        ? 'beast_claw_slash' : 'slash_anime';
      const bladeColor = (vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'chainsaw') ? '#ff5400'
        : vfx === 'void' ? '#c77dff'
        : vfx === 'gold' ? '#ffd60a'
        : vfx === 'heavy' ? '#ff9f1c'
        : (vfx === 'toxic' || vfx === 'acid' || vfx === 'jungle') ? '#80ed99'
        : vfx === 'cyberpunk' ? '#ff4d94'
        : (vfx === 'frost' || vfx === 'ice' || vfx === 'shark') ? '#48cae4'
        : vfx === 'steampunk' ? '#e9c46a'
        : (glow || color || '#4cc9f0');

      this.spawnFlipbook(fbKey, {
        fallback: fallbackSlash,
        x: x + facing * 14,
        y: y - 4,
        facing,
        size: sz,
        life: 0.26,
        scaleFrom: 0.88,
        scaleTo: 1.18,
        alpha: 0.98
      });

      const slashSprite = (this.slashCounter++ % 2 === 0) ? 'slash_01' : 'slash_02';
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
        alpha: 0.84,
        additive: true
      });

      if (vfx === 'gold') {
        this.spawnFlipbook('gold_sunburst', { fallback: 'gold_burst', x: x + facing * 14, y, size: 120, life: 0.28, alpha: 0.9 });
      } else if (vfx === 'graffiti') {
        this.spawnGraffitiBurst(x + facing * 16, y, 8, 240, 20, 0.28);
      } else if (vfx === 'void' || vfx === 'cyberpunk') {
        this.spawnRing(x + facing * 14, y, { r0: 14, r1: 68, color: bladeColor, width: 4.5, life: 0.22 });
      } else if (vfx === 'heavy' || vfx === 'boomerang_axe') {
        this.spawnRing(x + facing * 16, y, { r0: 14, r1: 74, color: '#ff9f1c', width: 5, life: 0.22 });
      }

      const sp = (vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'chainsaw') ? 'flame_01'
        : vfx === 'void' ? 'magic_02'
        : (vfx === 'gold' || vfx === 'frost' || vfx === 'ice') ? 'star_08'
        : (vfx === 'toxic' || vfx === 'acid') ? 'smoke_07'
        : 'spark_06';
      this.spawnCone(x, y, facing, { sprite: sp, color: glow || bladeColor, count: 9, spread: 0.65, minSpeed: 160, maxSpeed: 340, size: 26, life: 0.28, gravity: 70 });
    }

    // === DRAMATIC 100-WEAPON SKILL ACTIVATION VFX ===
    spawnSkill(x, y, vfx, color, glow, weaponId, facing = 1) {
      const flashAlpha = (vfx === 'lightning' || vfx === 'rail' || vfx === 'void' || vfx === 'gold' || vfx === 'magma' || vfx === 'fire' || vfx === 'dragon' || vfx === 'flamethrower')
        ? 0.26
        : (vfx === 'plasma' || vfx === 'ray' || vfx === 'cyberpunk' || vfx === 'scifi' || vfx === 'sonic' || vfx === 'ice' || vfx === 'glacier' || vfx === 'frost' || vfx === 'cryo_beam' || vfx === 'acid' || vfx === 'toxic' || vfx === 'sludge')
          ? 0.21 : 0.18;
      this.triggerArenaFlash(glow || color || '#ffd166', flashAlpha);
      this.spawnFlipbook('shockwave', { x, y, size: 185, life: 0.34, scaleFrom: 0.75, scaleTo: 1.32 });
      this.spawnFlipbook('hit_spark', { x, y: y - 4, size: 155, life: 0.28 });
      this.spawnRing(x, y, { r0: 16, r1: 115, color: '#ffffff', width: 5, life: 0.26 });

      if (weaponId === 'dragon_pistol' || weaponId === 'pis_dragon_head' || vfx === 'flamethrower' || vfx === 'dragon') {
        this.spawnFlipbook('dragon_fire_cone', {
          x: x + facing * 16, y: y - 4, facing,
          w: 280, anchorX: 0.14, anchorY: 0.56,
          life: 0.72, scaleFrom: 0.9, scaleTo: 1.2
        });
        this.spawnBurst(x + facing * 40, y, { sprite: 'flame_03', color: '#ff6b35', count: 14, speed: 300, size: 36, life: 0.45, gravity: -120 });
      } else if (vfx === 'steampunk' || vfx === 'harpoon') {
        this.spawnFlipbook('steampunk_blast', { fallback: 'explosion_fire', x: x + facing * 20, y, size: 210, life: 0.52 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#d4a373', count: 10, spread: 0.6, minSpeed: 100, maxSpeed: 260, size: 34, endSize: 64, life: 0.52, gravity: -50, additive: false, alpha: 0.5 });
      } else if (vfx === 'graffiti' || vfx === 'akimbo') {
        this.spawnFlipbook('graffiti_splat', { fallback: 'hit_spark', x: x + facing * 16, y, size: 220, life: 0.42 });
        this.spawnGraffitiBurst(x, y, 16, 340, 30, 0.44);
      } else if (vfx === 'cyberpunk' || vfx === 'scifi') {
        this.spawnFlipbook('cyber_glitch', { fallback: 'plasma_splash', x: x + facing * 20, y, w: 240, life: 0.44 });
        this.spawnFlipbook('flash_step', { x, y, facing, w: 230, anchorX: 0.2, life: 0.34 });
      } else if (vfx === 'sonic') {
        this.spawnFlipbook('sonic_wave', { fallback: 'shockwave', x: x + facing * 20, y, size: 260, life: 0.44 });
        this.spawnRing(x, y, { r0: 14, r1: 155, color: '#c77dff', width: 6, life: 0.36 });
        this.spawnRing(x, y, { r0: 8, r1: 115, color: '#00f5d4', width: 4.5, life: 0.28 });
      } else if (vfx === 'chainsaw' || vfx === 'boomerang_axe') {
        this.spawnFlipbook('dragon_axe_wave', { fallback: 'beast_claw_slash', x: x + facing * 22, y, facing, size: 225, life: 0.34 });
        this.spawnFlipbook('fire_vortex', { x, y: y + 20, h: 235, anchorY: 0.88, life: 0.64 });
      } else if (vfx === 'riot_shield') {
        this.spawnFlipbook('riot_bash', { fallback: 'shockwave', x: x + facing * 28, y, size: 235, life: 0.38 });
        this.spawnFlipbook('explosion_toxic', { x: x + facing * 32, y: y + 8, w: 240, anchorY: 0.68, life: 0.56 });
      } else if (vfx === 'desert') {
        this.spawnFlipbook('desert_sandstorm', { fallback: 'whirlwind', x, y: y + 12, w: 270, anchorY: 0.65, life: 0.60 });
      } else if (vfx === 'jungle' || vfx === 'crossbow') {
        this.spawnFlipbook('jungle_burst', { fallback: 'explosion_toxic', x: x + facing * 20, y: y + 8, w: 235, anchorY: 0.68, life: 0.58 });
      } else if (vfx === 'shark' || vfx === 'water') {
        this.spawnFlipbook('flash_step', { x, y, facing, w: 230, anchorX: 0.2, life: 0.32 });
        this.spawnFlipbook('shark_chomp', { fallback: 'water_splash', x: x + facing * 42, y: y + 24, h: 255, anchorY: 0.86, life: 0.74 });
      } else if (vfx === 'frost' || vfx === 'cryo_beam' || vfx === 'ice' || vfx === 'glacier') {
        this.spawnFlipbook('cryo_blizzard', { fallback: 'ice_block_shatter', x, y, w: 245, life: 0.58 });
        if (vfx === 'glacier' || vfx === 'cryo_beam') {
          this.spawnFlipbook('cel_ice_shards', { x: x + facing * 34, y: y + 22, w: 220, anchorY: 0.82, life: 0.58 });
        }
      } else if (vfx === 'toxic' || vfx === 'sludge' || vfx === 'acid') {
        this.spawnFlipbook('explosion_toxic', { x: x + facing * 20, y: y + 8, w: 290, anchorY: 0.68, life: 0.74 });
      } else if (vfx === 'gold' || vfx === 'musket') {
        this.spawnFlipbook('holy_nova', { fallback: 'gold_burst', x, y, size: 265, life: 0.52 });
        this.spawnFlipbook('gold_sunburst', { fallback: 'gold_burst', x, y, size: 240, life: 0.48 });
      } else if (vfx === 'magma' || vfx === 'fire') {
        this.spawnFlipbook('lava_geyser', { fallback: 'fire_vortex', x, y: y + 22, h: 260, anchorY: 0.88, life: 0.72 });
        this.spawnFlipbook('fire_shockwave', { fallback: 'explosion_fire', x: x + facing * 24, y, size: 210, life: 0.48 });
      } else if (vfx === 'void') {
        this.spawnFlipbook('gravity_well', { fallback: 'void_collapse', x, y, size: 255, life: 0.72 });
      } else if (weaponId === 'magma_fang' || weaponId === 'mel_magma_machete') {
        this.spawnFlipbook('flash_step', { x, y, facing, w: 220, anchorX: 0.2, life: 0.32 });
        this.spawnFlipbook('fire_vortex', { x, y: y + 20, h: 240, anchorY: 0.88, life: 0.68 });
        this.spawnFlipbook('beast_claw_slash', { x: x + facing * 28, y, facing, size: 195, life: 0.30 });
      } else if (vfx === 'fire' || vfx === 'magma') {
        this.spawnFlipbook('fire_vortex', { x, y: y + 22, h: 260, anchorY: 0.88, life: 0.78 });
        this.spawnFlipbook('explosion_fire', { x: x + facing * 24, y: y + 8, size: 195, life: 0.52 });
      } else if (vfx === 'acid') {
        this.spawnFlipbook('explosion_toxic', { x: x + facing * 20, y: y + 8, w: 290, anchorY: 0.68, life: 0.74 });
      } else if (vfx === 'water') {
        this.spawnFlipbook('flash_step', { x, y, facing, w: 230, anchorX: 0.2, life: 0.32 });
        this.spawnFlipbook('water_splash', { x: x + facing * 42, y: y + 24, h: 255, anchorY: 0.86, life: 0.74 });
      } else if (vfx === 'lightning') {
        this.spawnFlipbook('explosion_electric', { x, y, w: 260, life: 0.48 });
        this.spawnAnim({ x, y: y + 22, frames: ['dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'], w: 235, h: 185, anchorY: 0.9, life: 0.44, additive: true });
      } else if (vfx === 'plasma' || vfx === 'ray') {
        this.spawnFlipbook('plasma_muzzle', { x: x + facing * 12, y, facing, w: 245, anchorX: 0.1, life: 0.34 });
        this.spawnFlipbook('explosion_electric', { x: x + facing * 26, y, w: 220, life: 0.38 });
        this.spawnAnim({ x, y: y + 22, frames: ['dome_0', 'dome_1', 'dome_2', 'dome_3', 'dome_4'], w: 220, h: 175, anchorY: 0.9, life: 0.42, additive: true });
      } else if (vfx === 'ice' || vfx === 'glacier') {
        this.spawnFlipbook('ice_block_shatter', { x, y, w: 240, life: 0.56 });
        if (vfx === 'glacier') {
          this.spawnFlipbook('cel_ice_shards', { x: x + facing * 34, y: y + 22, w: 220, anchorY: 0.82, life: 0.58 });
        }
      } else if (vfx === 'void') {
        if (weaponId === 'void_blade') {
          this.spawnFlipbook('flash_step', { x: x - facing * 40, y, facing, w: 250, anchorX: 0.25, life: 0.34 });
        }
        this.spawnFlipbook('void_collapse', { x, y, size: 250, life: 0.68 });
      } else if (vfx === 'gold') {
        this.spawnFlipbook('whirlwind', { x, y: y + 12, w: 280, anchorY: 0.65, life: 0.62 });
        this.spawnFlipbook('gold_burst', { x, y, size: 260, life: 0.52 });
      } else if (vfx === 'buckshot' || vfx === 'rocket' || vfx === 'grenade') {
        this.spawnFlipbook('explosion_fire', { x: x + facing * 24, y, size: 190, life: 0.45 });
        this.spawnCone(x, y, facing, { sprite: 'smoke_04', color: '#cccccc', count: 8, spread: 0.5, minSpeed: 100, maxSpeed: 240, size: 32, endSize: 60, life: 0.48, gravity: -45, additive: false, alpha: 0.48 });
      } else if (vfx === 'gatling' || vfx === 'scrap') {
        this.spawnFlipbook('muzzle_flash', { x: x + facing * 12, y, facing, w: 220, anchorX: 0.2, anchorY: 0.44, life: 0.34 });
        this.spawnFlipbook('whirlwind', { x, y: y + 10, w: 195, life: 0.42, alpha: 0.72 });
        for (let k = 0; k < 6; k++) this.spawnCasing(x - facing * 10, y - 4, facing, vfx === 'gatling' ? '#ffbe0b' : '#f4a261', 8, 3);
      } else if (vfx === 'rail') {
        this.spawnFlipbook('flash_step', { x: x + facing * 24, y, facing, w: 270, anchorX: 0.15, life: 0.34 });
        this.spawnRing(x + facing * 24, y, { r0: 10, r1: 115, color: '#e0fbfc', width: 6, life: 0.30, stretchX: 0.35, stretchY: 1.35 });
        this.spawnRing(x + facing * 64, y, { r0: 6, r1: 78, color: '#90e0ef', width: 4, life: 0.26, stretchX: 0.35, stretchY: 1.2 });
      } else if (vfx === 'steel' || vfx === 'heavy') {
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
      this.spawnRing(x, y, { r0: 12, r1: radius || 140, color: '#ffffff', width: 4.5, life: 0.28 });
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
        this.spawnFlipbook('explosion_fire', { x, y, size: sz * 0.95, life: 0.52 });
        this.spawnFlipbook('fire_vortex', { x, y: y + 18, h: sz * 0.85, anchorY: 0.84, life: 0.54 });
      } else if (vfx === 'void') {
        this.spawnFlipbook('void_collapse', { x, y, size: sz, life: 0.66 });
      } else if (vfx === 'gold') {
        this.spawnFlipbook('whirlwind', { x, y: y + 10, w: sz * 1.05, life: 0.58 });
        this.spawnFlipbook('gold_burst', { x, y, size: sz, life: 0.52 });
      } else {
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.92, life: 0.38 });
        const tex = this.kenneyTextures.circle_05;
        if (tex && this.addLayer) {
          const sp = this._acquireSprite(this.addLayer, tex);
          sp.tint = toHexNum(color || '#48cae4', 0x48cae4);
          this.activeNovas.push({ sprite: sp, x, y, maxR: radius || 140, life: 0.40, maxLife: 0.40, texW: Math.max(1, tex.width), texH: Math.max(1, tex.height) });
        }
      }
      const pSprite = vfx === 'ice' ? 'star_04' : vfx === 'fire' ? 'fire_01' : vfx === 'void' ? 'magic_02' : vfx === 'water' ? 'circle_02' : 'spark_04';
      this.spawnBurst(x, y, { sprite: pSprite, color: glow || color, count: 14, speed: 300, size: 32, life: 0.44, gravity: 40, alpha: 0.8 });
    }

    spawnSkyLightning(x, y) {
      this.spawnFlipbook('lightning_strike', { x, y: y + 26, size: 330, anchorY: 0.78, life: 0.62 });
      this.spawnAnim({
        x, y: y + 26,
        frames: ['bolt_0', 'bolt_1', 'bolt_2', 'bolt_3', 'bolt_4', 'bolt_5', 'bolt_6', 'bolt_7', 'bolt_8', 'bolt_9'],
        w: 205, h: 430, anchorY: 0.96, life: 0.46, scaleFrom: 0.9, scaleTo: 1.15, additive: true
      });
      this.spawnFlipbook('explosion_electric', { x, y, w: 230, life: 0.42 });
      this.spawnBurst(x, y, { sprite: 'spark_04', color: '#9bf6ff', count: 14, speed: 320, size: 34, life: 0.42, gravity: 40 });
    }

    spawnBossLightning(x, y) {
      this.triggerArenaFlash(0x9bf6ff, 0.24);
      this.spawnFlipbook('lightning_strike', { x, y: y + 32, size: 410, anchorY: 0.78, life: 0.68, scaleFrom: 0.95, scaleTo: 1.2 });
      this.spawnFlipbook('explosion_electric', { x, y, w: 300, life: 0.50 });
      this.spawnFlipbook('shockwave', { x, y, size: 260, life: 0.42, scaleFrom: 0.7, scaleTo: 1.4 });
      this.spawnAnim({
        x, y: y + 28,
        frames: ['bolt_0', 'bolt_1', 'bolt_2', 'bolt_3', 'bolt_4', 'bolt_5', 'bolt_6', 'bolt_7', 'bolt_8', 'bolt_9'],
        w: 230, h: 540, anchorY: 0.96, life: 0.50, scaleFrom: 0.95, scaleTo: 1.2, additive: true
      });
      this.spawnLightning(x + (Math.random() - 0.5) * 70, y - 560, x, y, {
        color: '#9bf6ff', core: '#ffffff', width: 6.5, life: 0.36, branches: 3
      });
      this.spawnRing(x, y, { r0: 14, r1: 115, color: '#ffee32', width: 6, life: 0.30, stretchX: 1.35, stretchY: 0.42 });
      this.spawnBurst(x, y, { sprite: 'spark_04', color: '#ffee32', count: 16, speed: 360, size: 36, life: 0.44, gravity: 50 });
    }

    spawnLandDust(x, y, vy = 300) {
      const intensity = Math.max(0.7, Math.min(1.5, (vy || 300) / 480));
      const perSide = this.quality === 'turbo' ? 2 : 4;
      for (const dir of [-1, 1]) {
        for (let i = 0; i < perSide; i++) {
          const sp = (48 + Math.random() * 88) * intensity;
          this.spawnParticle({
            x: x + dir * (4 + Math.random() * 8),
            y: y - 2,
            vx: dir * sp,
            vy: -(10 + Math.random() * 28) * intensity,
            gravity: 35,
            size: (14 + Math.random() * 10) * intensity,
            endSize: (28 + Math.random() * 14) * intensity,
            life: 0.28 + Math.random() * 0.14,
            sprite: 'smoke_04',
            color: '#e5e7eb',
            alpha: 0.46,
            additive: false
          });
        }
      }
      this.spawnRing(x, y - 2, {
        r0: 6, r1: 28 * intensity,
        color: '#f3f4f6', width: 2.5, life: 0.20,
        stretchX: 1.45, stretchY: 0.35, additive: false, alpha: 0.45
      });
    }

    spawnIcePillar(x, y) {
      this.spawnFlipbook('cel_ice_shards', { x, y: y + 18, w: 215, anchorY: 0.80, life: 0.68 });
      this.spawnFlipbook('ice_burst', { x, y: y - 18, size: 135, life: 0.45 });
      this.spawnIceCrystals(x, y, { radius: 98, count: 5, up: true });
    }

    spawnHit(x, y, vfx, color, strong) {
      if (vfx === 'ice' || vfx === 'glacier' || vfx === 'frost' || vfx === 'cryo_beam') {
        this.spawnFlipbook('ice_burst', { x, y, size: strong ? 165 : 112, life: 0.36 });
        if (strong) this.spawnFlipbook('cryo_blizzard', { fallback: 'ice_block_shatter', x, y, w: 170, life: 0.46 });
      } else if (vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'flamethrower' || vfx === 'chainsaw') {
        this.spawnFlipbook('explosion_fire', { x, y, size: strong ? 155 : 105, life: 0.36 });
      } else if (vfx === 'acid' || vfx === 'toxic' || vfx === 'sludge' || vfx === 'riot_shield') {
        this.spawnFlipbook('toxic_sludge', { fallback: 'poison_hit', x, y, size: strong ? 155 : 110, life: 0.40 });
      } else if (vfx === 'plasma' || vfx === 'ray' || vfx === 'ray_big' || vfx === 'water' || vfx === 'shark' || vfx === 'cyberpunk' || vfx === 'scifi') {
        this.spawnFlipbook('cyber_glitch', { fallback: 'plasma_splash', x, y, w: strong ? 185 : 130, life: 0.36 });
      } else if (vfx === 'lightning') {
        this.spawnFlipbook('explosion_electric', { x, y, w: strong ? 175 : 120, life: 0.32 });
      } else if (vfx === 'void' || vfx === 'void_orb') {
        this.spawnFlipbook('void_collapse', { x, y, size: strong ? 165 : 115, life: 0.42 });
      } else if (vfx === 'graffiti' || vfx === 'akimbo') {
        this.spawnFlipbook('graffiti_splat', { fallback: 'hit_spark', x, y, size: strong ? 155 : 110, life: 0.30 });
        this.spawnGraffitiBurst(x, y, strong ? 12 : 6, strong ? 300 : 210, strong ? 26 : 19, 0.32);
      } else if (vfx === 'gold' || vfx === 'musket') {
        this.spawnFlipbook('gold_sunburst', { fallback: 'gold_burst', x, y, size: strong ? 160 : 110, life: 0.34 });
      } else if (vfx === 'sonic') {
        this.spawnFlipbook('sonic_wave', { fallback: 'shockwave', x, y, size: strong ? 185 : 130, life: 0.32 });
        this.spawnRing(x, y, { r0: 10, r1: strong ? 88 : 56, color: '#c77dff', width: 4.5, life: 0.24 });
      } else if (vfx === 'steampunk' || vfx === 'harpoon') {
        this.spawnFlipbook('harpoon_snap', { fallback: 'bullet_hit_spark', x, y, size: strong ? 165 : 115, life: 0.28 });
        this.spawnBurst(x, y, { sprite: 'smoke_04', color: '#d4a373', count: 4, speed: 140, size: 24, life: 0.32, gravity: -40, additive: false, alpha: 0.4 });
      } else if (vfx === 'desert' || vfx === 'jungle' || vfx === 'scrap') {
        this.spawnFlipbook('impact_dirt', { fallback: 'bullet_hit_spark', x, y, size: strong ? 158 : 112, life: 0.30 });
      } else {
        this.spawnFlipbook(strong ? 'comic_hit' : 'bullet_hit_spark', { fallback: 'bullet_hit_spark', x, y, size: strong ? 168 : 115, life: 0.28 });
      }

      // Crisp Gun Mayhem 3 white expanding micro-shockwave ring on hits!
      this.spawnRing(x, y, { r0: 6, r1: strong ? 74 : 42, color: '#ffffff', width: strong ? 5 : 3, life: strong ? 0.24 : 0.16 });
      if (strong) {
        this.spawnFlipbook('hit_spark', { x, y, size: 175, life: 0.30 });
        this.spawnRing(x, y, { r0: 10, r1: 68, color: color || '#ffd166', width: 4.5, life: 0.22 });
      }

      const sp = vfx === 'ice' || vfx === 'glacier' || vfx === 'frost' || vfx === 'cryo_beam' ? 'star_04'
        : vfx === 'fire' || vfx === 'magma' || vfx === 'dragon' || vfx === 'flamethrower' ? 'flame_01'
        : vfx === 'acid' || vfx === 'toxic' || vfx === 'sludge' ? 'smoke_07'
        : vfx === 'void' || vfx === 'void_orb' ? 'magic_02'
        : vfx === 'water' || vfx === 'shark' ? 'circle_02'
        : vfx === 'gold' || vfx === 'musket' ? 'star_08'
        : 'spark_06';
      this.spawnBurst(x, y, {
        sprite: sp, color: color || '#ffd166',
        count: strong ? 12 : 6, speed: strong ? 320 : 210,
        size: strong ? 30 : 21, life: strong ? 0.35 : 0.23, gravity: 120, alpha: 0.9
      });
    }

    spawnExplosion(x, y, radius, color = '#ff595e', isOverload = false, vfx = 'fire') {
      const sz = (radius || 140) * (isOverload ? 2.45 : 2.15);
      const fireCol = vfx === 'void' || vfx === 'void_orb' ? '#c77dff'
        : vfx === 'plasma' || vfx === 'lightning' ? '#00f5d4'
        : vfx === 'acid' || vfx === 'toxic' || vfx === 'sludge' ? '#80ed99'
        : vfx === 'ice' || vfx === 'glacier' || vfx === 'frost' ? '#90e0ef'
        : vfx === 'gold' ? '#ffd700'
        : color;
      if (isOverload) {
        this.triggerArenaFlash(0xff2a4b, 0.34);
      } else if (vfx === 'ko') {
        this.triggerArenaFlash(0xff4d4f, 0.30);
      } else {
        this.triggerArenaFlash(fireCol || '#ff7b29', (radius || 140) >= 145 ? 0.30 : 0.22);
      }
      this.spawnRing(x, y, { r0: 18, r1: (radius || 140) * (isOverload ? 1.55 : 1.15), color: '#ffffff', width: isOverload ? 8 : 5.5, life: 0.34 });

      if (isOverload) {
        this.spawnFlipbook('nuke_overload', { x, y: y + 48, h: sz * 0.95, anchorY: 0.88, life: 1.05, scaleFrom: 0.85, scaleTo: 1.25 });
        this.spawnFlipbook('lightning_kill', { x, y: y + 26, h: sz * 0.85, anchorY: 0.82, life: 0.82 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 1.1, life: 0.52, scaleFrom: 0.7, scaleTo: 1.45 });
        this.spawnRing(x, y, { r0: 25, r1: sz * 0.72, color: '#ff1e42', width: 9, life: 0.48 });
      } else if (vfx === 'ko') {
        this.spawnFlipbook('lightning_kill', { x, y: y + 24, h: 320, anchorY: 0.82, life: 0.78 });
        this.spawnFlipbook('explosion_fire', { x, y, size: sz * 0.9, life: 0.56 });
        this.spawnFlipbook('shockwave', { x, y, size: sz, life: 0.42 });
      } else if (vfx === 'acid' || vfx === 'toxic' || vfx === 'sludge') {
        this.spawnFlipbook('explosion_toxic', { x, y: y + 8, w: sz * 1.1, anchorY: 0.65, life: 0.68 });
      } else if (vfx === 'graffiti') {
        this.spawnFlipbook('comic_kaboom', { fallback: 'graffiti_splat', x, y, size: sz, life: 0.56 });
        this.spawnGraffitiBurst(x, y, 18, 360, 34, 0.46);
      } else if (vfx === 'steampunk') {
        this.spawnFlipbook('fuel_drum_blast', { fallback: 'steampunk_blast', x, y, size: sz * 1.05, life: 0.68 });
      } else if (vfx === 'gold') {
        this.spawnFlipbook('solar_flare', { fallback: 'gold_sunburst', x, y, size: sz * 1.05, life: 0.60 });
        this.spawnFlipbook('divine_smite', { fallback: 'gold_burst', x, y: y + 18, h: sz, anchorY: 0.82, life: 0.52 });
      } else if (vfx === 'sonic' || vfx === 'cyberpunk' || vfx === 'scifi') {
        this.spawnFlipbook('emp_blast', { fallback: 'sonic_wave', x, y, size: sz * 1.1, life: 0.46 });
        this.spawnFlipbook('plasma_explosion', { fallback: 'plasma_splash', x, y, size: sz, life: 0.48 });
      } else if (vfx === 'ko') {
        const koChoice = Math.random();
        const koKey = koChoice < 0.34 ? 'lightning_kill' : (koChoice < 0.67 ? 'ko_firework' : 'ko_coins');
        this.spawnFlipbook(koKey, { fallback: 'lightning_kill', x, y: y + 24, h: 320, anchorY: 0.82, life: 0.78 });
        this.spawnFlipbook('explosion_fire', { x, y, size: sz * 0.9, life: 0.56 });
        this.spawnFlipbook('shockwave', { x, y, size: sz, life: 0.42 });
      } else if (vfx === 'shark' || vfx === 'water') {
        this.spawnFlipbook('shark_chomp', { fallback: 'water_splash', x, y: y + 18, h: sz * 1.05, anchorY: 0.85, life: 0.66 });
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
        this.spawnFlipbook('bomb_blast', { x, y, size: sz * 1.05, life: 0.72, scaleFrom: 0.82, scaleTo: 1.25 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.40 });
      } else {
        this.spawnFlipbook('explosion_fire', { x, y, size: sz, life: 0.60, scaleFrom: 0.82, scaleTo: 1.24 });
        this.spawnFlipbook('shockwave', { x, y, size: sz * 0.95, life: 0.40 });
      }

      this.spawnBurst(x, y, { sprite: 'fire_01', color: fireCol, count: isOverload ? 18 : 9, speed: isOverload ? 420 : 280, size: isOverload ? 52 : 38, life: 0.46, gravity: -80, alpha: 0.82 });
      this.spawnBurst(x, y, { sprite: 'flame_03', color: '#ffd166', count: isOverload ? 12 : 7, speed: isOverload ? 310 : 210, size: isOverload ? 42 : 30, life: 0.36, gravity: -60, alpha: 0.84 });
    }

    spawnJump(x, y, isDouble) {
      if (isDouble) {
        this.spawnFlipbook('double_jump_burst', { fallback: 'whirlwind', x, y: y - 4, size: 96, life: 0.30, alpha: 0.86 });
        this.spawnRing(x, y, { r0: 6, r1: 38, color: '#90e0ef', width: 3.5, life: 0.22, stretchX: 1.3, stretchY: 0.45 });
      }
      this.spawnBurst(x, y, {
        sprite: isDouble ? 'circle_02' : 'smoke_04',
        color: isDouble ? '#90e0ef' : '#e9ecef',
        count: 5, speed: 115, size: isDouble ? 24 : 20, life: 0.26, gravity: 40, additive: isDouble, alpha: 0.55
      });
    }

    spawnTrail(b, dt = 1 / 60) {
      // Micro-wake particles designed to complement the continuous GPU ribbon trail without over-spawning
      const baseChance = this.quality === 'turbo' ? 0.14 : 0.30;
      const chance = Math.min(1, baseChance * (dt > 0 ? dt * 60 : 1));
      if (Math.random() > chance) return;

      if (b.vfx === 'fire' || b.vfx === 'magma' || b.vfx === 'dragon' || b.vfx === 'flamethrower') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.08, vy: -25, gravity: -90, size: b.explosive ? 32 : 22, endSize: 7, life: 0.24, sprite: 'flame_01', color: b.color, alpha: 0.75 });
        if (b.explosive) {
          this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.05, vy: -15, gravity: -50, size: 22, endSize: 40, life: 0.32, sprite: 'smoke_04', color: '#444444', alpha: 0.32, additive: false });
        }
      } else if (b.vfx === 'ice' || b.vfx === 'glacier' || b.vfx === 'frost' || b.vfx === 'cryo_beam') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 15, gravity: 40, size: b.vfx === 'glacier' ? 22 : 18, endSize: 5, life: 0.24, sprite: 'star_04', color: '#caf0f8', alpha: 0.75 });
      } else if (b.vfx === 'water' || b.vfx === 'shark') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.06, vy: 10, gravity: 180, size: 17, endSize: 6, life: 0.24, sprite: 'circle_02', color: '#90e0ef', alpha: 0.68 });
      } else if (b.vfx === 'acid' || b.vfx === 'toxic' || b.vfx === 'sludge') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 35, gravity: 180, size: 18, endSize: 6, life: 0.26, sprite: 'smoke_07', color: '#80ed99', alpha: 0.65 });
      } else if (b.vfx === 'steampunk' || b.vfx === 'harpoon') {
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.06, vy: -18, gravity: -45, size: 18, endSize: 32, life: 0.28, sprite: 'smoke_04', color: '#d4a373', alpha: 0.36, additive: false });
      } else if (b.vfx === 'graffiti' || b.vfx === 'akimbo') {
        const gCol = GRAFFITI_COLORS[Math.floor(Math.random() * GRAFFITI_COLORS.length)];
        this.spawnParticle({ x: b.x, y: b.y, vx: -b.vx * 0.04, vy: (Math.random() - 0.5) * 30, gravity: 110, size: 15, endSize: 5, life: 0.18, sprite: 'circle_02', color: gCol, alpha: 0.78 });
      } else if (b.vfx === 'gold' || b.vfx === 'musket') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: -10, gravity: 20, size: 17, endSize: 5, life: 0.22, sprite: 'star_08', color: '#ffd700', alpha: 0.78 });
      } else if (b.vfx === 'sonic') {
        this.spawnRing(b.x, b.y, { r0: 4, r1: 24, color: '#c77dff', width: 2.4, life: 0.16, stretchX: 0.45, stretchY: 1.15 });
      } else if (b.vfx === 'boomerang_axe' || b.vfx === 'chainsaw') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: -15, gravity: -40, size: 26, endSize: 8, life: 0.20, sprite: 'flame_01', color: '#ff6b35', alpha: 0.78 });
      } else if (b.vfx === 'cyberpunk' || b.vfx === 'scifi') {
        this.spawnParticle({ x: b.x, y: b.y, vx: 0, vy: 0, gravity: 0, size: 18, endSize: 5, life: 0.18, sprite: 'spark_04', color: b.color || '#00f5d4', alpha: 0.72 });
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
      if (this.activeBolts.length >= 20) this.activeBolts.shift();
      this.activeBolts.push({
        x1, y1, x2, y2,
        color: toHexNum(color, 0x9bf6ff),
        core: toHexNum(core, 0xffffff),
        width, life, maxLife: life,
        branches: this.quality === 'turbo' ? 0 : branches,
        path: null, branchPaths: [], reroll: 0
      });
      this.spawnBurst(x2, y2, { sprite: 'spark_04', color, count: 6, speed: 240, size: 24, life: 0.28, gravity: 0 });
    }

    _buildBoltPath(x1, y1, x2, y2, jitter, depth) {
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
        this.activeCrystals.push({
          x, y, ang, len, w: 9 + Math.random() * 7,
          grow: 0.11, hold: 0.24 + Math.random() * 0.12, fade: 0.32,
          t: -Math.random() * 0.05,
          tint: Math.random() < 0.5 ? 0xcaf0f8 : 0x90e0ef
        });
      }
      this.spawnBurst(x, y, { sprite: 'star_08', color: '#caf0f8', count: 8, speed: 240, size: 28, life: 0.4, gravity: 30 });
    }

    update(dt) {
      if (!this.root) return;

      // 0. Smoothly decay reactive arena flash
      if (this.arenaFlash.alpha > 0) {
        this.arenaFlash.alpha = Math.max(0, this.arenaFlash.alpha - dt * 2.5);
      }

      // 1. Update flipbooks
      for (let i = this.activeFlipbooks.length - 1; i >= 0; i--) {
        const fb = this.activeFlipbooks[i];
        fb.life -= dt;
        if (fb.life <= 0) {
          this._releaseItem(fb);
          this.activeFlipbooks.splice(i, 1);
          continue;
        }
        fb.x += fb.vx * dt;
        fb.y += fb.vy * dt;
        fb.rot += fb.vrot * dt;

        const prog = Math.max(0, Math.min(0.9999, 1 - fb.life / fb.maxLife));
        const activeCount = Math.max(1, fb.endFrame - fb.startFrame + 1);
        const frameIdx = fb.startFrame + Math.min(activeCount - 1, Math.floor(prog * activeCount));
        const tex = fb.def.frames[Math.min(fb.def.frames.length - 1, frameIdx)];

        const sc = fb.scaleFrom + (fb.scaleTo - fb.scaleFrom) * Math.min(1, prog * 1.25);
        const fadeOut = prog > 0.82 ? (1 - prog) / 0.18 : 1;

        const sp = fb.sprite;
        if (sp.texture !== tex) sp.texture = tex;
        sp.position.set(fb.x, fb.y);
        sp.rotation = fb.rot;
        sp.scale.set(
          (fb.w / Math.max(1, fb.def.cellW)) * fb.facing * sc,
          (fb.h / Math.max(1, fb.def.cellH)) * sc
        );
        sp.alpha = Math.max(0, fadeOut * fb.alpha);
      }

      // 2. Update multi-frame anime sequences
      for (let i = this.activeAnims.length - 1; i >= 0; i--) {
        const an = this.activeAnims[i];
        an.life -= dt;
        if (an.life <= 0) {
          this._releaseItem(an);
          this.activeAnims.splice(i, 1);
          continue;
        }
        const prog = 1 - an.life / an.maxLife;
        const fIdx = Math.min(an.frames.length - 1, Math.floor(prog * an.frames.length));
        const tex = this.animeTextures[an.frames[fIdx]];
        if (!tex) continue;
        const sc = an.scaleFrom + (an.scaleTo - an.scaleFrom) * Math.min(1, prog * 1.35);
        const fadeOut = prog > 0.68 ? (1 - prog) / 0.32 : 1;

        const sp = an.sprite;
        if (sp.texture !== tex) sp.texture = tex;
        sp.position.set(an.x, an.y);
        sp.rotation = an.rot;
        sp.scale.set(
          (an.w / Math.max(1, tex.width)) * an.facing * sc,
          (an.h / Math.max(1, tex.height)) * sc
        );
        sp.alpha = Math.max(0, fadeOut * an.alpha);
      }

      // 3. Update Kenney particles
      for (let i = this.activeParticles.length - 1; i >= 0; i--) {
        const pt = this.activeParticles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this._releaseItem(pt);
          this.activeParticles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.gravity * dt;
        pt.rot += pt.vrot * dt;
        const prog = 1 - pt.life / pt.maxLife;
        const sz = pt.size + (pt.endSize - pt.size) * prog;
        const sp = pt.sprite;
        sp.position.set(pt.x, pt.y);
        sp.rotation = pt.rot;
        sp.scale.set(sz / pt.texW, sz / pt.texH);
        sp.alpha = Math.max(0, (1 - prog) * pt.alpha);
      }

      // 4. Update flashes & novas
      for (let i = this.activeFlashes.length - 1; i >= 0; i--) {
        const fl = this.activeFlashes[i];
        fl.life -= dt;
        if (fl.life <= 0) {
          this._releaseItem(fl);
          this.activeFlashes.splice(i, 1);
          continue;
        }
        fl.sprite.alpha = Math.max(0, fl.life / fl.maxLife);
      }
      for (let i = this.activeNovas.length - 1; i >= 0; i--) {
        const nv = this.activeNovas[i];
        nv.life -= dt;
        if (nv.life <= 0) {
          this._releaseItem(nv);
          this.activeNovas.splice(i, 1);
          continue;
        }
        const prog = 1 - nv.life / nv.maxLife;
        const r = Math.max(12, nv.maxR * prog);
        nv.sprite.position.set(nv.x, nv.y);
        nv.sprite.scale.set((r * 2) / nv.texW, (r * 2) / nv.texH);
        nv.sprite.alpha = Math.max(0, (1 - prog) * 0.72);
      }

      // 5. Draw procedural GPU Graphics (casings, rings, branching bolts, ice crystals) — skip clear() when idle!
      const gNorm = this.procGfx;
      const gAdd = this.procAddGfx;
      const needNorm = this.activeCasings.length > 0 || this.activeCrystals.length > 0 || this.activeRings.some((r) => !r.additive);
      const needAdd = this.activeBolts.length > 0 || this.activeRings.some((r) => r.additive);
      if (needNorm || this._procNormHad) {
        gNorm.clear();
        this._procNormHad = needNorm;
      }
      if (needAdd || this._procAddHad) {
        gAdd.clear();
        this._procAddHad = needAdd;
      }

      // Shell casings
      for (let i = this.activeCasings.length - 1; i >= 0; i--) {
        const c = this.activeCasings[i];
        c.life -= dt;
        if (c.life <= 0) { this.activeCasings.splice(i, 1); continue; }
        c.vy += 820 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
        const hw = c.len * 0.5, hh = c.thick * 0.5;
        const a = Math.min(1, c.life * 2.5);
        gNorm.poly([
          c.x - hw * cos + hh * sin, c.y - hw * sin - hh * cos,
          c.x + hw * cos + hh * sin, c.y + hw * sin - hh * cos,
          c.x + hw * cos - hh * sin, c.y + hw * sin + hh * cos,
          c.x - hw * cos - hh * sin, c.y - hw * sin + hh * cos
        ], true).fill({ color: c.color, alpha: a });
      }

      // Expanding rings / Mach cones
      for (let i = this.activeRings.length - 1; i >= 0; i--) {
        const rg = this.activeRings[i];
        rg.life -= dt;
        if (rg.life <= 0) { this.activeRings.splice(i, 1); continue; }
        const prog = 1 - rg.life / rg.maxLife;
        const ease = 1 - Math.pow(1 - prog, 2.2);
        const r = Math.max(1, rg.r0 + (rg.r1 - rg.r0) * ease);
        const target = rg.additive ? gAdd : gNorm;
        const alpha = Math.max(0, (1 - prog) * rg.alpha);
        const lw = Math.max(1, rg.width * (1 - prog * 0.65));
        target.ellipse(rg.x, rg.y, r * rg.stretchX, r * rg.stretchY)
          .stroke({ width: lw, color: rg.color, alpha });
      }

      // Branching lightning bolts
      for (let i = this.activeBolts.length - 1; i >= 0; i--) {
        const b = this.activeBolts[i];
        b.life -= dt;
        if (b.life <= 0) { this.activeBolts.splice(i, 1); continue; }
        b.reroll -= dt;
        if (!b.path || b.reroll <= 0) {
          b.reroll = 0.045;
          const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
          b.path = this._buildBoltPath(b.x1, b.y1, b.x2, b.y2, Math.min(72, len * 0.28), 5);
          b.branchPaths = [];
          for (let k = 0; k < b.branches; k++) {
            const idx = Math.floor(b.path.length * (0.25 + Math.random() * 0.5));
            const o = b.path[idx];
            const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1) + (Math.random() - 0.5) * 1.6;
            const bl = len * (0.18 + Math.random() * 0.2);
            b.branchPaths.push(this._buildBoltPath(o.x, o.y, o.x + Math.cos(ang) * bl, o.y + Math.sin(ang) * bl, bl * 0.35, 3));
          }
        }
        const a = Math.min(1, (b.life / b.maxLife) * 1.6);
        const strokePts = (pts, w, col, alpha) => {
          if (!pts || pts.length < 2) return;
          gAdd.moveTo(pts[0].x, pts[0].y);
          for (let j = 1; j < pts.length; j++) gAdd.lineTo(pts[j].x, pts[j].y);
          gAdd.stroke({ width: w, color: col, alpha, cap: 'round', join: 'round' });
        };
        strokePts(b.path, b.width * 4.2, b.color, a * 0.24);
        strokePts(b.path, b.width * 1.85, b.color, a * 0.78);
        strokePts(b.path, b.width * 0.75, b.core, a);
        for (const bp of b.branchPaths) {
          strokePts(bp, b.width * 1.25, b.color, a * 0.62);
          strokePts(bp, b.width * 0.45, b.core, a * 0.9);
        }
      }

      // Faceted growing/shattering ice crystals
      for (let i = this.activeCrystals.length - 1; i >= 0; i--) {
        const c = this.activeCrystals[i];
        c.t += dt;
        if (c.t < 0) continue;
        const total = c.grow + c.hold + c.fade;
        if (c.t >= total) {
          this.spawnBurst(c.x + Math.cos(c.ang) * c.len * 0.6, c.y + Math.sin(c.ang) * c.len * 0.6, { sprite: 'star_04', color: '#caf0f8', count: 3, speed: 150, size: 15, life: 0.3, gravity: 220 });
          this.activeCrystals.splice(i, 1);
          continue;
        }
        let scale = 1, alpha = 1;
        if (c.t < c.grow) scale = c.t / c.grow;
        else if (c.t > c.grow + c.hold) alpha = 1 - (c.t - c.grow - c.hold) / c.fade;
        const L = c.len * scale;
        const cos = Math.cos(c.ang), sin = Math.sin(c.ang);
        const tx = (lx, ly) => c.x + lx * cos - ly * sin;
        const ty = (lx, ly) => c.y + lx * sin + ly * cos;
        const hw = c.w * 0.5;
        const mw = c.w * 0.9 * scale;
        gNorm.poly([
          tx(0, -hw), ty(0, -hw),
          tx(L * 0.72, -mw), ty(L * 0.72, -mw),
          tx(L, 0), ty(L, 0),
          tx(L * 0.72, mw), ty(L * 0.72, mw),
          tx(0, hw), ty(0, hw)
        ], true)
          .fill({ color: c.tint, alpha: alpha * 0.9 })
          .stroke({ width: 1.6, color: 0xffffff, alpha: alpha * 0.92 });
      }

      // 6. Update Gun Mayhem 3 comic impact callouts (pooled!)
      for (let i = this.activeCallouts.length - 1; i >= 0; i--) {
        const c = this.activeCallouts[i];
        c.life -= dt;
        c.popT += dt;
        if (c.life <= 0) {
          c.textObj.visible = false;
          this.calloutPool.push(c.textObj);
          this.activeCallouts.splice(i, 1);
          continue;
        }
        c.y += c.vy * dt;
        c.vy *= Math.pow(0.25, dt);
        const popScale = c.popT < 0.12 ? 0.65 + (c.popT / 0.12) * 0.55 : Math.max(1.0, 1.2 - (c.popT - 0.12) * 1.4);
        c.textObj.position.set(c.x, c.y);
        c.textObj.scale.set(popScale, popScale);
        c.textObj.alpha = Math.min(1, c.life * 2.4);
      }
    }
  }

  window.PixiVFX = new PixiVFXManager();
})();
