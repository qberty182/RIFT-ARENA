/* RIFT ARENA - metal soundtrack engine (RA.MusicEngine).
   Plays the five CC0-licensed metal tracks embedded in js/music-data.js (RA.MUSIC_DATA).
   All are by "nene" (OpenGameArt.org); credits, sources and edits are in sounds/CREDITS.md:
     menu    "Fight for Better Future"          (Rock/Metal)         looped as a whole
     rift    "Boss Battle #9 [Metal]"           (opening + loop)     loop from RA.MUSIC_META.rift.loopStart
     jungle  "Boss Battle #2 [Symphonic Metal]" (opening + loop)     loop from RA.MUSIC_META.jungle.loopStart
     battle7 "Boss Battle #7 (Metal)"           (looped as a whole)  loop from RA.MUSIC_META.battle7.loopStart
     battle8 "Boss Battle #8 Metal"             (opening + loop)     loop from RA.MUSIC_META.battle8.loopStart
   battle7 and battle8 are alternative battle tracks the player can pick in the settings;
   battle8 is also the automatic match track for Smältkatedralen (the cathedral map).
   The engine is created by AudioEngine.init() once the AudioContext exists (first user
   gesture), routes its own musicGain into audio.master (so the master volume and the
   master compressor still apply) and loops the current track. Switching tracks
   crossfades (~0.7 s). Decode/playback failures are swallowed: the game simply runs
   without music.

   API:
     new RA.MusicEngine(audio, { track, volume, ducked, fade, duckLevel })
     engine.setTrack('menu' | 'rift' | 'jungle' | 'battle7' | 'battle8') -> crossfade (safe before decode finishes)
     engine.setVolume(0..1)                        -> own music scale, default 0.55
     engine.setDucked(true | false)                -> duck to ~32 % while a dialog/pause is open
     engine.stop([fadeSeconds]) / engine.start()   -> halt / resume (start() resumes target track)
     engine.getState()                             -> diagnostics for tests
   Never throws if the context, the data or decoding is missing. */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const TRACKS = ['menu', 'rift', 'jungle', 'battle7', 'battle8'];
  const DEFAULT_TRACK = 'menu';
  const DEFAULT_VOLUME = 0.55;
  const DEFAULT_FADE = 0.7;
  const DEFAULT_DUCK = 0.32;

  const clamp01 = (v) => {
    v = Number(v);
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  };

  function base64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  class MusicEngine {
    constructor(audio, opts) {
      opts = opts || {};
      this.audio = audio || null;
      this.ctx = (audio && audio.ctx) || null;
      this.ready = false;
      this.playing = false;
      this.track = null;                      // track that is currently audible (or fading in)
      this.targetTrack = TRACKS.indexOf(opts.track) >= 0 ? opts.track : DEFAULT_TRACK;
      this.volume = clamp01(opts.volume === undefined ? DEFAULT_VOLUME : opts.volume);
      this.ducked = !!opts.ducked;
      this.duckLevel = opts.duckLevel === undefined ? DEFAULT_DUCK : clamp01(opts.duckLevel);
      this.fade = opts.fade === undefined ? DEFAULT_FADE : Math.max(0.05, Number(opts.fade) || DEFAULT_FADE);
      this.buffers = {};
      this.failed = {};
      this._voices = [];
      this._decoding = {};
      this._gain = null;
      this.gain = null;
      this._stopRequested = false;
      this._destroyed = false;
      this._decodedCount = 0;

      const ctx = this.ctx;
      if (!ctx || typeof ctx.createGain !== 'function' || typeof ctx.decodeAudioData !== 'function') {
        // No AudioContext yet: state is kept so audio.js can call setTrack/setVolume early.
        return;
      }
      try {
        const g = ctx.createGain();
        g.gain.value = this._targetGain();
        const dest = (audio && audio.master) || ctx.destination;
        g.connect(dest);
        this._gain = g;
        this.gain = g;
        this.ready = true;
      } catch (e) {
        this._gain = null;
        return;
      }
      this._startDecoding();
    }

    // ------------------------------------------------------------- internal helpers
    _targetGain() {
      return this.volume * (this.ducked ? this.duckLevel : 1);
    }

    _rampBus(smooth) {
      if (!this._gain || !this.ctx) return;
      const p = this._gain.gain;
      const t = this.ctx.currentTime;
      const target = this._targetGain();
      try {
        if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t);
        else { p.cancelScheduledValues(t); p.setValueAtTime(typeof p.value === 'number' ? p.value : target, t); }
        if (smooth) p.setTargetAtTime(target, t, 0.05);
        else p.setValueAtTime(target, t);
      } catch (e) {
        try { p.value = target; } catch (_) { /* ignore */ }
      }
    }

    _startDecoding() {
      const data = RA.MUSIC_DATA;
      for (let i = 0; i < TRACKS.length; i++) {
        const name = TRACKS[i];
        let b64 = data && typeof data[name] === 'string' ? data[name] : '';
        if (!b64) { this.failed[name] = true; continue; }
        this._decode(name, b64);
      }
    }

    _decode(name, b64) {
      const ctx = this.ctx;
      let raw;
      try { raw = base64ToArrayBuffer(b64); } catch (e) { this._decodeFailed(name); return; }
      this._decoding[name] = true;
      let settled = false;
      const ok = (buf) => {
        if (settled) return;
        settled = true;
        if (!buf || !buf.length || !(buf.duration > 0)) { this._decodeFailed(name); return; }
        this.buffers[name] = buf;
        delete this._decoding[name];
        this._decodedCount++;
        this._ensurePlaying();
      };
      const fail = () => {
        if (settled) return;
        settled = true;
        this._decodeFailed(name);
      };
      try {
        const ret = ctx.decodeAudioData(raw, ok, fail);
        if (ret && typeof ret.then === 'function') ret.then(ok, fail);
      } catch (e) {
        fail();
      }
    }

    _decodeFailed(name) {
      this.failed[name] = true;
      delete this._decoding[name];
      // Silent fallback: prefer the default track, otherwise any decoded track.
      if (this.targetTrack === name) {
        this.targetTrack = this.failed[DEFAULT_TRACK] ? null : DEFAULT_TRACK;
      }
      this._ensurePlaying();
    }

    /** Decide which track should be audible and start it as soon as its buffer is decoded. */
    _ensurePlaying() {
      if (!this.ready || this._destroyed || this._stopRequested || !this.ctx) return;
      let desired = this.targetTrack;
      if (!desired || TRACKS.indexOf(desired) < 0 || this.failed[desired]) {
        desired = null;
        if (!this.failed[DEFAULT_TRACK]) desired = DEFAULT_TRACK;
        else {
          for (let i = 0; i < TRACKS.length; i++) {
            if (this.buffers[TRACKS[i]]) { desired = TRACKS[i]; break; }
          }
        }
      }
      if (!desired || !this.buffers[desired]) return; // still decoding (or nothing playable)
      if (this.track === desired && this._activeVoice(desired)) { this.playing = true; return; }
      this._switchTo(desired);
    }

    _activeVoice(name) {
      for (let i = 0; i < this._voices.length; i++) {
        const v = this._voices[i];
        if (v.name === name && !v.stopping) return v;
      }
      return null;
    }

    _switchTo(name) {
      const ctx = this.ctx, buf = this.buffers[name];
      if (!buf) return false;
      if (this._destroyed) return false;
      const fade = this.fade;
      const now = ctx.currentTime;
      const t0 = now + 0.04; // small look-ahead so the fade-in lands on a running clock
      // fade out every other voice (and any old copy of this same track)
      for (let i = 0; i < this._voices.length; i++) {
        const v = this._voices[i];
        if (v.stopping) continue;
        if (v.name !== name) this._fadeOutVoice(v, fade);
        else {
          // Already playing this track: just make sure it is audible again if it was fading out.
          if (v.stopping) this._fadeOutVoice(v, fade);
        }
      }
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        // Per-track loop points (seconds) from RA.MUSIC_META. Tracks assembled from an
        // intro + a loop section only repeat the loop section; the intro plays once.
        const meta = (RA.MUSIC_META && RA.MUSIC_META[name]) || {};
        const ls = Number(meta.loopStart), le = Number(meta.loopEnd);
        src.loopStart = isFinite(ls) && ls >= 0 && ls < buf.duration ? ls : 0;
        src.loopEnd = isFinite(le) && le > src.loopStart && le <= buf.duration ? le : buf.duration;
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(g);
        g.connect(this._gain);
        const voice = { name: name, src: src, gain: g, startedAt: t0, stopping: false };
        this._voices.push(voice);
        const tau = fade / 4.2;
        try {
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.setTargetAtTime(1, t0, tau);
        } catch (e) { try { g.gain.value = 1; } catch (_) {} }
        src.onended = () => { this._removeVoice(voice); };
        try { src.start(t0); } catch (e) { try { src.start(); } catch (_) {} }
      } catch (e) {
        return false;
      }
      this.track = name;
      this.targetTrack = name;
      this.playing = true;
      this._rampBus(true);
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try { ctx.resume().catch(() => {}); } catch (e) { /* ignore */ }
      }
      return true;
    }

    _fadeOutVoice(voice, dur) {
      if (!voice || voice.stopping) return;
      voice.stopping = true;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const fade = Math.max(0.08, dur || this.fade);
      const tau = fade / 4.2;
      const p = voice.gain.gain;
      try {
        if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now);
        else { p.cancelScheduledValues(now); p.setValueAtTime(typeof p.value === 'number' ? p.value : 0.0001, now); }
        p.setTargetAtTime(0.00001, now, tau);
      } catch (e) {
        try { p.value = 0.00001; } catch (_) {}
      }
      const stopAt = now + fade + 0.12;
      if (voice.stopAt === undefined) voice.stopAt = stopAt;
      try { voice.src.stop(stopAt); } catch (e) { /* already stopped */ }
    }

    _removeVoice(voice) {
      const i = this._voices.indexOf(voice);
      if (i >= 0) this._voices.splice(i, 1);
    }

    _removeAllVoices(now) {
      this._voices = this._voices.filter((v) => {
        if (!v.stopping) return true;
        if (v.stopAt !== undefined && now > v.stopAt + 0.3) {
          try { v.src.disconnect(); v.gain.disconnect(); } catch (e) { /* ignore */ }
          return false;
        }
        return true;
      });
    }

    // ------------------------------------------------------------- public API
    /** Request a soundtrack. 'menu' | 'rift' | 'jungle' | 'battle7' | 'battle8'. Unknown names are ignored. */
    setTrack(name) {
      if (TRACKS.indexOf(name) < 0) return false;
      this._stopRequested = false;
      if (name === this.targetTrack && (this.track === name || !this.ready)) return true;
      this.targetTrack = name;
      if (this.ready) this._ensurePlaying();
      return true;
    }

    /** Music scale 0..1 (independent from the master volume; default 0.55). */
    setVolume(v) {
      this.volume = clamp01(v);
      this._rampBus(true);
      return this.volume;
    }

    /** Temporarily lower the music (e.g. while pause/end dialogs are open). */
    setDucked(on) {
      const next = !!on;
      if (next === this.ducked) return this.ducked;
      this.ducked = next;
      this._rampBus(true);
      return this.ducked;
    }

    /** Stop playback (with a short fade). The requested track is remembered. */
    stop(fadeSeconds) {
      this._stopRequested = true;
      this.playing = false;
      this.track = null;
      if (!this.ctx) return this;
      const fade = Math.max(0.08, Number(fadeSeconds) || 0.35);
      const now = this.ctx.currentTime;
      for (let i = 0; i < this._voices.length; i++) this._fadeOutVoice(this._voices[i], fade);
      this._removeAllVoices(now);
      return this;
    }

    /** Resume the last requested track after stop() (or start the default one). */
    start() {
      this._stopRequested = false;
      if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        try { this.ctx.resume().catch(() => {}); } catch (e) { /* ignore */ }
      }
      this._ensurePlaying();
      return this;
    }

    /** Release all Web Audio nodes (used by tests / hot reload; normally not needed). */
    destroy() {
      this._destroyed = true;
      this._stopRequested = true;
      for (let i = 0; i < this._voices.length; i++) {
        const v = this._voices[i];
        try { v.src.onended = null; v.src.stop(); } catch (e) { /* ignore */ }
        try { v.src.disconnect(); v.gain.disconnect(); } catch (e) { /* ignore */ }
      }
      this._voices = [];
      try { if (this._gain) this._gain.disconnect(); } catch (e) { /* ignore */ }
      this._gain = null;
      this.gain = null;
      this.ready = false;
      this.playing = false;
      this.track = null;
    }

    /** Diagnostics snapshot for the dev console / automated tests. */
    getState() {
      const now = this.ctx ? this.ctx.currentTime : 0;
      if (this._stopRequested && this.ctx) this._removeAllVoices(now);
      const decoded = [];
      for (let i = 0; i < TRACKS.length; i++) {
        const n = TRACKS[i], b = this.buffers[n];
        if (b) {
          const meta = (RA.MUSIC_META && RA.MUSIC_META[n]) || {};
          decoded.push({
            name: n, title: meta.title || null, artist: meta.artist || null, license: meta.license || null,
            duration: Math.round(b.duration * 1000) / 1000, channels: b.numberOfChannels, sampleRate: b.sampleRate, length: b.length,
            loopStart: meta.loopStart, loopEnd: meta.loopEnd,
          });
        }
      }
      return {
        ready: this.ready,
        playing: this.playing,
        track: this.track,
        target: this.targetTrack,
        stopped: this._stopRequested,
        volume: this.volume,
        ducked: this.ducked,
        gain: this._gain ? Math.round(this._gain.gain.value * 1000) / 1000 : 0,
        targetGain: Math.round(this._targetGain() * 1000) / 1000,
        decoded: decoded,
        failed: Object.keys(this.failed).filter((k) => this.failed[k]),
        voices: this._voices.map((v) => ({
          name: v.name, stopping: !!v.stopping, gain: Math.round(v.gain.gain.value * 1000) / 1000,
          loop: !!v.src.loop, loopStart: Math.round(v.src.loopStart * 1000) / 1000, loopEnd: Math.round(v.src.loopEnd * 1000) / 1000,
        })),
        ctxState: this.ctx ? this.ctx.state : null,
        ctxTime: Math.round(now * 1000) / 1000,
        fade: this.fade
      };
    }
  }

  RA.MusicEngine = MusicEngine;
  RA.Music = MusicEngine; // convenience alias
})();
