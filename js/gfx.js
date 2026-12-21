/* RIFT ARENA – graphics runtime: renderer setup, quality policy, shadows and live diagnostics.
 *
 * Game owns gameplay state; this module owns the WebGL renderer. Keeping the two apart makes
 * quality presets and frame policy testable without touching match logic. Press F3 in game to
 * show draw calls, triangles, GPU resource counts and the last bake result.
 */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;

  // One place to change what "high" and "performance" mean. maxPixelRatio is applied to the
  // device ratio; shadowCadence = render the directional shadow map every N rendered frames
  // (0 means only when invalidated through configure()/invalidateShadows()).
  const QUALITY = {
    high: { key: 'high', label: 'Hög', maxPixelRatio: 2, shadows: true, shadowCadence: 2 },
    performance: { key: 'performance', label: 'Prestanda', maxPixelRatio: 1, shadows: false, shadowCadence: 0 },
  };

  class Gfx {
    constructor(canvas, scene, camera) {
      this.canvas = canvas;
      this.scene = scene;
      this.camera = camera;
      const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      // The shadow map is rendered by Gfx.render(). Setting autoUpdate=false stops the renderer
      // from redrawing all 2048² casters twice for scenes that did not change.
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      this.renderer = renderer;
      this.quality = 'high';
      this.profile = QUALITY.high;
      this.fps = 0;
      this.batchStats = null;
      this._shadowDirty = true;
      this._shadowIndex = 0;
      this._sun = null;
      this._debugVisible = false;
      this._debugEl = null;
      this._findDebugElement();

      // F3 is a developer switch, independent of game state/modals. Capture so the browser's
      // "find next" never triggers while the game has focus.
      window.addEventListener('keydown', (e) => {
        if (e.code !== 'F3' || e.repeat) return;
        e.preventDefault();
        this.toggleDebug();
      }, true);
    }

    _findDebugElement() {
      this._debugEl = typeof document !== 'undefined' ? document.getElementById('gfx-debug') : null;
    }

    // Apply a preset. `sun` is the map's directional light (or null). Only quality changes that
    // alter the shadow program force a material recompile; changing pixel ratio never does.
    configure(quality, sun, opts) {
      const o = opts || {};
      const profile = QUALITY[quality] || QUALITY.high;
      const r = this.renderer;
      const previousSun = this._sun;
      const qualityChanged = this.quality !== profile.key;
      const sunChanged = (sun || null) !== (previousSun || null);
      this.quality = profile.key;
      this.profile = profile;
      const dpr = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
      if (r.getPixelRatio() !== dpr) r.setPixelRatio(dpr);
      const shadows = profile.shadows;
      let recompile = false;
      if (sun) {
        if (sun.castShadow !== shadows) {
          sun.castShadow = shadows;
          recompile = true;
        }
      } else if (r.shadowMap.enabled !== shadows) {
        recompile = true;
      }
      if (r.shadowMap.enabled !== shadows) r.shadowMap.enabled = shadows;
      if (recompile && !o.initial && this.scene) {
        this.scene.traverse((obj) => {
          if (!obj.isMesh) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) if (m) m.needsUpdate = true;
        });
      }
      // Volume/FOV/sensitivity changes also run through _applySettings(false) → configure().
      // Do not pay for a shadow pass unless the quality, light or shadow state actually changed.
      if (qualityChanged || sunChanged || recompile || o.initial) {
        this._shadowDirty = true;
        this._shadowIndex = 0;
      }
      this._sun = sun || null;
      return recompile;
    }

    resize(width, height) {
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
    }

    // A one-frame shadow refresh request, e.g. after teleporting an object while paused.
    invalidateShadows() { this._shadowDirty = true; this._shadowIndex = 0; }

    // options.shadowCadence: override the preset for this frame. The menu passes 0 because its
    // camera orbit and non-shadowing props do not change the directional shadow map.
    render(options) {
      const o = options || {};
      const sm = this.renderer.shadowMap;
      if (sm.enabled) {
        const cadence = o.shadowCadence === undefined ? this.profile.shadowCadence : o.shadowCadence;
        if (this._shadowDirty) {
          sm.needsUpdate = true;
          this._shadowDirty = false;
          this._shadowIndex = 0;
        } else if (cadence > 0) {
          this._shadowIndex++;
          if (this._shadowIndex % cadence === 0) sm.needsUpdate = true;
        }
      }
      this.renderer.render(this.scene, this.camera);
      if (this._debugVisible) this._paintDebug();
    }

    setFps(fps) {
      this.fps = fps;
      if (this._debugVisible) this._paintDebug();
    }

    setBatchStats(stats) { this.batchStats = stats; }

    toggleDebug(force) {
      this._debugVisible = force === undefined ? !this._debugVisible : !!force;
      if (!this._debugEl) this._findDebugElement();
      if (!this._debugEl && this._debugVisible && typeof document !== 'undefined') {
        const el = document.createElement('div');
        el.id = 'gfx-debug';
        document.body.appendChild(el);
        this._debugEl = el;
      }
      if (this._debugEl) this._debugEl.classList.toggle('hidden', !this._debugVisible);
      if (this._debugVisible) this._paintDebug();
      return this._debugVisible;
    }

    _paintDebug() {
      if (!this._debugEl) return;
      const s = this.snapshot();
      const b = s.batches;
      const lines = [
        'RIFT ARENA · GRAFIK  [F3]',
        'FPS ' + s.fps + '  ·  ' + s.quality.toUpperCase() + '  ·  DPR ' + s.dpr + '  ·  ' + s.width + '×' + s.height,
        'DRAW CALLS ' + s.calls + '  ·  TRIANGLAR ' + s.triangles.toLocaleString('sv-SE') + '  ·  PUNKTER ' + s.points,
        'GEOMETRIER ' + s.geometries + '  ·  TEXTURER ' + s.textures + '  ·  PROGRAM ' + s.programs,
      ];
      if (b) {
        lines.push('BAKE ' + (b.map || 'arena') + ': ' + b.sources + ' → ' + b.batches + ' batchar  ·  ' + b.afterMeshes + ' mesh  ·  ' + b.ms + ' ms');
      }
      lines.push('Skugga: ' + (this.profile.shadows ? 'på, var ' + this.profile.shadowCadence + ':e bild' : 'av') + '  ·  ' + this.quality);
      this._debugEl.textContent = lines.join('\n');
    }

    snapshot() {
      const r = this.renderer, info = r.info;
      const size = r.getSize(new T.Vector2());
      return {
        fps: this.fps, quality: this.quality, dpr: r.getPixelRatio(), width: size.x, height: size.y,
        calls: info.render.calls, triangles: info.render.triangles, points: info.render.points, lines: info.render.lines,
        frame: info.render.frame, geometries: info.memory.geometries, textures: info.memory.textures,
        programs: info.programs ? info.programs.length : 0, batches: this.batchStats,
        shadowMap: r.shadowMap.enabled, shadowAutoUpdate: r.shadowMap.autoUpdate,
      };
    }
  }

  Gfx.QUALITY = QUALITY;
  RA.Gfx = Gfx;
})();
