(function () {
  // === PIXIJS v8 144 FPS GPU GAME RENDERER ===
  // - Distortion-free F11/Resize: antialias:false, DPR capped cleanly (1.0 turbo / 1.5 high), CSS 100% sizing, no double-zoom spike.
  // - Zero-tessellation static caching: baked fighter parts, crates, power-ups, platforms, and GPU-batched sprite ambients/storm rain.
  // - Cuts Graphics.clear() from ~21/frame -> <= 4/frame with zero per-frame Set allocations and dt-normalized trails!

  const WORLD_W = 1560;
  const WORLD_H = 880;
  const BASE_W = 1100;
  const BASE_H = 650;

  const POWERUP_ICON_KEYS = ['jetpack', 'shield', 'speed', 'invis', 'lowgrav', 'heal', 'bombs', 'life'];
  const POWERUP_FALLBACK_LABELS = {
    jetpack: 'JET', shield: 'SHD', speed: 'SPD', invis: 'INV',
    lowgrav: 'GRV', heal: '+HP', bombs: 'BMB', life: '+1'
  };
  const EXTRA_MAP_FILES = {
    sky_temple: '/assets/maps/sky_temple.png',
    desert_ruins: '/assets/maps/desert_ruins.png',
    cloud_peak: '/assets/maps/cloud_peak.png'
  };
  const TEAM_COLORS = {
    1: 0x3b82f6,
    2: 0xef4444,
    3: 0x22c55e,
    4: 0xf59e0b
  };
  const CASING_POOL_SIZE = 96;
  const TRAIL_POOL_SIZE = 96;
  const MAP_RIM_COLORS = {
    sakura: 0xffb7d5,
    volcano: 0xff7b3a,
    aurora_ice: 0x7df9ff,
    toxic_factory: 0x80ed99,
    cyberpunk: 0x00f5d4,
    space_station: 0x60a5fa,
    windmill: 0xf4a261,
    sky_temple: 0xffe89e,
    desert_ruins: 0xf4c77b,
    cloud_peak: 0xbae6fd
  };
  const CASING_COLORS = {
    brass: 0xf4c430,
    red_shell: 0xe63946,
    green_acid: 0x80ed99,
    cyan_cell: 0x22e5ff,
    gold_shell: 0xffd700,
    steam_bolt: 0xcd7f32,
    graffiti: 0xff5d8f
  };

  function drawArcPath(g, cx, cy, r, a0, a1) {
    return g.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r).arc(cx, cy, r, a0, a1);
  }

  function toHexNum(col, fallback = 0xffffff) {
    if (typeof col === 'number' && Number.isFinite(col)) return col;
    if (typeof col !== 'string') return fallback;
    const s = col.trim();
    if (s.startsWith('#')) {
      const h = s.slice(1);
      if (h.length === 3) return parseInt(h[0] + h[0] + h[1] + h[1] + h[2] + h[2], 16);
      const n = parseInt(h.slice(0, 6), 16);
      return Number.isNaN(n) ? fallback : n;
    }
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      return ((Number(rgb[1]) & 255) << 16) | ((Number(rgb[2]) & 255) << 8) | (Number(rgb[3]) & 255);
    }
    return fallback;
  }

  function lerpInt(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function getDamageColorCSS(pct) {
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
        return `rgb(${lerpInt(a.r, b.r, t)},${lerpInt(a.g, b.g, t)},${lerpInt(a.b, b.b, t)})`;
      }
    }
    return 'rgb(115,0,12)';
  }

  function makeAmbientPools() {
    return {
      sakura: Array.from({ length: 34 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: -20 - Math.random() * 26, vy: 22 + Math.random() * 28,
        rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 2.6,
        size: 4.5 + Math.random() * 3.8
      })),
      volcano: Array.from({ length: 42 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: (Math.random() - 0.5) * 34, vy: -35 - Math.random() * 55,
        size: 2.2 + Math.random() * 3.4, phase: Math.random() * Math.PI * 2
      })),
      snow: Array.from({ length: 52 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: -14 + Math.random() * 28, vy: 28 + Math.random() * 38,
        size: 2 + Math.random() * 3, phase: Math.random() * Math.PI * 2
      })),
      toxic: Array.from({ length: 30 }, () => ({
        x: Math.random() * WORLD_W, y: WORLD_H - Math.random() * 260,
        vy: -22 - Math.random() * 34, size: 3.2 + Math.random() * 5.2,
        phase: Math.random() * Math.PI * 2
      })),
      cyberCars: Array.from({ length: 6 }, (_, i) => ({
        x: Math.random() * WORLD_W,
        y: 120 + i * 55 + Math.random() * 20,
        vx: (i % 2 === 0 ? 1 : -1) * (120 + Math.random() * 140),
        color: i % 2 === 0 ? 0x00f5d4 : 0xff4d6d,
        len: 28 + Math.random() * 20
      })),
      cyberRain: Array.from({ length: 44 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vy: 380 + Math.random() * 220, len: 10 + Math.random() * 12
      })),
      stars: Array.from({ length: 48 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * (WORLD_H * 0.72),
        phase: Math.random() * Math.PI * 2, speed: 1.5 + Math.random() * 3,
        size: 1.4 + Math.random() * 2.2
      })),
      leaves: Array.from({ length: 34 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: -26 - Math.random() * 28, vy: 24 + Math.random() * 28,
        rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 3,
        size: 5 + Math.random() * 4,
        color: [0xe76f51, 0xf4a261, 0xe9c46a, 0xd62828][Math.floor(Math.random() * 4)]
      })),
      skyMist: Array.from({ length: 28 }, () => ({
        x: 90 + Math.random() * 230, y: 340 + Math.random() * 520,
        vx: (Math.random() - 0.35) * 26, vy: -18 - Math.random() * 32,
        size: 5 + Math.random() * 11, phase: Math.random() * Math.PI * 2
      })),
      skyMotes: Array.from({ length: 30 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: 10 + Math.random() * 20, vy: -8 - Math.random() * 14,
        size: 1.8 + Math.random() * 2.8, phase: Math.random() * Math.PI * 2
      })),
      skyClouds: Array.from({ length: 7 }, (_, i) => ({
        x: (i / 7) * WORLD_W + Math.random() * 140,
        y: 65 + (i % 3) * 115 + Math.random() * 40,
        vx: 14 + Math.random() * 16,
        rx: 70 + Math.random() * 55, ry: 18 + Math.random() * 12
      })),
      desertWind: Array.from({ length: 26 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: 220 + Math.random() * 210, vy: 18 + Math.random() * 28,
        len: 42 + Math.random() * 58, alpha: 0.14 + Math.random() * 0.16
      })),
      desertDust: Array.from({ length: 34 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: 42 + Math.random() * 46, vy: -6 + Math.random() * 18,
        size: 2 + Math.random() * 3.2, phase: Math.random() * Math.PI * 2
      })),
      valleyClouds: Array.from({ length: 14 }, (_, i) => ({
        x: (i / 14) * WORLD_W + Math.random() * 120,
        y: WORLD_H - 35 - Math.random() * 135,
        vx: 12 + Math.random() * 18, vy: -6 - Math.random() * 10,
        rx: 65 + Math.random() * 65, ry: 20 + Math.random() * 16
      })),
      pineLeaves: Array.from({ length: 32 }, () => ({
        x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
        vx: -28 - Math.random() * 30, vy: 22 + Math.random() * 28,
        size: 4 + Math.random() * 3.5, phase: Math.random() * Math.PI * 2,
        color: [0x2d6a4f, 0x40916c, 0x52b788, 0x74c69d][Math.floor(Math.random() * 4)]
      })),
      stormRain: Array.from({ length: 74 }, () => ({
        x: Math.random() * (WORLD_W + 260), y: Math.random() * WORLD_H,
        vx: -240 - Math.random() * 120, vy: 640 + Math.random() * 260,
        len: 18 + Math.random() * 16
      }))
    };
  }

  class SpriteBatchPool {
    constructor(container, blendMode) {
      this.container = container;
      this.blendMode = blendMode || 'normal';
      this.pool = [];
      this.used = 0;
    }

    begin() {
      this.used = 0;
    }

    place(tex, x, y, w, h, color, alpha, rot = 0, ax = 0.5, ay = 0.5) {
      let sp;
      if (this.used < this.pool.length) {
        sp = this.pool[this.used];
      } else {
        sp = new PIXI.Sprite(tex);
        sp.blendMode = this.blendMode;
        this.container.addChild(sp);
        this.pool.push(sp);
      }
      this.used++;
      sp.visible = true;
      if (sp.texture !== tex) sp.texture = tex;
      sp.anchor.set(ax, ay);
      sp.position.set(x, y);
      sp.scale.set(w / Math.max(1, tex.width), h / Math.max(1, tex.height));
      sp.tint = color;
      sp.alpha = alpha;
      sp.rotation = rot;
      return sp;
    }

    end() {
      for (let i = this.used; i < this.pool.length; i++) {
        this.pool[i].visible = false;
      }
    }
  }

  class PixiGameRendererImpl {
    constructor() {
      this.app = null;
      this.mountEl = null;
      this.viewW = BASE_W;
      this.viewH = BASE_H;
      this.quality = 'high';
      this.initialized = false;
      this._initPromise = null;

      this.world = null;
      this.mapLayer = null;
      this.mapSprite = null;
      this.mapBgGfx = null;
      this.ambientNormLayer = null;
      this.ambientAddLayer = null;
      this.ambientNormPool = null;
      this.ambientAddPool = null;
      this.platformGfx = null;
      this.pickupLayer = null;
      this.fighterLayer = null;
      this.casingLayer = null;
      this.projLayer = null;
      this.projGfx = null;
      this.projAddGfx = null;
      this.projSpriteContainer = null;
      this.vfxLayer = null;
      this.telegraphGfx = null;
      this.telegraphAddGfx = null;
      this.weatherNormLayer = null;
      this.weatherAddLayer = null;
      this.weatherNormPool = null;
      this.weatherAddPool = null;
      this.hudOverlayLayer = null;
      this.arrowGfx = null;

      // Shared tiny GPU textures (1 batched draw call for ambient, casings & storm rain!)
      this._dotTex = null;
      this._lineTex = null;
      this._casingTex = null;
      this._softGlowTex = null;
      this._sunbeamTex = null;
      this._vignetteTex = null;
      this.vignetteSprite = null;
      this.arenaFlashSprite = null;

      this.mapTextures = {};
      this.mapLoading = new Set();
      this.weaponTextures = {};
      this.weaponLoading = new Set();
      this.powerupTextures = {};

      // Pooled GPU Platform-Bouncing Bullet Casings (ZERO per-frame allocations!)
      this.casings = [];
      this._casingCursor = 0;

      // Pooled GPU Tapered Bullet Ribbon Trails (ZERO per-frame allocations!)
      this._bulletTrailPool = [];
      this._activeBulletTrails = [];
      this._bulletTrailById = Object.create(null);
      this._trailFrameId = 0;
      this._lastMapId = '';
      for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
        this._bulletTrailPool.push({
          xs: new Float32Array(10),
          ys: new Float32Array(10),
          len: 0,
          id: null,
          linger: 0,
          maxLinger: 0.085,
          vfx: '',
          theme: '',
          color: 0xffffff,
          glow: 0xffffff,
          size: 4,
          speed: 0,
          seenFrame: 0
        });
      }

      this.ambient = makeAmbientPools();
      this.shake = 0;
      this.stormFlash = 0;
      this.nextSkyFlash = 3.2;

      // Dirty-state guards to eliminate redundant Graphics.clear() calls
      this._lastPlatformKey = '';
      this._lastMapBgKey = '';
      this._projHadDraw = false;
      this._telegraphHadDraw = false;
      this._arrowsHadDraw = false;

      // Persistent reusable Sets (ZERO per-frame Set allocations!)
      this._crateActiveKeys = new Set();
      this._powerupActiveKeys = new Set();
      this._fighterActiveIds = new Set();
      this._arrowActiveIds = new Set();
      this._localIdSet = new Set();

      // Entity visual caches
      this.fighterNodes = new Map();
      this.crateNodes = new Map();
      this.seenCrateIds = new Set();
      this.powerupNodes = new Map();
      this.arrowNodes = new Map();
      this.projSpritePool = [];
      this.projActiveCount = 0;
    }

    _targetResolution() {
      const dpr = window.devicePixelRatio || 1;
      return Math.min(dpr, this.quality === 'turbo' ? 1 : 1.5);
    }

    async init(mountEl, opts = {}) {
      if (this.initialized && this.app) {
        if (mountEl && this.app.canvas.parentElement !== mountEl) {
          mountEl.innerHTML = '';
          mountEl.appendChild(this.app.canvas);
          this.mountEl = mountEl;
        }
        if (opts.quality) this.setQuality(opts.quality);
        if (opts.width && opts.height) this.resize(opts.width, opts.height);
        return;
      }
      if (this._initPromise) return this._initPromise;
      this._initPromise = this._doInit(mountEl, opts);
      return this._initPromise;
    }

    async _loadTextureSafe(url) {
      try {
        const tex = await PIXI.Assets.load(url);
        return tex || null;
      } catch (_) {
        return null;
      }
    }

    async _doInit(mountEl, opts) {
      if (!window.PIXI) throw new Error('PixiJS v8 (window.PIXI) not loaded');
      this.mountEl = mountEl;
      this.viewW = Math.max(320, Math.round(opts.width || mountEl?.clientWidth || BASE_W));
      this.viewH = Math.max(240, Math.round(opts.height || mountEl?.clientHeight || BASE_H));
      this.quality = opts.quality === 'turbo' ? 'turbo' : 'high';

      const app = new PIXI.Application();
      await app.init({
        width: this.viewW,
        height: this.viewH,
        antialias: false,
        resolution: this._targetResolution(),
        autoDensity: false,
        backgroundAlpha: 1,
        backgroundColor: 0x0b0e14,
        autoStart: false,
        powerPreference: 'high-performance'
      });
      this.app = app;

      if (mountEl) {
        mountEl.innerHTML = '';
        app.canvas.style.display = 'block';
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        mountEl.appendChild(app.canvas);
      }

      // Generate tiny shared GPU textures ONCE for zero-tessellation ambient & rain sprites
      const dotG = new PIXI.Graphics();
      dotG.circle(8, 8, 8).fill(0xffffff);
      this._dotTex = app.renderer.generateTexture({ target: dotG, resolution: 1 });
      dotG.destroy();

      const lineG = new PIXI.Graphics();
      lineG.roundRect(0, 0, 32, 4, 2).fill(0xffffff);
      this._lineTex = app.renderer.generateTexture({ target: lineG, resolution: 1 });
      lineG.destroy();

      // Crisp 8x4 metallic bullet casing texture (tinted per casingType)
      const casingG = new PIXI.Graphics();
      casingG.roundRect(0, 0, 8, 4, 1).fill(0xffffff);
      casingG.rect(0, 0, 2, 4).fill({ color: 0x000000, alpha: 0.28 });
      casingG.rect(2, 0.5, 5, 1).fill({ color: 0xffffff, alpha: 0.9 });
      this._casingTex = app.renderer.generateTexture({ target: casingG, resolution: 1 });
      casingG.destroy();

      // Procedural soft-gradient, sunbeam & vignette textures baked ONCE on offscreen Canvas2D
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 64; glowCanvas.height = 64;
      const gCtx = glowCanvas.getContext('2d');
      const gRad = gCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gRad.addColorStop(0, 'rgba(255,255,255,1)');
      gRad.addColorStop(0.45, 'rgba(255,255,255,0.42)');
      gRad.addColorStop(1, 'rgba(255,255,255,0)');
      gCtx.fillStyle = gRad;
      gCtx.fillRect(0, 0, 64, 64);
      this._softGlowTex = PIXI.Texture.from(glowCanvas);

      const beamCanvas = document.createElement('canvas');
      beamCanvas.width = 64; beamCanvas.height = 256;
      const bCtx = beamCanvas.getContext('2d');
      const bHoriz = bCtx.createLinearGradient(0, 0, 64, 0);
      bHoriz.addColorStop(0, 'rgba(255,255,255,0)');
      bHoriz.addColorStop(0.5, 'rgba(255,255,255,0.9)');
      bHoriz.addColorStop(1, 'rgba(255,255,255,0)');
      bCtx.fillStyle = bHoriz;
      bCtx.fillRect(0, 0, 64, 256);
      bCtx.globalCompositeOperation = 'destination-in';
      const bVert = bCtx.createLinearGradient(0, 0, 0, 256);
      bVert.addColorStop(0, 'rgba(255,255,255,0)');
      bVert.addColorStop(0.18, 'rgba(255,255,255,1)');
      bVert.addColorStop(0.82, 'rgba(255,255,255,0.65)');
      bVert.addColorStop(1, 'rgba(255,255,255,0)');
      bCtx.fillStyle = bVert;
      bCtx.fillRect(0, 0, 64, 256);
      this._sunbeamTex = PIXI.Texture.from(beamCanvas);

      const vigCanvas = document.createElement('canvas');
      vigCanvas.width = 128; vigCanvas.height = 128;
      const vCtx = vigCanvas.getContext('2d');
      const vRad = vCtx.createRadialGradient(64, 64, 34, 64, 64, 82);
      vRad.addColorStop(0, 'rgba(6,8,16,0)');
      vRad.addColorStop(0.68, 'rgba(6,8,16,0.08)');
      vRad.addColorStop(1, 'rgba(6,8,16,0.52)');
      vCtx.fillStyle = vRad;
      vCtx.fillRect(0, 0, 128, 128);
      this._vignetteTex = PIXI.Texture.from(vigCanvas);

      // Build ordered GPU scene graph
      this.world = new PIXI.Container();
      this.mapLayer = new PIXI.Container();
      this.mapBgGfx = new PIXI.Graphics();
      this.mapSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.mapSprite.anchor.set(0.5, 0.5);
      this.mapLayer.addChild(this.mapBgGfx, this.mapSprite);

      this.ambientNormLayer = new PIXI.Container();
      this.ambientAddLayer = new PIXI.Container();
      this.ambientNormPool = new SpriteBatchPool(this.ambientNormLayer, 'normal');
      this.ambientAddPool = new SpriteBatchPool(this.ambientAddLayer, 'add');

      this.platformGfx = new PIXI.Graphics();
      this.telegraphGfx = new PIXI.Graphics();
      this.telegraphAddGfx = new PIXI.Graphics();
      this.telegraphAddGfx.blendMode = 'add';

      this.pickupLayer = new PIXI.Container();
      this.fighterLayer = new PIXI.Container();

      this.casingLayer = new PIXI.Container();
      this.casings = [];
      for (let i = 0; i < CASING_POOL_SIZE; i++) {
        const sp = new PIXI.Sprite(this._casingTex);
        sp.anchor.set(0.5, 0.5);
        sp.visible = false;
        this.casingLayer.addChild(sp);
        this.casings.push({
          active: false, x: 0, y: 0, vx: 0, vy: 0,
          rot: 0, vrot: 0, life: 0, maxLife: 2.4, sp
        });
      }

      this.projLayer = new PIXI.Container();
      this.projGfx = new PIXI.Graphics();
      this.projAddGfx = new PIXI.Graphics();
      this.projAddGfx.blendMode = 'add';
      this.projSpriteContainer = new PIXI.Container();
      this.projLayer.addChild(this.projGfx, this.projAddGfx, this.projSpriteContainer);

      this.vfxLayer = new PIXI.Container();

      this.weatherNormLayer = new PIXI.Container();
      this.weatherAddLayer = new PIXI.Container();
      this.weatherNormPool = new SpriteBatchPool(this.weatherNormLayer, 'normal');
      this.weatherAddPool = new SpriteBatchPool(this.weatherAddLayer, 'add');

      this.vignetteSprite = new PIXI.Sprite(this._vignetteTex);
      this.vignetteSprite.position.set(0, 0);
      this.vignetteSprite.width = WORLD_W;
      this.vignetteSprite.height = WORLD_H;

      this.arenaFlashSprite = new PIXI.Sprite(PIXI.Texture.WHITE);
      this.arenaFlashSprite.blendMode = 'add';
      this.arenaFlashSprite.visible = false;
      this.arenaFlashSprite.position.set(0, 0);
      this.arenaFlashSprite.width = WORLD_W;
      this.arenaFlashSprite.height = WORLD_H;

      this.world.addChild(
        this.mapLayer,
        this.ambientNormLayer,
        this.ambientAddLayer,
        this.platformGfx,
        this.telegraphGfx,
        this.telegraphAddGfx,
        this.pickupLayer,
        this.fighterLayer,
        this.casingLayer,
        this.projLayer,
        this.vfxLayer,
        this.weatherNormLayer,
        this.weatherAddLayer,
        this.vignetteSprite,
        this.arenaFlashSprite
      );

      this.hudOverlayLayer = new PIXI.Container();
      this.arrowGfx = new PIXI.Graphics();
      this.hudOverlayLayer.addChild(this.arrowGfx);

      app.stage.addChild(this.world, this.hudOverlayLayer);

      if (window.PixiVFX) {
        window.PixiVFX.init(this.vfxLayer);
        window.PixiVFX.setQuality(this.quality);
      }

      // Preload maps, weapons, power-up icons, and VFX flipbooks in parallel
      const eng = window.KnockbackEngine || {};
      const maps = eng.MAPS || {};
      const weapons = eng.WEAPONS || {};
      const jobs = [];

      if (window.PixiVFX) jobs.push(window.PixiVFX.preload());

      const mapUrls = {};
      for (const m of Object.values(maps)) {
        if (m.image) mapUrls[m.id] = m.image;
      }
      for (const [id, url] of Object.entries(EXTRA_MAP_FILES)) {
        if (!mapUrls[id]) mapUrls[id] = url;
      }
      for (const [id, url] of Object.entries(mapUrls)) {
        jobs.push(this._loadTextureSafe(url).then((t) => {
          if (t) this.mapTextures[id] = t;
        }));
      }

      for (const id of Object.keys(weapons)) {
        jobs.push(this._loadTextureSafe(`/assets/weapons/${id}.png`).then((t) => {
          if (t) this.weaponTextures[id] = t;
        }));
      }

      for (const kind of POWERUP_ICON_KEYS) {
        jobs.push(this._loadTextureSafe(`/assets/icons/pu_${kind}.png`).then((t) => {
          if (t) this.powerupTextures[kind] = t;
        }));
      }

      await Promise.all(jobs);
      this.initialized = true;
    }

    getCanvas() {
      return this.app ? this.app.canvas : null;
    }

    resize(width, height) {
      const w = Math.max(320, Math.round(width || BASE_W));
      const h = Math.max(240, Math.round(height || BASE_H));
      const res = this._targetResolution();
      const resChanged = this.app && this.app.renderer && Math.abs(this.app.renderer.resolution - res) > 0.01;
      if (w === this.viewW && h === this.viewH && !resChanged) return;
      this.viewW = w;
      this.viewH = h;
      if (this.app && this.app.renderer) {
        this.app.renderer.resolution = res;
        this.app.renderer.resize(w, h);
        this.app.canvas.style.width = '100%';
        this.app.canvas.style.height = '100%';
      }
    }

    setQuality(q) {
      const nextQ = q === 'turbo' ? 'turbo' : 'high';
      const changed = nextQ !== this.quality;
      this.quality = nextQ;
      if (window.PixiVFX) window.PixiVFX.setQuality(this.quality);
      if (changed && this.app && this.app.renderer) {
        const res = this._targetResolution();
        this.app.renderer.resolution = res;
        this.app.renderer.resize(this.viewW, this.viewH);
        this.app.canvas.style.width = '100%';
        this.app.canvas.style.height = '100%';
      }
    }

    _ensureWeaponTexture(id) {
      if (!id) return null;
      const existing = this.weaponTextures[id];
      if (existing) return existing;
      if (!this.weaponLoading.has(id)) {
        this.weaponLoading.add(id);
        this._loadTextureSafe(`/assets/weapons/${id}.png`).then((t) => {
          if (t) this.weaponTextures[id] = t;
        });
      }
      return null;
    }

    _spawnCasing(x, y, facing, casingType) {
      if (!this.casings || !this.casings.length) return;
      const c = this.casings[this._casingCursor];
      this._casingCursor = (this._casingCursor + 1) % this.casings.length;
      const dir = facing || 1;
      c.active = true;
      c.x = x - dir * 4;
      c.y = y - 2;
      c.vx = -dir * (85 + Math.random() * 115);
      c.vy = -(165 + Math.random() * 135);
      c.rot = Math.random() * Math.PI * 2;
      c.vrot = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 14);
      c.maxLife = 2.2 + Math.random() * 0.45;
      c.life = c.maxLife;
      const tint = CASING_COLORS[casingType] || CASING_COLORS.brass;
      c.sp.visible = true;
      c.sp.tint = tint;
      c.sp.alpha = 1;
      c.sp.position.set(c.x, c.y);
      c.sp.rotation = c.rot;
    }

    _updateCasings(dt, platforms, mapW, mirrored) {
      const list = this.casings;
      const len = list.length;
      const pLen = platforms ? platforms.length : 0;
      for (let i = 0; i < len; i++) {
        const c = list[i];
        if (!c.active) continue;
        c.life -= dt;
        if (c.life <= 0) {
          c.active = false;
          c.sp.visible = false;
          continue;
        }
        const prevY = c.y;
        c.vy += 880 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;

        if (c.vy > 0 && pLen > 0) {
          for (let j = 0; j < pLen; j++) {
            const p = platforms[j];
            const px = mirrored ? (mapW - p.x - p.w) : p.x;
            if (c.x >= px && c.x <= px + p.w && prevY <= p.y + 3 && c.y >= p.y - 2) {
              c.y = p.y - 2;
              c.vy = -c.vy * 0.42;
              c.vx *= 0.72;
              c.vrot *= 0.65;
              if (Math.abs(c.vy) < 35) {
                c.vy = 0;
                c.vx *= 0.8;
                c.vrot *= 0.4;
              }
              break;
            }
          }
        }

        c.sp.position.set(c.x, c.y);
        c.sp.rotation = c.rot;
        c.sp.alpha = c.life < 0.5 ? (c.life * 2) : 1;
      }
    }

    _clearBulletTrails() {
      const active = this._activeBulletTrails;
      for (let i = active.length - 1; i >= 0; i--) {
        const slot = active[i];
        if (slot.id != null) delete this._bulletTrailById[slot.id];
        slot.id = null;
        slot.len = 0;
        slot.linger = 0;
        this._bulletTrailPool.push(slot);
      }
      active.length = 0;
    }

    clearVFX() {
      this.shake = 0;
      this.stormFlash = 0;
      this.seenCrateIds.clear();
      this._clearBulletTrails();
      if (this.arenaFlashSprite) this.arenaFlashSprite.visible = false;
      if (this.casings) {
        for (let i = 0; i < this.casings.length; i++) {
          this.casings[i].active = false;
          this.casings[i].sp.visible = false;
        }
      }
      if (this.telegraphGfx) this.telegraphGfx.clear();
      if (this.telegraphAddGfx) this.telegraphAddGfx.clear();
      this._telegraphHadDraw = false;
      if (this.weatherNormPool) { this.weatherNormPool.begin(); this.weatherNormPool.end(); }
      if (this.weatherAddPool) { this.weatherAddPool.begin(); this.weatherAddPool.end(); }
      if (window.PixiVFX) window.PixiVFX.clear();
    }

    // === EVENT -> GPU VFX + COMIC CALLOUTS + SCREEN SHAKE ===
    processEvents(events, state) {
      if (!events || !events.length || !window.PixiVFX) return;
      const vfx = window.PixiVFX;
      const weapons = (window.KnockbackEngine && window.KnockbackEngine.WEAPONS) || {};

      for (const e of events) {
        if (e.type === 'shoot') {
          vfx.spawnMuzzle(e.x, e.y, e.facing || 1, e.vfx, e.color, e.glow, e.weaponId);
          const wDef = e.weaponId ? weapons[e.weaponId] : null;
          const cType = e.casingType !== undefined ? e.casingType : (wDef && wDef.casingType !== undefined ? wDef.casingType : 'brass');
          if (cType && cType !== 'none') {
            const count = (cType === 'red_shell' || e.vfx === 'buckshot' || e.weaponId === 'sp_dual_graffiti_uzi') ? 2 : 1;
            for (let k = 0; k < count; k++) {
              this._spawnCasing(e.x, e.y, e.facing || 1, cType);
            }
          }
          if (e.vfx === 'rocket' || e.vfx === 'rail' || e.vfx === 'glacier' || e.vfx === 'buckshot') {
            this.shake = Math.max(this.shake, e.vfx === 'rocket' ? 5.5 : 3.5);
          }
        } else if (e.type === 'slash') {
          vfx.spawnSlash(e.x, e.y, e.facing || 1, e.range, e.color, e.glow, e.vfx);
        } else if (e.type === 'skill') {
          this.shake = Math.max(this.shake, 9);
          vfx.spawnSkill(e.x, e.y, e.vfx, e.color, e.glow, e.weaponId, e.facing || 1);
          if (e.vfx === 'ray' || e.vfx === 'plasma' || e.vfx === 'lightning' || e.vfx === 'rail') {
            for (let k = 0; k < 3; k++) {
              const a = (Math.random() - 0.5) * 1.4;
              vfx.spawnLightning(e.x, e.y, e.x + Math.cos(a) * 165 * (e.facing || 1), e.y + Math.sin(a) * 140, { color: e.color || '#9bf6ff', width: 3.5, life: 0.24, branches: 2 });
            }
          } else if (e.vfx === 'ice' || e.vfx === 'glacier') {
            vfx.spawnIceCrystals(e.x, e.y, { radius: 95, count: 10, up: false });
          }
          if (e.skillName) {
            vfx.spawnCallout(e.x, e.y - 42, `${e.skillName.toUpperCase()}!`, e.glow || e.color || '#ffd166', 22);
          }
        } else if (e.type === 'boss_phase2') {
          this.shake = Math.max(this.shake, 15);
          if (vfx.spawnBossPhase2) vfx.spawnBossPhase2(e.x, e.y);
        } else if (e.type === 'boss_slam') {
          this.shake = Math.max(this.shake, 14);
          if (vfx.spawnBossTeleport) vfx.spawnBossTeleport(e.x, e.y, true);
        } else if (e.type === 'perfect_dodge') {
          if (vfx.spawnPerfectDodge) vfx.spawnPerfectDodge(e.x, e.y);
        } else if (e.type === 'meteor_impact') {
          this.shake = Math.max(this.shake, e.isBoss ? 14 : 11);
          if (vfx.spawnMeteorImpact) vfx.spawnMeteorImpact(e.x, e.y, !!e.isBoss);
        } else if (e.type === 'plasma_orb_detonate' || e.type === 'orb_explode') {
          this.shake = Math.max(this.shake, 10);
          if (vfx.spawnPlasmaOrbDetonate) vfx.spawnPlasmaOrbDetonate(e.x, e.y);
        } else if (e.type === 'boss_lightning') {
          this.shake = Math.max(this.shake, 16);
          this.stormFlash = Math.max(this.stormFlash, 0.42);
          vfx.spawnBossLightning(e.x, e.y);
        } else if (e.type === 'land') {
          vfx.spawnLandDust(e.x, e.y, e.vy);
        } else if (e.type === 'lightning') {
          if (e.big) {
            vfx.spawnSkyLightning(e.x2, e.y2);
            this.shake = Math.max(this.shake, 13);
          }
          vfx.spawnLightning(e.x1, e.y1, e.x2, e.y2, {
            color: e.big ? '#9bf6ff' : '#ffee32',
            core: '#ffffff',
            width: e.big ? 6 : 3.8,
            life: e.big ? 0.36 : 0.24,
            branches: e.big ? 3 : 2
          });
        } else if (e.type === 'ice_burst') {
          vfx.spawnFlipbook('ice_block_shatter', { x: e.x, y: e.y, w: 175, life: 0.52 });
          vfx.spawnIceCrystals(e.x, e.y, { radius: 85, count: 8, up: false });
        } else if (e.type === 'ice_pillars') {
          this.shake = Math.max(this.shake, 11);
          for (const px of e.xs || []) vfx.spawnIcePillar(px, e.y);
        } else if (e.type === 'nova') {
          vfx.spawnNova(e.x, e.y, e.radius, e.color, e.glow, e.vfx);
          if (e.vfx === 'ice') vfx.spawnIceCrystals(e.x, e.y, { radius: (e.radius || 140) * 0.72, count: 12, up: false });
        } else if (e.type === 'burn_tick') {
          vfx.spawnBurst(e.x, e.y, { sprite: 'flame_01', color: '#ff6b35', count: 4, speed: 95, size: 20, life: 0.28, gravity: -160 });
        } else if (e.type === 'jump') {
          vfx.spawnJump(e.x, e.y, e.double);
        } else if (e.type === 'jet') {
          vfx.spawnParticle({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 50, vy: 140 + Math.random() * 80, gravity: 60, size: 22, endSize: 6, life: 0.26, sprite: 'flame_01', color: '#ff9f1c', alpha: 0.85 });
          vfx.spawnParticle({ x: e.x, y: e.y + 8, vx: 0, vy: 90, gravity: -20, size: 18, endSize: 34, life: 0.4, sprite: 'smoke_04', color: '#bbbbbb', alpha: 0.3, additive: false });
        } else if (e.type === 'powerup') {
          if (e.kind === 'heal' || e.kind === 'life' || e.kind === 'lowgrav' || e.kind === 'shield') {
            vfx.spawnFlipbook('heal_aura', { x: e.x, y: e.y + 12, w: e.kind === 'life' ? 235 : 175, anchorY: 0.72, life: 0.78 });
          } else if (e.kind === 'speed') {
            vfx.spawnFlipbook('flash_step', { x: e.x, y: e.y, w: 195, life: 0.36 });
          } else {
            vfx.spawnFlipbook('shockwave', { x: e.x, y: e.y, size: 155, life: 0.42 });
          }
          vfx.spawnBurst(e.x, e.y, { sprite: 'star_08', color: e.color, count: e.kind === 'life' ? 22 : 12, speed: 260, size: 30, life: 0.5, gravity: -40 });
          vfx.spawnNova(e.x, e.y, e.kind === 'life' ? 150 : 100, e.color, e.color, 'default');
          vfx.spawnCallout(e.x, e.y - 34, e.kind === 'life' ? '+1 MẠNG!' : `${(e.label || '').toUpperCase()}!`, e.color || '#ffd166', e.kind === 'life' ? 30 : 22);
          if (e.kind === 'life') this.shake = Math.max(this.shake, 6);
        } else if (e.type === 'shield_hit') {
          vfx.spawnFlipbook('shield_bubble', { x: e.x, y: e.y + 6, w: 125, anchorY: 0.65, life: 0.28 });
          vfx.spawnRing(e.x, e.y, { r0: 20, r1: 58, color: '#90e0ef', width: 4, life: 0.22 });
          vfx.spawnBurst(e.x, e.y, { sprite: 'spark_04', color: '#90e0ef', count: 9, speed: 240, size: 22, life: 0.3, gravity: 0 });
        } else if (e.type === 'shield_break') {
          vfx.spawnFlipbook('ice_block_shatter', { x: e.x, y: e.y, w: 185, life: 0.52 });
          vfx.spawnFlipbook('shockwave', { x: e.x, y: e.y, size: 185, life: 0.36 });
          vfx.spawnCallout(e.x, e.y - 34, 'KHIÊN VỠ!', '#90e0ef', 22);
        } else if (e.type === 'throw') {
          vfx.spawnRing(e.x, e.y, { r0: 6, r1: 30, color: '#ffd166', width: 3, life: 0.16 });
        } else if (e.type === 'respawn') {
          vfx.spawnFlipbook('heal_aura', { x: e.x, y: e.y + 14, w: 155, anchorY: 0.72, life: 0.55 });
          vfx.spawnFlipbook('shockwave', { x: e.x, y: e.y, size: 140, life: 0.34 });
          vfx.spawnBurst(e.x, e.y, { sprite: 'star_08', color: e.color || '#ffffff', count: 10, speed: 180, size: 24, life: 0.36, gravity: -40 });
        } else if (e.type === 'hit') {
          vfx.spawnHit(e.x, e.y, e.vfx, e.color, e.strong);
          if (e.strong) {
            this.shake = Math.max(this.shake, 9);
            vfx.spawnCallout(e.x, e.y - 36, e.streak >= 2 ? `${e.streak} HIT!` : 'HIT!', '#ffbe0b', e.streak >= 2 ? 25 + Math.min(10, e.streak * 2) : 22, `hit_${e.targetId}`);
          } else if (e.streak >= 2) {
            vfx.spawnCallout(e.x, e.y - 32, `${e.streak} HIT!`, '#ff9f1c', 23 + Math.min(11, e.streak * 2), `hit_${e.targetId}`);
          }
        } else if (e.type === 'explosion') {
          this.shake = Math.max(this.shake, 15);
          vfx.spawnExplosion(e.x, e.y, e.radius, e.color || '#ff595e', false, e.vfx || 'fire');
          vfx.spawnCallout(e.x, e.y - 24, 'KABOOM!', e.color || '#ff595e', 30);
        } else if (e.type === 'overload_ko') {
          this.shake = Math.max(this.shake, 26);
          vfx.spawnExplosion(e.x, e.y, 230, '#ff1e42', true, 'fire');
          vfx.spawnCallout(e.x, e.y - 20, 'OVERLOAD!', '#ff2a4b', 38);
        } else if (e.type === 'pickup') {
          vfx.spawnFlipbook('heal_aura', { x: e.x, y: e.y + 12, w: 145, anchorY: 0.72, life: 0.50 });
          vfx.spawnBurst(e.x, e.y, { sprite: 'star_08', color: e.color || '#ffd166', count: 12, speed: 200, size: 24, life: 0.4 });
          vfx.spawnCallout(e.x, e.y - 26, `+100 ${(e.label || '').toUpperCase()}`, e.color || '#ffd166', 20);
        } else if (e.type === 'ammo_empty') {
          vfx.spawnCallout(e.x, e.y - 24, 'HẾT ĐẠN → SÚNG LỤC', '#ffd166', 16);
        } else if (e.type === 'ko') {
          this.shake = Math.max(this.shake, 16);
          vfx.spawnExplosion(e.x, e.y, 175, e.color || '#ff4d6d', false, 'ko');
          vfx.spawnCallout(e.x, e.y - 10, 'KO!', '#ff4d6d', 42);
        }
      }
    }

    // === GPU-BATCHED SPRITE AMBIENT ANIMATIONS + ATMOSPHERIC PARALLAX LIGHTING (ZERO Graphics.clear() per frame!) ===
    _drawAmbient(map, dt, t, camX, camY, state) {
      const pn = this.ambientNormPool;
      const pa = this.ambientAddPool;
      pn.begin();
      pa.begin();

      const dot = this._dotTex;
      const line = this._lineTex;
      const glowTex = this._softGlowTex || dot;
      const beamTex = this._sunbeamTex || line;
      const px = PIXI.Texture.WHITE;
      const mw = map.w || WORLD_W;
      const mh = map.h || WORLD_H;
      const turbo = this.quality === 'turbo';
      const step = turbo ? 2 : 1;
      const theme = map.theme || map.id;
      const pxOff = ((camX != null ? camX : mw * 0.5) - mw * 0.5) * 0.12;
      const pyOff = ((camY != null ? camY : mh * 0.5) - mh * 0.5) * 0.12;
      const isStorm = !!(state && state.bossWeather === 'storm');

      // Per-map atmospheric depth & subtle parallax light layers
      if (theme === 'sakura' || theme === 'windmill' || theme === 'cloud_peak' || theme === 'sky_temple') {
        const rayCol = isStorm ? 0x1e3a8a : (theme === 'sakura' ? 0xffd6e7 : (theme === 'windmill' ? 0xffe4b5 : 0xfff4d6));
        const rayAlpha = isStorm ? 0.08 : (turbo ? 0.09 : 0.14);
        const sway = Math.sin(t * 0.45) * 28;
        pa.place(beamTex, mw * 0.24 - pxOff + sway, mh * 0.38 - pyOff, 220, mh * 1.15, rayCol, rayAlpha, 0.28);
        pa.place(beamTex, mw * 0.58 - pxOff - sway * 0.7, mh * 0.36 - pyOff, 260, mh * 1.2, rayCol, rayAlpha * 0.9, 0.26);
        if (!turbo) {
          pa.place(beamTex, mw * 0.84 - pxOff + sway * 0.5, mh * 0.40 - pyOff, 190, mh * 1.1, rayCol, rayAlpha * 0.75, 0.30);
        }
        pa.place(glowTex, mw * 0.5 - pxOff, mh * 0.88 - pyOff, mw * 1.15, 340, isStorm ? 0x0f2557 : rayCol, isStorm ? 0.14 : 0.12);
      } else if (theme === 'aurora_ice') {
        const w1 = Math.sin(t * 0.7) * 45;
        const w2 = Math.cos(t * 0.55) * 55;
        pa.place(glowTex, mw * 0.30 - pxOff + w1, 130 - pyOff, 680, 210, 0x34d399, 0.18 + Math.sin(t * 1.2) * 0.05, -0.08);
        pa.place(glowTex, mw * 0.68 - pxOff + w2, 165 - pyOff, 720, 220, 0x22d3ee, 0.16 + Math.cos(t * 1.4) * 0.05, 0.07);
        if (!turbo) {
          pa.place(glowTex, mw * 0.50 - pxOff - w1 * 0.6, 110 - pyOff, 580, 170, 0xa855f7, 0.13 + Math.sin(t * 1.7) * 0.04, 0.03);
        }
      } else if (theme === 'volcano') {
        const magmaPulse = 0.22 + Math.sin(t * 2.6) * 0.08;
        pa.place(glowTex, mw * 0.5 - pxOff, mh + 20 - pyOff, mw * 1.2, 420, 0xff4d00, magmaPulse);
        pa.place(glowTex, mw * 0.28 - pxOff, mh - 40 - pyOff, 460, 260, 0xff9500, magmaPulse * 0.75);
        pa.place(glowTex, mw * 0.74 - pxOff, mh - 30 - pyOff, 480, 260, 0xff3b00, magmaPulse * 0.75);
      } else if (theme === 'desert_ruins') {
        const dSway = Math.sin(t * 0.5) * 24;
        pa.place(glowTex, mw * 0.78 - pxOff, 140 - pyOff, 560, 380, 0xffcf70, 0.18);
        pa.place(beamTex, mw * 0.32 - pxOff + dSway, mh * 0.42 - pyOff, 240, mh * 1.15, 0xf4c77b, 0.12, 0.36);
        pa.place(beamTex, mw * 0.66 - pxOff - dSway, mh * 0.44 - pyOff, 220, mh * 1.15, 0xffd28a, 0.11, 0.34);
      } else if (theme === 'cyberpunk') {
        const cPulse = 0.13 + Math.sin(t * 2.2) * 0.04;
        const mPulse = 0.12 + Math.cos(t * 1.9) * 0.04;
        pa.place(beamTex, mw * 0.20 - pxOff, mh * 0.48 - pyOff, 170, mh * 1.1, 0x00f5d4, cPulse, -0.04);
        pa.place(beamTex, mw * 0.52 - pxOff, mh * 0.46 - pyOff, 210, mh * 1.1, 0xff00ff, mPulse, 0.03);
        pa.place(beamTex, mw * 0.82 - pxOff, mh * 0.48 - pyOff, 180, mh * 1.1, 0x00bbf9, cPulse * 0.95, 0.05);
      } else if (theme === 'space_station') {
        pa.place(glowTex, mw * 0.25 - pxOff, mh * 0.30 - pyOff, 640, 420, 0x4338ca, 0.16);
        pa.place(glowTex, mw * 0.74 - pxOff, mh * 0.26 - pyOff, 580, 380, 0x0891b2, 0.14);
        if (!turbo) {
          pa.place(glowTex, mw * 0.52 - pxOff, mh * 0.62 - pyOff, 520, 320, 0x9333ea, 0.10);
        }
      } else if (theme === 'toxic_factory') {
        const tPulse = 0.18 + Math.sin(t * 2.9) * 0.06;
        pa.place(glowTex, mw * 0.5 - pxOff, mh + 10 - pyOff, mw * 1.15, 380, 0x39ff14, tPulse);
        pa.place(beamTex, mw * 0.35 - pxOff, mh * 0.36 - pyOff, 180, mh * 0.95, 0x80ed99, 0.09, 0.12);
        pa.place(beamTex, mw * 0.68 - pxOff, mh * 0.36 - pyOff, 180, mh * 0.95, 0x80ed99, 0.09, -0.12);
      }

      if (theme === 'sakura') {
        for (let i = 0; i < this.ambient.sakura.length; i += step) {
          const pt = this.ambient.sakura[i];
          pt.x += (pt.vx + Math.sin(pt.y * 0.018) * 16) * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vrot * dt;
          if (pt.y > mh + 12) { pt.y = -12; pt.x = Math.random() * mw; }
          if (pt.x < -12) pt.x = mw + 12;
          pn.place(dot, pt.x, pt.y, pt.size * 2, pt.size * 1.04, 0xffb7d5, 0.85, pt.rot);
        }
      } else if (theme === 'volcano') {
        const pulse = 0.14 + Math.sin(t * 2.8) * 0.06;
        pa.place(px, 0, mh - 140, mw, 140, 0xff6e14, pulse, 0, 0, 0);
        for (let i = 0; i < this.ambient.volcano.length; i += step) {
          const em = this.ambient.volcano[i];
          em.x += (em.vx + Math.sin(t * 2.2 + em.phase) * 20) * dt;
          em.y += em.vy * dt;
          if (em.y < -10) { em.y = mh + 8; em.x = Math.random() * mw; }
          if (em.x < 0) em.x = mw;
          if (em.x > mw) em.x = 0;
          const a = 0.55 + Math.sin(t * 6 + em.phase) * 0.35;
          pa.place(dot, em.x, em.y, em.size * 2, em.size * 2, 0xffb428, a);
        }
      } else if (theme === 'aurora_ice') {
        const waveA = 0.09 + Math.sin(t * 1.3) * 0.04;
        pa.place(px, 0, 0, mw, 260, 0x3cffb4, waveA, 0, 0, 0);
        for (let i = 0; i < this.ambient.snow.length; i += step) {
          const sf = this.ambient.snow[i];
          sf.x += (sf.vx + Math.sin(t * 1.5 + sf.phase) * 14) * dt;
          sf.y += sf.vy * dt;
          if (sf.y > mh + 10) { sf.y = -10; sf.x = Math.random() * mw; }
          if (sf.x < 0) sf.x = mw;
          if (sf.x > mw) sf.x = 0;
          pn.place(dot, sf.x, sf.y, sf.size * 2, sf.size * 2, 0xebf8ff, 0.82);
        }
      } else if (theme === 'toxic_factory') {
        const glow = 0.11 + Math.sin(t * 3.1) * 0.05;
        pa.place(px, 0, mh - 160, mw, 160, 0x80ed3c, glow, 0, 0, 0);
        for (let i = 0; i < this.ambient.toxic.length; i += step) {
          const bb = this.ambient.toxic[i];
          bb.y += bb.vy * dt;
          bb.x += Math.sin(t * 2 + bb.phase) * 10 * dt;
          if (bb.y < mh - 290) { bb.y = mh - 10; bb.x = Math.random() * mw; }
          pn.place(dot, bb.x, bb.y, bb.size * 2, bb.size * 2, 0x9bff50, 0.45);
        }
        const blink = 0.45 + Math.sin(t * 5) * 0.45;
        pa.place(dot, 544, 152, 44, 44, 0xffdc28, blink * 0.6);
        pa.place(dot, 1014, 152, 44, 44, 0xff2d37, (1 - blink * 0.8) * 0.6);
      } else if (theme === 'cyberpunk') {
        for (let i = 0; i < this.ambient.cyberCars.length; i += step) {
          const car = this.ambient.cyberCars[i];
          car.x += car.vx * dt;
          if (car.x > mw + 80) car.x = -80;
          if (car.x < -80) car.x = mw + 80;
          const cx = car.x - Math.sign(car.vx) * car.len * 0.5;
          pa.place(line, cx, car.y, car.len, 8, car.color, 0.28);
          pa.place(line, cx, car.y, car.len, 3, car.color, 0.95);
        }
        if (!turbo) {
          for (const r of this.ambient.cyberRain) {
            r.y += r.vy * dt;
            r.x -= 45 * dt;
            if (r.y > mh) { r.y = -15; r.x = Math.random() * mw; }
            if (r.x < 0) r.x = mw;
            pn.place(line, r.x, r.y, r.len, 1.3, 0xb4dcff, 0.2, 1.72);
          }
        }
      } else if (theme === 'space_station') {
        for (let i = 0; i < this.ambient.stars.length; i += step) {
          const st = this.ambient.stars[i];
          const a = 0.25 + Math.abs(Math.sin(t * st.speed + st.phase)) * 0.75;
          pn.place(dot, st.x, st.y, st.size * 2, st.size * 2, 0xdcf0ff, a);
        }
        const corePulse = 0.2 + Math.sin(t * 3.5) * 0.12;
        pa.place(dot, 780, 700, 136, 44, 0x00c8ff, corePulse);
        if (Math.sin(t * 4) > 0) pa.place(dot, 1322, 82, 22, 22, 0xff3246, 0.72);
      } else if (theme === 'windmill') {
        for (let i = 0; i < this.ambient.leaves.length; i += step) {
          const lf = this.ambient.leaves[i];
          lf.x += (lf.vx + Math.sin(lf.y * 0.015) * 18) * dt;
          lf.y += lf.vy * dt;
          lf.rot += lf.vrot * dt;
          if (lf.y > mh + 14) { lf.y = -14; lf.x = Math.random() * mw; }
          if (lf.x < -14) lf.x = mw + 14;
          pn.place(dot, lf.x, lf.y, lf.size * 2, lf.size, lf.color, 0.88, lf.rot);
        }
        const mistA = 0.22 + Math.sin(t * 5) * 0.1;
        pn.place(dot, 1105, 455 + Math.sin(t * 8) * 4, 44, 44, 0xffffff, mistA);
        pn.place(dot, 1130, 705 + Math.cos(t * 7) * 5, 56, 56, 0xffffff, mistA);
      } else if (theme === 'sky_temple') {
        for (const cl of this.ambient.skyClouds) {
          cl.x += cl.vx * dt;
          if (cl.x > mw + cl.rx + 40) cl.x = -cl.rx - 40;
          pn.place(dot, cl.x, cl.y, cl.rx * 2, cl.ry * 2, 0xffffff, 0.18);
          pn.place(dot, cl.x + cl.rx * 0.32, cl.y - 6, cl.rx * 1.3, cl.ry * 1.6, 0xfff8e7, 0.14);
        }
        for (let i = 0; i < this.ambient.skyMist.length; i += step) {
          const ms = this.ambient.skyMist[i];
          ms.x += (ms.vx + Math.sin(t * 2.2 + ms.phase) * 12) * dt;
          ms.y += ms.vy * dt;
          if (ms.y < 300) { ms.y = mh - 10; ms.x = 90 + Math.random() * 230; }
          const a = 0.16 + Math.sin(t * 3 + ms.phase) * 0.08;
          pa.place(dot, ms.x, ms.y, ms.size * 2, ms.size * 2, 0xdff6ff, a);
        }
        for (let i = 0; i < this.ambient.skyMotes.length; i += step) {
          const mt = this.ambient.skyMotes[i];
          mt.x += mt.vx * dt;
          mt.y += (mt.vy + Math.sin(t * 1.8 + mt.phase) * 10) * dt;
          if (mt.x > mw + 10) mt.x = -10;
          if (mt.y < -10) mt.y = mh + 10;
          const a = 0.35 + Math.abs(Math.sin(t * 2.6 + mt.phase)) * 0.45;
          pa.place(dot, mt.x, mt.y, mt.size * 2, mt.size * 2, 0xffe89e, a);
        }
      } else if (theme === 'desert_ruins') {
        for (let i = 0; i < this.ambient.desertWind.length; i += step) {
          const sw = this.ambient.desertWind[i];
          sw.x += sw.vx * dt;
          sw.y += sw.vy * dt;
          if (sw.x > mw + sw.len) { sw.x = -sw.len; sw.y = Math.random() * mh; }
          if (sw.y > mh + 20) sw.y = -20;
          pa.place(line, sw.x, sw.y, sw.len, 2.2, 0xf4c77b, sw.alpha, 0.12);
        }
        for (let i = 0; i < this.ambient.desertDust.length; i += step) {
          const dd = this.ambient.desertDust[i];
          dd.x += dd.vx * dt;
          dd.y += (dd.vy + Math.sin(t * 2.1 + dd.phase) * 14) * dt;
          if (dd.x > mw + 10) dd.x = -10;
          if (dd.y > mh + 10) dd.y = -10;
          if (dd.y < -10) dd.y = mh + 10;
          const a = 0.35 + Math.sin(t * 3.2 + dd.phase) * 0.22;
          pa.place(dot, dd.x, dd.y, dd.size * 2, dd.size * 2, 0xffd28a, a);
        }
      } else if (theme === 'cloud_peak') {
        for (let i = 0; i < this.ambient.valleyClouds.length; i += step) {
          const vc = this.ambient.valleyClouds[i];
          vc.x += vc.vx * dt;
          vc.y += vc.vy * dt;
          if (vc.x > mw + vc.rx) vc.x = -vc.rx;
          if (vc.y < mh - 185) { vc.y = mh + 15; vc.x = Math.random() * mw; }
          const edgeFade = Math.max(0, Math.min(1, (vc.y - (mh - 185)) / 95));
          pn.place(dot, vc.x, vc.y, vc.rx * 2, vc.ry * 2, 0xf0f7ff, 0.24 * edgeFade);
        }
        for (let i = 0; i < this.ambient.pineLeaves.length; i += step) {
          const pl = this.ambient.pineLeaves[i];
          pl.x += (pl.vx + Math.sin(t * 1.9 + pl.phase) * 16) * dt;
          pl.y += pl.vy * dt;
          if (pl.y > mh + 12) { pl.y = -12; pl.x = Math.random() * mw; }
          if (pl.x < -12) pl.x = mw + 12;
          pn.place(dot, pl.x, pl.y, pl.size * 2, pl.size * 0.85, pl.color, 0.85, 0.3);
        }
      }

      pn.end();
      pa.end();
    }

    // === STAGE 8 VOLCANO ERUPTION & STAGE 10 BOSS APOCALYPSE WEATHER & HAZARDS ===
    _renderBossWeatherAndTelegraphs(state, dt, t, mapW, mapH) {
      const tels = state.bossTelegraphs || [];
      const hazards = state.weatherHazards || [];
      const hasTels = tels.length > 0 || hazards.length > 0;
      if (hasTels || this._telegraphHadDraw) {
        this.telegraphGfx.clear();
        this.telegraphAddGfx.clear();
        this._telegraphHadDraw = hasTels;
      }

      if (hasTels) {
        const tg = this.telegraphGfx;
        const tga = this.telegraphAddGfx;
        for (const tel of tels) {
          const maxT = Math.max(0.1, tel.maxTimer || 1.1);
          const frac = Math.max(0, Math.min(1, (tel.timer || 0) / maxT));
          const urgency = 1 - frac;
          const blink = frac < 0.35 ? (Math.sin(t * 44) > 0 ? 1 : 0.45) : (0.7 + Math.sin(t * 16) * 0.25);
          const outerR = 95;
          const innerR = Math.max(10, outerR * frac);
          const x = tel.x, y = tel.y;

          const colW = (14 + urgency * 22) * blink;
          tga.rect(x - colW * 0.5, y - 560, colW, 560).fill({ color: 0x38bdf8, alpha: (0.10 + urgency * 0.22) * blink });
          tga.rect(x - colW * 0.18, y - 560, colW * 0.36, 560).fill({ color: 0xffee32, alpha: (0.16 + urgency * 0.32) * blink });

          tg.ellipse(x, y, outerR, outerR * 0.34).fill({ color: 0x0ea5e9, alpha: 0.14 + urgency * 0.16 });
          tga.ellipse(x, y, outerR, outerR * 0.34).stroke({ width: 3.5, color: frac < 0.3 ? 0xff4d6d : 0x38bdf8, alpha: 0.88 * blink });
          tga.ellipse(x, y, innerR, innerR * 0.34).stroke({ width: 4, color: 0xffee32, alpha: 0.95 * blink });

          tga.moveTo(x - 16, y).lineTo(x + 16, y).stroke({ width: 3, color: 0xffffff, alpha: 0.9 * blink });
          tga.moveTo(x, y - 8).lineTo(x, y + 8).stroke({ width: 3, color: 0xffffff, alpha: 0.9 * blink });
        }

        // Weather Hazards: Stage 8 meteors, Stage 10 boss_meteors & plasma_orbs
        for (let i = 0; i < hazards.length; i++) {
          const h = hazards[i];
          if (!h || h.exploded) continue;
          const maxT = Math.max(0.1, h.maxTelegraph || 1.1);
          const frac = Math.max(0, Math.min(1, (h.telegraph != null ? h.telegraph : 0.5) / maxT));
          const urgency = 1 - frac;
          const blink = frac < 0.32 ? (Math.sin(t * 46) > 0 ? 1 : 0.45) : (0.75 + Math.sin(t * 18) * 0.22);

          if (h.type === 'meteor' || h.type === 'boss_meteor') {
            const isBoss = h.type === 'boss_meteor';
            const tx = h.targetX != null ? h.targetX : h.x;
            const ty = h.targetY != null ? h.targetY : h.y;
            const outerR = h.radius || (isBoss ? 86 : 74);
            const innerR = Math.max(10, outerR * frac);
            const mainCol = isBoss ? 0xff1e42 : 0xff5400;
            const coreCol = isBoss ? 0xffd166 : 0xffbe0b;

            // Ground telegraph danger ring
            tg.ellipse(tx, ty, outerR, outerR * 0.34).fill({ color: mainCol, alpha: 0.16 + urgency * 0.20 });
            tga.ellipse(tx, ty, outerR, outerR * 0.34).stroke({ width: 3.5, color: mainCol, alpha: 0.9 * blink });
            tga.ellipse(tx, ty, innerR, innerR * 0.34).stroke({ width: 4, color: coreCol, alpha: 0.95 * blink });

            // Falling magma meteor + fiery trail
            const mx = h.x != null ? h.x : tx;
            const my = h.y != null ? h.y : (ty - 480 * frac);
            const tailX = mx - (h.vx || 0) * 0.16;
            const tailY = my - (h.vy || 480) * 0.16;
            tga.moveTo(tailX, tailY).lineTo(mx, my).stroke({ width: isBoss ? 22 : 18, color: mainCol, alpha: 0.45, cap: 'round' });
            tga.moveTo((tailX + mx) * 0.5, (tailY + my) * 0.5).lineTo(mx, my).stroke({ width: isBoss ? 10 : 8, color: coreCol, alpha: 0.88, cap: 'round' });
            tg.circle(mx, my, isBoss ? 18 : 15).fill({ color: isBoss ? 0x3a0612 : 0x3d1a0a, alpha: 0.96 })
              .stroke({ width: 3, color: mainCol, alpha: 0.95 });
            tga.circle(mx, my, isBoss ? 24 : 20).fill({ color: mainCol, alpha: 0.48 });
            tga.circle(mx, my, isBoss ? 10 : 8).fill({ color: 0xffffff, alpha: 0.92 });
          } else if (h.type === 'plasma_orb') {
            const ox = h.x, oy = h.y;
            const outerR = h.radius || 88;
            const innerR = Math.max(12, outerR * frac);
            const pulse = 1 + Math.sin(t * 24 + i) * 0.12;

            // Danger blast radius ring
            tg.circle(ox, oy, outerR).fill({ color: 0xff1e42, alpha: 0.08 + urgency * 0.12 });
            tga.circle(ox, oy, outerR).stroke({ width: 2.8, color: 0xff2a4b, alpha: 0.78 * blink });
            tga.circle(ox, oy, innerR).stroke({ width: 3.2, color: 0xffd166, alpha: 0.92 * blink });

            // Crackling plasma orb core
            tga.circle(ox, oy, 26 * pulse).fill({ color: 0xff2a4b, alpha: 0.45 });
            tga.circle(ox, oy, 15 * pulse).fill({ color: 0xffd166, alpha: 0.85 });
            tga.circle(ox, oy, 8 * pulse).fill({ color: 0xffffff, alpha: 0.98 });

            // Deterministic crackling electric spokes
            for (let s = 0; s < 4; s++) {
              const a = t * 9 + i * 1.7 + s * (Math.PI * 0.5);
              const len = 24 + Math.sin(t * 32 + s * 2.1) * 10;
              tga.moveTo(ox, oy).lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len)
                .stroke({ width: 2.2, color: s % 2 === 0 ? 0xffd166 : 0xff2a4b, alpha: 0.9 });
            }
          } else if (h.type === 'sweep_lightning') {
            const lx = h.x != null ? h.x : 0;
            const lw = h.width || 90;
            const halfW = lw * 0.5;
            if (h.active) {
              // Searing white-core / crimson-aura jagged vertical lightning column
              tga.rect(lx - halfW, 0, lw, mapH).fill({ color: 0xff1e42, alpha: 0.40 });
              tga.rect(lx - lw * 0.22, 0, lw * 0.44, mapH).fill({ color: 0xffd166, alpha: 0.55 });
              tga.rect(lx - lw * 0.11, 0, lw * 0.22, mapH).fill({ color: 0xffffff, alpha: 0.92 });
              const segs = 12;
              const segH = mapH / segs;
              tga.moveTo(lx, 0);
              for (let s = 1; s < segs; s++) {
                const jx = lx + Math.sin(t * 68 + s * 2.7 + i * 5.3) * (halfW * 0.72);
                tga.lineTo(jx, s * segH);
              }
              tga.lineTo(lx, mapH).stroke({ width: 5, color: 0xffffff, alpha: 0.96 });
            } else if ((h.telegraph || 0) > 0) {
              // Pulsing translucent crimson vertical danger lane with tightening border rails
              tg.rect(lx - halfW, 0, lw, mapH).fill({ color: 0xff1e42, alpha: (0.10 + urgency * 0.18) * blink });
              const railW = 2.5 + urgency * 3.5;
              const inset = halfW * (0.15 * (1 - frac));
              tga.moveTo(lx - halfW + inset, 0).lineTo(lx - halfW + inset, mapH)
                .stroke({ width: railW, color: 0xff2a4b, alpha: (0.55 + urgency * 0.42) * blink });
              tga.moveTo(lx + halfW - inset, 0).lineTo(lx + halfW - inset, mapH)
                .stroke({ width: railW, color: 0xff2a4b, alpha: (0.55 + urgency * 0.42) * blink });
            }
          } else if (h.type === 'boss_laser') {
            const x1 = h.x1 || 0, y1 = h.y1 || 0;
            const x2 = h.x2 || 0, y2 = h.y2 || 0;
            const bw = h.width || 28;
            if (h.active) {
              // Thick glowing crimson outer beam + blinding white-gold inner core
              tga.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: bw * 1.5, color: 0xff1e42, alpha: 0.38, cap: 'round' });
              tga.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: bw, color: 0xff2a4b, alpha: 0.88, cap: 'round' });
              tga.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: bw * 0.42, color: 0xfff8d6, alpha: 0.98, cap: 'round' });
              tga.circle(x1, y1, bw * 0.72).fill({ color: 0xffd166, alpha: 0.85 });
              tga.circle(x2, y2, bw * 0.72).fill({ color: 0xffd166, alpha: 0.85 });
            } else if ((h.telegraph || 0) > 0) {
              // Crisp pulsing crimson targeting line with glowing origin/end flare dots
              tga.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 2 + urgency * 4.5, color: 0xff2a4b, alpha: (0.45 + urgency * 0.5) * blink, cap: 'round' });
              tga.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 1.5, color: 0xffd166, alpha: (0.5 + urgency * 0.45) * blink });
              const dotR = 7 + urgency * 7;
              tga.circle(x1, y1, dotR).fill({ color: 0xff2a4b, alpha: 0.78 * blink });
              tga.circle(x2, y2, dotR).fill({ color: 0xff2a4b, alpha: 0.78 * blink });
              tga.circle(x1, y1, dotR * 0.45).fill({ color: 0xffffff, alpha: 0.95 * blink });
              tga.circle(x2, y2, dotR * 0.45).fill({ color: 0xffffff, alpha: 0.95 * blink });
            }
          }
        }
      }

      const wn = this.weatherNormPool;
      const wa = this.weatherAddPool;
      wn.begin();
      wa.begin();

      const isBossStorm = state.bossWeather === 'storm' || state.bossWeather === 'boss_apocalypse';
      const isVolcano = state.bossWeather === 'volcano_eruption';
      const line = this._lineTex;

      if (isBossStorm) {
        wn.place(PIXI.Texture.WHITE, 0, 0, mapW, mapH, state.bossWeather === 'boss_apocalypse' ? 0x16071c : 0x07132c, 0.30, 0, 0, 0);

        this.nextSkyFlash -= dt;
        if (this.nextSkyFlash <= 0) {
          this.nextSkyFlash = 3.2 + Math.random() * 3.0;
          this.stormFlash = Math.max(this.stormFlash, 0.26);
        }
        if (this.stormFlash > 0.01) {
          wa.place(PIXI.Texture.WHITE, 0, 0, mapW, mapH, state.bossWeather === 'boss_apocalypse' ? 0xffccd5 : 0xcceeff, this.stormFlash, 0, 0, 0);
          this.stormFlash *= Math.pow(0.012, dt);
        } else {
          this.stormFlash = 0;
        }

        const step = this.quality === 'turbo' ? 2 : 1;
        for (let i = 0; i < this.ambient.stormRain.length; i += step) {
          const rn = this.ambient.stormRain[i];
          rn.x += rn.vx * dt;
          rn.y += rn.vy * dt;
          if (rn.y > mapH + 20) { rn.y = -20; rn.x = Math.random() * (mapW + 260); }
          if (rn.x < -40) rn.x = mapW + 220;
          wn.place(line, rn.x, rn.y, rn.len, 1.6, 0xbfe3ff, 0.34, 1.92);
        }
      } else {
        this.stormFlash = 0;
      }

      // Stage 10 Howling Wind Gust streaks (zero-GC deterministic sweep)
      const windForce = Number(state.windForce) || 0;
      if (Math.abs(windForce) > 0.05) {
        const dir = windForce > 0 ? 1 : -1;
        const speed = 780 + Math.min(600, Math.abs(windForce) * 2.2);
        const streakCount = this.quality === 'turbo' ? 10 : 20;
        for (let i = 0; i < streakCount; i++) {
          const laneY = ((i * 79 + 45) % Math.max(100, mapH - 60)) + 30;
          const phase = ((t * speed * dir + i * 211) % (mapW + 260) + (mapW + 260)) % (mapW + 260) - 130;
          const wLen = 95 + (i % 4) * 38;
          wa.place(line, phase, laneY + Math.sin(t * 6 + i) * 8, wLen, 2.2, 0xe0f2fe, 0.24, 0);
        }
      }

      // Stage 8 Volcanic Eruption heat haze & rising glowing magma embers
      if (isVolcano) {
        wn.place(PIXI.Texture.WHITE, 0, 0, mapW, mapH, 0x3b0d06, 0.16, 0, 0, 0);
        const emberCount = this.quality === 'turbo' ? 14 : 28;
        for (let i = 0; i < emberCount; i++) {
          const ex = ((i * 137 + t * (28 + (i % 5) * 12) * (i % 2 === 0 ? 1 : -1)) % mapW + mapW) % mapW;
          const ey = mapH - (((t * (75 + (i % 4) * 24) + i * 83) % (mapH + 40)));
          const sz = 3.5 + (i % 3) * 2;
          wa.place(this._circleTex || PIXI.Texture.WHITE, ex, ey, sz, sz, i % 2 === 0 ? 0xff5400 : 0xffbe0b, 0.68, 0);
        }
      }

      wn.end();
      wa.end();
    }

    // === BAKED CRATES (ZERO Graphics.clear() per frame!) ===
    _syncCrates(crates, t) {
      const weapons = (window.KnockbackEngine && window.KnockbackEngine.WEAPONS) || {};
      const activeKeys = this._crateActiveKeys;
      activeKeys.clear();

      for (let i = 0; i < crates.length; i++) {
        const c = crates[i];
        const key = c.id != null ? `c_${c.id}` : `ci_${i}_${c.weaponId}`;
        activeKeys.add(key);

        let node = this.crateNodes.get(key);
        if (!node) {
          const w = weapons[c.weaponId];
          const col = toHexNum(w ? w.color : '#ffd166', 0xffd166);
          const ct = new PIXI.Container();

          // Static glow halo (alpha animated per frame)
          const haloGfx = new PIXI.Graphics();
          haloGfx.circle(0, 0, 26).fill(col);

          // Static parachute (toggled visible while falling)
          const chuteGfx = new PIXI.Graphics();
          chuteGfx.moveTo(-14, -17).lineTo(-22, -46).stroke({ width: 1.8, color: 0xe5e5e5, alpha: 0.9 });
          chuteGfx.moveTo(14, -17).lineTo(22, -46).stroke({ width: 1.8, color: 0xe5e5e5, alpha: 0.9 });
          chuteGfx.moveTo(0, -17).lineTo(0, -48).stroke({ width: 1.4, color: 0xe5e5e5, alpha: 0.75 });
          drawArcPath(chuteGfx, 0, -44, 24, Math.PI, 0).closePath().fill({ color: 0xff595e, alpha: 0.95 }).stroke({ width: 2.5, color: 0x111111 });
          drawArcPath(chuteGfx, 0, -44, 14, Math.PI, 0).closePath().fill({ color: 0xffffff, alpha: 0.9 });

          // Static wooden crate box
          const boxGfx = new PIXI.Graphics();
          boxGfx.roundRect(-17, -17, 34, 34, 4).fill(0xffe599).stroke({ width: 2.6, color: 0x3d2800 });
          boxGfx.rect(-17, -3, 34, 6).fill(0xd4a373);
          boxGfx.rect(-3, -17, 6, 34).fill(0xd4a373);
          boxGfx.roundRect(-17, -17, 34, 34, 4).stroke({ width: 2.6, color: 0x3d2800 });

          const qTxt = new PIXI.Text({
            text: '?',
            style: { fontFamily: '"Segoe UI Black", Impact, sans-serif', fontSize: 18, fontWeight: '900', fill: '#3d2800' }
          });
          qTxt.anchor.set(0.5, 0.5);

          const wpSp = new PIXI.Sprite(PIXI.Texture.EMPTY);
          wpSp.anchor.set(0.5, 0.5);

          ct.addChild(haloGfx, chuteGfx, boxGfx, qTxt, wpSp);
          this.pickupLayer.addChild(ct);
          node = { ct, haloGfx, chuteGfx, wpSp, prevY: c.y };
          this.crateNodes.set(key, node);

          if (!this.seenCrateIds.has(key) && window.PixiVFX) {
            this.seenCrateIds.add(key);
            window.PixiVFX.spawnRing(c.x, Math.max(40, c.y), { r0: 12, r1: 72, color: '#ffffff', width: 4.5, life: 0.34 });
          }
        }

        const falling = c.y > node.prevY + 0.4;
        node.prevY = c.y;
        node.ct.position.set(c.x, c.y);
        node.chuteGfx.visible = falling;
        node.haloGfx.alpha = (0.65 + Math.sin(t * 6) * 0.25) * 0.42;

        const wTex = this._ensureWeaponTexture(c.weaponId);
        if (wTex) {
          node.wpSp.visible = true;
          if (node.wpSp.texture !== wTex) node.wpSp.texture = wTex;
          const hoverY = (falling ? -72 : -32) + Math.sin(t * 5) * 4;
          const sc = 44 / Math.max(1, wTex.width, wTex.height);
          node.wpSp.position.set(0, hoverY);
          node.wpSp.scale.set(sc, sc);
        } else {
          node.wpSp.visible = false;
        }
      }

      for (const [k, node] of this.crateNodes.entries()) {
        if (!activeKeys.has(k)) {
          if (node.ct.parent) node.ct.parent.removeChild(node.ct);
          node.ct.destroy({ children: true });
          this.crateNodes.delete(k);
        }
      }
    }

    // === BAKED POWER-UPS (ZERO Graphics.clear() per frame!) ===
    _syncPowerups(powerups, t) {
      const defs = (window.KnockbackEngine && window.KnockbackEngine.POWERUPS) || {};
      const activeKeys = this._powerupActiveKeys;
      activeKeys.clear();

      for (let i = 0; i < (powerups || []).length; i++) {
        const u = powerups[i];
        const key = u.id != null ? `u_${u.id}` : `ui_${i}_${u.kind}`;
        activeKeys.add(key);

        let node = this.powerupNodes.get(key);
        if (!node) {
          const def = defs[u.kind];
          const col = toHexNum(def ? def.color : '#ffd166', 0xffd166);
          const isLife = u.kind === 'life';
          const ct = new PIXI.Container();

          const haloGfx = new PIXI.Graphics();
          haloGfx.circle(0, 0, isLife ? 44 : 34).fill({ color: col, alpha: 0.35 });
          haloGfx.circle(0, 0, isLife ? 30 : 24).fill({ color: col, alpha: 0.55 });

          let raysGfx = null;
          if (isLife) {
            raysGfx = new PIXI.Graphics();
            for (let r = 0; r < 8; r++) {
              const ang = (r * Math.PI) / 4;
              raysGfx.moveTo(Math.cos(ang) * 22, Math.sin(ang) * 22)
                .lineTo(Math.cos(ang) * 40, Math.sin(ang) * 40)
                .stroke({ width: 3, color: 0xffe678, alpha: 0.72 });
            }
          }

          const badgeGfx = new PIXI.Graphics();
          badgeGfx.circle(0, 0, 20).fill(0x1b1530).stroke({ width: 3.5, color: col });

          const iconSp = new PIXI.Sprite(PIXI.Texture.EMPTY);
          iconSp.anchor.set(0.5, 0.5);

          const fallbackTxt = new PIXI.Text({
            text: POWERUP_FALLBACK_LABELS[u.kind] || 'UP',
            style: { fontFamily: '"Segoe UI Black", Impact, sans-serif', fontSize: 11, fontWeight: '900', fill: '#ffffff' }
          });
          fallbackTxt.anchor.set(0.5, 0.5);

          ct.addChild(haloGfx);
          if (raysGfx) ct.addChild(raysGfx);
          ct.addChild(badgeGfx, iconSp, fallbackTxt);
          this.pickupLayer.addChild(ct);
          node = { ct, haloGfx, raysGfx, iconSp, fallbackTxt, kind: u.kind };
          this.powerupNodes.set(key, node);
        }

        const bob = Math.sin(t * 4 + u.x) * 4;
        const pulse = 0.6 + Math.sin(t * 6) * 0.3;
        const blink = u.life < 3 && Math.floor(t * 8) % 2 === 0;

        node.ct.visible = !blink;
        node.ct.position.set(u.x, u.y - 4 + bob);
        node.haloGfx.alpha = pulse * 0.75;
        if (node.raysGfx) node.raysGfx.rotation = t * 1.4;

        const pTex = this.powerupTextures[u.kind];
        if (pTex && pTex.width > 0) {
          node.iconSp.visible = true;
          node.fallbackTxt.visible = false;
          if (node.iconSp.texture !== pTex) node.iconSp.texture = pTex;
          const sc = 34 / Math.max(1, pTex.width, pTex.height);
          node.iconSp.scale.set(sc, sc);
        } else {
          node.iconSp.visible = false;
          node.fallbackTxt.visible = true;
          const lbl = POWERUP_FALLBACK_LABELS[u.kind] || 'UP';
          if (node.fallbackTxt.text !== lbl) node.fallbackTxt.text = lbl;
        }
      }

      for (const [k, node] of this.powerupNodes.entries()) {
        if (!activeKeys.has(k)) {
          if (node.ct.parent) node.ct.parent.removeChild(node.ct);
          node.ct.destroy({ children: true });
          this.powerupNodes.delete(k);
        }
      }
    }

    // === BAKED FIGHTER VISUALS (48 OUTFITS: 16 SHIRTS + 16 FACES + 16 HATS — ZERO Graphics.clear() per frame!) ===
    _bakeFighterGraphics(node, p) {
      const bodyCol = toHexNum(p.color || '#d91ee6', 0xd91ee6);
      const hatCol = toHexNum(p.hatColor || '#ffffff', 0xffffff);
      const hatType = p.isBoss ? 'crown' : (p.hat || 'none');
      const shirtType = p.shirt || 'none';
      const faceType = p.face || 'classic';
      const effectiveHatCol = p.isBoss ? 0xffd60a : hatCol;

      // Feet (shifted horizontally for running stride without redrawing!)
      node.footL.clear().ellipse(0, 20, 5, 6).fill(bodyCol).stroke({ width: 2.5, color: 0x111111 });
      node.footR.clear().ellipse(0, 20, 5, 6).fill(bodyCol).stroke({ width: 2.5, color: 0x111111 });

      // Bean torso + 16 Shirt Styles
      const tg = node.torsoGfx;
      tg.clear()
        .roundRect(-16, -20, 32, 37, 14).fill(bodyCol).stroke({ width: 3, color: 0x111111 });

      if (shirtType === 'tuxedo') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x161922);
        tg.poly([-6, 0, 6, 0, 0, 11], true).fill(0xffffff);
        tg.poly([-4, 2, 0, 4, -4, 6], true).fill(0xe63946);
        tg.poly([4, 2, 0, 4, 4, 6], true).fill(0xe63946);
        tg.circle(0, 12, 1.4).fill(0xffffff);
      } else if (shirtType === 'red_gi') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0xd62828);
        tg.moveTo(-7, 0).lineTo(3, 12).stroke({ width: 2.5, color: 0x111111 });
        tg.moveTo(7, 0).lineTo(-2, 11).stroke({ width: 2.5, color: 0xffffff });
        tg.rect(-15, 10, 30, 4).fill(0x111111);
      } else if (shirtType === 'cyber_jacket') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x1b263b);
        tg.rect(-14, 1, 28, 3).fill(0x00f5d4);
        tg.moveTo(-8, 4).lineTo(-8, 15).stroke({ width: 2, color: 0x00bbf9 });
        tg.moveTo(8, 4).lineTo(8, 15).stroke({ width: 2, color: 0x00bbf9 });
        tg.rect(-4, 7, 8, 5).fill(0x00f5d4);
      } else if (shirtType === 'camo_vest') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x556b2f);
        tg.circle(-8, 5, 4).fill(0x3a4a1e);
        tg.circle(6, 10, 4.5).fill(0x8a795d);
        tg.circle(2, 3, 3.5).fill(0x2d3a1a);
        tg.rect(-15, 9, 30, 3).fill(0x2b2d42);
      } else if (shirtType === 'hoodie') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x457b9d);
        tg.roundRect(-9, 7, 18, 7, 3).fill({ color: 0x1d3557, alpha: 0.75 });
        tg.moveTo(-4, 0).lineTo(-4, 7).stroke({ width: 1.8, color: 0xffffff });
        tg.moveTo(4, 0).lineTo(4, 7).stroke({ width: 1.8, color: 0xffffff });
      } else if (shirtType === 'royal_cape') {
        tg.poly([-16, 1, -20, 17, 20, 17, 16, 1], true).fill(0x9b2226).stroke({ width: 2, color: 0x111111 });
        tg.rect(-15, 1, 30, 4).fill(0xffd60a);
        tg.circle(0, 3, 3).fill(0x38bdf8).stroke({ width: 1.5, color: 0x111111 });
      } else if (shirtType === 'pirate_coat') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x6a040f);
        tg.moveTo(-13, 2).lineTo(13, 14).stroke({ width: 3.5, color: 0xffd166 });
        tg.circle(-6, 5, 1.5).fill(0xffd60a);
        tg.circle(6, 5, 1.5).fill(0xffd60a);
        tg.circle(-6, 11, 1.5).fill(0xffd60a);
      } else if (shirtType === 'armor_plate') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0xadb5bd).stroke({ width: 1.8, color: 0x343a40 });
        tg.rect(-14, 7, 28, 3).fill(0x495057);
        tg.circle(-10, 4, 1.4).fill(0xffffff);
        tg.circle(10, 4, 1.4).fill(0xffffff);
        tg.circle(0, 8.5, 2.5).fill(0xffd166);
      } else if (shirtType === 'flame_tee') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x1b1b1b);
        tg.poly([-14, 16, -10, 6, -5, 13, 0, 3, 5, 13, 10, 6, 14, 16], true).fill(0xff5400);
        tg.poly([-10, 16, -6, 10, 0, 7, 6, 10, 10, 16], true).fill(0xffbe0b);
      } else if (shirtType === 'toxic_hazmat') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0xfee440);
        tg.rect(-15, 10, 30, 4).fill(0x111111);
        tg.poly([-10, 10, -6, 10, -8, 14, -12, 14], true).fill(0x80ed99);
        tg.poly([0, 10, 4, 10, 2, 14, -2, 14], true).fill(0x80ed99);
        tg.poly([10, 10, 14, 10, 12, 14, 8, 14], true).fill(0x80ed99);
      } else if (shirtType === 'steam_vest') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x6f4e37);
        tg.rect(-2, 0, 4, 16).fill(0x3d2817);
        tg.circle(-7, 5, 2.5).fill(0xcd7f32).stroke({ width: 1, color: 0xffd166 });
        tg.circle(7, 10, 2.5).fill(0xcd7f32).stroke({ width: 1, color: 0xffd166 });
      } else if (shirtType === 'ninja_suit') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x1f242d);
        tg.rect(-15, 9, 30, 4).fill(0xe63946);
        tg.moveTo(-10, 1).lineTo(10, 10).stroke({ width: 2, color: 0x6c757d });
        tg.moveTo(10, 1).lineTo(-10, 10).stroke({ width: 2, color: 0x6c757d });
      } else if (shirtType === 'gold_trim') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x240046);
        tg.roundRect(-14, 1, 28, 14, 3).stroke({ width: 2.2, color: 0xffd700 });
        tg.poly([0, 3, 4, 8, 0, 13, -4, 8], true).fill(0xffd700);
      } else if (shirtType === 'neon_stripes') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x0b0e14);
        tg.moveTo(-14, 4).lineTo(14, 4).stroke({ width: 2.5, color: 0xff00ff });
        tg.moveTo(-14, 9).lineTo(14, 9).stroke({ width: 2.5, color: 0x00f5d4 });
        tg.moveTo(-14, 14).lineTo(14, 14).stroke({ width: 2, color: 0xffee32 });
      } else if (shirtType === 'frost_parka') {
        tg.roundRect(-15, 0, 30, 16, 4).fill(0x0096c7);
        tg.rect(-15, 0, 30, 4).fill(0xf0f9ff);
        tg.rect(-15, 13, 30, 3).fill(0xf0f9ff);
        tg.moveTo(0, 4).lineTo(0, 13).stroke({ width: 2, color: 0xcaf0f8 });
      } else {
        tg.rect(-14, 2, 28, 13).fill({ color: 0x000000, alpha: 0.25 });
      }
      // Re-stroke torso outline cleanly on top
      tg.roundRect(-16, -20, 32, 37, 14).stroke({ width: 3, color: 0x111111 });

      // Head details (16 Faces + 16 Hats, flipped by scale.x = facing!)
      const hg = node.headGfx;
      hg.clear();

      // --- 16 FACE STYLES ---
      if (faceType === 'angry') {
        hg.circle(1, -6, 3.8).fill(0xffffff);
        hg.circle(10, -6, 3.8).fill(0xffffff);
        hg.circle(3, -6, 1.9).fill(0x111111);
        hg.circle(12, -6, 1.9).fill(0x111111);
        hg.moveTo(-3, -12).lineTo(5, -9).stroke({ width: 2.5, color: 0x111111 });
        hg.moveTo(14, -12).lineTo(7, -9).stroke({ width: 2.5, color: 0x111111 });
        hg.moveTo(2, 0).lineTo(10, -1).stroke({ width: 2, color: 0x111111 });
      } else if (faceType === 'cool_shades') {
        hg.roundRect(-4, -11, 10, 7, 2).fill(0x111111);
        hg.roundRect(7, -11, 10, 7, 2).fill(0x111111);
        hg.rect(5, -9, 3, 2).fill(0x111111);
        hg.moveTo(-2, -9).lineTo(2, -6).stroke({ width: 1.5, color: 0xffffff, alpha: 0.8 });
        hg.moveTo(9, -9).lineTo(13, -6).stroke({ width: 1.5, color: 0xffffff, alpha: 0.8 });
      } else if (faceType === 'cyber_visor') {
        hg.roundRect(-4, -11, 20, 7, 3).fill(0x0b132b).stroke({ width: 1.8, color: 0x00f5d4 });
        hg.rect(-2, -8.5, 16, 2.5).fill(0x00f5d4);
      } else if (faceType === 'happy_grin') {
        hg.circle(1, -8, 3.8).fill(0xffffff);
        hg.circle(10, -8, 3.8).fill(0xffffff);
        hg.circle(3, -8, 2).fill(0x111111);
        hg.circle(12, -8, 2).fill(0x111111);
        drawArcPath(hg, 6, -2, 5.5, 0, Math.PI).closePath().fill(0xffffff).stroke({ width: 1.8, color: 0x111111 });
      } else if (faceType === 'smirk') {
        hg.circle(1, -7, 3.8).fill(0xffffff);
        hg.circle(10, -7, 3.8).fill(0xffffff);
        hg.circle(3.5, -7, 2).fill(0x111111);
        hg.circle(12.5, -7, 2).fill(0x111111);
        hg.moveTo(3, 0).lineTo(9, -1).lineTo(12, -3).stroke({ width: 2, color: 0x111111 });
      } else if (faceType === 'scarred') {
        hg.circle(1, -7, 3.8).fill(0xffffff);
        hg.circle(10, -7, 3.8).fill(0xffffff);
        hg.circle(3, -7, 2).fill(0x111111);
        hg.circle(12, -7, 2).fill(0x111111);
        hg.moveTo(-2, -12).lineTo(4, -1).stroke({ width: 2.2, color: 0xd62828 });
        hg.moveTo(-2, -8).lineTo(2, -9).stroke({ width: 1.4, color: 0x9b2226 });
      } else if (faceType === 'cyclops') {
        hg.circle(6, -7, 6.5).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
        hg.circle(8, -7, 3.2).fill(0xe63946);
        hg.circle(8.5, -7, 1.5).fill(0x111111);
      } else if (faceType === 'star_eyes') {
        hg.poly([1, -11, 2.5, -8, 5, -7, 2.5, -6, 1, -3, -0.5, -6, -3, -7, -0.5, -8], true).fill(0xffd60a).stroke({ width: 1, color: 0x111111 });
        hg.poly([10, -11, 11.5, -8, 14, -7, 11.5, -6, 10, -3, 8.5, -6, 6, -7, 8.5, -8], true).fill(0xffd60a).stroke({ width: 1, color: 0x111111 });
      } else if (faceType === 'ninja_mask') {
        hg.roundRect(-14, -5, 29, 10, 4).fill(0x1f242d).stroke({ width: 1.5, color: 0x111111 });
        hg.circle(1, -8, 3.2).fill(0xffffff);
        hg.circle(10, -8, 3.2).fill(0xffffff);
        hg.circle(2.5, -8, 1.6).fill(0x111111);
        hg.circle(11.5, -8, 1.6).fill(0x111111);
      } else if (faceType === 'mustache') {
        hg.circle(1, -8, 3.8).fill(0xffffff);
        hg.circle(10, -8, 3.8).fill(0xffffff);
        hg.circle(3, -8, 2).fill(0x111111);
        hg.circle(12, -8, 2).fill(0x111111);
        hg.poly([0, -1, 6, -3, 12, -1, 14, -3, 11, 1, 6, 0, 1, 1, -2, -3], true).fill(0x3d2817);
      } else if (faceType === 'bandana') {
        hg.poly([-12, -3, 15, -3, 12, 5, -10, 5], true).fill(0xe63946).stroke({ width: 1.6, color: 0x111111 });
        hg.circle(1, -8, 3.5).fill(0xffffff);
        hg.circle(10, -8, 3.5).fill(0xffffff);
        hg.circle(3, -8, 1.8).fill(0x111111);
        hg.circle(12, -8, 1.8).fill(0x111111);
      } else if (faceType === 'wink') {
        hg.circle(1, -7, 3.8).fill(0xffffff);
        hg.circle(3, -7, 2).fill(0x111111);
        hg.moveTo(7, -7).lineTo(13, -7).stroke({ width: 2.4, color: 0x111111 });
        drawArcPath(hg, 6, -2, 4, 0.2, Math.PI - 0.2).stroke({ width: 1.8, color: 0x111111 });
      } else if (faceType === 'determined') {
        hg.rect(-2, -9, 7, 4).fill(0xffffff);
        hg.rect(7, -9, 7, 4).fill(0xffffff);
        hg.circle(3, -7, 1.8).fill(0x111111);
        hg.circle(12, -7, 1.8).fill(0x111111);
        hg.moveTo(-3, -10).lineTo(5, -10).stroke({ width: 2.2, color: 0x111111 });
        hg.moveTo(7, -10).lineTo(15, -10).stroke({ width: 2.2, color: 0x111111 });
      } else if (faceType === 'skull_paint') {
        hg.roundRect(-8, -14, 24, 17, 7).fill(0xf8f9fa).stroke({ width: 1.5, color: 0x111111 });
        hg.circle(1, -7, 3.4).fill(0x111111);
        hg.circle(10, -7, 3.4).fill(0x111111);
        hg.rect(2, -1, 8, 3).fill(0x111111);
      } else if (faceType === 'visor_smile') {
        hg.roundRect(-4, -12, 20, 6.5, 3).fill(0xff00ff).stroke({ width: 1.8, color: 0x111111 });
        hg.rect(-2, -10, 14, 2).fill({ color: 0xffffff, alpha: 0.7 });
        drawArcPath(hg, 6, -2, 4.5, 0.2, Math.PI - 0.2).stroke({ width: 2, color: 0x111111 });
      } else {
        // classic
        hg.circle(1, -7, 4).fill(0xffffff);
        hg.circle(10, -7, 4).fill(0xffffff);
        hg.circle(3.5, -7, 2).fill(0x111111);
        hg.circle(12.5, -7, 2).fill(0x111111);
      }

      // --- 16 HAT STYLES (plus legacy fedora/bowler fallbacks) ---
      if (hatType === 'none') {
        // no hat
      } else if (hatType === 'top_hat') {
        hg.rect(-19, -21, 38, 4.5).fill(0x161922).stroke({ width: 2.2, color: 0x111111 });
        hg.rect(-11, -39, 22, 19).fill(0x161922).stroke({ width: 2.2, color: 0x111111 });
        hg.rect(-11, -25, 22, 4).fill(0xe63946);
      } else if (hatType === 'straw_hat') {
        hg.ellipse(0, -19, 23, 5).fill(0xf4d35e).stroke({ width: 2.2, color: 0x111111 });
        drawArcPath(hg, 0, -20, 13, Math.PI, 0).closePath().fill(0xf4d35e).stroke({ width: 2.2, color: 0x111111 });
        hg.rect(-13, -23, 26, 3.5).fill(0xe63946);
      } else if (hatType === 'crown') {
        hg.poly([-13, -19, -15, -33, -5, -25, 0, -36, 5, -25, 15, -33, 13, -19], true)
          .fill(0xffd60a).stroke({ width: 2.5, color: 0x111111 });
        hg.circle(0, -24, 2.2).fill(0xe63946);
        hg.circle(-7, -23, 1.8).fill(0x38bdf8);
        hg.circle(7, -23, 1.8).fill(0x38bdf8);
      } else if (hatType === 'viking') {
        drawArcPath(hg, 0, -18, 15, Math.PI, 0).closePath().fill(0x8d99ae).stroke({ width: 2.2, color: 0x111111 });
        hg.poly([-13, -24, -24, -36, -15, -29], true).fill(0xf8f9fa).stroke({ width: 2, color: 0x111111 });
        hg.poly([13, -24, 24, -36, 15, -29], true).fill(0xf8f9fa).stroke({ width: 2, color: 0x111111 });
      } else if (hatType === 'cyber_helm') {
        drawArcPath(hg, 0, -17, 16, Math.PI, 0).closePath().fill(0x1b263b).stroke({ width: 2.2, color: 0x00f5d4 });
        hg.poly([-3, -33, 6, -37, 10, -24, -3, -24], true).fill(0x00f5d4);
      } else if (hatType === 'ninja_band') {
        hg.rect(-16, -21, 32, 6).fill(0xe63946).stroke({ width: 2, color: 0x111111 });
        hg.rect(0, -20.5, 10, 5).fill(0xadb5bd).stroke({ width: 1.5, color: 0x111111 });
        hg.poly([-16, -20, -25, -14, -23, -11, -15, -16], true).fill(0xe63946);
      } else if (hatType === 'cowboy') {
        hg.poly([-23, -21, -14, -18, 14, -18, 23, -21, 16, -15, -16, -15], true).fill(0x8d5524).stroke({ width: 2.2, color: 0x111111 });
        hg.poly([-12, -19, -9, -32, 0, -29, 9, -32, 12, -19], true).fill(0x8d5524).stroke({ width: 2.2, color: 0x111111 });
        hg.rect(-11, -22, 22, 3).fill(0xe9c46a);
      } else if (hatType === 'pirate') {
        hg.poly([-21, -18, -14, -33, 0, -35, 14, -33, 21, -18], true).fill(0x1b1b1b).stroke({ width: 2.2, color: 0xffd60a });
        hg.circle(2, -26, 3.2).fill(0xffffff);
      } else if (hatType === 'beanie') {
        drawArcPath(hg, 0, -18, 15, Math.PI, 0).closePath().fill(0xff595e).stroke({ width: 2.2, color: 0x111111 });
        hg.roundRect(-16, -22, 32, 5, 2).fill(0xd62828).stroke({ width: 2, color: 0x111111 });
        hg.circle(0, -34, 4.5).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
      } else if (hatType === 'halo') {
        hg.ellipse(0, -30, 14, 4.5).stroke({ width: 3.5, color: 0xffee32 });
        hg.ellipse(0, -30, 14, 4.5).stroke({ width: 1.5, color: 0xffffff });
      } else if (hatType === 'devil_horns') {
        hg.poly([-12, -18, -18, -33, -5, -21], true).fill(0xd62828).stroke({ width: 2, color: 0x111111 });
        hg.poly([12, -18, 18, -33, 5, -21], true).fill(0xd62828).stroke({ width: 2, color: 0x111111 });
      } else if (hatType === 'chef') {
        hg.rect(-12, -24, 24, 6).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
        hg.circle(-8, -29, 7).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
        hg.circle(8, -29, 7).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
        hg.circle(0, -33, 8).fill(0xffffff).stroke({ width: 2, color: 0x111111 });
      } else if (hatType === 'pilot_goggles') {
        drawArcPath(hg, 0, -18, 15, Math.PI, 0).closePath().fill(0x6f4e37).stroke({ width: 2.2, color: 0x111111 });
        hg.circle(-3, -23, 5).fill(0x90e0ef).stroke({ width: 2.2, color: 0xcd7f32 });
        hg.circle(8, -23, 5).fill(0x90e0ef).stroke({ width: 2.2, color: 0xcd7f32 });
      } else if (hatType === 'samurai') {
        drawArcPath(hg, 0, -18, 16, Math.PI, 0).closePath().fill(0x2b2d42).stroke({ width: 2.2, color: 0x111111 });
        hg.poly([0, -24, -12, -37, -2, -30, 0, -34, 2, -30, 12, -37], true).fill(0xffd60a).stroke({ width: 1.5, color: 0x111111 });
      } else if (hatType === 'santa') {
        hg.poly([-15, -20, 4, -37, 15, -20], true).fill(0xe63946).stroke({ width: 2, color: 0x111111 });
        hg.roundRect(-16, -22, 32, 5, 2.5).fill(0xffffff).stroke({ width: 1.8, color: 0x111111 });
        hg.circle(16, -29, 4.5).fill(0xffffff).stroke({ width: 1.8, color: 0x111111 });
      } else if (hatType === 'fedora') {
        hg.rect(-19, -22, 38, 5).fill(effectiveHatCol).stroke({ width: 2.5, color: 0x111111 });
        hg.rect(-12, -31, 24, 10).fill(effectiveHatCol).stroke({ width: 2.5, color: 0x111111 });
      } else if (hatType === 'bowler') {
        hg.rect(-17, -21, 34, 4).fill(effectiveHatCol).stroke({ width: 2.5, color: 0x111111 });
        drawArcPath(hg, 0, -21, 12, Math.PI, 0).closePath().fill(effectiveHatCol).stroke({ width: 2.5, color: 0x111111 });
      } else {
        hg.rect(-16, -18, 32, 6).fill(effectiveHatCol).stroke({ width: 2.5, color: 0x111111 });
      }

      // Team ring (baked once for fighter's team)
      node.teamRingGfx.clear();
      if (p.team) {
        const tCol = TEAM_COLORS[p.team] || 0xffffff;
        node.teamRingGfx.ellipse(0, 23, 21, 7).fill({ color: tCol, alpha: 0.35 }).stroke({ width: 2.4, color: tCol, alpha: 0.95 });
      }

      node.bakedKey = `${p.color}|${p.isBoss ? 1 : 0}|${hatType}|${shirtType}|${faceType}|${p.hatColor || ''}|${p.team || 0}`;
    }

    _createFighterNode(p) {
      const ct = new PIXI.Container();
      const bodyContainer = new PIXI.Container();

      // Static pre-baked aura/effect graphics (toggled via .visible/.alpha/.scale per frame — 0 clear()!)
      const bossAuraGfx = new PIXI.Graphics();
      bossAuraGfx.circle(0, -2, 35).fill({ color: 0xff2a4b, alpha: 0.25 }).stroke({ width: 3.5, color: 0xffd60a, alpha: 0.9 });
      bossAuraGfx.visible = false;

      const bossRageGfx = new PIXI.Graphics();
      bossRageGfx.blendMode = 'add';
      bossRageGfx.circle(0, -2, 44).fill({ color: 0xff1e42, alpha: 0.22 }).stroke({ width: 4, color: 0xff2a4b, alpha: 0.92 });
      bossRageGfx.circle(0, -2, 52).stroke({ width: 2.5, color: 0xffd60a, alpha: 0.85 });
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        bossRageGfx.moveTo(Math.cos(a) * 38, -2 + Math.sin(a) * 38)
          .lineTo(Math.cos(a + 0.14) * 56, -2 + Math.sin(a + 0.14) * 56)
          .stroke({ width: 2.4, color: k % 2 === 0 ? 0xffd60a : 0xff4d6d, alpha: 0.9 });
      }
      bossRageGfx.visible = false;

      const teamRingGfx = new PIXI.Graphics();
      teamRingGfx.visible = false;

      const speedGfx = new PIXI.Graphics();
      for (let k = 1; k <= 3; k++) {
        speedGfx.ellipse(-k * 11, 6, 7, 14).fill({ color: 0xffd166, alpha: 0.34 - k * 0.08 });
      }
      speedGfx.visible = false;

      const lowgravGfx = new PIXI.Graphics();
      lowgravGfx.circle(0, 26, 13).stroke({ width: 2, color: 0x80ed99, alpha: 0.65 });
      lowgravGfx.visible = false;

      const slowGfx = new PIXI.Graphics();
      slowGfx.circle(0, 0, 28).fill({ color: 0x48cae4, alpha: 0.28 });
      slowGfx.visible = false;

      const burnGfx = new PIXI.Graphics();
      burnGfx.circle(0, -2, 27).fill({ color: 0xff5400, alpha: 0.28 });
      burnGfx.visible = false;

      const overheatGfx = new PIXI.Graphics();
      overheatGfx.circle(0, 0, 31).stroke({ width: 3, color: 0xff1e32, alpha: 0.85 });
      overheatGfx.visible = false;

      const invulnGfx = new PIXI.Graphics();
      invulnGfx.circle(0, 0, 31).stroke({ width: 2.5, color: 0xffffff, alpha: 0.75 });
      invulnGfx.visible = false;

      const jetPackGfx = new PIXI.Graphics();
      jetPackGfx.rect(-25, -12, 10, 22).fill(0x495057).stroke({ width: 2, color: 0x111111 });
      jetPackGfx.visible = false;

      const jetFlameGfx = new PIXI.Graphics();
      jetFlameGfx.poly([-24, 10, -20, 42, -16, 10], true).fill({ color: 0xff9f1c, alpha: 0.88 });
      jetFlameGfx.poly([-22, 10, -20, 31, -18, 10], true).fill({ color: 0xfff0a0, alpha: 0.92 });
      jetFlameGfx.visible = false;

      const jetBarCt = new PIXI.Container();
      const jetFuelBg = new PIXI.Graphics();
      jetFuelBg.rect(-16, 29, 32, 5).fill({ color: 0x000000, alpha: 0.55 });
      const jetFuelFill = new PIXI.Sprite(PIXI.Texture.WHITE);
      jetFuelFill.tint = 0x4cc9f0;
      jetFuelFill.position.set(-16, 29);
      jetFuelFill.height = 5;
      jetBarCt.addChild(jetFuelBg, jetFuelFill);
      jetBarCt.visible = false;

      const footL = new PIXI.Graphics();
      const footR = new PIXI.Graphics();
      const torsoGfx = new PIXI.Graphics();
      const headGfx = new PIXI.Graphics();

      const bombHipGfx = new PIXI.Graphics();
      bombHipGfx.circle(15, 2, 7).fill(0x222222).stroke({ width: 2, color: 0xffffff });
      bombHipGfx.circle(18, -5, 3).fill(0xffd166);
      bombHipGfx.visible = false;

      const weaponSp = new PIXI.Sprite(PIXI.Texture.EMPTY);
      weaponSp.anchor.set(0.25, 0.5);

      // Special weapon baked overlays (ZERO per-frame clear()!)
      const riotShieldGfx = new PIXI.Graphics();
      riotShieldGfx.roundRect(15, -19, 10, 38, 4).fill({ color: 0x0b1612, alpha: 0.92 }).stroke({ width: 2.8, color: 0x39ff14 });
      riotShieldGfx.roundRect(17, -11, 6, 9, 2).fill({ color: 0x80ed99, alpha: 0.75 });
      riotShieldGfx.rect(16, 4, 8, 3).fill(0x39ff14);
      riotShieldGfx.visible = false;

      const chainsawGlowGfx = new PIXI.Graphics();
      chainsawGlowGfx.blendMode = 'add';
      chainsawGlowGfx.roundRect(22, -6, 26, 12, 4).fill({ color: 0xff5400, alpha: 0.55 });
      chainsawGlowGfx.poly([24, -6, 28, -10, 32, -6, 36, -10, 40, -6, 44, -10, 47, -4, 47, 4, 44, 10, 40, 6, 36, 10, 32, 6, 28, 10, 24, 6], true)
        .fill({ color: 0xffbe0b, alpha: 0.85 });
      chainsawGlowGfx.visible = false;

      const dualFlashGfx = new PIXI.Graphics();
      dualFlashGfx.blendMode = 'add';
      dualFlashGfx.circle(32, -5, 7).fill({ color: 0xff5d8f, alpha: 0.85 });
      dualFlashGfx.circle(32, -5, 3.5).fill(0xffffff);
      dualFlashGfx.circle(36, 4, 7).fill({ color: 0x00f5d4, alpha: 0.85 });
      dualFlashGfx.circle(36, 4, 3.5).fill(0xffffff);
      dualFlashGfx.visible = false;

      const shieldSp = new PIXI.Sprite(PIXI.Texture.EMPTY);
      shieldSp.anchor.set(0.5, 0.62);
      shieldSp.visible = false;

      const shieldArcGfx = new PIXI.Graphics();
      drawArcPath(shieldArcGfx, 0, 0, 35, 0, 1.4).stroke({ width: 2, color: 0xb4f5ff, alpha: 0.72 });
      shieldArcGfx.position.set(0, -2);
      shieldArcGfx.visible = false;

      bodyContainer.addChild(
        bossAuraGfx, bossRageGfx, teamRingGfx, speedGfx, lowgravGfx, slowGfx, burnGfx,
        overheatGfx, invulnGfx, jetPackGfx, jetFlameGfx, jetBarCt,
        footL, footR, torsoGfx, headGfx, bombHipGfx, weaponSp,
        riotShieldGfx, chainsawGlowGfx, dualFlashGfx, shieldSp, shieldArcGfx
      );

      const badgeCt = new PIXI.Container();
      const pillGfx = new PIXI.Graphics();
      const ammoTxt = new PIXI.Text({
        text: '',
        style: { fontFamily: '"Segoe UI Black", Impact, sans-serif', fontSize: 11, fontWeight: '900', fill: '#111827', align: 'center' }
      });
      ammoTxt.anchor.set(0.5, 0.5);

      const nameTxt = new PIXI.Text({
        text: p.name || p.id,
        style: {
          fontFamily: '"Segoe UI", sans-serif',
          fontSize: 13,
          fontWeight: '900',
          fill: '#ffffff',
          stroke: { color: '#000000', width: 3.5, join: 'round' }
        }
      });
      nameTxt.anchor.set(0.5, 0.5);

      const dmgTxt = new PIXI.Text({
        text: '0%',
        style: {
          fontFamily: '"Segoe UI Black", Impact, sans-serif',
          fontSize: 15,
          fontWeight: '900',
          fill: '#ffffff',
          stroke: { color: '#000000', width: 4, join: 'round' }
        }
      });
      dmgTxt.anchor.set(0.5, 0.5);

      badgeCt.addChild(pillGfx, ammoTxt, nameTxt, dmgTxt);
      ct.addChild(bodyContainer, badgeCt);
      this.fighterLayer.addChild(ct);

      const node = {
        ct, bodyContainer,
        bossAuraGfx, bossRageGfx, teamRingGfx, speedGfx, lowgravGfx, slowGfx, burnGfx,
        overheatGfx, invulnGfx, jetPackGfx, jetFlameGfx, jetBarCt, jetFuelFill,
        footL, footR, torsoGfx, headGfx, bombHipGfx, weaponSp,
        riotShieldGfx, chainsawGlowGfx, dualFlashGfx, shieldSp, shieldArcGfx,
        badgeCt, pillGfx, ammoTxt, nameTxt, dmgTxt,
        bakedKey: '', lastName: p.name || p.id, lastDmg: -1, lastAmmoStr: null
      };
      this._bakeFighterGraphics(node, p);
      return node;
    }

    _syncFighters(players, state, t, dt, localPlayerIds, isAttract = false) {
      const weapons = (window.KnockbackEngine && window.KnockbackEngine.WEAPONS) || {};
      const vfx = window.PixiVFX;
      const activeIds = this._fighterActiveIds;
      activeIds.clear();

      for (const p of players) {
        activeIds.add(p.id);
        let node = this.fighterNodes.get(p.id);
        if (!node) {
          node = this._createFighterNode(p);
          this.fighterNodes.set(p.id, node);
        }

        const isVanished = !!p.vanished;
        if (isVanished && !node.wasVanished) {
          this.shake = Math.max(this.shake, 7);
          if (vfx && vfx.spawnBossTeleport) vfx.spawnBossTeleport(p.x, p.y, false);
        }
        node.wasVanished = isVanished;

        node.ct.visible = !!p.alive && !isVanished;
        if (!p.alive || isVanished) continue;

        if (vfx && vfx.spawnKnockbackTrail) {
          vfx.spawnKnockbackTrail(p, Math.hypot(p.vx || 0, p.vy || 0), dt);
        }

        const wantHat = p.isBoss ? 'crown' : (p.hat || 'none');
        const wantKey = `${p.color}|${p.isBoss ? 1 : 0}|${wantHat}|${p.shirt || 'none'}|${p.face || 'classic'}|${p.hatColor || ''}|${p.team || 0}`;
        if (node.bakedKey !== wantKey) this._bakeFighterGraphics(node, p);

        node.ct.position.set(p.x, p.y);

        const isLocal = localPlayerIds && localPlayerIds.has(p.id);
        let alpha = 1;
        if (typeof p.stealthAlpha === 'number' && p.stealthAlpha < 0.99) {
          let sa = p.stealthAlpha;
          if ((p.stealthRevealTimer || 0) > 0) {
            const shimmer = 0.56 + Math.sin(t * 36) * 0.20;
            sa = Math.max(sa, Math.min(0.78, shimmer));
          } else {
            sa = Math.max(0.12, sa + Math.sin(t * 10 + (p.x || 0) * 0.05) * 0.05);
          }
          alpha = isLocal ? Math.max(0.45, sa) : sa;
        } else if (typeof p.invisAlpha === 'number' && p.invisAlpha < 0.99) {
          alpha = isLocal ? Math.max(0.45, p.invisAlpha) : p.invisAlpha;
        } else if (p.fx && p.fx.invis) {
          alpha = isLocal ? 0.48 : 0.14;
        }
        if (p.invuln && Math.floor(t * 14) % 2 === 0) alpha *= 0.65;
        node.ct.alpha = alpha;

        const bossScale = p.isBoss ? 1.45 : 1.0;
        node.bodyContainer.scale.set(bossScale, bossScale);
        const facing = p.facing || 1;

        // Pure GPU transform updates — ZERO Graphics.clear()!
        node.bossAuraGfx.visible = !!p.isBoss;
        if (p.isBoss) {
          const s = 1 + Math.sin(t * 8) * 0.08;
          node.bossAuraGfx.scale.set(s, s);
          node.bossAuraGfx.alpha = 0.72 + Math.sin(t * 8) * 0.24;
        }

        const isBossRage = !!(p.bossPhase === 2 || p.bossRage);
        node.bossRageGfx.visible = isBossRage;
        if (isBossRage) {
          const rs = 1.0 + Math.sin(t * 18) * 0.11;
          node.bossRageGfx.scale.set(rs, rs);
          node.bossRageGfx.rotation = t * 3.8;
          node.bossRageGfx.alpha = 0.78 + Math.sin(t * 22) * 0.22;
        }

        node.teamRingGfx.visible = (state.mode === 'tdm' && !!p.team) || !!p.isAlly;

        const fx = p.fx;
        const hasJet = !!(fx && fx.jet);
        node.jetPackGfx.visible = hasJet;
        node.jetBarCt.visible = hasJet;
        node.jetFlameGfx.visible = !!(hasJet && fx.jetting);
        if (hasJet) {
          node.jetPackGfx.scale.x = facing;
          node.jetFuelFill.width = 32 * Math.min(1, (fx.jetFuel || 0) / 6);
          if (fx.jetting) {
            node.jetFlameGfx.scale.set(facing, 0.8 + Math.random() * 0.35);
          }
        }

        node.speedGfx.visible = !!(fx && fx.speed);
        if (node.speedGfx.visible) node.speedGfx.scale.x = facing;

        node.lowgravGfx.visible = !!(fx && fx.lowgrav);
        if (node.lowgravGfx.visible) {
          const ls = 1 + Math.sin(t * 9) * 0.2;
          node.lowgravGfx.scale.set(ls, ls);
        }

        node.slowGfx.visible = !!p.slow;
        node.burnGfx.visible = !!p.burn;
        if (p.burn) {
          const bs = 1 + Math.sin(t * 25) * 0.1;
          node.burnGfx.scale.set(bs, bs);
        }

        const isOverheat = (p.damage || 0) >= 240;
        node.overheatGfx.visible = isOverheat;
        if (isOverheat) {
          const os = 1 + Math.sin(t * 16) * 0.1;
          node.overheatGfx.scale.set(os, os);
          node.overheatGfx.alpha = 0.55 + Math.sin(t * 16) * 0.25;
        }

        node.invulnGfx.visible = !!p.invuln;

        // Feet stride & head facing flip
        const stride = p.onGround && Math.abs(p.vx || 0) > 25 ? Math.sin(t * 20) * 6 : 0;
        node.footL.x = -7 + stride;
        node.footR.x = 7 - stride;
        node.headGfx.scale.x = facing;

        node.bombHipGfx.visible = !!((p.bombsLeft || 0) > 0 && state.bombsOnly);
        if (node.bombHipGfx.visible) node.bombHipGfx.scale.x = facing;

        // Weapon sprite (on-demand + preloaded 100-weapon support + special weapon visuals)
        const wId = p.activeWeapon;
        const w = weapons[wId];
        const wTex = this._ensureWeaponTexture(wId);
        const isChainsaw = wId === 'sp_magma_chainsaw';
        const isFiring = (p.recoilAnim > 0) || (p.meleeAnim > 0);
        if (wTex && w && !state.bombsOnly) {
          node.weaponSp.visible = true;
          if (node.weaponSp.texture !== wTex) node.weaponSp.texture = wTex;
          const sc = w.scale || 0.2;
          if (w.category === 'melee') {
            const swingProg = p.meleeAnim > 0 ? 1 - p.meleeAnim / 0.22 : 0;
            const rot = p.meleeAnim > 0 ? -1.1 + swingProg * 2.5 : -0.35;
            const vibX = isChainsaw && isFiring ? Math.sin(t * 95) * 2.2 : 0;
            const vibY = isChainsaw && isFiring ? Math.cos(t * 115) * 1.8 : 0;
            node.weaponSp.anchor.set(0.08, 0.5);
            node.weaponSp.position.set(14 * facing + vibX, vibY);
            node.weaponSp.scale.set(sc * facing, sc);
            node.weaponSp.rotation = rot * facing;
          } else {
            const kick = p.recoilAnim > 0 ? -6 * (p.recoilAnim / 0.14) : 0;
            const vibX = isChainsaw && isFiring ? Math.sin(t * 95) * 2.2 : 0;
            const vibY = isChainsaw && isFiring ? Math.cos(t * 115) * 1.8 : 0;
            node.weaponSp.anchor.set(0.25, 0.5);
            node.weaponSp.position.set((12 + kick) * facing + vibX, vibY);
            node.weaponSp.scale.set(sc * facing, sc);
            node.weaponSp.rotation = p.recoilAnim > 0 ? -0.14 * (p.recoilAnim / 0.14) * facing : 0;
          }
        } else {
          node.weaponSp.visible = false;
        }

        // Special weapon overlays: Riot Shield, Magma Chainsaw teeth glow, Dual Graffiti Uzi flash
        node.riotShieldGfx.visible = (wId === 'sp_toxic_shield' && !state.bombsOnly);
        if (node.riotShieldGfx.visible) {
          node.riotShieldGfx.scale.x = facing;
          node.riotShieldGfx.alpha = 0.85 + Math.sin(t * 10) * 0.15;
        }
        node.chainsawGlowGfx.visible = (isChainsaw && isFiring && !state.bombsOnly);
        if (node.chainsawGlowGfx.visible) {
          node.chainsawGlowGfx.scale.x = facing;
          node.chainsawGlowGfx.position.set(Math.sin(t * 95) * 2, Math.cos(t * 115) * 1.6);
          node.chainsawGlowGfx.alpha = 0.7 + Math.sin(t * 60) * 0.3;
        }
        node.dualFlashGfx.visible = (wId === 'sp_dual_graffiti_uzi' && p.recoilAnim > 0.04 && !state.bombsOnly);
        if (node.dualFlashGfx.visible) {
          node.dualFlashGfx.scale.x = facing;
          node.dualFlashGfx.alpha = Math.min(1, p.recoilAnim / 0.1);
        }

        // Looping GPU Shield Flipbook
        if (fx && fx.shield && window.PixiVFX) {
          const sh = window.PixiVFX.getFlipbookFrame('shield_bubble', t, { fps: 22 });
          if (sh && sh.texture) {
            node.shieldSp.visible = true;
            if (node.shieldSp.texture !== sh.texture) node.shieldSp.texture = sh.texture;
            const pulse = Math.sin(t * 7) * 3;
            const targetW = 114 + pulse;
            const aspect = sh.def.aspect || 1.78;
            node.shieldSp.position.set(0, 2);
            node.shieldSp.scale.set(targetW / Math.max(1, sh.def.cellW), (targetW / aspect) / Math.max(1, sh.def.cellH));
            node.shieldSp.alpha = 0.88;
          } else {
            node.shieldSp.visible = false;
          }
          node.shieldArcGfx.visible = true;
          node.shieldArcGfx.rotation = t * 2.5;
        } else {
          node.shieldSp.visible = false;
          node.shieldArcGfx.visible = false;
        }

        // Overhead Diegetic Badges (hidden in Title Screen Attract-Mode!)
        node.badgeCt.visible = !isAttract;
        if (!isAttract) {
          const topOffset = p.isBoss ? -56 : -36;
          node.badgeCt.position.set(0, topOffset);

          const dmgVal = Math.round(p.damage || 0);
          if (node.lastDmg !== dmgVal) {
            node.lastDmg = dmgVal;
            node.dmgTxt.text = `${dmgVal}%`;
            node.dmgTxt.style.fill = getDamageColorCSS(dmgVal);
          }
          node.dmgTxt.position.set(0, 0);

          const rawName = p.name || p.id;
          const dispName = p.isAlly ? `ALLY ${rawName}` : rawName;
          if (node.lastName !== dispName) {
            node.lastName = dispName;
            node.nameTxt.text = dispName;
          }
          const wantNameFill = p.isAlly ? '#00f5d4' : '#ffffff';
          if (node.nameTxt.style.fill !== wantNameFill) {
            node.nameTxt.style.fill = wantNameFill;
          }
          node.nameTxt.position.set(0, -16);
          node.badgeCt.alpha = alpha < 0.4 ? 0.4 : 1;

          let ammoStr = '';
          if (state.bombsOnly) ammoStr = 'BOMB';
          else if (p.activeSlot !== 'melee') ammoStr = p.primaryWeapon ? `${p.primaryAmmo}` : 'INF';

          if (ammoStr) {
            node.pillGfx.visible = true;
            node.ammoTxt.visible = true;
            if (node.lastAmmoStr !== ammoStr) {
              node.lastAmmoStr = ammoStr;
              node.ammoTxt.text = ammoStr;
              const pw = Math.max(28, ammoStr.length * 8 + 14);
              node.pillGfx.clear();
              node.pillGfx.roundRect(-pw * 0.5, -39, pw, 16, 8)
                .fill({ color: 0xffffff, alpha: 0.94 })
                .stroke({ width: 2, color: 0x111827 });
            }
            node.ammoTxt.position.set(0, -31);
          } else {
            node.pillGfx.visible = false;
            node.ammoTxt.visible = false;
          }
        }
      }

      for (const [id, node] of this.fighterNodes.entries()) {
        if (!activeIds.has(id)) {
          if (node.ct.parent) node.ct.parent.removeChild(node.ct);
          node.ct.destroy({ children: true });
          this.fighterNodes.delete(id);
        }
      }
    }

    // === PROJECTILES, BOMBS & BEAMS (ALL 22 WEAPONS, dt-NORMALIZED TRAILS!) ===
    _acquireProjSprite(tex, additive) {
      let sp;
      if (this.projActiveCount < this.projSpritePool.length) {
        sp = this.projSpritePool[this.projActiveCount];
      } else {
        sp = new PIXI.Sprite(tex);
        this.projSpriteContainer.addChild(sp);
        this.projSpritePool.push(sp);
      }
      this.projActiveCount++;
      sp.visible = true;
      sp.texture = tex;
      sp.blendMode = additive ? 'add' : 'normal';
      sp.tint = 0xffffff;
      sp.alpha = 1;
      sp.rotation = 0;
      sp.anchor.set(0.5, 0.5);
      return sp;
    }

    _renderProjectilesAndBeams(state, nowMs, tSec, dt) {
      const bombs = state.bombs || [];
      const beams = state.beams || [];
      const bullets = state.bullets || [];

      // Update Zero-GC GPU Tapered Bullet Ribbon Trail history
      this._trailFrameId++;
      const frameId = this._trailFrameId;
      const trailById = this._bulletTrailById;
      const activeTrails = this._activeBulletTrails;
      const trailPool = this._bulletTrailPool;
      const turbo = this.quality === 'turbo';

      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        if (b.id == null) continue;
        let slot = trailById[b.id];
        const spd = Math.hypot(b.vx || 0, b.vy || 0);
        const maxSamples = (b.vfx === 'rail' || spd > 1100) ? 10 : (turbo ? 5 : 8);

        if (!slot && trailPool.length > 0) {
          slot = trailPool.pop();
          slot.id = b.id;
          slot.len = 1;
          slot.xs[0] = b.x;
          slot.ys[0] = b.y;
          trailById[b.id] = slot;
          activeTrails.push(slot);
        }

        if (slot) {
          slot.seenFrame = frameId;
          slot.linger = slot.maxLinger;
          slot.vfx = b.vfx || '';
          slot.theme = b.theme || '';
          slot.color = toHexNum(b.color, 0xffd166);
          slot.glow = toHexNum(b.glow || b.color, 0xffd166);
          slot.size = b.size || 4;
          slot.speed = spd;

          const dx = b.x - slot.xs[0];
          const dy = b.y - slot.ys[0];
          const distSq = dx * dx + dy * dy;
          if (distSq > 78400) {
            slot.len = 1;
            slot.xs[0] = b.x;
            slot.ys[0] = b.y;
          } else if (distSq >= 9) {
            const nextLen = slot.len < maxSamples ? slot.len + 1 : maxSamples;
            for (let k = nextLen - 1; k >= 1; k--) {
              slot.xs[k] = slot.xs[k - 1];
              slot.ys[k] = slot.ys[k - 1];
            }
            slot.xs[0] = b.x;
            slot.ys[0] = b.y;
            slot.len = nextLen;
          } else {
            slot.xs[0] = b.x;
            slot.ys[0] = b.y;
          }
        }
      }

      for (let i = activeTrails.length - 1; i >= 0; i--) {
        const slot = activeTrails[i];
        if (slot.seenFrame !== frameId) {
          slot.linger -= dt;
          if (slot.linger <= 0) {
            delete trailById[slot.id];
            slot.id = null;
            slot.len = 0;
            const last = activeTrails.length - 1;
            if (i !== last) activeTrails[i] = activeTrails[last];
            activeTrails.pop();
            trailPool.push(slot);
          }
        }
      }

      const hasAny = bombs.length > 0 || beams.length > 0 || bullets.length > 0 || activeTrails.length > 0;

      if (hasAny || this._projHadDraw) {
        this.projGfx.clear();
        this.projAddGfx.clear();
        this._projHadDraw = hasAny;
      }
      this.projActiveCount = 0;

      if (hasAny) {
        const g = this.projGfx;
        const ga = this.projAddGfx;
        const vfx = window.PixiVFX;

        // 0. Continuous Tapered Bullet Ribbon Trails (drawn BEFORE bullet heads!)
        for (let ti = 0; ti < activeTrails.length; ti++) {
          const slot = activeTrails[ti];
          if (slot.len < 2) continue;
          const lingerFade = Math.max(0, Math.min(1, slot.linger / slot.maxLinger));
          const totalSegs = slot.len - 1;
          const sv = slot.vfx;
          const isHeavy = sv === 'rocket' || sv === 'mega_rocket' || sv === 'grenade' || sv === 'cannon';
          const isRail = sv === 'rail' || slot.speed > 1120;
          const isLightning = sv === 'lightning';

          let outerCol = slot.glow;
          let coreCol = 0xffffff;
          let baseW = Math.max(3, slot.size * 1.45);
          if (isRail) {
            outerCol = 0x90e0ef; coreCol = 0xffffff; baseW = Math.max(5.5, slot.size * 1.6);
          } else if (sv === 'fire' || sv === 'magma') {
            outerCol = 0xff4500; coreCol = 0xfff3b0; baseW = Math.max(5.5, slot.size * 1.7);
          } else if (sv === 'ice' || sv === 'glacier' || sv === 'water') {
            outerCol = 0x38bdf8; coreCol = 0xe0f7ff; baseW = Math.max(4.5, slot.size * 1.5);
          } else if (sv === 'ray' || sv === 'ray_big' || sv === 'plasma' || sv === 'lightning' || sv === 'sonic') {
            outerCol = sv === 'sonic' ? 0xff00ff : (isLightning ? 0xffee32 : 0x00f5d4);
            coreCol = 0xffffff; baseW = Math.max(4.8, slot.size * 1.6);
          } else if (sv === 'acid') {
            outerCol = 0x38b000; coreCol = 0xccff33; baseW = Math.max(4.5, slot.size * 1.5);
          } else if (sv === 'void' || sv === 'void_orb') {
            outerCol = 0x7b2cbf; coreCol = 0xe0aaff; baseW = Math.max(5.5, slot.size * 1.65);
          } else if (isHeavy) {
            outerCol = 0xff6b00; coreCol = 0xffe66d; baseW = Math.max(6.5, slot.size * 1.75);
          } else if (sv === 'boomerang_axe' || sv === 'knife_throw' || sv === 'axe_spin') {
            outerCol = sv === 'boomerang_axe' ? 0xff6b35 : slot.glow;
            coreCol = 0xfff3b0; baseW = Math.max(5.5, slot.size * 1.6);
          }

          for (let s = totalSegs - 1; s >= 0; s--) {
            let x1 = slot.xs[s + 1], y1 = slot.ys[s + 1];
            let x2 = slot.xs[s], y2 = slot.ys[s];
            const frac = (totalSegs - s) / totalSegs;
            const alpha = frac * lingerFade;
            if (alpha <= 0.02) continue;

            if (isLightning && s > 0) {
              const jx = Math.sin(s * 7.3 + nowMs * 0.04) * 4.2;
              const jy = Math.cos(s * 5.7 + nowMs * 0.035) * 4.2;
              x1 += jx; y1 += jy;
            }

            if (isHeavy) {
              g.moveTo(x1, y1).lineTo(x2, y2)
                .stroke({ width: baseW * (0.45 + frac * 1.15), color: 0x3b3532, alpha: alpha * 0.42, cap: 'round' });
            }
            ga.moveTo(x1, y1).lineTo(x2, y2)
              .stroke({ width: baseW * (0.35 + frac * 0.95), color: outerCol, alpha: alpha * 0.48, cap: 'round' });
            ga.moveTo(x1, y1).lineTo(x2, y2)
              .stroke({ width: Math.max(1.2, baseW * 0.42 * frac), color: coreCol, alpha: alpha * 0.88, cap: 'round' });
          }
        }

        // 1. Bombs (1.2s accelerating blinking fuse + tightening danger ring)
        for (const bm of bombs) {
          const fuse = bm.fuse != null ? bm.fuse : (bm.timer != null ? bm.timer : 1.2);
          const maxFuse = Math.max(0.1, bm.maxFuse || 1.2);
          const frac = Math.max(0, Math.min(1, fuse / maxFuse));
          const urgency = 1 - frac;
          const freq = 3.5 + urgency * 18;
          const blinkOn = Math.sin(tSec * freq * Math.PI * 2) > 0;

          const ringR = 14 + frac * 34;
          ga.circle(bm.x, bm.y, ringR).stroke({
            width: 2 + urgency * 2.5,
            color: blinkOn ? 0xff2a4b : 0xffbe0b,
            alpha: 0.28 + urgency * 0.55
          });

          if (blinkOn) {
            ga.circle(bm.x, bm.y, 16 + urgency * 10).fill({
              color: frac < 0.35 ? 0xffffff : 0xff2a4b,
              alpha: 0.25 + urgency * 0.42
            });
          }

          const bodyFill = blinkOn ? (frac < 0.3 ? 0xffffff : 0xff2a4b) : 0x222222;
          const borderCol = blinkOn ? 0xffee32 : 0xffffff;
          g.circle(bm.x, bm.y, 9).fill(bodyFill).stroke({ width: 2.2, color: borderCol });
          g.rect(bm.x + 2, bm.y - 11, 5, 4).fill(0x9ca3af);
          const sparkR = 3 + Math.sin(nowMs * 0.05) * 1.4;
          ga.circle(bm.x + 6, bm.y - 11, sparkR + 2.5).fill({ color: 0xff6b00, alpha: 0.6 });
          ga.circle(bm.x + 6, bm.y - 11, sparkR).fill(0xfff3b0);
        }

        // 2. Beams
        for (const beam of beams) {
          const pulse = 1 + Math.sin(nowMs * 0.05) * 0.16;
          const glowCol = toHexNum(beam.glow, 0x00f5d4);
          const coreCol = toHexNum(beam.color, 0x00bbf9);
          const a = Math.max(0, beam.alpha || 0);
          ga.moveTo(beam.x1, beam.y1).lineTo(beam.x2, beam.y2)
            .stroke({ width: beam.width * 2.1 * pulse, color: glowCol, alpha: a * 0.34, cap: 'round' });
          ga.moveTo(beam.x1, beam.y1).lineTo(beam.x2, beam.y2)
            .stroke({ width: beam.width * pulse, color: coreCol, alpha: a, cap: 'round' });
          ga.moveTo(beam.x1, beam.y1).lineTo(beam.x2, beam.y2)
            .stroke({ width: beam.width * 0.45, color: 0xffffff, alpha: a, cap: 'round' });

          const dx = beam.x2 - beam.x1, dy = beam.y2 - beam.y1;
          const len = Math.hypot(dx, dy);
          if (len > 40) {
            const steps = Math.min(8, Math.floor(len / 140));
            const offset = ((nowMs * 0.45) % 140) / len;
            for (let s = 0; s < steps; s++) {
              const frac = (s / steps + offset) % 1;
              ga.ellipse(beam.x1 + dx * frac, beam.y1 + dy * frac, beam.width * 0.35, beam.width * 0.95)
                .stroke({ width: 3, color: glowCol, alpha: a * 0.72 });
            }
          }
        }

        // 3. Bullets
        const placeAnimeProj = (b, name, len, thick, ang) => {
          const tex = vfx && vfx.getSpriteTexture(name);
          if (!tex) return false;
          const sp = this._acquireProjSprite(tex, true);
          sp.anchor.set(0.72, 0.5);
          sp.position.set(b.x, b.y);
          sp.rotation = ang;
          sp.scale.set(len / Math.max(1, tex.width), thick / Math.max(1, tex.height));
          return true;
        };

        for (const b of bullets) {
          const ang = Math.atan2(b.vy, b.vx);
          const cos = Math.cos(ang), sin = Math.sin(ang);
          const col = toHexNum(b.color, 0xffd166);
          const glow = toHexNum(b.glow || b.color, 0xffd166);

          if (b.vfx === 'magma' && b.explosive) {
            const flick = 1 + Math.sin(nowMs * 0.04) * 0.14;
            const tx = (lx, ly) => b.x + lx * cos - ly * sin;
            const ty = (lx, ly) => b.y + lx * sin + ly * cos;
            ga.poly([tx(16, 0), ty(16, 0), tx(-40 * flick, -17), ty(-40 * flick, -17), tx(-28 * flick, 0), ty(-28 * flick, 0), tx(-40 * flick, 17), ty(-40 * flick, 17)], true)
              .fill({ color: 0xff5400, alpha: 0.48 });
            ga.poly([tx(14, 0), ty(14, 0), tx(-25 * flick, -10), ty(-25 * flick, -10), tx(-19, 0), ty(-19, 0), tx(-25 * flick, 10), ty(-25 * flick, 10)], true)
              .fill({ color: 0xffd246, alpha: 0.75 });
            g.circle(b.x, b.y, 13).fill(0x3d1308).stroke({ width: 3, color: 0xff6b00 });
            g.circle(b.x, b.y, 6).fill(0xfff3b0);
          } else if (b.vfx === 'fire' || b.vfx === 'magma') {
            const sz = b.size >= 9 ? 105 : 74;
            if (!placeAnimeProj(b, 'proj_fire', sz, sz * 0.44, ang)) g.circle(b.x, b.y, b.size).fill(col);
          } else if (b.vfx === 'water') {
            const tx = (lx, ly) => b.x + lx * cos - ly * sin;
            const ty = (lx, ly) => b.y + lx * sin + ly * cos;
            ga.circle(b.x - cos * 8, b.y - sin * 8, 13).fill({ color: 0x00b4d8, alpha: 0.35 });
            g.poly([tx(14, 0), ty(14, 0), tx(2, -7), ty(2, -7), tx(-22, 0), ty(-22, 0), tx(2, 7), ty(2, 7)], true)
              .fill(0x00b4d8).stroke({ width: 2, color: 0xcaf0f8 });
            g.circle(tx(4, 0), ty(4, 0), 3.5).fill(0xffffff);
          } else if (b.vfx === 'ice' || b.vfx === 'glacier') {
            const sz = b.vfx === 'glacier' ? (b.size >= 10 ? 124 : 92) : (b.size >= 10 ? 110 : 76);
            if (!placeAnimeProj(b, 'proj_ice', sz, sz * 0.34, ang)) g.circle(b.x, b.y, b.size).fill(col);
          } else if (b.vfx === 'acid') {
            if (b.size >= 8) {
              const pulse = 1 + Math.sin(nowMs * 0.025) * 0.14;
              ga.circle(b.x, b.y, 18 * pulse).fill({ color: 0x80ed99, alpha: 0.34 });
              g.circle(b.x, b.y, 11 * pulse).fill(0x38b000).stroke({ width: 2.4, color: 0xccff33 });
              for (let k = 0; k < 3; k++) {
                const oa = nowMs * 0.012 + k * ((Math.PI * 2) / 3);
                g.circle(b.x + Math.cos(oa) * 14, b.y + Math.sin(oa) * 14, 3.8).fill(0x9ef01a);
              }
            } else if (!placeAnimeProj(b, 'proj_acid', 74, 30, ang)) {
              g.circle(b.x, b.y, b.size).fill(0x38b000);
            }
          } else if (b.vfx === 'void_orb') {
            const vp = vfx && vfx.getFlipbookFrame('void_portal', tSec, { fps: 36 });
            if (vp && vp.texture) {
              const sp = this._acquireProjSprite(vp.texture, false);
              const sz = 112 + Math.sin(nowMs * 0.016) * 10;
              sp.position.set(b.x, b.y);
              sp.rotation = nowMs * 0.005;
              const asp = vp.def.aspect || 0.8;
              sp.scale.set((sz * asp) / Math.max(1, vp.def.cellW), sz / Math.max(1, vp.def.cellH));
            }
            drawArcPath(ga, b.x, b.y, 26, nowMs * 0.012, nowMs * 0.012 + 2.1).stroke({ width: 3, color: 0xe0aaff });
            drawArcPath(ga, b.x, b.y, 34, -nowMs * 0.009, -nowMs * 0.009 + 2.4).stroke({ width: 2.5, color: 0x9d4edd });
          } else if (b.vfx === 'void') {
            if (!placeAnimeProj(b, 'proj_void', 80, 34, ang)) g.circle(b.x, b.y, b.size).fill(0xc77dff);
          } else if (b.vfx === 'lightning') {
            if (!placeAnimeProj(b, 'proj_lightning', 88, 34, ang)) {
              ga.moveTo(b.x - 16, b.y).lineTo(b.x + 16, b.y).stroke({ width: 4, color: 0xffee32 });
            }
          } else if (b.vfx === 'plasma' || b.vfx === 'ray_big') {
            const isBig = b.vfx === 'ray_big';
            const r = isBig ? 22 : 14;
            const pulse = 1 + Math.sin(nowMs * 0.03) * 0.12;
            ga.circle(b.x, b.y, r * 1.9 * pulse).fill({ color: isBig ? 0x00f5d4 : 0x00bbf9, alpha: 0.28 });
            drawArcPath(ga, b.x, b.y, r * 1.25 * pulse, nowMs * 0.014, nowMs * 0.014 + 2.4).stroke({ width: isBig ? 4 : 3, color: 0x00f5d4 });
            drawArcPath(ga, b.x, b.y, r * 1.55, -nowMs * 0.018, -nowMs * 0.018 + 2.0).stroke({ width: 2.6, color: 0x9bf6ff });
            ga.circle(b.x, b.y, r * 0.85).fill(0x00bbf9);
            ga.circle(b.x, b.y, r * 0.48).fill(0xffffff);
          } else if (b.vfx === 'ray') {
            if (!placeAnimeProj(b, 'proj_laser', 78, 28, ang)) {
              ga.circle(b.x, b.y, b.size).stroke({ width: 3, color: 0x00f5d4 });
            }
          } else if (b.vfx === 'rail') {
            const tx = (lx, ly) => b.x + lx * cos - ly * sin;
            const ty = (lx, ly) => b.y + lx * sin + ly * cos;
            ga.moveTo(tx(-64, 0), ty(-64, 0)).lineTo(tx(14, 0), ty(14, 0)).stroke({ width: 13, color: 0x90e0ef, alpha: 0.42, cap: 'round' });
            ga.moveTo(tx(-54, 0), ty(-54, 0)).lineTo(tx(18, 0), ty(18, 0)).stroke({ width: 5, color: 0xe0fbfc, alpha: 0.95, cap: 'round' });
            ga.moveTo(tx(-36, 0), ty(-36, 0)).lineTo(tx(20, 0), ty(20, 0)).stroke({ width: 2.2, color: 0xffffff, cap: 'round' });
            ga.moveTo(tx(4, -9), ty(4, -9)).lineTo(tx(18, 0), ty(18, 0)).lineTo(tx(4, 9), ty(4, 9)).stroke({ width: 2.2, color: 0xe0fbfc, alpha: 0.85 });
          } else if (b.vfx === 'grenade') {
            const rot = nowMs * 0.016 * (Math.sign(b.vx) || 1);
            const rc = Math.cos(rot), rs = Math.sin(rot);
            const gx = (lx, ly) => b.x + lx * rc - ly * rs;
            const gy = (lx, ly) => b.y + lx * rs + ly * rc;
            g.poly([gx(-10, -7), gy(-10, -7), gx(10, -7), gy(10, -7), gx(10, 7), gy(10, 7), gx(-10, 7), gy(-10, 7)], true)
              .fill(0xffb703).stroke({ width: 2.2, color: 0x1b1b1b });
            const ledOn = Math.floor(nowMs / 90) % 2 === 0;
            g.circle(b.x, b.y, 3.5).fill(ledOn ? 0xff2a4b : 0x1b1b1b);
          } else if (b.vfx === 'rocket' || b.vfx === 'mega_rocket') {
            const isMega = b.vfx === 'mega_rocket';
            const sc = isMega ? 1.55 : 1.05;
            const flick = 1 + Math.sin(nowMs * 0.06) * 0.25;
            const tx = (lx, ly) => b.x + (lx * cos - ly * sin) * sc;
            const ty = (lx, ly) => b.y + (lx * sin + ly * cos) * sc;
            ga.poly([tx(-11, -7), ty(-11, -7), tx(-34 * flick, 0), ty(-34 * flick, 0), tx(-11, 7), ty(-11, 7)], true)
              .fill({ color: 0xff595e, alpha: 0.58 });
            ga.poly([tx(-11, -4.5), ty(-11, -4.5), tx(-24 * flick, 0), ty(-24 * flick, 0), tx(-11, 4.5), ty(-11, 4.5)], true)
              .fill(0xffca3a);
            g.poly([tx(-12, -5.5), ty(-12, -5.5), tx(8, -5.5), ty(8, -5.5), tx(18, 0), ty(18, 0), tx(8, 5.5), ty(8, 5.5), tx(-12, 5.5), ty(-12, 5.5)], true)
              .fill(0xced4da).stroke({ width: 2, color: 0x111111 });
            g.poly([tx(8, -5.5), ty(8, -5.5), tx(18, 0), ty(18, 0), tx(8, 5.5), ty(8, 5.5)], true)
              .fill(isMega ? 0xff1e42 : 0xff595e);
          } else if (b.vfx === 'cannon') {
            ga.circle(b.x, b.y, b.size * 1.8).fill({ color: 0xff9f1c, alpha: 0.34 });
            g.circle(b.x, b.y, b.size).fill(0x2b2d42).stroke({ width: 2.6, color: 0xff9f1c });
            g.circle(b.x - 4, b.y - 4, b.size * 0.32).fill({ color: 0xffffff, alpha: 0.4 });
            g.circle(b.x - b.size * 0.7, b.y - b.size * 0.7, 4 + Math.sin(nowMs * 0.025) * 1.8).fill(0xffe66d);
          } else if (b.vfx === 'buckshot' || b.vfx === 'gatling' || b.vfx === 'scrap') {
            if (b.vfx === 'scrap' && b.size >= 6) {
              const rot = nowMs * 0.024 * (Math.sign(b.vx) || 1);
              const rc = Math.cos(rot), rs = Math.sin(rot);
              const sx = (lx, ly) => b.x + lx * rc - ly * rs;
              const sy = (lx, ly) => b.y + lx * rs + ly * rc;
              g.poly([sx(-9, -4), sy(-9, -4), sx(2, -8), sy(2, -8), sx(10, 1), sy(10, 1), sx(0, 8), sy(0, 8), sx(-8, 5), sy(-8, 5)], true)
                .fill(0xf4a261).stroke({ width: 1.8, color: 0x2b2d42 });
            } else {
              const tail = b.vfx === 'gatling' ? 38 : b.vfx === 'scrap' ? 30 : 24;
              ga.moveTo(b.x - cos * tail, b.y - sin * tail).lineTo(b.x + cos * 4, b.y + sin * 4)
                .stroke({ width: b.size * 2.4, color: glow, alpha: 0.36, cap: 'round' });
              ga.moveTo(b.x - cos * tail * 0.75, b.y - sin * tail * 0.75).lineTo(b.x + cos * 5, b.y + sin * 5)
                .stroke({ width: b.size * 1.15, color: col, alpha: 1, cap: 'round' });
              ga.moveTo(b.x - cos * tail * 0.25, b.y - sin * tail * 0.25).lineTo(b.x + cos * 6, b.y + sin * 6)
                .stroke({ width: Math.max(2, b.size * 0.5), color: 0xffffff, cap: 'round' });
            }
          } else if (b.vfx === 'boomerang_axe') {
            const tex = this._ensureWeaponTexture('sp_dragon_axe');
            const spin = (nowMs * 0.032) * (Math.sign(b.vx) || 1);
            drawArcPath(ga, b.x, b.y, 26, spin - 2.4, spin)
              .stroke({ width: 5.5, color: 0xff6b35, alpha: 0.72 });
            drawArcPath(ga, b.x, b.y, 19, spin - 1.6, spin)
              .stroke({ width: 3, color: 0xffd166, alpha: 0.85 });
            if (tex) {
              const sp = this._acquireProjSprite(tex, false);
              sp.position.set(b.x, b.y);
              sp.rotation = spin;
              sp.scale.set(0.24, 0.24);
            } else {
              g.circle(b.x, b.y, 12).fill(0xff6b35).stroke({ width: 2, color: 0x111111 });
            }
          } else if (b.vfx === 'harpoon') {
            const ownerId = b.ownerId != null ? b.ownerId : b.owner;
            const players = state.players;
            if (players && ownerId != null) {
              for (let pi = 0; pi < players.length; pi++) {
                const pl = players[pi];
                if (pl.id === ownerId && pl.alive) {
                  g.moveTo(pl.x, pl.y).lineTo(b.x, b.y)
                    .stroke({ width: 3.2, color: 0x495057, alpha: 0.92 });
                  g.moveTo(pl.x, pl.y).lineTo(b.x, b.y)
                    .stroke({ width: 1.4, color: 0xcd7f32, alpha: 0.85 });
                  break;
                }
              }
            }
            const tx = (lx, ly) => b.x + lx * cos - ly * sin;
            const ty = (lx, ly) => b.y + lx * sin + ly * cos;
            g.poly([tx(16, 0), ty(16, 0), tx(-6, -7), ty(-6, -7), tx(-2, 0), ty(-2, 0), tx(-6, 7), ty(-6, 7)], true)
              .fill(0xced4da).stroke({ width: 2, color: 0x111111 });
            ga.circle(tx(10, 0), ty(10, 0), 4).fill({ color: 0xffbe0b, alpha: 0.65 });
          } else if (b.vfx === 'sonic') {
            const pulse = 1 + Math.sin(nowMs * 0.04) * 0.16;
            const r1 = 16 * pulse;
            const r2 = 24 * pulse;
            const r3 = 31 * pulse;
            drawArcPath(ga, b.x, b.y, r1, ang - 0.95, ang + 0.95)
              .stroke({ width: 4.5, color: 0xff00ff, alpha: 0.9 });
            drawArcPath(ga, b.x, b.y, r2, ang - 0.85, ang + 0.85)
              .stroke({ width: 3.5, color: 0x00f5d4, alpha: 0.8 });
            drawArcPath(ga, b.x, b.y, r3, ang - 0.72, ang + 0.72)
              .stroke({ width: 2.2, color: 0xffffff, alpha: 0.55 });
          } else if (b.vfx === 'knife_throw' || b.vfx === 'axe_spin') {
            const spriteId = b.vfx === 'axe_spin' ? 'viking_axe' : 'tactical_knife';
            const tex = this._ensureWeaponTexture(spriteId);
            const spin = (nowMs * 0.024) * (Math.sign(b.vx) || 1);
            drawArcPath(ga, b.x, b.y, b.vfx === 'axe_spin' ? 28 : 16, spin - 2.2, spin)
              .stroke({ width: b.vfx === 'axe_spin' ? 6 : 3.5, color: glow, alpha: 0.65 });
            if (tex) {
              const sp = this._acquireProjSprite(tex, false);
              const sc = b.vfx === 'axe_spin' ? 0.22 : 0.16;
              sp.position.set(b.x, b.y);
              sp.rotation = spin;
              sp.scale.set(sc, sc);
            }
          } else {
            const tx = b.x - b.vx * 0.028, ty = b.y - b.vy * 0.028;
            ga.moveTo(b.x, b.y).lineTo(tx, ty).stroke({ width: b.size * 2.1, color: glow, alpha: 0.28, cap: 'round' });
            ga.moveTo(b.x, b.y).lineTo(tx, ty).stroke({ width: b.size, color: col, alpha: 1, cap: 'round' });
          }

          if (vfx) vfx.spawnTrail(b, dt);
        }
      }

      for (let i = this.projActiveCount; i < this.projSpritePool.length; i++) {
        this.projSpritePool[i].visible = false;
      }
    }

    // === COMPACT SMALL OFF-SCREEN PLAYER INDICATOR ("làm bé bé thôi") ===
    _renderOffscreenArrows(players, camX, camY, zoom) {
      const activeIds = this._arrowActiveIds;
      activeIds.clear();
      const pad = 16;

      let anyOff = false;
      for (const p of players) {
        if (!p.alive) continue;
        const sx = (p.x - camX) * zoom + this.viewW * 0.5;
        const sy = (p.y - camY) * zoom + this.viewH * 0.5;
        if (sx < -14 || sx > this.viewW + 14 || sy < -14 || sy > this.viewH + 14) {
          anyOff = true;
          break;
        }
      }

      if (anyOff || this._arrowsHadDraw) {
        this.arrowGfx.clear();
        this._arrowsHadDraw = anyOff;
      }

      if (anyOff) {
        const g = this.arrowGfx;
        for (const p of players) {
          if (!p.alive) continue;
          const sx = (p.x - camX) * zoom + this.viewW * 0.5;
          const sy = (p.y - camY) * zoom + this.viewH * 0.5;
          if (sx >= -14 && sx <= this.viewW + 14 && sy >= -14 && sy <= this.viewH + 14) continue;

          activeIds.add(p.id);
          const cx = Math.max(pad, Math.min(this.viewW - pad, sx));
          const cy = Math.max(pad, Math.min(this.viewH - pad, sy));
          const ang = Math.atan2(sy - cy, sx - cx);
          const dist = Math.round(Math.hypot(sx - cx, sy - cy) / Math.max(0.25, zoom));
          const col = toHexNum(p.color || '#ffd166', 0xffd166);

          const cos = Math.cos(ang), sin = Math.sin(ang);
          const px = (lx, ly) => cx + lx * cos - ly * sin;
          const py = (lx, ly) => cy + lx * sin + ly * cos;

          // Compact ~14px comic black-outlined colored arrow hugging the viewport edge
          g.poly([px(9, 0), py(9, 0), px(-5, -6.5), py(-5, -6.5), px(-2, 0), py(-2, 0), px(-5, 6.5), py(-5, 6.5)], true)
            .fill(col).stroke({ width: 2, color: 0x111111, join: 'round' });

          let entry = this.arrowNodes.get(p.id);
          if (!entry) {
            const txt = new PIXI.Text({
              text: '',
              style: {
                fontFamily: '"Segoe UI Black", Impact, sans-serif',
                fontSize: 11,
                fontWeight: '900',
                fill: '#111827',
                stroke: { color: '#ffffff', width: 3, join: 'round' },
                align: 'center'
              }
            });
            txt.anchor.set(0.5, 0.5);
            this.hudOverlayLayer.addChild(txt);
            entry = { txt, lastBucket: -1 };
            this.arrowNodes.set(p.id, entry);
          }
          entry.txt.visible = true;
          const bucket = Math.round(dist / 5);
          if (entry.lastBucket !== bucket) {
            entry.lastBucket = bucket;
            entry.txt.text = `${dist}`;
          }
          // Place compact distance label right next to the arrow, tucked inward so it never clips
          const tx = Math.max(22, Math.min(this.viewW - 22, cx - cos * 19));
          const ty = Math.max(14, Math.min(this.viewH - 14, cy - sin * 17));
          entry.txt.position.set(tx, ty);
        }
      }

      for (const [id, entry] of this.arrowNodes.entries()) {
        if (!activeIds.has(id)) entry.txt.visible = false;
      }
    }

    // === MAIN FRAME RENDER ===
    renderFrame(state, dt, opts = {}) {
      if (!this.initialized || !this.app || !state) return;
      const clampedDt = Math.min(0.05, Math.max(0, dt || 0.016));
      const nowMs = performance.now();
      const tSec = opts.timeSec != null ? opts.timeSec : (state.time || nowMs * 0.001);

      const eng = window.KnockbackEngine || {};
      const maps = eng.MAPS || {};
      const map = maps[state.mapId] || maps.sakura || { id: 'sakura', theme: 'sakura', w: WORLD_W, h: WORLD_H, platforms: [] };
      const mapW = state.mapW || map.w || WORLD_W;
      const mapH = state.mapH || map.h || WORLD_H;

      // 1. Clean camera transform (NO double-zoom spike! Strictly cover-clamped inside map bounds!)
      const coverZoom = Math.max(this.viewW / mapW, this.viewH / mapH);
      const minCover = coverZoom * 1.004;
      let camX = mapW * 0.5;
      let camY = mapH * 0.5;
      let zoom = minCover;

      if (opts.camera && typeof opts.camera.zoom === 'number') {
        camX = opts.camera.x ?? camX;
        camY = opts.camera.y ?? camY;
        zoom = Math.max(minCover, opts.camera.zoom);
      }

      const halfW = this.viewW / (2 * zoom);
      const halfH = this.viewH / (2 * zoom);
      camX = mapW > halfW * 2 ? Math.max(halfW, Math.min(mapW - halfW, camX)) : mapW * 0.5;
      camY = mapH > halfH * 2 ? Math.max(halfH, Math.min(mapH - halfH, camY)) : mapH * 0.5;

      let sx = 0, sy = 0;
      if (this.shake > 0.2) {
        sx = (Math.random() - 0.5) * this.shake;
        sy = (Math.random() - 0.5) * this.shake;
        this.shake *= Math.pow(0.04, clampedDt);
      } else {
        this.shake = 0;
      }

      this.world.position.set(this.viewW * 0.5 + sx, this.viewH * 0.5 + sy);
      this.world.scale.set(zoom, zoom);
      this.world.pivot.set(camX, camY);

      // 2. Map background sprite (only touches mapBgGfx on state change!)
      const mTex = this.mapTextures[map.id];
      if (!mTex && !this.mapLoading.has(map.id)) {
        const fallbackUrl = map.image || EXTRA_MAP_FILES[map.id];
        if (fallbackUrl) {
          this.mapLoading.add(map.id);
          this._loadTextureSafe(fallbackUrl).then((tex) => {
            if (tex) this.mapTextures[map.id] = tex;
          });
        }
      }
      const hasTex = !!(mTex && mTex.width > 0);
      const bgKey = hasTex ? 'tex' : `fb_${mapW}_${mapH}`;
      if (bgKey !== this._lastMapBgKey) {
        this._lastMapBgKey = bgKey;
        this.mapBgGfx.clear();
        if (!hasTex) this.mapBgGfx.rect(0, 0, mapW, mapH).fill(0x181426);
      }
      if (hasTex) {
        this.mapSprite.visible = true;
        if (this.mapSprite.texture !== mTex) this.mapSprite.texture = mTex;
        this.mapSprite.position.set(mapW * 0.5, mapH * 0.5);
        const flipX = state.mirrored ? -1 : 1;
        this.mapSprite.scale.set((mapW / mTex.width) * flipX, mapH / mTex.height);
      } else {
        this.mapSprite.visible = false;
      }

      if (this._lastMapId !== map.id) {
        this._lastMapId = map.id;
        this._clearBulletTrails();
      }

      // 3. GPU-batched sprite ambients + atmospheric parallax lighting
      this._drawAmbient(map, clampedDt, tSec, camX, camY, state);

      // 4. Static cached platforms with drop-shadows & map-tinted rim-lighting (ONLY redrawn when mapId or mirrored changes!)
      const platKey = `${map.id}_${state.mirrored ? 1 : 0}_${map.hidePlatformBoxes ? 1 : 0}`;
      if (platKey !== this._lastPlatformKey) {
        this._lastPlatformKey = platKey;
        this.platformGfx.clear();
        if (!map.hidePlatformBoxes && map.platforms) {
          const rimCol = MAP_RIM_COLORS[map.theme || map.id] || 0xffd166;
          for (const p of map.platforms) {
            const px = state.mirrored ? (mapW - p.x - p.w) : p.x;
            this.platformGfx.roundRect(px + 2, p.y + 6, p.w, p.h, 8)
              .fill({ color: 0x050812, alpha: 0.42 });
            this.platformGfx.roundRect(px, p.y, p.w, p.h, 8)
              .fill(0xe0e7ff).stroke({ width: 3, color: 0x1e3a5f });
            this.platformGfx.rect(px + 8, p.y + 2, Math.max(0, p.w - 16), 4).fill(rimCol);
          }
        }
      }

      // 5. Baked Crates & Power-ups
      this._syncCrates(state.crates || [], tSec);
      this._syncPowerups(state.powerups || [], tSec);

      // 6. Baked Fighters (reuse persistent localIdSet — zero Set allocation!)
      let localSet = null;
      if (opts.localPlayerIds instanceof Set) {
        localSet = opts.localPlayerIds;
      } else if (Array.isArray(opts.localPlayerIds)) {
        this._localIdSet.clear();
        for (let i = 0; i < opts.localPlayerIds.length; i++) this._localIdSet.add(opts.localPlayerIds[i]);
        localSet = this._localIdSet;
      }
      this._syncFighters(state.players || [], state, tSec, clampedDt, localSet, !!opts.isAttract);

      // 6b. Pooled GPU Platform-Bouncing Bullet Casings
      const platforms = state.platforms || (map && map.platforms) || [];
      this._updateCasings(clampedDt, platforms, mapW, !!state.mirrored);

      // 7. Projectiles, Bombs, Beams (passing dt to spawnTrail!)
      this._renderProjectilesAndBeams(state, nowMs, tSec, clampedDt);

      // 8. GPU Flipbook & Particle VFX update
      if (window.PixiVFX) window.PixiVFX.update(clampedDt);

      // 9. Stage 10 Boss Storm Weather & Telegraphs
      this._renderBossWeatherAndTelegraphs(state, clampedDt, tSec, mapW, mapH);

      // 9b. Soft Arena Vignette & Reactive Combat Flash Overlay
      if (this.vignetteSprite) {
        this.vignetteSprite.width = mapW;
        this.vignetteSprite.height = mapH;
      }
      if (this.arenaFlashSprite) {
        const af = window.PixiVFX && window.PixiVFX.arenaFlash;
        if (af && af.alpha > 0.005) {
          this.arenaFlashSprite.visible = true;
          this.arenaFlashSprite.tint = af.color || 0xffffff;
          this.arenaFlashSprite.alpha = af.alpha * (this.quality === 'turbo' ? 0.5 : 1);
          this.arenaFlashSprite.width = mapW;
          this.arenaFlashSprite.height = mapH;
        } else {
          this.arenaFlashSprite.visible = false;
        }
      }

      // 10. Off-Screen Directional Arrows
      if (!opts.isAttract) {
        this._renderOffscreenArrows(state.players || [], camX, camY, zoom);
      } else if (this._arrowsHadDraw) {
        this.arrowGfx.clear();
        this._arrowsHadDraw = false;
        for (const entry of this.arrowNodes.values()) entry.txt.visible = false;
      }

      // 11. Render frame on GPU!
      this.app.renderer.render(this.app.stage);
    }
  }

  window.PixiGameRenderer = new PixiGameRendererImpl();
})();
