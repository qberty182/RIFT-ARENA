/* RIFT ARENA – demonic arena announcer for kill streaks and multi-kills.
   Decodes the deep, growling voice lines embedded in js/announcer-data.js (RA.ANNOUNCER_DATA)
   and plays them through its own gain -> audio.master (so the master volume / compressor apply).
   Only one line plays at a time: a new call quickly fades out the previous line.

   API: new RA.Announcer(audio) -> say('killingSpree' | 'rampage' | 'unstoppable' | 'godlike' |
   'legendary' | 'doubleKill' | 'tripleKill' | 'multiKill' | 'megaKill' | 'firstBlood'),
   getState() for diagnostics. Never throws if data/context is missing. */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});

  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  class Announcer {
    constructor(audio) {
      this.audio = audio || null;
      this.ctx = (audio && audio.ctx) || null;
      this.voices = {};
      this.failed = {};
      this.ready = false;
      this.total = 0;
      this.last = null;
      this.said = 0;
      this._cur = null;
      this._gain = null;
      if (!this.ctx) return;
      try {
        const g = this.ctx.createGain();
        g.gain.value = 1.0;
        g.connect((audio && audio.master) || this.ctx.destination);
        this._gain = g;
      } catch (e) { return; }
      this._decode();
    }

    _decode() {
      const data = RA.ANNOUNCER_DATA;
      if (!data) { this.ready = true; return; }
      const keys = Object.keys(data);
      this.total = keys.length;
      if (!keys.length) { this.ready = true; return; }
      let left = keys.length;
      const done = (key, buf) => {
        if (buf) this.voices[key] = buf; else this.failed[key] = true;
        if (--left <= 0) this.ready = true;
      };
      for (const key of keys) {
        let raw;
        try { raw = b64ToArrayBuffer(data[key]); } catch (e) { done(key, null); continue; }
        let settled = false;
        const ok = (buf) => { if (settled) return; settled = true; done(key, buf || null); };
        const fail = () => { if (settled) return; settled = true; done(key, null); };
        try {
          const ret = this.ctx.decodeAudioData(raw, ok, fail);
          if (ret && typeof ret.then === 'function') ret.then(ok, fail);
        } catch (e) { fail(); }
      }
    }

    say(name) {
      this.last = name || null;
      if (!this.ctx || !this._gain) return false;
      const buf = this.voices[name];
      if (!buf) return false;
      try {
        const t = this.ctx.currentTime;
        if (this._cur) {
          const old = this._cur;
          this._cur = null;
          try {
            old.gain.gain.cancelScheduledValues(t);
            old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), t);
            old.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
            old.src.stop(t + 0.06);
          } catch (e) { /* ignore */ }
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1.0, t + 0.012);
        src.connect(g);
        g.connect(this._gain);
        const entry = { src, gain: g, name };
        this._cur = entry;
        src.onended = () => { if (this._cur === entry) this._cur = null; };
        src.start(t);
        this.said++;
        return true;
      } catch (e) { return false; }
    }

    getState() {
      return {
        total: this.total,
        decoded: Object.keys(this.voices),
        failed: Object.keys(this.failed).filter((k) => this.failed[k]),
        ready: this.ready,
        last: this.last,
        said: this.said,
        playing: !!this._cur,
        current: this._cur ? this._cur.name : null,
        ctxState: this.ctx ? this.ctx.state : null,
      };
    }
  }

  RA.Announcer = Announcer;
})();
