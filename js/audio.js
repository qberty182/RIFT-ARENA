/* RIFT ARENA - Web Audio engine.
   Weapons, impacts, pickups and UI sounds use free CC0 recordings (Free Firearm Sound Library,
   Battle at Sea, OpenGameArt foley) embedded in js/sfx-data.js so they also load over file://.
   World sounds get a small procedural reverb send for spatial depth. The synthesized voices
   remain as a fallback and for stingers. */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Real CC0 recordings mixed into the game sounds: Free Firearm Sound Library gunshots,
  // Battle at Sea cannons, real explosions, metal foley, footsteps and human grunts.
  // `rms` is the loudness target after normalisation.
  // Layer keys: sample (in RA.SFX_DATA), gain, delay, start, dur, fade, rate ([min,max] or number),
  // window ([min,max] random start offsets), peak (normalisation ceiling) and reverb (wet send).
  const SAMPLE_SOUNDS = {
    mg: {
      rms: 0.19,
      variants: [
        [{ sample: 'mg_a', dur: 0.18, fade: 0.07, rate: [0.97, 1.05], peak: 1.0, reverb: 0.05 }],
        [{ sample: 'mg_b', dur: 0.17, fade: 0.065, rate: [0.97, 1.05], peak: 1.0, reverb: 0.05 }],
      ],
    },
    shotgun: {
      rms: 0.3,
      layers: [
        { sample: 'shotgun_blast', dur: 0.42, fade: 0.16, rate: [0.96, 1.04], peak: 1.05, reverb: 0.24 },
        { sample: 'thud', dur: 0.24, fade: 0.1, gain: 0.55, peak: 0.8 },
      ],
    },
    rocket: {
      rms: 0.26,
      layers: [
        { sample: 'rocket_fire', dur: 0.8, fade: 0.3, rate: [0.92, 1.0], peak: 1.0, reverb: 0.26 },
        { sample: 'thud', dur: 0.26, fade: 0.11, gain: 0.5, peak: 0.8 },
      ],
    },
    rail: {
      rms: 0.34,
      layers: [
        { sample: 'rail_shot', dur: 0.95, fade: 0.36, rate: [1.0, 1.04], peak: 1.05, reverb: 0.3 },
        // Kenney laserLarge layer keeps the railgun sounding like a sci-fi energy weapon.
        { sample: 'sci_rail', dur: 0.6, fade: 0.26, gain: 0.62, delay: 0.015, rate: [1.02, 1.08], peak: 0.9, reverb: 0.16 },
        { sample: 'hit_tick', dur: 0.09, fade: 0.03, gain: 0.42, delay: 0.008, rate: 1.2, peak: 0.8 },
      ],
    },
    plasma: {
      rms: 0.17,
      variants: [
        [
          { sample: 'plasma_a', dur: 0.13, fade: 0.05, rate: [0.96, 1.08], reverb: 0.05 },
          { sample: 'sci_laser_a', dur: 0.16, fade: 0.07, gain: 0.55, rate: [0.98, 1.08], peak: 0.85 },
        ],
        [
          { sample: 'plasma_b', dur: 0.13, fade: 0.05, rate: [0.96, 1.08], reverb: 0.05 },
          { sample: 'sci_laser_b', dur: 0.16, fade: 0.07, gain: 0.55, rate: [0.98, 1.08], peak: 0.85 },
        ],
        [
          { sample: 'plasma_c', dur: 0.13, fade: 0.05, rate: [0.96, 1.08], reverb: 0.05 },
          { sample: 'sci_laser_c', dur: 0.16, fade: 0.07, gain: 0.55, rate: [0.98, 1.08], peak: 0.85 },
        ],
      ],
    },
    lightning: {
      rms: 0.18,
      variants: [
        [
          { sample: 'spark_a', dur: 0.08, fade: 0.025, rate: [0.9, 1.12], peak: 0.98, reverb: 0.04 },
          { sample: 'sci_zap', window: [0.12, 0.38], dur: 0.07, fade: 0.025, gain: 0.5, rate: [0.95, 1.1] },
        ],
        [
          { sample: 'spark_b', dur: 0.075, fade: 0.025, rate: [0.95, 1.18], peak: 0.98, reverb: 0.04 },
          { sample: 'sci_zap', window: [0.16, 0.42], dur: 0.075, fade: 0.025, gain: 0.5, rate: [1.04, 1.2] },
        ],
        [
          { sample: 'spark_a', dur: 0.07, fade: 0.022, rate: [1.02, 1.2], gain: 0.9, peak: 0.98 },
          { sample: 'spark_b', dur: 0.06, fade: 0.02, rate: [1.15, 1.35], gain: 0.55, delay: 0.012 },
          { sample: 'sci_field', window: [0.08, 0.24], dur: 0.065, fade: 0.024, gain: 0.4, rate: [1.15, 1.35] },
        ],
      ],
    },
    explosion: {
      rms: 0.32,
      variants: [
        [{ sample: 'explosion_a', dur: 1.55, fade: 0.5, rate: [0.95, 1.02], peak: 1.0, reverb: 0.36 }],
        [{ sample: 'explosion_b', dur: 1.4, fade: 0.45, rate: [0.96, 1.04], peak: 1.0, reverb: 0.36 }],
      ],
    },
    wallHit: {
      rms: 0.16,
      variants: [
        [{ sample: 'wall_a', dur: 0.14, fade: 0.045, rate: [0.88, 1.12], peak: 0.98, reverb: 0.1 }],
        [{ sample: 'wall_b', dur: 0.2, fade: 0.06, rate: [0.9, 1.1], peak: 0.98, reverb: 0.12 }],
        [{ sample: 'wall_c', dur: 0.15, fade: 0.05, rate: [0.92, 1.1], peak: 0.98, reverb: 0.1 }],
      ],
    },
    hitmarker: {
      rms: 0.12,
      layers: [{ sample: 'hit_tick', dur: 0.06, fade: 0.022, rate: [1.02, 1.1], peak: 0.9 }],
    },
    kill: {
      rms: 0.18,
      layers: [
        { sample: 'pickup_clink', dur: 0.14, fade: 0.05, rate: [1.16, 1.26], peak: 0.95 },
        { sample: 'hit_tick', dur: 0.07, fade: 0.025, gain: 0.55, delay: 0.03, rate: 1.3, peak: 0.85 },
      ],
    },
    jump: {
      rms: 0.12,
      layers: [
        { sample: 'cloth', dur: 0.19, fade: 0.07, rate: [1.0, 1.12], reverb: 0.02 },
        { sample: 'leather', dur: 0.12, fade: 0.04, gain: 0.45, delay: 0.012, peak: 0.9 },
      ],
    },
    land: {
      rms: 0.24,
      layers: [
        { sample: 'thud', dur: 0.26, fade: 0.1, rate: [0.94, 1.04], reverb: 0.04 },
        { sample: 'leather', dur: 0.14, fade: 0.05, gain: 0.5, delay: 0.008, peak: 0.9 },
        { sample: 'step_b', dur: 0.09, fade: 0.03, gain: 0.35, delay: 0.02, peak: 0.9 },
      ],
    },
    step: {
      rms: 0.2,
      variants: [
        [{ sample: 'step_a', dur: 0.11, fade: 0.03, rate: [0.95, 1.05], peak: 1.0 }],
        [{ sample: 'step_b', dur: 0.12, fade: 0.03, rate: [0.95, 1.05], peak: 1.0 }],
        [{ sample: 'step_c', dur: 0.12, fade: 0.03, rate: [0.95, 1.05], peak: 1.0 }],
        [{ sample: 'step_d', dur: 0.1, fade: 0.03, rate: [0.95, 1.05], peak: 1.0 }],
      ],
    },
    pad: {
      rms: 0.24,
      layers: [
        { sample: 'pad_launch', dur: 0.85, fade: 0.28, rate: [0.96, 1.02], peak: 1.0, reverb: 0.2 },
        { sample: 'thud', dur: 0.24, fade: 0.1, gain: 0.45, delay: 0.01, peak: 0.8 },
      ],
    },
    pickup: {
      rms: 0.2,
      variants: [
        [
          { sample: 'pickup_clink', dur: 0.15, fade: 0.05, rate: [1.02, 1.08], peak: 0.95, reverb: 0.06 },
          { sample: 'power_charge', start: 0.06, dur: 0.34, fade: 0.14, gain: 0.4, delay: 0.015, peak: 0.8 },
        ],
        [
          { sample: 'pickup_clink', dur: 0.15, fade: 0.05, rate: [0.94, 0.99], peak: 0.95, reverb: 0.06 },
          { sample: 'power_charge', start: 0.1, dur: 0.36, fade: 0.14, gain: 0.4, delay: 0.015, peak: 0.8 },
        ],
      ],
    },
    pickupWeapon: {
      rms: 0.22,
      layers: [
        { sample: 'weapon_cock', dur: 0.36, fade: 0.09, rate: [1.0, 1.05], peak: 0.95, reverb: 0.07 },
        { sample: 'mag_in', dur: 0.2, fade: 0.05, gain: 0.6, delay: 0.09, peak: 0.95 },
        { sample: 'pickup_clink', dur: 0.13, fade: 0.04, gain: 0.4, delay: 0.04, peak: 0.9 },
      ],
    },
    switch: {
      rms: 0.16,
      variants: [
        [{ sample: 'switch_click', dur: 0.16, fade: 0.05, rate: [1.0, 1.08], peak: 0.95, reverb: 0.05 }],
        [{ sample: 'weapon_cock', dur: 0.16, fade: 0.05, rate: [1.1, 1.2], peak: 0.95, reverb: 0.05 }],
      ],
    },
    empty: {
      rms: 0.18,
      layers: [
        { sample: 'empty_click', dur: 0.1, fade: 0.03, rate: [0.94, 1.0], peak: 0.95 },
        { sample: 'hit_tick', dur: 0.07, fade: 0.025, gain: 0.5, delay: 0.05, rate: [0.9, 0.98], peak: 0.85 },
      ],
    },
    hurt: {
      rms: 0.24,
      variants: [
        [{ sample: 'pain_a', dur: 0.42, fade: 0.1, rate: [0.96, 1.04], peak: 1.0, reverb: 0.08 }],
        [{ sample: 'pain_b', dur: 0.55, fade: 0.12, rate: [0.96, 1.04], peak: 1.0, reverb: 0.08 }],
        [{ sample: 'pain_c', dur: 0.5, fade: 0.12, rate: [0.96, 1.04], peak: 1.0, reverb: 0.08 }],
      ],
    },
    armorHit: {
      rms: 0.16,
      layers: [
        { sample: 'armor_clink', dur: 0.2, fade: 0.06, rate: [1.0, 1.08], peak: 0.95, reverb: 0.08 },
        { sample: 'hit_tick', dur: 0.06, fade: 0.022, gain: 0.35, delay: 0.004, rate: 1.1, peak: 0.85 },
      ],
    },
    death: {
      rms: 0.28,
      layers: [
        { sample: 'death', dur: 0.68, fade: 0.2, rate: [0.98, 1.04], peak: 1.0, reverb: 0.1 },
        { sample: 'thud', dur: 0.28, fade: 0.11, gain: 0.55, delay: 0.08, peak: 0.8 },
      ],
    },
    respawn: {
      rms: 0.2,
      layers: [
        { sample: 'respawn', dur: 1.0, fade: 0.32, rate: [0.98, 1.04], peak: 1.0, reverb: 0.24 },
        { sample: 'power_charge', start: 0.08, dur: 0.3, fade: 0.12, gain: 0.45, delay: 0.06, peak: 0.8 },
      ],
    },
    uiClick: { rms: 0.11, layers: [{ sample: 'ui_click', dur: 0.085, fade: 0.03, rate: [0.98, 1.04], peak: 0.95 }] },
    uiHover: { rms: 0.06, layers: [{ sample: 'ui_hover', dur: 0.05, fade: 0.02, rate: [0.98, 1.05], peak: 0.95 }] },
  };

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfx = null;
      this.ambientGain = null;
      this.reverb = null;
      this.reverbSend = null;
      this.reverbReturn = null;
      this.noiseBuffer = null;
      this.volume = 0.7;
      this._ambientStarted = false;
      // Metal soundtrack (js/music.js + js/music-data.js). Created in init() once the
      // AudioContext exists; the fields below hold settings requested before that.
      this.music = null;
      this.musicTrack = 'menu';
      this.musicVolume = 0.55;
      this.musicDucked = false;
      this.announcer = null;
      this.buffers = {};
      this._decodeStarted = false;
      this._samplesReady = false;
      this._sampleTotal = 0;
      this._sampleLoaded = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
        return;
      }
      const ctx = this.ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 22;
      comp.ratio.value = 7;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);

      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(comp);

      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.master);

      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.0;
      this.ambientGain.connect(this.master);

      // Small procedural room reverb. World sounds send a little of themselves here,
      // which glues gunfire and explosions into the arena instead of sounding dry.
      this.reverb = ctx.createConvolver();
      this.reverb.normalize = true;
      this.reverb.buffer = this._makeImpulse(1.5, 3.1);
      this.reverbReturn = ctx.createGain();
      this.reverbReturn.gain.value = 0.55;
      this.reverb.connect(this.reverbReturn);
      this.reverbReturn.connect(this.master);
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 1;
      this.reverbSend.connect(this.reverb);

      // 2 seconds of white noise, reused by every noise-based sound.
      const len = Math.floor(ctx.sampleRate * 2);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this._decodeSamples();
      this._setupMusic();
      this._setupAnnouncer();
      this._startAmbient();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }

    // Create the metal soundtrack engine (if js/music.js + js/music-data.js are loaded).
    // Runs after master / sfx exist, so musicGain -> master -> compressor -> destination.
    _setupMusic() {
      if (this.music || !this.ctx) return;
      const MusicEngine = RA.MusicEngine || RA.Music;
      if (typeof MusicEngine !== 'function') return;
      if (!RA.MUSIC_DATA || typeof RA.MUSIC_DATA !== 'object') return; // no soundtrack data loaded
      try {
        this.music = new MusicEngine(this, {
          track: this.musicTrack || 'menu',
          volume: this.musicVolume,
          ducked: this.musicDucked,
        });
      } catch (e) {
        this.music = null; // soundtrack is optional: never break the game's audio for it
      }
    }

    // Demonic arena announcer (kill streaks / multi-kills): js/announcer.js + js/announcer-data.js.
    _setupAnnouncer() {
      if (this.announcer || !this.ctx) return;
      const Announcer = RA.Announcer;
      if (typeof Announcer !== 'function' || !RA.ANNOUNCER_DATA) return;
      try {
        this.announcer = new Announcer(this);
      } catch (e) {
        this.announcer = null; // announcer is optional: never break game audio
      }
    }

    sayAnnouncer(name) {
      if (!this.announcer) this._setupAnnouncer();
      if (this.announcer && typeof this.announcer.say === 'function') return this.announcer.say(name);
      return false;
    }

    // Short stereo impulse response: darkening noise tail plus a few early reflections.
    _makeImpulse(seconds, decay) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      const taps = [0.011, 0.019, 0.029, 0.043, 0.061];
      for (let c = 0; c < 2; c++) {
        const ch = ir.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          lp = lp * 0.74 + (Math.random() * 2 - 1) * 0.26;
          ch[i] = lp * Math.pow(1 - t, decay);
        }
        // A handful of discrete slap-backs give the tail a metallic arena character.
        taps.forEach((tap, k) => {
          const i = Math.floor((tap + c * 0.0037) * ctx.sampleRate);
          if (i < len) ch[i] += (k % 2 ? -0.5 : 0.6) * Math.pow(0.72, k);
        });
      }
      return ir;
    }

    // Decode the embedded CC0 Ogg samples once. Any failure silently falls back to synthesis.
    _decodeSamples() {
      if (this._decodeStarted || !this.ctx || typeof atob !== 'function') return;
      this._decodeStarted = true;
      const data = RA.SFX_DATA;
      if (!data) { this._samplesReady = true; return; }
      const ctx = this.ctx;
      const keys = Object.keys(data);
      this._sampleTotal = keys.length;
      if (!keys.length) { this._samplesReady = true; return; }

      const finish = () => {
        this._sampleLoaded++;
        if (this._sampleLoaded >= this._sampleTotal) this._samplesReady = true;
      };
      const store = (key, buffer) => {
        let peak = 0, sum = 0, n = 0;
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          const ch = buffer.getChannelData(c);
          for (let i = 0; i < ch.length; i++) {
            const v = ch[i];
            const a = v < 0 ? -v : v;
            if (a > peak) peak = a;
            sum += v * v;
          }
          n += ch.length;
        }
        const rms = Math.sqrt(sum / Math.max(1, n));
        this.buffers[key] = { buffer, rms: rms || 0.1, peak: peak || 0.5 };
        finish();
      };

      for (const key of keys) {
        let raw;
        try {
          const bin = atob(data[key]);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          raw = bytes.buffer;
        } catch (e) { finish(); continue; }
        let settled = false;
        const ok = (buf) => { if (settled || !buf) return; settled = true; store(key, buf); };
        const fail = () => { if (settled) return; settled = true; finish(); };
        try {
          const ret = ctx.decodeAudioData(raw, ok, fail);
          if (ret && typeof ret.then === 'function') ret.then(ok, fail);
        } catch (e) { fail(); }
      }
    }

    _playSampleLayer(def, layer, vol, pan, rateMul) {
      const info = this.buffers[layer.sample];
      if (!info) return false;
      const ctx = this.ctx, buf = info.buffer;
      const t = ctx.currentTime + (layer.delay || 0);
      let rate = Array.isArray(layer.rate)
        ? layer.rate[0] + Math.random() * (layer.rate[1] - layer.rate[0])
        : (layer.rate || 1);
      rate = clamp(rate * rateMul, 0.25, 4);
      let offset = layer.start || 0;
      if (layer.window) offset = layer.window[0] + Math.random() * Math.max(0, layer.window[1] - layer.window[0]);
      offset = clamp(offset, 0, Math.max(0, buf.duration - 0.01));
      const avail = Math.max(0.01, buf.duration - offset);
      const slice = Math.min(layer.dur || avail, avail);
      const dur = slice / rate;

      // Normalise by measured RMS and cap by peak so layered samples stay balanced.
      const target = def.rms * (layer.gain === undefined ? 1 : layer.gain);
      const scale = Math.min(target / Math.max(0.002, info.rms), (layer.peak || 0.9) / Math.max(0.02, info.peak));
      const level = vol * scale;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      const end = t + dur;
      const atk = Math.min(0.003, dur * 0.15);
      const fade = Math.min(Math.max(0.004, layer.fade || 0.012), dur * 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t + atk);
      if (end - fade > t + atk + 0.004) g.gain.setValueAtTime(Math.max(0.0002, level), end - fade);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      src.connect(g);
      this._route(g, pan + (layer.pan || 0), this.sfx);
      if (layer.reverb && this.reverbSend) {
        const send = ctx.createGain();
        send.gain.value = layer.reverb;
        g.connect(send);
        send.connect(this.reverbSend);
      }
      src.start(t, offset, slice);
      return true;
    }

    _playSample(name, vol, pan, rateMul) {
      const def = SAMPLE_SOUNDS[name];
      if (!def) return false;
      const set = def.variants
        ? def.variants[(Math.random() * def.variants.length) | 0]
        : def.layers;
      if (!set || !set.length) return false;
      let played = false;
      for (let i = 0; i < set.length; i++) {
        if (this._playSampleLayer(def, set[i], vol, pan, rateMul)) played = true;
      }
      return played;
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.volume, t, 0.04);
      }
    }

    // ------------------------------------------------------------- metal soundtrack
    // All are safe to call before init() (audio.js remembers the request and applies it in
    // _setupMusic) and when js/music.js / js/music-data.js are not loaded (no-ops).
    setMusicTrack(name) {
      const known = (RA.MUSIC_DATA && Object.prototype.hasOwnProperty.call(RA.MUSIC_DATA, name)) ||
        name === 'menu' || name === 'rift' || name === 'jungle';
      if (!known) return false;
      this.musicTrack = name;
      if (this.music && typeof this.music.setTrack === 'function') this.music.setTrack(name);
      return true;
    }

    setMusicVolume(v) {
      v = Number(v);
      if (!isFinite(v)) v = 0.55;
      this.musicVolume = Math.max(0, Math.min(1, v));
      if (this.music && typeof this.music.setVolume === 'function') this.music.setVolume(this.musicVolume);
      return this.musicVolume;
    }

    setMusicDucked(on) {
      this.musicDucked = !!on;
      if (this.music && typeof this.music.setDucked === 'function') this.music.setDucked(this.musicDucked);
      return this.musicDucked;
    }

    _startAmbient() {
      if (this._ambientStarted || !this.ctx) return;
      this._ambientStarted = true;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const g = this.ambientGain;
      // With the metal soundtrack playing, the reactor drone is pulled back (~-7 dB) so the
      // two low-end beds don't fight; without a soundtrack it keeps its original level.
      const level = this.music ? 0.09 : 0.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 3.0);

      // Deep two-note reactor drone.
      [55, 82.41, 110.3].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 2 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const og = ctx.createGain();
        og.gain.value = i === 2 ? 0.08 : 0.22;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.07 + i * 0.031;
        const lfoG = ctx.createGain();
        lfoG.gain.value = og.gain.value * 0.55;
        lfo.connect(lfoG);
        lfoG.connect(og.gain);
        osc.connect(og);
        og.connect(g);
        osc.start(t);
        lfo.start(t);
      });

      // Filtered wind / reactor hiss.
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 240;
      filt.Q.value = 0.7;
      const ng = ctx.createGain();
      ng.gain.value = 0.16;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 0.08;
      lfo.connect(lfoG);
      lfoG.connect(ng.gain);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(g);
      src.start(t);
      lfo.start(t);
    }

    _panner(pan) {
      if (!this.ctx.createStereoPanner) return null;
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      return p;
    }

    _route(node, pan, bus) {
      const p = this._panner(pan);
      if (p) {
        node.connect(p);
        p.connect(bus || this.sfx);
      } else {
        node.connect(bus || this.sfx);
      }
    }

    // Oscillator blip with an exponential pitch sweep and decay envelope.
    _osc(opts) {
      const ctx = this.ctx;
      const t = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(1, opts.f0), t);
      if (opts.f1 && opts.f1 !== opts.f0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), t + opts.dur);
      }
      const g = ctx.createGain();
      const peak = Math.max(0.0002, opts.gain || 0.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
      let last = osc;
      if (opts.lp) {
        const f = ctx.createBiquadFilter();
        f.type = opts.filterType || 'lowpass';
        f.frequency.value = opts.lp;
        f.Q.value = opts.q || 0.8;
        last.connect(f);
        last = f;
      }
      last.connect(g);
      this._route(g, opts.pan, opts.bus);
      osc.start(t);
      osc.stop(t + opts.dur + 0.03);
    }

    // Filtered noise burst.
    _noise(opts) {
      const ctx = this.ctx;
      const t = ctx.currentTime + (opts.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const offset = Math.random() * 0.8;
      const f = ctx.createBiquadFilter();
      f.type = opts.type || 'lowpass';
      f.Q.value = opts.q || 0.7;
      f.frequency.setValueAtTime(Math.max(20, opts.f0 || 1200), t);
      if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
      const g = ctx.createGain();
      const peak = Math.max(0.0002, opts.gain || 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
      src.connect(f);
      f.connect(g);
      this._route(g, opts.pan, opts.bus);
      src.start(t, offset, opts.dur + 0.05);
    }

    play(name, opts) {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const o = opts || {};
      const vol = o.vol === undefined ? 1 : o.vol;
      if (vol <= 0.005) return;
      const pan = o.pan || 0;
      const r = o.rate || 1;
      const v = vol;
      // Prefer the decoded CC0 samples; fall back to synthesis until they are ready.
      if (SAMPLE_SOUNDS[name] && this._playSample(name, v, pan, r)) return;
      switch (name) {
        case 'mg':
          this._noise({ f0: 2600 * r, f1: 700 * r, dur: 0.055, gain: 0.3 * v, pan, type: 'bandpass', q: 0.8 });
          this._osc({ type: 'square', f0: 135 * r, f1: 52 * r, dur: 0.075, gain: 0.2 * v, pan, lp: 600 });
          this._noise({ f0: 4800, f1: 2000, dur: 0.025, gain: 0.12 * v, pan, type: 'highpass' });
          break;
        case 'shotgun':
          this._noise({ f0: 1900, f1: 130, dur: 0.34, gain: 0.82 * v, pan, type: 'lowpass' });
          this._noise({ f0: 5200, f1: 1400, dur: 0.07, gain: 0.34 * v, pan, type: 'highpass' });
          this._osc({ type: 'sine', f0: 105 * r, f1: 36, dur: 0.3, gain: 0.66 * v, pan });
          this._noise({ f0: 3000, f1: 900, dur: 0.16, gain: 0.16 * v, pan, type: 'bandpass', delay: 0.38, q: 2.5 });
          this._osc({ type: 'square', f0: 190, f1: 110, dur: 0.04, gain: 0.1 * v, pan, delay: 0.4, lp: 900 });
          break;
        case 'rocket':
          this._noise({ f0: 2400, f1: 150, dur: 0.46, gain: 0.44 * v, pan, type: 'bandpass', q: 0.6 });
          this._osc({ type: 'sawtooth', f0: 175 * r, f1: 48, dur: 0.36, gain: 0.26 * v, pan, lp: 700 });
          this._osc({ type: 'sine', f0: 92, f1: 38, dur: 0.32, gain: 0.4 * v, pan });
          break;
        case 'explosion':
          this._noise({ f0: 1600, f1: 55, dur: 1.0, gain: 1.05 * v, pan, type: 'lowpass', q: 0.9 });
          this._noise({ f0: 3400, f1: 380, dur: 0.26, gain: 0.42 * v, pan, type: 'bandpass', q: 0.6 });
          this._osc({ type: 'sine', f0: 122 * r, f1: 25, dur: 0.82, gain: 0.92 * v, pan });
          this._osc({ type: 'sawtooth', f0: 72 * r, f1: 30, dur: 0.38, gain: 0.3 * v, pan, lp: 220 });
          break;
        case 'rail':
          this._osc({ type: 'sawtooth', f0: 2600 * r, f1: 150, dur: 0.3, gain: 0.25 * v, pan, filterType: 'bandpass', lp: 1800, q: 1.4 });
          this._osc({ type: 'sine', f0: 1500 * r, f1: 70, dur: 0.38, gain: 0.34 * v, pan });
          this._noise({ f0: 7000, f1: 2500, dur: 0.09, gain: 0.26 * v, pan, type: 'highpass' });
          this._osc({ type: 'sawtooth', f0: 1100 * r, f1: 90, dur: 0.28, gain: 0.1 * v, pan, delay: 0.11, filterType: 'bandpass', lp: 1400, q: 2 });
          this._osc({ type: 'sine', f0: 420 * r, f1: 50, dur: 0.45, gain: 0.18 * v, pan, delay: 0.05 });
          break;
        case 'plasma':
          this._osc({ type: 'square', f0: 940 * r, f1: 260, dur: 0.085, gain: 0.13 * v, pan, lp: 2400 });
          this._osc({ type: 'sine', f0: 1700 * r, f1: 430, dur: 0.09, gain: 0.14 * v, pan });
          this._noise({ f0: 3800, f1: 1400, dur: 0.05, gain: 0.09 * v, pan, type: 'bandpass', q: 1.2 });
          break;
        case 'lightning':
          this._noise({ f0: 3800 * r, f1: 1900 * r, dur: 0.065, gain: 0.2 * v, pan, type: 'bandpass', q: 2.2 });
          this._osc({ type: 'sawtooth', f0: 150 * r, f1: 120 * r, dur: 0.07, gain: 0.1 * v, pan, lp: 1100 });
          this._osc({ type: 'sine', f0: 2300 * r, f1: 1700 * r, dur: 0.055, gain: 0.05 * v, pan });
          break;
        case 'hitmarker':
          this._osc({ type: 'square', f0: 1300, f1: 1100, dur: 0.035, gain: 0.09 * v, lp: 3000 });
          this._noise({ f0: 5000, f1: 3000, dur: 0.025, gain: 0.07 * v, type: 'highpass' });
          break;
        case 'kill':
          this._osc({ type: 'triangle', f0: 880, f1: 880, dur: 0.1, gain: 0.16 * v });
          this._osc({ type: 'triangle', f0: 1320, f1: 1320, dur: 0.2, gain: 0.16 * v, delay: 0.07 });
          this._noise({ f0: 6000, f1: 3000, dur: 0.08, gain: 0.08 * v, type: 'highpass' });
          break;
        case 'pickup':
          this._osc({ type: 'triangle', f0: 620 * r, f1: 620 * r, dur: 0.09, gain: 0.16 * v, pan });
          this._osc({ type: 'triangle', f0: 820 * r, f1: 820 * r, dur: 0.09, gain: 0.16 * v, pan, delay: 0.06 });
          this._osc({ type: 'triangle', f0: 1240 * r, f1: 1240 * r, dur: 0.16, gain: 0.15 * v, pan, delay: 0.12 });
          break;
        case 'pickupWeapon':
          this._osc({ type: 'sawtooth', f0: 196, f1: 196, dur: 0.12, gain: 0.11 * v, pan, lp: 1400 });
          this._osc({ type: 'triangle', f0: 392 * r, f1: 392 * r, dur: 0.12, gain: 0.17 * v, pan, delay: 0.07 });
          this._osc({ type: 'triangle', f0: 587 * r, f1: 587 * r, dur: 0.2, gain: 0.17 * v, pan, delay: 0.14 });
          this._noise({ f0: 3000, f1: 1200, dur: 0.12, gain: 0.08 * v, pan, type: 'bandpass', delay: 0.06 });
          break;
        case 'switch':
          this._noise({ f0: 2600, f1: 900, dur: 0.045, gain: 0.16 * v, pan, type: 'bandpass', q: 2 });
          this._osc({ type: 'square', f0: 230, f1: 150, dur: 0.04, gain: 0.08 * v, pan, lp: 900, delay: 0.05 });
          break;
        case 'empty':
          this._noise({ f0: 3200, f1: 1600, dur: 0.035, gain: 0.18 * v, pan, type: 'bandpass', q: 3 });
          this._osc({ type: 'square', f0: 180, f1: 120, dur: 0.04, gain: 0.07 * v, pan, lp: 800, delay: 0.04 });
          break;
        case 'jump':
          this._noise({ f0: 380, f1: 1100, dur: 0.12, gain: 0.13 * v, pan, type: 'bandpass', q: 1 });
          break;
        case 'land':
          this._noise({ f0: 260, f1: 70, dur: 0.14, gain: 0.24 * v, pan, type: 'lowpass' });
          this._osc({ type: 'sine', f0: 92, f1: 48, dur: 0.13, gain: 0.26 * v, pan });
          break;
        case 'step':
          this._noise({ f0: 260 * r, f1: 110 * r, dur: 0.055, gain: 0.11 * v, pan, type: 'lowpass' });
          this._osc({ type: 'sine', f0: 78 * r, f1: 45 * r, dur: 0.06, gain: 0.1 * v, pan });
          break;
        case 'pad':
          this._osc({ type: 'sawtooth', f0: 160, f1: 1250, dur: 0.34, gain: 0.19 * v, pan, filterType: 'bandpass', lp: 1600, q: 1.5 });
          this._osc({ type: 'sine', f0: 220, f1: 1900, dur: 0.34, gain: 0.2 * v, pan });
          this._noise({ f0: 500, f1: 4200, dur: 0.36, gain: 0.3 * v, pan, type: 'bandpass', q: 1.1 });
          break;
        case 'heartbeat':
          this._osc({ type: 'sine', f0: 68, f1: 42, dur: 0.17, gain: 0.42 * v, lp: 180 });
          this._osc({ type: 'sine', f0: 56, f1: 34, dur: 0.22, gain: 0.3 * v, delay: 0.18, lp: 150 });
          break;
        case 'hurt':
          this._osc({ type: 'sawtooth', f0: 180, f1: 70, dur: 0.17, gain: 0.24 * v, pan, lp: 700 });
          this._noise({ f0: 900, f1: 220, dur: 0.16, gain: 0.26 * v, pan, type: 'lowpass' });
          break;
        case 'armorHit':
          this._osc({ type: 'triangle', f0: 1550, f1: 950, dur: 0.09, gain: 0.15 * v, pan });
          this._noise({ f0: 4200, f1: 1800, dur: 0.05, gain: 0.12 * v, pan, type: 'bandpass', q: 2.5 });
          break;
        case 'death':
          this._osc({ type: 'sawtooth', f0: 340, f1: 44, dur: 0.85, gain: 0.26 * v, pan, lp: 900 });
          this._noise({ f0: 1500, f1: 120, dur: 0.6, gain: 0.32 * v, pan, type: 'lowpass' });
          this._osc({ type: 'sine', f0: 82, f1: 35, dur: 0.6, gain: 0.34 * v, pan });
          break;
        case 'respawn':
          this._osc({ type: 'triangle', f0: 262, f1: 262, dur: 0.22, gain: 0.14 * v });
          this._osc({ type: 'triangle', f0: 392, f1: 392, dur: 0.22, gain: 0.14 * v, delay: 0.07 });
          this._osc({ type: 'triangle', f0: 523, f1: 523, dur: 0.3, gain: 0.15 * v, delay: 0.14 });
          this._noise({ f0: 800, f1: 4200, dur: 0.35, gain: 0.14 * v, type: 'bandpass' });
          break;
        case 'tick':
          this._osc({ type: 'square', f0: 660, f1: 660, dur: 0.11, gain: 0.18 * v, lp: 1800 });
          break;
        case 'tickHigh':
          this._osc({ type: 'square', f0: 990, f1: 990, dur: 0.2, gain: 0.2 * v, lp: 2400 });
          break;
        case 'fight':
          this._osc({ type: 'sawtooth', f0: 330, f1: 660, dur: 0.35, gain: 0.2 * v, lp: 1800 });
          this._osc({ type: 'square', f0: 660, f1: 1320, dur: 0.32, gain: 0.12 * v, lp: 2400 });
          this._noise({ f0: 600, f1: 5200, dur: 0.5, gain: 0.3 * v, type: 'bandpass' });
          break;
        case 'win':
          [392, 523, 659, 784].forEach((f, i) => this._osc({ type: 'triangle', f0: f, f1: f, dur: 0.42, gain: 0.2 * v, delay: i * 0.12 }));
          this._osc({ type: 'sine', f0: 1046, f1: 1046, dur: 0.65, gain: 0.17 * v, delay: 0.48 });
          break;
        case 'lose':
          [392, 349, 294, 220].forEach((f, i) => this._osc({ type: 'sawtooth', f0: f, f1: f, dur: 0.44, gain: 0.13 * v, delay: i * 0.16, lp: 1100 }));
          break;
        case 'uiClick':
          this._osc({ type: 'triangle', f0: 520, f1: 720, dur: 0.055, gain: 0.11 * v });
          break;
        case 'uiHover':
          this._noise({ f0: 3200, f1: 2400, dur: 0.025, gain: 0.05 * v, type: 'bandpass', q: 2 });
          break;
        default:
          break;
      }
    }
  }

  RA.AudioEngine = AudioEngine;
})();
