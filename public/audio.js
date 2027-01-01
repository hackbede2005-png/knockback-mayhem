(function () {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  // Curated CC0 high-impact FPS firearms, Warfork arena combat SFX, Kenney impacts,
  // and studio-mastered 44.1kHz elemental/cinematic SFX (full-bandwidth, zero muddy lowpass).
  const SFX_FILES = [
    // Real CC0 firearms (mastered to 0ms attack, 44.1kHz 16-bit, punchy RMS)
    ['gun_pistol', 'wav'],
    ['gun_smg', 'wav'],
    ['gun_ar15', 'wav'],
    ['gun_ak47', 'wav'],
    ['gun_shotgun', 'wav'],
    ['gun_sniper', 'wav'],

    // Studio CC0 transients, impacts, sub-booms, thunder & fanfare
    ['zap_crisp', 'wav'],
    ['metal_whoosh', 'wav'],
    ['impact_heavy', 'wav'],
    ['boom_sub', 'wav'],
    ['bow_snap', 'wav'],
    ['thunder_crack', 'wav'],
    ['win_fanfare', 'wav'],

    // Arena FPS CC0 hitmarkers & KO confirm (Warfork CC0)
    ['wf_hit_light', 'wav'],
    ['wf_hit_crit', 'wav'],
    ['wf_ko', 'wav'],

    // Arena FPS CC0 weapons, explosions, blades, pickups & powerups (Warfork CC0)
    ['wf_shotgun', 'ogg'],
    ['wf_rail_snap', 'ogg'],
    ['wf_electro_fire', 'ogg'],
    ['wf_electro_hit', 'ogg'],
    ['wf_mg_shot', 'ogg'],
    ['wf_laser_fire', 'ogg'],
    ['wf_plasma_fire', 'ogg'],
    ['wf_plasma_blast', 'ogg'],
    ['wf_grenade_launch', 'ogg'],
    ['wf_exp_pop', 'ogg'],
    ['wf_rocket_fire', 'ogg'],
    ['wf_exp_heavy', 'ogg'],
    ['wf_blade_swing', 'ogg'],
    ['wf_blade_hit', 'ogg'],
    ['wf_swap', 'ogg'],
    ['wf_pickup', 'ogg'],
    ['wf_shield_up', 'ogg'],
    ['wf_heal', 'ogg'],
    ['wf_powerup', 'ogg'],
    ['wf_jump', 'ogg'],

    // Crisp CC0 elemental, metallic blade, crystal ice, shield, acid, water & void
    ['ice_shatter_crisp', 'ogg'],
    ['ice_crystal_hit', 'ogg'],
    ['fire_burst_crisp', 'ogg'],
    ['fire_roar', 'ogg'],
    ['sword_slash_sharp', 'ogg'],
    ['knife_slice', 'ogg'],
    ['axe_chop', 'ogg'],
    ['shield_clang', 'ogg'],
    ['shield_energy', 'ogg'],
    ['acid_splat', 'ogg'],
    ['water_burst', 'ogg'],
    ['void_whoosh', 'ogg'],
    ['cannon_boom', 'ogg'],
    ['punch_shot', 'ogg']
  ];

  // 3 equal-chance Menu & Stage 9 Boss music entries (33.3% each)
  const MUSIC_TRACKS = [
    {
      id: 'roll_drop',
      name: 'Roll the Battle (Drop 2:00)',
      url: '/assets/music/roll_the_battle.mp3',
      startTime: 120
    },
    {
      id: 'roll_chorus',
      name: 'Roll the Battle (Chorus 0:25)',
      url: '/assets/music/roll_the_battle.mp3',
      startTime: 25
    },
    {
      id: 'heavy_caliber',
      name: 'Heavy Caliber',
      url: '/assets/music/menu_edm.mp3',
      startTime: 0
    }
  ];

  // 9 Campaign OST tracks with exact base volume profiles
  // Gentle (0.24 base): early acts & story; Epic (0.46 base): Cyberpunk, Boss P1/P2, Ending (swells to 0.58)
  const CAMPAIGN_OST_CONFIG = {
    ost_story:     { url: '/assets/music/ost_story.mp3',     baseVol: 0.24, loop: true },
    ost_story_sad: { url: '/assets/music/ost_story_sad.mp3', baseVol: 0.24, loop: true },
    ost_act1:      { url: '/assets/music/ost_act1.mp3',      baseVol: 0.24, loop: true },
    ost_act2:      { url: '/assets/music/ost_act2.mp3',      baseVol: 0.24, loop: true },
    ost_act3:      { url: '/assets/music/ost_act3.mp3',      baseVol: 0.24, loop: true },
    ost_cyberpunk: { url: '/assets/music/ost_cyberpunk.mp3', baseVol: 0.46, loop: true },
    ost_boss_p1:   { url: '/assets/music/ost_boss_p1.mp3',   baseVol: 0.46, loop: true },
    ost_boss_p2:   { url: '/assets/music/ost_boss_p2.mp3',   baseVol: 0.46, loop: true },
    ost_ending:    { url: '/assets/music/ost_ending.mp3',    baseVol: 0.46, loop: true }
  };

  function readStorage(key, fallback) {
    try {
      const v = window.localStorage ? window.localStorage.getItem(key) : null;
      return v === null || v === undefined ? fallback : v;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, String(val));
    } catch {
      // ignore storage quota/privacy errors
    }
  }

  class GameAudio {
    constructor() {
      this.ctx = null;
      this.dcFilter = null;
      this.compressor = null;
      this.sfxGain = null;
      this.buffers = {};
      this.expectedCount = SFX_FILES.length;
      this.whiteNoiseBuffer = null;
      this.smoothNoiseBuffer = null;
      this.loaded = false;
      this.readyPromise = null;
      this.lastPlayed = {};

      // SFX state (persisted in localStorage)
      const savedSfxVol = parseFloat(readStorage('km_sfx_vol', '0.85'));
      this.sfxVol = Number.isFinite(savedSfxVol) ? Math.max(0, Math.min(1, savedSfxVol)) : 0.85;
      this.sfxEnabled = readStorage('km_sfx_enabled', '1') !== '0';
      this.muted = !this.sfxEnabled;
      this.attractSilent = false;

      // Menu & Boss Music Engine state (HTML5 <audio>, default 35% volume via km_music_vol_v2)
      const savedMusicVol = parseFloat(readStorage('km_music_vol_v2', '0.35'));
      this.musicVol = Number.isFinite(savedMusicVol) ? Math.max(0, Math.min(1, savedMusicVol)) : 0.35;
      this.musicEnabled = readStorage('km_music_enabled', '1') !== '0';
      this.musicContext = null; // 'title' | 'submenu' | 'battle' | 'boss'
      this.currentTrackIndex = -1;
      this.bgmAudio = null;
      this.bgmUrl = null;
      this.bgmFadeTimer = null;
      this.bgmTargetVol = 0;
      this.bgmPendingSeek = null;
      this.bgmNeedsUnlock = false;
      this._unlockBound = false;

      // Campaign OST & Story Voiceover Engine state
      this.campaignOstAudio = null;
      this.campaignOstKey = null;
      this.campaignOstFadeTimer = null;
      this.campaignOstTargetVol = 0;
      this.campaignOstSwelled = false;
      this.campaignOstNeedsUnlock = false;
      this.storyVoiceDucked = false;
      this.storyVoiceMuted = readStorage('km_story_voice_muted', '0') === '1';
      this.voiceBuffers = {};
      this.activeVoiceSource = null;
      this.activeVoiceToken = 0;
      this.cathedralConvolver = null;

      this._bindAutoplayUnlock();
    }

    _bindAutoplayUnlock() {
      if (this._unlockBound || typeof window === 'undefined' || !window.addEventListener) return;
      this._unlockBound = true;
      const unlock = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.bgmNeedsUnlock && this.musicEnabled && this.musicContext && this.musicContext !== 'battle' && !this.campaignOstKey) {
          this.bgmNeedsUnlock = false;
          this._playActiveBgm(true);
        }
        if (this.campaignOstNeedsUnlock && this.musicEnabled && this.campaignOstKey) {
          this.campaignOstNeedsUnlock = false;
          this._playActiveCampaignOst(true);
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }

    // 40ms default duplicate throttling prevents 3-bot simultaneous shot stacking/distortion
    canPlay(key, minMs = 40) {
      const now = performance.now();
      const prev = this.lastPlayed[key];
      if (prev !== undefined && now - prev < minMs) return false;
      this.lastPlayed[key] = now;
      return true;
    }

    init() {
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();

        // Master chain: sfxGain -> 28Hz DC highpass -> gentle safety limiter -> destination
        // Preserves full crisp high-end punch (NO muddy lowpass filter!).
        this.dcFilter = this.ctx.createBiquadFilter();
        this.dcFilter.type = 'highpass';
        this.dcFilter.frequency.setValueAtTime(28, this.ctx.currentTime);
        this.dcFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-4, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(10, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.connect(this.dcFilter);
        this.dcFilter.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.applyVolumes();
        this.buildNoiseBuffers();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.loaded) {
        this.loaded = true;
        this.readyPromise = this.preloadAll();
      }
    }

    buildNoiseBuffers() {
      const sr = this.ctx.sampleRate;

      // Crisp short white noise for clean 20-35ms ballistic/metallic transient snaps
      const snapLen = Math.floor(sr * 0.15);
      const wBuf = this.ctx.createBuffer(1, snapLen, sr);
      const wData = wBuf.getChannelData(0);
      for (let i = 0; i < snapLen; i++) {
        wData[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuffer = wBuf;

      // Smooth warm low-end noise for jetpack & cinematic sub-rumble (zero grainy static)
      const smoothLen = Math.floor(sr * 1.0);
      const sBuf = this.ctx.createBuffer(1, smoothLen, sr);
      const sData = sBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < smoothLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        sData[i] = Math.max(-0.95, Math.min(0.95, lastOut * 2.8));
      }
      this.smoothNoiseBuffer = sBuf;
    }

    async preloadAll() {
      await Promise.all(
        SFX_FILES.map(async ([name, ext]) => {
          try {
            const res = await fetch(`/assets/sfx/${name}.${ext}`);
            if (!res.ok) return;
            const arr = await res.arrayBuffer();
            this.buffers[name] = await this.ctx.decodeAudioData(arr);
          } catch {
            // Keep resilient if a browser blocks decode before user gesture
          }
        })
      );
    }

    applyVolumes() {
      if (!this.sfxGain || !this.ctx) return;
      const target = (this.muted || !this.sfxEnabled) ? 0 : this.sfxVol;
      this.sfxGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.01);
    }

    setSfxVolume(v) {
      this.sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
      writeStorage('km_sfx_vol', this.sfxVol.toFixed(3));
      this.applyVolumes();
    }

    getSfxVolume() {
      return this.sfxVol;
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = !!enabled;
      this.muted = !this.sfxEnabled;
      writeStorage('km_sfx_enabled', this.sfxEnabled ? '1' : '0');
      this.applyVolumes();
      return this.sfxEnabled;
    }

    isSfxEnabled() {
      return this.sfxEnabled && !this.muted;
    }

    toggleMute() {
      this.setSfxEnabled(!this.isSfxEnabled());
      return this.muted;
    }

    // Suppresses combat SFX during Title Screen live 2-AI attract battle while keeping Music + UI Clicks active
    setAttractSilent(flag) {
      this.attractSilent = !!flag;
    }

    // === MENU & STAGE 9 BOSS MUSIC ENGINE (HTML5 <audio>) ===
    _ensureBgmElement() {
      if (this.bgmAudio) return this.bgmAudio;
      if (typeof Audio === 'undefined') return null;
      const el = new Audio();
      el.loop = false;
      el.preload = 'auto';
      el.volume = 0;
      el.addEventListener('ended', () => {
        if (this.musicEnabled && this.musicContext && this.musicContext !== 'battle') {
          this._loadTrackIndex(this._rollRandomTrackIndex(), true);
        }
      });
      el.addEventListener('loadedmetadata', () => {
        if (this.bgmPendingSeek !== null) {
          const target = this.bgmPendingSeek;
          this.bgmPendingSeek = null;
          try {
            const maxT = Number.isFinite(el.duration) && el.duration > 2 ? el.duration - 1 : target;
            el.currentTime = Math.max(0, Math.min(target, maxT));
          } catch {
            // ignore seek error on partial stream
          }
        }
      });
      this.bgmAudio = el;
      return el;
    }

    _getTargetMusicVolume(ctx = this.musicContext) {
      if (!this.musicEnabled || !ctx || ctx === 'battle') return 0;
      if (ctx === 'submenu') {
        // Duck cleanly down to 25% at default 35% musicVol (scales proportionally with user slider)
        return Math.max(0, Math.min(1, Math.min(this.musicVol, this.musicVol * (0.25 / 0.35))));
      }
      // 'title' and 'boss' play at full musicVol (default 35%)
      return Math.max(0, Math.min(1, this.musicVol));
    }

    _fadeBgmTo(targetVol, durationMs = 280, pauseAtZero = false) {
      const el = this.bgmAudio;
      if (!el) return;
      if (this.bgmFadeTimer) {
        clearInterval(this.bgmFadeTimer);
        this.bgmFadeTimer = null;
      }
      const clampedTarget = Math.max(0, Math.min(1, targetVol));
      this.bgmTargetVol = clampedTarget;

      const startVol = Math.max(0, Math.min(1, el.volume));
      if (Math.abs(clampedTarget - startVol) < 0.005 || durationMs <= 0) {
        el.volume = clampedTarget;
        if (pauseAtZero && clampedTarget <= 0.001) {
          try { el.pause(); } catch {}
        }
        return;
      }

      const stepMs = 25;
      const steps = Math.max(1, Math.round(durationMs / stepMs));
      let step = 0;
      this.bgmFadeTimer = setInterval(() => {
        step++;
        const t = Math.min(1, step / steps);
        el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
        if (t >= 1) {
          clearInterval(this.bgmFadeTimer);
          this.bgmFadeTimer = null;
          el.volume = clampedTarget;
          if (pauseAtZero && clampedTarget <= 0.001) {
            try { el.pause(); } catch {}
          }
        }
      }, stepMs);
    }

    _loadTrackIndex(index, autoPlay = true) {
      const safeIdx = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
      this.currentTrackIndex = safeIdx;
      const track = MUSIC_TRACKS[safeIdx];
      const el = this._ensureBgmElement();
      if (!el) return track;

      const sameUrl = this.bgmUrl === track.url;
      if (!sameUrl) {
        this.bgmUrl = track.url;
        this.bgmPendingSeek = track.startTime;
        el.src = track.url;
        el.load();
      } else {
        // Same MP3 file (e.g., switching between Roll the Battle Drop 2:00 and Chorus 0:25)
        if (el.readyState >= 1) {
          this.bgmPendingSeek = null;
          try {
            const maxT = Number.isFinite(el.duration) && el.duration > 2 ? el.duration - 1 : track.startTime;
            el.currentTime = Math.max(0, Math.min(track.startTime, maxT));
          } catch {
            this.bgmPendingSeek = track.startTime;
          }
        } else {
          this.bgmPendingSeek = track.startTime;
        }
      }

      if (autoPlay) {
        this._playActiveBgm(true);
      }
      return track;
    }

    _playActiveBgm(fadeIn = true) {
      const el = this._ensureBgmElement();
      if (!el) return;
      const targetVol = this._getTargetMusicVolume();
      if (!this.musicEnabled || targetVol <= 0) {
        this._fadeBgmTo(0, 180, true);
        return;
      }

      if (fadeIn && el.paused) {
        el.volume = 0;
      }
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.bgmNeedsUnlock = false;
          this._fadeBgmTo(this._getTargetMusicVolume(), fadeIn ? 320 : 220, false);
        }).catch(() => {
          // Browser blocked autoplay until first user gesture; unlock listener will resume cleanly
          this.bgmNeedsUnlock = true;
        });
      } else {
        this._fadeBgmTo(targetVol, fadeIn ? 320 : 220, false);
      }
    }

    _rollRandomTrackIndex() {
      return Math.floor(Math.random() * MUSIC_TRACKS.length);
    }

    setMusicContext(ctx) {
      const next = ctx || 'title';
      const prev = this.musicContext;
      this.musicContext = next;

      if (next === 'battle') {
        this.bgmNeedsUnlock = false;
        this._fadeBgmTo(0, 200, true);
        return;
      }

      if (next === 'title') {
        // Keep the active menu track playing seamlessly whenever we aren't coming back from a match/boss
        const returningFromMatch = prev === 'battle' || prev === 'boss';
        if (!returningFromMatch && this.currentTrackIndex >= 0 && this.bgmAudio && this.bgmUrl) {
          if (this.musicEnabled) {
            if (this.bgmAudio.paused) this._playActiveBgm(false);
            else this._fadeBgmTo(this._getTargetMusicVolume('title'), 260, false);
          }
          return;
        }
        // Entering Title from initial boot, normal battle, or boss rolls 1/3 fresh
        const picked = this._rollRandomTrackIndex();
        this._loadTrackIndex(picked, this.musicEnabled);
        return;
      }

      if (next === 'submenu') {
        // NEVER reset or reload if a menu track is already loaded — only duck volume smoothly to 25%!
        if (this.currentTrackIndex < 0 || !this.bgmUrl) {
          const picked = this._rollRandomTrackIndex();
          this._loadTrackIndex(picked, this.musicEnabled);
          return;
        }
        if (this.musicEnabled) {
          if (this.bgmAudio && this.bgmAudio.paused) this._playActiveBgm(false);
          else this._fadeBgmTo(this._getTargetMusicVolume('submenu'), 260, false);
        }
        return;
      }

      if (next === 'boss') {
        // Stage 10 Boss rolls 1/3 fresh and plays at full musicVol (35% default)
        const picked = this._rollRandomTrackIndex();
        this._loadTrackIndex(picked, this.musicEnabled);
      }
    }

    setMusicVolume(v) {
      this.musicVol = Math.max(0, Math.min(1, Number(v) || 0));
      writeStorage('km_music_vol_v2', this.musicVol.toFixed(3));
      if (this.campaignOstAudio && this.musicEnabled && this.campaignOstKey) {
        this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), 120, false);
      } else if (this.bgmAudio && this.musicEnabled && this.musicContext && this.musicContext !== 'battle') {
        this._fadeBgmTo(this._getTargetMusicVolume(), 120, false);
      }
    }

    getMusicVolume() {
      return this.musicVol;
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = !!enabled;
      writeStorage('km_music_enabled', this.musicEnabled ? '1' : '0');
      if (!this.musicEnabled) {
        this.bgmNeedsUnlock = false;
        this.campaignOstNeedsUnlock = false;
        this._fadeBgmTo(0, 180, true);
        this._fadeCampaignOstTo(0, 180, true);
      } else if (this.campaignOstKey) {
        this._playActiveCampaignOst(true);
      } else if (this.musicContext && this.musicContext !== 'battle') {
        if (this.currentTrackIndex < 0) {
          this._loadTrackIndex(this._rollRandomTrackIndex(), true);
        } else {
          this._playActiveBgm(true);
        }
      }
      return this.musicEnabled;
    }

    isMusicEnabled() {
      return this.musicEnabled;
    }

    switchMenuTrack() {
      const nextIdx = this.currentTrackIndex < 0 ? 0 : (this.currentTrackIndex + 1) % MUSIC_TRACKS.length;
      const shouldPlay = this.musicEnabled && this.musicContext !== 'battle';
      const track = this._loadTrackIndex(nextIdx, shouldPlay);
      return track ? track.name : '';
    }

    getCurrentTrackName() {
      if (this.currentTrackIndex >= 0 && this.currentTrackIndex < MUSIC_TRACKS.length) {
        return MUSIC_TRACKS[this.currentTrackIndex].name;
      }
      return MUSIC_TRACKS[0].name;
    }

    // Crisp Gun Mayhem 3 tactile UI click (works even during silent attract-mode title screen)
    playClick() {
      this.init();
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
      if (!this.canPlay('ui_click', 35)) return;
      this.playSynth(920, 1460, 0.028, 'triangle', 0.13);
      this.playCrispSnap({ freq: 4400, Q: 1.8, duration: 0.014, gain: 0.08 });
    }

    // Full-bandwidth buffer playback (lowpass defaults to null for maximum crispness)
    playBuffer(
      name,
      {
        gain = 0.72,
        rate = 1.0,
        jitter = 0.05,
        duration = null,
        offset = 0,
        highpass = null,
        lowpass = null,
        delay = 0
      } = {}
    ) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain) return false;
      const buf = this.buffers[name];
      if (!buf) return false;

      const startAt = this.ctx.currentTime + Math.max(0, delay);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const r = rate * (1 + (Math.random() - 0.5) * 2 * jitter);
      src.playbackRate.setValueAtTime(Math.max(0.45, Math.min(2.4, r)), startAt);

      let node = src;
      if (highpass) {
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(highpass, startAt);
        hp.Q.setValueAtTime(0.7, startAt);
        node.connect(hp);
        node = hp;
      }
      if (lowpass) {
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(lowpass, startAt);
        lp.Q.setValueAtTime(0.7, startAt);
        node.connect(lp);
        node = lp;
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, startAt);
      if (duration && duration > 0.02) {
        const fadeStart = startAt + Math.max(0.015, duration * 0.62);
        g.gain.setValueAtTime(gain, fadeStart);
        g.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
      }

      node.connect(g);
      g.connect(this.sfxGain);

      const safeOffset = Math.max(0, Math.min(buf.duration - 0.01, offset));
      src.start(startAt, safeOffset);
      if (duration) {
        src.stop(startAt + duration + 0.02);
      }
      return true;
    }

    // Tight punchy sub-bass chest thump for shotguns, snipers, rockets, explosions & KO
    playPunchThump({ startFreq = 145, endFreq = 40, duration = 0.13, gain = 0.34, delay = 0 } = {}) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime + Math.max(0, delay);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    // Ultra-crisp short high-mid transient snap (ballistic crack / mechanical bite)
    playCrispSnap({ freq = 3600, Q = 1.2, duration = 0.028, gain = 0.14 } = {}) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain || !this.whiteNoiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, now);
      bp.Q.setValueAtTime(Q, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + duration + 0.01);
    }

    playSynth(freq, endFreq, duration, type = 'sine', gainVal = 0.14, delay = 0) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime + Math.max(0, delay);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playJetBurst({ duration = 0.11, startFreq = 1100, endFreq = 320, gain = 0.16 } = {}) {
      if (this.muted || !this.sfxEnabled || !this.ctx || !this.sfxGain || !this.smoothNoiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.smoothNoiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(startFreq, now);
      bp.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      bp.Q.setValueAtTime(0.9, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    // === ALL 100 WEAPONS (12 THEMES, 8 SUBCATEGORIES) + LEGACY 22 WEAPONS ===
    _detectTheme(weaponId, vfx) {
      const s = `${weaponId || ''} ${vfx || ''}`.toLowerCase();
      if (s.includes('steam') || s.includes('harpoon')) return 'steampunk';
      if (s.includes('graffiti') || s.includes('akimbo')) return 'graffiti';
      if (s.includes('gold') || s.includes('musket')) return 'gold';
      if (s.includes('shark') || s.includes('water')) return 'shark';
      if (s.includes('frost') || s.includes('ice') || s.includes('glacier') || s.includes('cryo')) return 'frost';
      if (s.includes('toxic') || s.includes('acid') || s.includes('sludge')) return 'toxic';
      if (s.includes('magma') || s.includes('dragon') || s.includes('fire') || s.includes('flamer')) return 'fire';
      if (s.includes('cyber') || s.includes('scifi') || s.includes('plasma') || s.includes('sonic') || s.includes('ray') || s.includes('laser') || s.includes('tesla') || s.includes('lightning')) return 'cyber';
      if (s.includes('void')) return 'void';
      if (s.includes('desert') || s.includes('jungle') || s.includes('rusty')) return 'tactical';
      return 'standard';
    }

    _playThemeAccent(theme, intensity = 1.0) {
      if (theme === 'steampunk') {
        this.playBuffer('punch_shot', { gain: 0.30 * intensity, rate: 0.84, jitter: 0.06, duration: 0.16 });
        this.playBuffer('shield_clang', { gain: 0.22 * intensity, rate: 1.48, jitter: 0.08, highpass: 1200, duration: 0.10 });
      } else if (theme === 'graffiti') {
        this.playCrispSnap({ freq: 4300, Q: 1.4, duration: 0.024, gain: 0.14 * intensity });
      } else if (theme === 'gold') {
        this.playBuffer('shield_clang', { gain: 0.26 * intensity, rate: 1.78, jitter: 0.05, highpass: 1550, duration: 0.15 });
      } else if (theme === 'shark') {
        this.playBuffer('water_burst', { gain: 0.42 * intensity, rate: 1.36, jitter: 0.08, duration: 0.18, highpass: 500 });
      } else if (theme === 'frost') {
        this.playBuffer('ice_crystal_hit', { gain: 0.46 * intensity, rate: 1.28, jitter: 0.07, duration: 0.22, highpass: 800 });
      } else if (theme === 'toxic') {
        this.playBuffer('acid_splat', { gain: 0.36 * intensity, rate: 1.42, jitter: 0.09, duration: 0.16, highpass: 550 });
      } else if (theme === 'fire') {
        this.playBuffer('fire_burst_crisp', { gain: 0.40 * intensity, rate: 1.30, jitter: 0.08, duration: 0.22, highpass: 400 });
      } else if (theme === 'cyber') {
        this.playBuffer('zap_crisp', { gain: 0.38 * intensity, rate: 1.24, jitter: 0.09 });
      } else if (theme === 'void') {
        this.playBuffer('void_whoosh', { gain: 0.46 * intensity, rate: 1.12, jitter: 0.06, duration: 0.24 });
      }
    }

    playWeaponShoot(weaponId, vfx) {
      if (this.attractSilent) return;
      this.init();
      const id = String(weaponId || '');
      const v = String(vfx || '');
      const isRapid = id.includes('minigun') || id.includes('uzi') || id.includes('chainsaw') || id.includes('flamer') || id.includes('freezer') || id.startsWith('smg_');
      const minGap = id.includes('flamer') || id.includes('freezer') ? 55 : (isRapid ? 45 : 40);
      if (!this.canPlay(`shoot_${id || v}`, minGap)) return;

      // 1. Special / Exotic signature weapons (checked first by exact ID or vfx)
      if (id === 'sp_magma_chainsaw' || v === 'chainsaw') {
        this.playBuffer('wf_mg_shot', { gain: 0.56, rate: 0.68, jitter: 0.12, duration: 0.12 });
        this.playBuffer('fire_burst_crisp', { gain: 0.34, rate: 1.35, jitter: 0.10, duration: 0.14, highpass: 500 });
        this.playSynth(96, 158, 0.085, 'sawtooth', 0.11);
        return;
      }
      if (id === 'sp_dragon_axe' || v === 'boomerang_axe') {
        this.playBuffer('axe_chop', { gain: 0.80, rate: 0.88, jitter: 0.06 });
        this.playBuffer('metal_whoosh', { gain: 0.64, rate: 1.12, jitter: 0.07 });
        this.playPunchThump({ startFreq: 132, endFreq: 42, duration: 0.13, gain: 0.28 });
        return;
      }
      if (id === 'sp_toxic_shield' || v === 'riot_shield') {
        this.playBuffer('shield_clang', { gain: 0.52, rate: 1.24, jitter: 0.06 });
        this.playBuffer('gun_pistol', { gain: 0.68, rate: 1.10, jitter: 0.05 });
        this.playBuffer('acid_splat', { gain: 0.34, rate: 1.45, jitter: 0.08, duration: 0.15, highpass: 550 });
        return;
      }
      if (id === 'ex_steam_harpoon' || v === 'harpoon') {
        this.playBuffer('wf_grenade_launch', { gain: 0.76, rate: 1.22, jitter: 0.05 });
        this.playBuffer('shield_clang', { gain: 0.56, rate: 1.32, jitter: 0.06 });
        this.playBuffer('bow_snap', { gain: 0.54, rate: 0.92, jitter: 0.05 });
        return;
      }
      if (id === 'ex_cyber_sonic' || v === 'sonic') {
        this.playBuffer('wf_plasma_fire', { gain: 0.72, rate: 0.84, jitter: 0.05 });
        this.playBuffer('boom_sub', { gain: 0.54, rate: 1.15, duration: 0.28 });
        this.playSynth(680, 145, 0.18, 'triangle', 0.18);
        return;
      }
      if (id === 'ex_dragon_flamer' || v === 'flamethrower') {
        this.playBuffer('fire_burst_crisp', { gain: 0.66, rate: 1.22, jitter: 0.12, duration: 0.22 });
        this.playBuffer('fire_roar', { gain: 0.42, rate: 1.18, jitter: 0.10, duration: 0.22, highpass: 320 });
        return;
      }
      if (id === 'ex_frost_freezer' || v === 'cryo_beam') {
        this.playBuffer('ice_crystal_hit', { gain: 0.56, rate: 1.24, jitter: 0.10, duration: 0.20 });
        this.playBuffer('ice_shatter_crisp', { gain: 0.44, rate: 1.32, jitter: 0.10, duration: 0.18, highpass: 900 });
        this.playCrispSnap({ freq: 5400, Q: 1.5, duration: 0.025, gain: 0.10 });
        return;
      }
      if (id === 'ex_toxic_sludge' || v === 'sludge') {
        this.playBuffer('wf_grenade_launch', { gain: 0.74, rate: 1.12, jitter: 0.06 });
        this.playBuffer('acid_splat', { gain: 0.68, rate: 0.96, jitter: 0.08 });
        this.playPunchThump({ startFreq: 135, endFreq: 42, duration: 0.14, gain: 0.30 });
        return;
      }
      if (id === 'sp_jungle_crossbow' || id === 'ex_toxic_crossbow' || id === 'frost_bow' || v === 'crossbow') {
        this.playBuffer('bow_snap', { gain: 0.80, rate: 1.08, jitter: 0.06 });
        this.playSynth(255, 118, 0.11, 'triangle', 0.15);
        if (id.includes('toxic')) this.playBuffer('acid_splat', { gain: 0.44, rate: 1.36, duration: 0.20 });
        else if (id.includes('frost')) this.playBuffer('ice_crystal_hit', { gain: 0.56, rate: 1.22, duration: 0.26 });
        else this.playCrispSnap({ freq: 3800, Q: 1.3, duration: 0.022, gain: 0.11 });
        return;
      }
      if (id === 'ex_steam_tesla' || id === 'tesla_gun') {
        this.playBuffer('wf_electro_fire', { gain: 0.68, rate: 1.26, jitter: 0.09, duration: 0.26 });
        this.playBuffer('zap_crisp', { gain: 0.58, rate: 1.15, jitter: 0.10 });
        this.playBuffer('wf_electro_hit', { gain: 0.34, rate: 1.35, jitter: 0.08 });
        return;
      }
      if (id === 'ex_alien_raygun' || id === 'ray_gun') {
        this.playBuffer('wf_laser_fire', { gain: 0.70, rate: 1.24, jitter: 0.06, duration: 0.26 });
        this.playBuffer('zap_crisp', { gain: 0.48, rate: 1.35, jitter: 0.08 });
        this.playSynth(1280, 310, 0.085, 'triangle', 0.14);
        return;
      }
      if (id === 'ex_scifi_pulse' || id === 'plasma_cannon') {
        this.playBuffer('wf_plasma_fire', { gain: 0.80, rate: 0.88, jitter: 0.05 });
        this.playBuffer('wf_electro_fire', { gain: 0.46, rate: 1.12, jitter: 0.06, duration: 0.26, highpass: 350 });
        this.playPunchThump({ startFreq: 162, endFreq: 42, duration: 0.16, gain: 0.34 });
        return;
      }
      if (id === 'ex_gold_musket' || v === 'musket') {
        this.playBuffer('gun_sniper', { gain: 0.86, rate: 0.90, jitter: 0.04 });
        this.playBuffer('cannon_boom', { gain: 0.44, rate: 1.04, duration: 0.38 });
        this.playBuffer('shield_clang', { gain: 0.28, rate: 1.72, highpass: 1500, duration: 0.16 });
        this.playPunchThump({ startFreq: 160, endFreq: 34, duration: 0.18, gain: 0.38 });
        return;
      }
      if (id === 'sp_dual_graffiti_uzi' || v === 'akimbo') {
        this.playBuffer('gun_smg', { gain: 0.56, rate: 1.22, jitter: 0.10 });
        this.playBuffer('wf_mg_shot', { gain: 0.46, rate: 1.26, jitter: 0.10 });
        this.playCrispSnap({ freq: 4400, Q: 1.4, duration: 0.022, gain: 0.13 });
        return;
      }
      if (id === 'hv_shark_gl' || id === 'hazard_launcher' || v === 'grenade') {
        this.playBuffer('wf_grenade_launch', { gain: 0.84, rate: 1.04, jitter: 0.05 });
        this.playBuffer('punch_shot', { gain: 0.36, rate: 0.82, jitter: 0.05, duration: 0.22 });
        if (id.includes('shark')) this.playBuffer('water_burst', { gain: 0.42, rate: 1.25, duration: 0.20, highpass: 480 });
        this.playPunchThump({ startFreq: 145, endFreq: 40, duration: 0.15, gain: 0.34 });
        return;
      }
      if (id === 'hv_graffiti_rpg' || id === 'shark_rpg' || v === 'rocket') {
        this.playBuffer('wf_rocket_fire', { gain: 0.84, rate: 0.94, jitter: 0.04 });
        this.playBuffer('cannon_boom', { gain: 0.48, rate: 0.90, jitter: 0.04, duration: 0.46 });
        this.playPunchThump({ startFreq: 138, endFreq: 30, duration: 0.22, gain: 0.42 });
        return;
      }
      if (id === 'hv_scifi_railgun' || v === 'rail') {
        this.playBuffer('gun_sniper', { gain: 0.82, rate: 1.06, jitter: 0.03 });
        this.playBuffer('wf_rail_snap', { gain: 0.62, rate: 1.12, jitter: 0.03 });
        this.playBuffer('wf_electro_fire', { gain: 0.42, rate: 1.18, duration: 0.24, highpass: 400 });
        this.playPunchThump({ startFreq: 172, endFreq: 34, duration: 0.18, gain: 0.38 });
        return;
      }
      if (id.includes('minigun') || v === 'gatling') {
        const theme = this._detectTheme(id, v);
        this.playBuffer('wf_mg_shot', { gain: 0.54, rate: 1.14, jitter: 0.10 });
        this.playBuffer('gun_smg', { gain: 0.42, rate: 1.22, jitter: 0.10, duration: 0.14 });
        this._playThemeAccent(theme, 0.7);
        return;
      }

      // 2. Category + Theme smart layering for all 80 primaries & 10 pistols (plus legacy IDs)
      const theme = this._detectTheme(id, v);

      if (id.startsWith('sg_') || id === 'pirate_shotgun' || v === 'buckshot') {
        this.playBuffer('gun_shotgun', { gain: 0.86, rate: theme === 'steampunk' ? 0.90 : 0.98, jitter: 0.04 });
        this.playBuffer('wf_shotgun', { gain: 0.54, rate: 0.95, jitter: 0.04 });
        this.playPunchThump({ startFreq: 155, endFreq: 36, duration: 0.17, gain: 0.38 });
        this._playThemeAccent(theme, 0.85);
      } else if (id.startsWith('sn_') || id === 'arctic_sniper' || id === 'glacier_sniper') {
        this.playBuffer('gun_sniper', { gain: 0.86, rate: theme === 'frost' ? 1.10 : 1.02, jitter: 0.03 });
        this.playBuffer('wf_rail_snap', { gain: 0.50, rate: 1.14, jitter: 0.03 });
        this.playPunchThump({ startFreq: 166, endFreq: 34, duration: 0.18, gain: 0.38 });
        this._playThemeAccent(theme, 0.90);
      } else if (id.startsWith('hv_')) {
        this.playBuffer('gun_ak47', { gain: 0.78, rate: 0.88, jitter: 0.06 });
        this.playBuffer('wf_mg_shot', { gain: 0.40, rate: 0.92, jitter: 0.06 });
        this.playPunchThump({ startFreq: 142, endFreq: 40, duration: 0.12, gain: 0.28 });
        this._playThemeAccent(theme, 0.80);
      } else if (id.startsWith('smg_') || id === 'toxic_smg') {
        this.playBuffer('gun_smg', { gain: 0.62, rate: theme === 'graffiti' ? 1.20 : 1.12, jitter: 0.08 });
        this.playBuffer('wf_mg_shot', { gain: 0.30, rate: 1.18, jitter: 0.08 });
        this._playThemeAccent(theme, 0.75);
      } else if (id.startsWith('tac_') || id === 'shark_rifle') {
        this.playBuffer('gun_ar15', { gain: 0.74, rate: 1.06, jitter: 0.06 });
        this.playCrispSnap({ freq: 3900, Q: 1.3, duration: 0.022, gain: 0.11 });
        this._playThemeAccent(theme, 0.82);
      } else if (id.startsWith('ar_') || id === 'magma_ar' || id === 'wasteland_ak') {
        this.playBuffer('gun_ak47', { gain: 0.78, rate: theme === 'fire' ? 0.94 : 1.04, jitter: 0.06 });
        this.playPunchThump({ startFreq: 132, endFreq: 44, duration: 0.10, gain: 0.22 });
        this._playThemeAccent(theme, 0.80);
      } else if (id.startsWith('pis_') || id === 'dragon_pistol' || id === 'frost_pistol') {
        const isPlasma = id.includes('plasma') || id.includes('cyber');
        if (isPlasma) {
          this.playBuffer('wf_laser_fire', { gain: 0.64, rate: 1.18, jitter: 0.06, duration: 0.24 });
          this.playBuffer('gun_pistol', { gain: 0.42, rate: 1.24, jitter: 0.05 });
        } else {
          this.playBuffer('gun_pistol', { gain: 0.76, rate: theme === 'gold' ? 0.92 : (theme === 'frost' ? 1.22 : 1.04), jitter: 0.05 });
        }
        this.playPunchThump({ startFreq: 145, endFreq: 48, duration: 0.10, gain: 0.24 });
        this._playThemeAccent(theme, 0.85);
      } else if (id === 'void_rifle') {
        this.playBuffer('wf_plasma_fire', { gain: 0.68, rate: 0.72, jitter: 0.05 });
        this.playBuffer('void_whoosh', { gain: 0.50, rate: 1.12, jitter: 0.06, duration: 0.26 });
        this.playPunchThump({ startFreq: 118, endFreq: 34, duration: 0.15, gain: 0.30 });
      } else {
        // Hybrid / Special carbines (`sp_*`) and any future weapon ID
        this.playBuffer(theme === 'cyber' ? 'wf_plasma_fire' : 'gun_ar15', { gain: 0.74, rate: 1.06, jitter: 0.06 });
        this.playPunchThump({ startFreq: 140, endFreq: 44, duration: 0.11, gain: 0.24 });
        this._playThemeAccent(theme, 0.85);
      }
    }

    // === ALL 10 MELEE BLADES + CRATE MELEE — SHARP METALLIC SWINGS & THEME LAYERS ===
    playSlash(vfx) {
      if (this.attractSilent) return;
      this.init();
      const v = String(vfx || 'steel').toLowerCase();
      if (!this.canPlay(`slash_${v}`, 40)) return;

      if (v === 'chainsaw') {
        this.playBuffer('wf_mg_shot', { gain: 0.56, rate: 0.66, jitter: 0.12, duration: 0.12 });
        this.playBuffer('fire_burst_crisp', { gain: 0.38, rate: 1.32, duration: 0.15, highpass: 450 });
        this.playSynth(94, 152, 0.085, 'sawtooth', 0.11);
      } else if (v === 'fire' || v === 'magma' || v === 'dragon') {
        this.playBuffer('sword_slash_sharp', { gain: 0.76, rate: 1.04, jitter: 0.07 });
        this.playBuffer('fire_burst_crisp', { gain: 0.54, rate: 1.32, jitter: 0.08, duration: 0.28, highpass: 380 });
        this.playBuffer('metal_whoosh', { gain: 0.42, rate: 1.12, jitter: 0.06 });
      } else if (v === 'heavy' || v === 'boomerang_axe') {
        this.playBuffer('axe_chop', { gain: 0.82, rate: 0.86, jitter: 0.06 });
        this.playBuffer('wf_blade_swing', { gain: 0.68, rate: 0.74, jitter: 0.06 });
        this.playPunchThump({ startFreq: 128, endFreq: 40, duration: 0.14, gain: 0.30 });
      } else if (v === 'frost' || v === 'ice') {
        this.playBuffer('sword_slash_sharp', { gain: 0.74, rate: 1.18, jitter: 0.07 });
        this.playBuffer('ice_crystal_hit', { gain: 0.54, rate: 1.30, jitter: 0.07, duration: 0.24, highpass: 800 });
        this.playBuffer('metal_whoosh', { gain: 0.42, rate: 1.24, jitter: 0.06 });
      } else if (v === 'cyber' || v === 'cyberpunk' || v === 'lightning') {
        this.playBuffer('sword_slash_sharp', { gain: 0.74, rate: 1.22, jitter: 0.07 });
        this.playBuffer('zap_crisp', { gain: 0.46, rate: 1.20, jitter: 0.08 });
        this.playBuffer('metal_whoosh', { gain: 0.44, rate: 1.30, jitter: 0.06 });
      } else if (v === 'toxic' || v === 'acid') {
        this.playBuffer('knife_slice', { gain: 0.72, rate: 1.18, jitter: 0.07, duration: 0.26 });
        this.playBuffer('acid_splat', { gain: 0.46, rate: 1.35, jitter: 0.08, duration: 0.20 });
      } else if (v === 'shark' || v === 'water') {
        this.playBuffer('sword_slash_sharp', { gain: 0.74, rate: 1.08, jitter: 0.07 });
        this.playBuffer('water_burst', { gain: 0.50, rate: 1.28, jitter: 0.07, duration: 0.22 });
      } else if (v === 'void') {
        this.playBuffer('sword_slash_sharp', { gain: 0.74, rate: 1.18, jitter: 0.07 });
        this.playBuffer('void_whoosh', { gain: 0.58, rate: 1.24, jitter: 0.07, duration: 0.28 });
        this.playBuffer('zap_crisp', { gain: 0.34, rate: 0.88, jitter: 0.08 });
      } else if (v === 'gold') {
        this.playBuffer('knife_slice', { gain: 0.72, rate: 1.36, jitter: 0.07, duration: 0.28 });
        this.playBuffer('metal_whoosh', { gain: 0.56, rate: 1.42, jitter: 0.06 });
        this.playBuffer('shield_clang', { gain: 0.32, rate: 1.85, jitter: 0.06, highpass: 1400 });
      } else if (v === 'steampunk' || v === 'steam') {
        this.playBuffer('axe_chop', { gain: 0.70, rate: 1.02, jitter: 0.06 });
        this.playBuffer('shield_clang', { gain: 0.34, rate: 1.38, jitter: 0.06 });
        this.playBuffer('metal_whoosh', { gain: 0.48, rate: 1.05, jitter: 0.06 });
      } else {
        this.playBuffer('knife_slice', { gain: 0.72, rate: 1.26, jitter: 0.08, duration: 0.26 });
        this.playBuffer('wf_blade_swing', { gain: 0.60, rate: 1.24, jitter: 0.07 });
        this.playBuffer('metal_whoosh', { gain: 0.44, rate: 1.34, jitter: 0.07 });
      }
    }

    // === ALL ELEMENTAL, THEME & SPECIAL SKILLS — BIG, UNMISTAKABLE SIGNATURES ===
    playSkill(vfx) {
      if (this.attractSilent) return;
      this.init();
      const v = String(vfx || 'default').toLowerCase();
      if (!this.canPlay(`skill_${v}`, 50)) return;

      if (v === 'ice' || v === 'frost' || v === 'glacier' || v === 'cryo_beam') {
        this.playBuffer('ice_shatter_crisp', { gain: 0.84, rate: 0.92, jitter: 0.05 });
        this.playBuffer('ice_crystal_hit', { gain: 0.64, rate: 0.86, jitter: 0.06 });
        this.playPunchThump({ startFreq: 140, endFreq: 42, duration: 0.14, gain: 0.26 });
      } else if (v === 'lightning' || v === 'plasma' || v === 'ray' || v === 'cyber' || v === 'cyberpunk' || v === 'scifi') {
        this.playBuffer('wf_electro_fire', { gain: 0.78, rate: 0.90, jitter: 0.05 });
        this.playBuffer('zap_crisp', { gain: 0.62, rate: 0.96, jitter: 0.06 });
        this.playBuffer('thunder_crack', { gain: 0.56, rate: 1.05, duration: 0.72 });
      } else if (v === 'sonic') {
        this.playBuffer('wf_plasma_fire', { gain: 0.80, rate: 0.76, jitter: 0.04 });
        this.playBuffer('boom_sub', { gain: 0.68, rate: 1.04, duration: 0.42 });
        this.playSynth(780, 110, 0.26, 'triangle', 0.20);
      } else if (v === 'fire' || v === 'magma' || v === 'dragon' || v === 'flamethrower' || v === 'chainsaw') {
        this.playBuffer('fire_roar', { gain: 0.78, rate: 1.02, jitter: 0.05, duration: 0.78 });
        this.playBuffer('cannon_boom', { gain: 0.54, rate: 0.95, duration: 0.55 });
        this.playPunchThump({ startFreq: 145, endFreq: 34, duration: 0.18, gain: 0.34 });
      } else if (v === 'acid' || v === 'toxic' || v === 'sludge' || v === 'riot_shield') {
        this.playBuffer('acid_splat', { gain: 0.80, rate: 0.86, jitter: 0.06 });
        if (v === 'riot_shield') this.playBuffer('shield_clang', { gain: 0.72, rate: 0.92 });
        this.playBuffer('wf_exp_pop', { gain: 0.48, rate: 1.24, jitter: 0.05 });
      } else if (v === 'void') {
        this.playBuffer('void_whoosh', { gain: 0.82, rate: 0.78, jitter: 0.05 });
        this.playBuffer('boom_sub', { gain: 0.56, rate: 0.92, duration: 0.52 });
      } else if (v === 'water' || v === 'shark') {
        this.playBuffer('water_burst', { gain: 0.82, rate: 0.88, jitter: 0.05 });
        this.playBuffer('impact_heavy', { gain: 0.50, rate: 0.96 });
      } else if (v === 'harpoon' || v === 'steampunk' || v === 'steam') {
        this.playBuffer('wf_grenade_launch', { gain: 0.78, rate: 1.10 });
        this.playBuffer('shield_clang', { gain: 0.60, rate: 1.18 });
        this.playBuffer('cannon_boom', { gain: 0.50, rate: 1.05, duration: 0.45 });
      } else if (v === 'rail' || v === 'musket') {
        this.playBuffer('wf_rail_snap', { gain: 0.84, rate: 0.88, jitter: 0.03 });
        this.playBuffer('gun_sniper', { gain: 0.68, rate: 0.92, jitter: 0.03 });
        this.playPunchThump({ startFreq: 175, endFreq: 34, duration: 0.20, gain: 0.40 });
      } else if (v === 'buckshot' || v === 'grenade' || v === 'rocket') {
        this.playBuffer('cannon_boom', { gain: 0.80, rate: 0.92, jitter: 0.04, duration: 0.62 });
        this.playBuffer('wf_rocket_fire', { gain: 0.58, rate: 0.96, duration: 0.48 });
        this.playPunchThump({ startFreq: 150, endFreq: 32, duration: 0.20, gain: 0.38 });
      } else if (v === 'gatling' || v === 'scrap' || v === 'graffiti' || v === 'akimbo') {
        this.playBuffer('gun_ak47', { gain: 0.74, rate: 1.15, jitter: 0.05 });
        this.playBuffer('metal_whoosh', { gain: 0.60, rate: 1.10 });
        this.playBuffer('wf_powerup', { gain: 0.42, rate: 1.20, duration: 0.35 });
      } else if (v === 'boomerang_axe' || v === 'gold' || v === 'steel' || v === 'heavy' || v === 'crossbow') {
        this.playBuffer('metal_whoosh', { gain: 0.74, rate: v === 'heavy' || v === 'boomerang_axe' ? 0.84 : 1.18 });
        this.playBuffer('sword_slash_sharp', { gain: 0.72, rate: v === 'heavy' ? 0.78 : 1.15 });
        if (v === 'gold') this.playBuffer('shield_clang', { gain: 0.40, rate: 1.65, highpass: 1300 });
        this.playBuffer('impact_heavy', { gain: 0.50, rate: 1.05 });
      } else {
        this.playBuffer('impact_heavy', { gain: 0.70, rate: 1.0 });
        this.playBuffer('metal_whoosh', { gain: 0.58, rate: 1.05 });
      }
    }

    // Crisp arena FPS hitmarker tick (light tick vs heavy crit double-punch)
    playHit(strong) {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay(strong ? 'hit_strong' : 'hit', 40)) return;
      if (strong) {
        this.playBuffer('wf_hit_crit', { gain: 0.82, rate: 1.02, jitter: 0.04 });
        this.playBuffer('impact_heavy', { gain: 0.46, rate: 1.24, jitter: 0.05, duration: 0.16 });
        this.playPunchThump({ startFreq: 155, endFreq: 52, duration: 0.08, gain: 0.22 });
      } else {
        this.playBuffer('wf_hit_light', { gain: 0.64, rate: 1.06, jitter: 0.06 });
      }
    }

    // Clean, punchy, studio-grade explosions (ZERO grainy clipping static!)
    playExplosion(vfx = 'fire') {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay(`exp_${vfx}`, 45)) return;

      const isPop = vfx === 'acid' || vfx === 'plasma' || vfx === 'ice';
      this.playBuffer(isPop ? 'wf_exp_pop' : 'wf_exp_heavy', {
        gain: 0.82,
        rate: isPop ? 1.04 : 0.96,
        jitter: 0.05
      });
      this.playBuffer('impact_heavy', { gain: 0.54, rate: 0.92, jitter: 0.05 });
      this.playPunchThump({ startFreq: 138, endFreq: 28, duration: 0.24, gain: 0.40 });

      if (vfx === 'acid') {
        this.playBuffer('acid_splat', { gain: 0.56, rate: 0.90, jitter: 0.06 });
      } else if (vfx === 'void' || vfx === 'void_orb') {
        this.playBuffer('void_whoosh', { gain: 0.60, rate: 0.82, jitter: 0.05 });
      } else if (vfx === 'plasma' || vfx === 'lightning') {
        this.playBuffer('wf_plasma_blast', { gain: 0.62, rate: 1.05, jitter: 0.06 });
        this.playBuffer('zap_crisp', { gain: 0.44, rate: 0.95 });
      } else if (vfx === 'ice' || vfx === 'glacier') {
        this.playBuffer('ice_shatter_crisp', { gain: 0.66, rate: 0.96 });
      } else {
        this.playBuffer('fire_burst_crisp', { gain: 0.52, rate: 0.92, jitter: 0.06, duration: 0.45 });
      }
    }

    // Massive screen-shaking Overload explosion
    playOverloadExplosion() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('overload_exp', 80)) return;
      this.playBuffer('wf_exp_heavy', { gain: 0.90, rate: 0.82, jitter: 0.03 });
      this.playBuffer('boom_sub', { gain: 0.74, rate: 0.86, jitter: 0.03 });
      this.playBuffer('thunder_crack', { gain: 0.62, rate: 0.92, duration: 0.95 });
      this.playBuffer('impact_heavy', { gain: 0.60, rate: 0.80 });
      this.playPunchThump({ startFreq: 165, endFreq: 24, duration: 0.34, gain: 0.48 });
    }

    // Smash Bros Ring-Out / Abyss Fall KO impact (downward whoosh + deep ring-out boom, ZERO sword slash!)
    playKO() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('ko', 70)) return;
      this.playSynth(520, 92, 0.24, 'triangle', 0.20, 0);
      this.playSynth(280, 58, 0.28, 'sine', 0.22, 0.03);
      this.playBuffer('boom_sub', { gain: 0.72, rate: 0.88, duration: 0.52, delay: 0.05 });
      this.playBuffer('impact_heavy', { gain: 0.56, rate: 0.74, jitter: 0.04, lowpass: 1400, delay: 0.06 });
      this.playPunchThump({ startFreq: 175, endFreq: 28, duration: 0.28, gain: 0.44, delay: 0.05 });
    }

    playPickup() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('pickup', 45)) return;
      this.playBuffer('wf_pickup', { gain: 0.72, rate: 1.08, jitter: 0.04 });
    }

    playSwap() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('swap', 40)) return;
      this.playBuffer('wf_swap', { gain: 0.62, rate: 1.12, jitter: 0.05 });
    }

    playPowerup(kind) {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay(`powerup_${kind || 'any'}`, 50)) return;
      if (kind === 'life') {
        this.playBuffer('wf_heal', { gain: 0.76, rate: 1.15 });
        this.playBuffer('win_fanfare', { gain: 0.56, rate: 1.18, duration: 0.72 });
      } else if (kind === 'shield') {
        this.playBuffer('wf_shield_up', { gain: 0.74, rate: 1.05 });
        this.playBuffer('shield_energy', { gain: 0.46, rate: 1.15, duration: 0.34 });
      } else if (kind === 'heal') {
        this.playBuffer('wf_heal', { gain: 0.74, rate: 1.05 });
      } else if (kind === 'speed' || kind === 'lowgrav' || kind === 'jetpack') {
        this.playBuffer('wf_jump', { gain: 0.64, rate: 1.18 });
        this.playBuffer('metal_whoosh', { gain: 0.42, rate: 1.25 });
      } else {
        this.playBuffer('wf_powerup', { gain: 0.72, rate: 1.06 });
      }
    }

    playShieldHit() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('shield_hit', 45)) return;
      this.playBuffer('shield_clang', { gain: 0.68, rate: 1.16, jitter: 0.07 });
      this.playBuffer('shield_energy', { gain: 0.48, rate: 1.35, jitter: 0.06, duration: 0.22 });
    }

    playJet() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('jet', 85)) return;
      this.playJetBurst({ duration: 0.11, startFreq: 1150, endFreq: 340, gain: 0.18 });
      this.playSynth(105, 72, 0.09, 'triangle', 0.06);
    }

    playLightning(big) {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay(big ? 'thunder' : 'zap', big ? 65 : 40)) return;
      if (big) {
        this.playBuffer('thunder_crack', { gain: 0.84, rate: 1.02, jitter: 0.05, duration: 0.98 });
        this.playBuffer('wf_electro_fire', { gain: 0.66, rate: 0.88, jitter: 0.06 });
        this.playBuffer('zap_crisp', { gain: 0.56, rate: 0.92, jitter: 0.08 });
        this.playPunchThump({ startFreq: 145, endFreq: 30, duration: 0.24, gain: 0.38 });
      } else {
        this.playBuffer('zap_crisp', { gain: 0.68, rate: 1.16, jitter: 0.10 });
        this.playBuffer('wf_electro_hit', { gain: 0.54, rate: 1.22, jitter: 0.08 });
      }
    }

    playIceShatter() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('ice_shatter', 45)) return;
      this.playBuffer('ice_shatter_crisp', { gain: 0.82, rate: 1.05, jitter: 0.07 });
      this.playBuffer('ice_crystal_hit', { gain: 0.58, rate: 1.18, jitter: 0.07 });
    }

    playJump(isDouble) {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay(isDouble ? 'jump2' : 'jump1', 45)) return;
      if (isDouble) {
        this.playBuffer('wf_jump', { gain: 0.34, rate: 1.42, jitter: 0.06, duration: 0.16 });
        this.playSynth(380, 760, 0.10, 'triangle', 0.10);
      } else {
        this.playSynth(245, 500, 0.095, 'sine', 0.10);
      }
    }

    playThrow() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('throw', 45)) return;
      this.playBuffer('bow_snap', { gain: 0.68, rate: 0.96, jitter: 0.07 });
    }

    playWin() {
      if (this.attractSilent) return;
      this.init();
      if (!this.canPlay('win', 200)) return;
      this.playBuffer('win_fanfare', { gain: 0.78, rate: 1.0 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playSynth(f, f * 1.005, 0.24, 'triangle', 0.11, idx * 0.09);
      });
    }

    // === CAMPAIGN OST ENGINE (9 TRACKS + ENDING SWELL + VOICE DUCKING) ===
    _ensureCampaignOstElement() {
      if (this.campaignOstAudio) return this.campaignOstAudio;
      if (typeof Audio === 'undefined') return null;
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.campaignOstAudio = el;
      return el;
    }

    _getTargetCampaignOstVolume() {
      if (!this.musicEnabled || !this.campaignOstKey) return 0;
      const cfg = CAMPAIGN_OST_CONFIG[this.campaignOstKey];
      if (!cfg) return 0;
      let base = (this.campaignOstKey === 'ost_ending' && this.campaignOstSwelled) ? 0.58 : cfg.baseVol;
      // Scale proportionally with user music slider (at default 0.35 -> exact 0.24 / 0.46 / 0.58)
      const sliderScale = this.musicVol / 0.35;
      let vol = base * sliderScale;
      if (this.storyVoiceDucked) {
        vol *= 0.65; // Duck ~35% while story voiceover is speaking
      }
      return Math.max(0, Math.min(1, vol));
    }

    _fadeCampaignOstTo(targetVol, durationMs = 360, pauseAtZero = false) {
      const el = this.campaignOstAudio;
      if (!el) return;
      if (this.campaignOstFadeTimer) {
        clearInterval(this.campaignOstFadeTimer);
        this.campaignOstFadeTimer = null;
      }
      const clampedTarget = Math.max(0, Math.min(1, targetVol));
      this.campaignOstTargetVol = clampedTarget;

      const startVol = Math.max(0, Math.min(1, el.volume));
      if (Math.abs(clampedTarget - startVol) < 0.005 || durationMs <= 0) {
        el.volume = clampedTarget;
        if (pauseAtZero && clampedTarget <= 0.001) {
          try { el.pause(); } catch {}
        }
        return;
      }

      const stepMs = 25;
      const steps = Math.max(1, Math.round(durationMs / stepMs));
      let step = 0;
      this.campaignOstFadeTimer = setInterval(() => {
        step++;
        const t = Math.min(1, step / steps);
        el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
        if (t >= 1) {
          clearInterval(this.campaignOstFadeTimer);
          this.campaignOstFadeTimer = null;
          el.volume = clampedTarget;
          if (pauseAtZero && clampedTarget <= 0.001) {
            try { el.pause(); } catch {}
          }
        }
      }, stepMs);
    }

    _playActiveCampaignOst(fadeIn = true, fadeMs = 420) {
      const el = this._ensureCampaignOstElement();
      if (!el) return;
      const targetVol = this._getTargetCampaignOstVolume();
      if (!this.musicEnabled || targetVol <= 0) {
        this._fadeCampaignOstTo(0, 200, true);
        return;
      }
      if (fadeIn && el.paused) {
        el.volume = 0;
      }
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.campaignOstNeedsUnlock = false;
          this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), fadeMs, false);
        }).catch(() => {
          this.campaignOstNeedsUnlock = true;
        });
      } else {
        this._fadeCampaignOstTo(targetVol, fadeMs, false);
      }
    }

    playCampaignOst(ostKey, opts = {}) {
      const cfg = CAMPAIGN_OST_CONFIG[ostKey];
      if (!cfg) return;
      const fadeMs = Number.isFinite(opts.fadeMs) ? opts.fadeMs : 420;
      const restart = !!opts.restart;

      // Smoothly silence lobby BGM while Campaign OST is active
      this.bgmNeedsUnlock = false;
      this._fadeBgmTo(0, 240, true);

      const el = this._ensureCampaignOstElement();
      if (!el) return;

      const sameTrack = this.campaignOstKey === ostKey && !restart;
      this.campaignOstKey = ostKey;
      if (ostKey !== 'ost_ending') this.campaignOstSwelled = false;

      if (!sameTrack) {
        el.loop = cfg.loop !== false;
        el.src = cfg.url;
        el.currentTime = 0;
        el.load();
        if (this.musicEnabled) {
          this._playActiveCampaignOst(true, fadeMs);
        }
      } else if (this.musicEnabled) {
        if (el.paused) this._playActiveCampaignOst(true, fadeMs);
        else this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), fadeMs, false);
      }
    }

    swellEndingOst(durationMs = 900) {
      if (this.campaignOstKey !== 'ost_ending') {
        this.playCampaignOst('ost_ending', { fadeMs: 400 });
      }
      this.campaignOstSwelled = true;
      if (this.musicEnabled && this.campaignOstAudio) {
        this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), durationMs, false);
      }
    }

    stopCampaignOst(fadeMs = 320) {
      this.stopStoryVoice();
      this.campaignOstKey = null;
      this.campaignOstSwelled = false;
      this.campaignOstNeedsUnlock = false;
      this._fadeCampaignOstTo(0, fadeMs, true);
    }

    // === STORY VOICEOVER ENGINE (DARK CATHEDRAL REVERB + AUTO 35% OST DUCK) ===
    _ensureCathedralReverb() {
      if (this.cathedralConvolver || !this.ctx || !this.ctx.createConvolver) return this.cathedralConvolver;
      const sr = this.ctx.sampleRate;
      const duration = 2.0;
      const len = Math.floor(sr * duration);
      const impulse = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, 3.2);
          const white = Math.random() * 2 - 1;
          // Dark cathedral lowpass damping
          lp = lp * 0.72 + white * 0.28;
          data[i] = lp * env * 0.65;
        }
      }
      const conv = this.ctx.createConvolver();
      conv.buffer = impulse;
      this.cathedralConvolver = conv;
      return conv;
    }

    setStoryVoiceMuted(muted) {
      this.storyVoiceMuted = !!muted;
      writeStorage('km_story_voice_muted', this.storyVoiceMuted ? '1' : '0');
      if (this.storyVoiceMuted) {
        this.stopStoryVoice();
      }
      return this.storyVoiceMuted;
    }

    isStoryVoiceMuted() {
      return this.storyVoiceMuted;
    }

    stopStoryVoice() {
      this.activeVoiceToken++;
      if (this.activeVoiceSource) {
        try {
          this.activeVoiceSource.onended = null;
          this.activeVoiceSource.stop();
        } catch {}
        this.activeVoiceSource = null;
      }
      if (this.storyVoiceDucked) {
        this.storyVoiceDucked = false;
        if (this.campaignOstKey && this.musicEnabled) {
          this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), 380, false);
        }
      }
    }

    async playStoryVoice(url, onEnd) {
      this.stopStoryVoice();
      if (!url || this.storyVoiceMuted) return;
      this.init();
      if (!this.ctx || !this.compressor) return;

      const myToken = ++this.activeVoiceToken;
      try {
        let buf = this.voiceBuffers[url];
        if (!buf) {
          const fetchUrl = url.includes('?') ? `${url}&v=31` : `${url}?v=31`;
          const res = await fetch(fetchUrl);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (myToken !== this.activeVoiceToken) return;
          buf = await this.ctx.decodeAudioData(arr);
          this.voiceBuffers[url] = buf;
        }
        if (myToken !== this.activeVoiceToken || this.storyVoiceMuted) return;

        // Duck Campaign OST by ~35% while narrator/character speaks
        this.storyVoiceDucked = true;
        if (this.campaignOstKey && this.musicEnabled) {
          this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), 200, false);
        }

        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        // Very light pitch warmth (0.97) — completely natural human cadence, zero robotic stretch
        src.playbackRate.setValueAtTime(0.97, now);

        // Clean studio broadcast EQ (warm natural baritone, zero hollow echo)
        const bassBoost = this.ctx.createBiquadFilter();
        bassBoost.type = 'lowshelf';
        bassBoost.frequency.setValueAtTime(160, now);
        bassBoost.gain.setValueAtTime(3.0, now);

        const smoothHighs = this.ctx.createBiquadFilter();
        smoothHighs.type = 'highshelf';
        smoothHighs.frequency.setValueAtTime(6000, now);
        smoothHighs.gain.setValueAtTime(-1.5, now);

        const voiceGain = this.ctx.createGain();
        voiceGain.gain.setValueAtTime(1.02, now);

        src.connect(bassBoost);
        bassBoost.connect(smoothHighs);
        smoothHighs.connect(voiceGain);
        voiceGain.connect(this.compressor);

        this.activeVoiceSource = src;
        src.onended = () => {
          if (myToken !== this.activeVoiceToken) return;
          this.activeVoiceSource = null;
          this.storyVoiceDucked = false;
          if (this.campaignOstKey && this.musicEnabled) {
            this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), 420, false);
          }
          if (typeof onEnd === 'function') onEnd();
        };
        src.start(0);
      } catch {
        if (myToken === this.activeVoiceToken && this.storyVoiceDucked) {
          this.storyVoiceDucked = false;
          if (this.campaignOstKey && this.musicEnabled) {
            this._fadeCampaignOstTo(this._getTargetCampaignOstVolume(), 300, false);
          }
        }
      }
    }

    // Legacy compatibility no-ops (use setMusicContext('title'|'submenu'|'battle'|'boss'))
    startBgm() {}
    stopBgm() {}
  }

  window.GameAudio = new GameAudio();
  window.AudioEngine = window.GameAudio;
})();
