/* RIFT ARENA – fully synthesized audio. No external sound files. */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfx = null;
      this.ambientGain = null;
      this.noiseBuffer = null;
      this.volume = 0.7;
      this._ambientStarted = false;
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

      // 2 seconds of white noise, reused by every noise-based sound.
      const len = Math.floor(ctx.sampleRate * 2);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this._startAmbient();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.volume, t, 0.04);
      }
    }

    _startAmbient() {
      if (this._ambientStarted || !this.ctx) return;
      this._ambientStarted = true;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const g = this.ambientGain;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 3.0);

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
