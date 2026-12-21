/* RIFT ARENA – match flow, player controls, weapons, effects and bot orchestration */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const U = RA.util;
  const P = RA.PHYS;
  const WEAPON_ORDER = RA.WEAPON_ORDER;
  const SETTINGS_KEY = 'rift-arena-settings-v1';
  const WEAPON_GRANT = { shotgun: 8, rocket: 4, rail: 4, plasma: 30, lightning: 30 };
  const WEAPON_KIND_LABEL = {
    mg: 'AUTOMATVAPEN', shotgun: 'HAGELBÖSSA', rocket: 'SPRÄNGVAPEN',
    rail: 'PRICKSKYTTE', plasma: 'ENERGI', lightning: 'ENERGI',
  };
  const _tmpColor = new T.Color();
  function rgbOf(hex) { _tmpColor.setHex(hex); return [_tmpColor.r, _tmpColor.g, _tmpColor.b]; }

  // ================================================================ particle system
  class Particles {
    constructor(scene, max) {
      this.max = max || 1500;
      const n = this.max;
      this.pos = new Float32Array(n * 3);
      this.col = new Float32Array(n * 3);
      this.size = new Float32Array(n);
      this.alpha = new Float32Array(n);
      this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
      this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
      this.life = new Float32Array(n); this.maxLife = new Float32Array(n);
      this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
      this.cr = new Float32Array(n); this.cg = new Float32Array(n); this.cb = new Float32Array(n);
      this.a0 = new Float32Array(n); this.drag = new Float32Array(n); this.grav = new Float32Array(n);
      this.count = 0; this.cursor = 0;
      const geo = new T.BufferGeometry();
      this.aPos = new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage);
      this.aCol = new T.BufferAttribute(this.col, 3).setUsage(T.DynamicDrawUsage);
      this.aSize = new T.BufferAttribute(this.size, 1).setUsage(T.DynamicDrawUsage);
      this.aAlpha = new T.BufferAttribute(this.alpha, 1).setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position', this.aPos);
      geo.setAttribute('acolor', this.aCol);
      geo.setAttribute('asize', this.aSize);
      geo.setAttribute('aalpha', this.aAlpha);
      geo.setDrawRange(0, 0);
      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: [
          'attribute vec3 acolor; attribute float asize; attribute float aalpha;',
          'varying vec3 vC; varying float vA;',
          'void main(){ vC = acolor; vA = aalpha;',
          '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
          '  gl_PointSize = asize * (340.0 / max(0.2, -mv.z));',
          '  gl_Position = projectionMatrix * mv; }',
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vC; varying float vA;',
          'void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);',
          '  float a = smoothstep(0.5, 0.04, d); a = a * a;',
          '  if (a * vA < 0.004) discard;',
          '  gl_FragColor = vec4(vC * a * 1.6, a * vA);',
          '  #include <colorspace_fragment>',
          '}',
        ].join('\n'),
      });
      this.points = new T.Points(geo, mat);
      this.points.frustumCulled = false;
      this.points.renderOrder = 8;
      scene.add(this.points);
      this.geo = geo;
    }

    spawn(x, y, z, vx, vy, vz, o) {
      let i;
      if (this.count < this.max) i = this.count++;
      else { i = this.cursor; this.cursor = (this.cursor + 1) % this.max; }
      const c = o.color !== undefined ? rgbOf(o.color) : null;
      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
      const l = o.life || 0.5;
      this.life[i] = l; this.maxLife[i] = l;
      this.s0[i] = o.size || 0.3; this.s1[i] = o.sizeEnd === undefined ? 0.02 : o.sizeEnd;
      if (c) { this.cr[i] = c[0]; this.cg[i] = c[1]; this.cb[i] = c[2]; }
      else { this.cr[i] = o.r === undefined ? 1 : o.r; this.cg[i] = o.g === undefined ? 1 : o.g; this.cb[i] = o.b === undefined ? 1 : o.b; }
      this.a0[i] = o.alpha === undefined ? 1 : o.alpha;
      this.drag[i] = o.drag === undefined ? 1.2 : o.drag;
      this.grav[i] = o.gravity === undefined ? 0 : o.gravity;
    }

    update(dt) {
      let w = 0;
      for (let i = 0; i < this.count; i++) {
        let l = this.life[i] - dt;
        if (l <= 0) continue;
        const dr = Math.exp(-this.drag[i] * dt);
        let x = this.px[i] + this.vx[i] * dt, y = this.py[i] + this.vy[i] * dt, z = this.pz[i] + this.vz[i] * dt;
        let vx = this.vx[i] * dr, vy = (this.vy[i] + this.grav[i] * dt) * dr, vz = this.vz[i] * dr;
        this.life[i] = l;
        const t = 1 - l / this.maxLife[i];
        const sz = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
        const al = this.a0[i] * Math.min(1, l / (this.maxLife[i] * 0.55));
        if (w !== i) {
          this.px[w] = x; this.py[w] = y; this.pz[w] = z; this.vx[w] = vx; this.vy[w] = vy; this.vz[w] = vz;
          this.life[w] = l; this.maxLife[w] = this.maxLife[i];
          this.s0[w] = this.s0[i]; this.s1[w] = this.s1[i];
          this.cr[w] = this.cr[i]; this.cg[w] = this.cg[i]; this.cb[w] = this.cb[i];
          this.drag[w] = this.drag[i]; this.grav[w] = this.grav[i]; this.a0[w] = this.a0[i];
        } else {
          this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
        }
        this.pos[w * 3] = x; this.pos[w * 3 + 1] = y; this.pos[w * 3 + 2] = z;
        this.col[w * 3] = this.cr[w]; this.col[w * 3 + 1] = this.cg[w]; this.col[w * 3 + 2] = this.cb[w];
        this.size[w] = sz; this.alpha[w] = al;
        w++;
      }
      this.count = w;
      this.geo.setDrawRange(0, w);
      this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true; this.aAlpha.needsUpdate = true;
    }

    clear() { this.count = 0; this.geo.setDrawRange(0, 0); }
  }

  // ================================================================ effect pools
  class Tracers {
    constructor(scene, n) {
      this.geo = new T.BoxGeometry(1, 1, 1);
      this.list = [];
      for (let i = 0; i < n; i++) {
        const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
        const mesh = new T.Mesh(this.geo, mat);
        mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 7;
        scene.add(mesh);
        this.list.push({ mesh, mat, life: 0, maxLife: 0.1, op: 1 });
      }
      this.cursor = 0;
    }
    spawn(from, to, color, width, life, opacity) {
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 0.02) return;
      const tr = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      tr.mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
      tr.mesh.lookAt(to);
      tr.mesh.scale.set(width, width, len);
      tr.mat.color.setHex(color);
      tr.op = opacity === undefined ? 1 : opacity;
      tr.mat.opacity = tr.op;
      tr.life = tr.maxLife = life || 0.1;
      tr.mesh.visible = true;
    }
    update(dt) {
      for (const tr of this.list) {
        if (tr.life <= 0) continue;
        tr.life -= dt;
        if (tr.life <= 0) { tr.mesh.visible = false; continue; }
        const k = tr.life / tr.maxLife;
        tr.mat.opacity = tr.op * k * k;
      }
    }
    clear() { for (const tr of this.list) { tr.life = 0; tr.mesh.visible = false; } }
  }

  class Flashes {
    constructor(scene, n) {
      this.list = [];
      for (let i = 0; i < n; i++) {
        const sprite = RA.glowSprite(0xffffff, 1, 0);
        sprite.material.fog = false;
        sprite.visible = false;
        sprite.renderOrder = 9;
        scene.add(sprite);
        this.list.push({ sprite, life: 0, maxLife: 1, s0: 1, s1: 2, op: 1 });
      }
      this.cursor = 0;
    }
    spawn(pos, color, size0, size1, life, opacity) {
      const f = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      f.sprite.position.copy(pos);
      f.sprite.material.color.setHex(color);
      f.s0 = size0; f.s1 = size1; f.life = f.maxLife = life; f.op = opacity === undefined ? 1 : opacity;
      f.sprite.scale.set(size0, size0, 1);
      f.sprite.material.opacity = f.op;
      f.sprite.visible = true;
    }
    update(dt) {
      for (const f of this.list) {
        if (f.life <= 0) continue;
        f.life -= dt;
        if (f.life <= 0) { f.sprite.visible = false; continue; }
        const t = 1 - f.life / f.maxLife;
        const s = f.s0 + (f.s1 - f.s0) * (1 - (1 - t) * (1 - t));
        f.sprite.scale.set(s, s, 1);
        f.sprite.material.opacity = f.op * (1 - t) * (1 - t * 0.3);
      }
    }
    clear() { for (const f of this.list) { f.life = 0; f.sprite.visible = false; } }
  }

  class Decals {
    constructor(scene, n) {
      this.geo = new T.CircleGeometry(0.5, 14);
      this.list = [];
      this.zAxis = new T.Vector3(0, 0, 1);
      for (let i = 0; i < n; i++) {
        const mat = new T.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
        const mesh = new T.Mesh(this.geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        this.list.push({ mesh, mat, life: 0, maxLife: 14, op: 0.6 });
      }
      this.cursor = 0;
      this.normal = new T.Vector3();
    }
    spawn(point, normal, size, opacity, color) {
      const d = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      d.mesh.position.copy(point).addScaledVector(normal, 0.012);
      this.normal.copy(normal);
      d.mesh.quaternion.setFromUnitVectors(this.zAxis, this.normal);
      d.mesh.scale.setScalar(size);
      d.mesh.rotation.z = Math.random() * 6;
      d.mat.color.setHex(color === undefined ? 0x05070b : color);
      d.op = opacity === undefined ? 0.6 : opacity;
      d.mat.opacity = d.op;
      d.life = d.maxLife = 14;
      d.mesh.visible = true;
    }
    update(dt) {
      for (const d of this.list) {
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) { d.mesh.visible = false; continue; }
        d.mat.opacity = d.op * Math.min(1, d.life / 3);
      }
    }
    clear() { for (const d of this.list) { d.life = 0; d.mesh.visible = false; } }
  }

  // ================================================================ game
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.settings = this._loadSettings();
      this.audio = new RA.AudioEngine();
      this.audio.volume = this.settings.volume;

      // renderer
      const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer = renderer;

      // scene & camera
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(this.settings.fov, 16 / 9, 0.06, 900);
      this.camera.rotation.order = 'YXZ';
      this.scene.add(this.camera);

      RA.texAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      this.arena = new RA.Arena(this.scene, renderer, this.settings.map);

      this._buildWeapons();
      this._buildEffects();
      this._initPlayer();

      this.entities = [this.player];
      this.bots = [];
      this.projectiles = [];
      this.beams = new Map();
      this.beamPool = [];
      this.keys = new Set();
      this.fireHeld = false;
      this.zoomHeld = false;
      this.zoom = false;
      this.hasLock = false;
      this.state = 'menu';
      this.paused = false;
      this.freeze = true;
      this.matchTime = RA.MATCH_TIME;
      this.matchDuration = 0;
      this.countdownT = 3;
      this.time = 0;
      this.menuTime = 0;
      this.endTimer = 0;
      this.firstBlood = true;
      this.playerKillsThisLife = 0;
      this._hitmarkTime = -1;
      this._lastEmptyClick = -1;
      this._miniboardT = 0;
      this._scoreT = 0;
      this._lowTimeTick = 0;
      this.fps = 60; this._fpsFrames = 0; this._fpsTime = 0;
      this.pausedTime = 0;

      // camera feel state
      this.recoilPitch = 0;
      this.shake = 0;
      this.landDip = 0;
      this.stepOffset = 0;
      this.bobT = 0;
      this.bobAmt = 0;
      this.swayX = 0; this.swayY = 0;
      this.viewKick = 0;
      this.viewFlash = 0;
      this.axisRight = new T.Vector3();
      this.axisUp = new T.Vector3();
      this.axisFwd = new T.Vector3();

      this.ui = new RA.UI(this);
      this.ui.syncSettings(this.settings);
      this._bindInput();
      window.addEventListener('resize', () => this._resize());
      this._applySettings(true);
      this._resize();
      this.toMenu(true);

      this.lastTime = performance.now();
      this._frame = this._frame.bind(this);
    }

    // ------------------------------------------------------------- settings
    _loadSettings() {
      const s = Object.assign({}, RA.DEFAULT_SETTINGS);
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const o = JSON.parse(raw);
          if (typeof o.sensitivity === 'number') s.sensitivity = U.clamp(o.sensitivity, 0.3, 2.5);
          if (typeof o.fov === 'number') s.fov = U.clamp(o.fov, 85, 120);
          if (typeof o.volume === 'number') s.volume = U.clamp(o.volume, 0, 1);
          if (o.quality === 'high' || o.quality === 'performance') s.quality = o.quality;
          if (RA.DIFFICULTIES[o.difficulty]) s.difficulty = o.difficulty;
          if (typeof o.bots === 'number') s.bots = U.clamp(Math.round(o.bots), 3, 7);
          if (typeof o.fragLimit === 'number') s.fragLimit = U.clamp(Math.round(o.fragLimit), 5, 50);
          if (RA.MAPS && RA.MAPS[o.map]) s.map = o.map;
          s.showFps = !!o.showFps;
        }
      } catch (e) { /* ignore corrupt storage */ }
      return s;
    }

    _saveSettings() {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) { /* private mode */ }
    }

    changeSetting(key, value) {
      if (key === 'map') {
        // The map can only be changed from the main menu; it rebuilds the arena.
        if (this.state !== 'menu' || !RA.MAPS || !RA.MAPS[value]) { if (this.ui) this.ui.syncSettings(this.settings); return; }
        if (this.settings.map === value) return;
        this.settings.map = value;
        this._saveSettings();
        this._switchMap(value);
        this._applySettings(false);
        return;
      }
      if (this.settings[key] === value) return;
      this.settings[key] = value;
      this._saveSettings();
      this._applySettings(false);
    }

    _switchMap(mapId) {
      this._clearTransient();
      if (this.arena) this.arena.dispose();
      this.arena = new RA.Arena(this.scene, this.renderer, mapId);
      for (const b of this.bots) {
        b.path = []; b.pathIndex = 0; b.goalNode = -1; b.goalItem = null; b.goalTimer = 0;
        b.repathTimer = 0; b.goalHold = 0; b.goalType = 'roam'; b.padLock = 0; b.padCooldown = 0;
        b.justLaunched = false; b.targetVisible = false; b.alive = false; b.model.visible = false;
      }
      const p = this.player;
      p.vel.set(0, 0, 0); p.padLock = 0; p.padCooldown = 0; p.alive = false;
      this.menuTime = 0;
      this._applySettings(true);
      if (this.ui) { this.ui.syncSettings(this.settings); this.ui.syncMap(); }
    }

    _applySettings(initial) {
      const s = this.settings, r = this.renderer;
      this.audio.setVolume(s.volume);
      const dpr = s.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
      r.setPixelRatio(dpr);
      const shadows = s.quality === 'high';
      const sun = this.arena.sun;
      if (!sun) {
        r.shadowMap.enabled = shadows;
      } else if (sun.castShadow !== shadows) {
        sun.castShadow = shadows;
        r.shadowMap.enabled = shadows;
        if (!initial) {
          this.scene.traverse((o) => {
            if (!o.isMesh) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) if (m) m.needsUpdate = true;
          });
        }
      }
      if (!initial) this._resize();
      if (this.ui) {
        this.ui.syncSettings(s);
        if (s.showFps) this.ui.el['fps-counter'].classList.remove('hidden');
      }
    }

    _resize() {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }

    // ------------------------------------------------------------- weapons & view models
    _buildWeapons() {
      this.weaponTemplates = {};
      this.viewModels = {};
      this.viewRoot = new T.Group();
      this.viewBase = { x: 0.235, y: -0.215, z: -0.56, scale: 0.6 };
      this.viewRoot.position.set(this.viewBase.x, this.viewBase.y, this.viewBase.z);
      this.viewRoot.scale.setScalar(this.viewBase.scale);
      this.camera.add(this.viewRoot);
      for (const id of WEAPON_ORDER) {
        const tpl = RA.buildWeaponMesh(id, {});
        tpl.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
        this.weaponTemplates[id] = tpl;
        const vm = RA.buildWeaponMesh(id, { view: true });
        vm.visible = false;
        vm.traverse((m) => { if (m.isMesh) { m.renderOrder = 3; m.frustumCulled = false; } });
        const flash = vm.getObjectByName('flash');
        const muzzle = vm.getObjectByName('muzzle');
        this.viewModels[id] = { group: vm, flash, muzzle, baseRotY: id === 'rail' || id === 'lightning' ? -0.03 : 0.035 };
        this.viewRoot.add(vm);
      }
      this.viewRoot.visible = false;
      this.viewModelCurrent = null;
    }

    _buildEffects() {
      this.particles = new Particles(this.scene, 1500);
      this.tracers = new Tracers(this.scene, 32);
      this.flashes = new Flashes(this.scene, 18);
      this.decals = new Decals(this.scene, 26);
      this.projMeshes = { rocket: [], plasma: [] };
      const glowTex = this.arena.tex.glow;
      for (let i = 0; i < 10; i++) {
        const g = new T.Group();
        const body = new T.Mesh(new T.CylinderGeometry(0.055, 0.07, 0.42, 8), new T.MeshStandardMaterial({ color: 0x3a4458, metalness: 0.7, roughness: 0.35 }));
        body.rotation.x = Math.PI / 2; g.add(body);
        const nose = new T.Mesh(new T.ConeGeometry(0.07, 0.17, 8), new T.MeshBasicMaterial({ color: 0xff7a3a, toneMapped: false }));
        nose.rotation.x = -Math.PI / 2; nose.position.z = -0.29; g.add(nose);
        const gl = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff7a2a, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        gl.scale.set(1.5, 1.5, 1); gl.position.z = 0.24; g.add(gl);
        g.visible = false; this.scene.add(g);
        this.projMeshes.rocket.push(g);
      }
      for (let i = 0; i < 28; i++) {
        const g = new T.Group();
        const core = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), new T.MeshBasicMaterial({ color: 0xf0e2ff, toneMapped: false }));
        g.add(core);
        const gl = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0x9b6bff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        gl.scale.set(0.95, 0.95, 1); g.add(gl);
        g.visible = false; this.scene.add(g);
        this.projMeshes.plasma.push(g);
      }
    }

    _initPlayer() {
      const p = {
        id: 0, isPlayer: true, isBot: false, name: RA.PLAYER_PROFILE.name, color: RA.PLAYER_PROFILE.color, css: RA.PLAYER_PROFILE.css,
        profile: RA.PLAYER_PROFILE, title: 'Du',
        pos: new T.Vector3(0, 0, -8), vel: new T.Vector3(), radius: P.playerRadius, height: P.playerHeight,
        yaw: 0, pitch: 0, health: 100, armor: 0, alive: false, onGround: true,
        frags: 0, deaths: 0, shots: 0, hits: 0,
        weapons: { mg: true }, ammo: { shells: 0, rockets: 0, slugs: 0, cells: 0 },
        currentWeapon: 'mg', lastWeapon: 'mg',
        fireCooldown: 0, switchTimer: 0, switchDur: 0.001, switchLower: 0, switchSwapped: true,
        spawnProtect: 0, padLock: 0, padCooldown: 0, respawnTimer: 0, deathT: 0, deathRoll: 0,
        hurt: 0, emptyCd: 0, stepTimer: 0, jumpBuf: 0, heartbeat: 0, lastAttacker: null, lastHurtTime: -99,
        shotsThisLife: 0,
      };
      this.player = p;
      this.showViewModel('mg');
    }

    showViewModel(id) {
      this.viewModelCurrent = id;
      for (const wid of WEAPON_ORDER) {
        const vm = this.viewModels[wid];
        vm.group.visible = wid === id;
        if (vm.flash) vm.flash.material.opacity = 0;
      }
      const vm = this.viewModels[id];
      if (vm) {
        vm.group.position.set(0, 0, 0);
        vm.group.rotation.set(0, vm.baseRotY, 0);
        this.viewRoot.rotation.set(0, 0, 0);
      }
    }

    // ------------------------------------------------------------- input
    _bindInput() {
      const canvas = this.canvas;
      document.addEventListener('pointerlockchange', () => {
        const locked = document.pointerLockElement === canvas;
        this.hasLock = locked;
        if (locked) {
          if (this.state === 'playing' || this.state === 'countdown') {
            if (this.paused) this._doResume();
          }
        } else if ((this.state === 'playing' || this.state === 'countdown') && !this.paused) {
          this._doPause();
        }
      });
      document.addEventListener('pointerlockerror', () => {
        // If the browser refuses the lock while resuming, continue without it. A click on
        // the canvas will request the lock again.
        if ((this.state === 'playing' || this.state === 'countdown') && this.paused) {
          this._doResume();
          this.ui.pickupFeed('MUSEN ÄR INTE LÅST', 'KLICKA PÅ SPELPLANEN', '#ffb02e');
        }
      });
      canvas.addEventListener('click', () => {
        if ((this.state === 'playing' || this.state === 'countdown') && !this.paused && !this.hasLock) this._requestLock();
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      document.addEventListener('mousemove', (e) => {
        if (!this.hasLock || this.paused) return;
        if (this.state !== 'playing' && this.state !== 'countdown') return;
        const p = this.player;
        let sens = 0.0021 * this.settings.sensitivity;
        if (this.zoom) sens *= RA.WEAPONS.rail.zoomFov / this.settings.fov;
        p.yaw -= e.movementX * sens;
        p.pitch -= e.movementY * sens;
        p.pitch = U.clamp(p.pitch, -1.52, 1.52);
        this.swayX = U.clamp(this.swayX + e.movementX * 0.02, -1.4, 1.4);
        this.swayY = U.clamp(this.swayY + e.movementY * 0.02, -1.4, 1.4);
      });

      document.addEventListener('mousedown', (e) => {
        if (!this.hasLock || this.paused) return;
        if (this.state !== 'playing' && this.state !== 'countdown') return;
        if (e.button === 0) this.fireHeld = true;
        else if (e.button === 2) this.zoomHeld = true;
        else if (e.button === 1) this._cycleWeapon(1);
      });
      document.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.fireHeld = false;
        else if (e.button === 2) this.zoomHeld = false;
      });
      document.addEventListener('wheel', (e) => {
        if (!this.hasLock || this.paused) return;
        if (this.state !== 'playing' && this.state !== 'countdown') return;
        if (Math.abs(e.deltaY) < 1) return;
        this._cycleWeapon(e.deltaY > 0 ? 1 : -1);
      }, { passive: true });

      document.addEventListener('keydown', (e) => {
        if (e.code === 'Tab') {
          e.preventDefault();
          if ((this.state === 'playing' || this.state === 'countdown') && !this.paused && !this.ui.anyModalOpen()) this._setScoreboardVisible(true);
          return;
        }
        if (e.code === 'Escape') {
          if (this.ui.anyModalOpen()) { this.ui.closeAllModals(); return; }
          if ((this.state === 'playing' || this.state === 'countdown') && !this.paused && !this.hasLock) { this._doPause(); return; }
          return;
        }
        if (this.state !== 'playing' && this.state !== 'countdown') return;
        if (this.paused) return;
        if (e.repeat) return;
        this.keys.add(e.code);
        if (e.code === 'Space') { e.preventDefault(); this.player.jumpBuf = 0.14; }
        if (e.code === 'KeyQ') this._cycleWeapon(-1, true);
        const digit = /^Digit([1-6])$/.exec(e.code);
        if (digit) this.switchWeapon(this.player, WEAPON_ORDER[parseInt(digit[1], 10) - 1]);
      });
      document.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
        if (e.code === 'Tab') { this._setScoreboardVisible(false); }
      });
      window.addEventListener('blur', () => {
        this.keys.clear(); this.fireHeld = false; this.zoomHeld = false;
        this._setScoreboardVisible(false);
      });
    }

    _requestLock() {
      try {
        const res = this.canvas.requestPointerLock();
        if (res && res.catch) res.catch(() => {});
      } catch (e) { /* ignore */ }
    }

    _setScoreboardVisible(on) {
      if (on) {
        this.ui.updateScoreboard(this.getRanking(), 0, this.matchTime, this.settings.fragLimit);
      }
      this.ui.showScoreboard(on);
    }

    sfxUi(name) {
      this.audio.init();
      this.audio.play(name, { vol: 0.7 });
    }

    // ------------------------------------------------------------- match flow
    toMenu(initial) {
      this.state = 'menu';
      this.paused = false;
      this.freeze = true;
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false;
      this.keys.clear();
      this.ui.showScoreboard(false);
      this.ui.showDeath(false, null);
      this.ui.setZoom(false);
      this.ui.clearFeeds();
      this.ui.showMenu();
      this.viewRoot.visible = false;
      for (const b of this.bots) { b.alive = false; b.model.visible = false; }
      this._clearTransient();
      this.arena.resetItems();
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuTime = 0;
      if (this.ui && this.ui.syncMap) this.ui.syncMap();
    }

    _clearTransient() {
      for (const pr of this.projectiles) this._releaseProjectile(pr);
      this.projectiles.length = 0;
      this.particles.clear();
      this.tracers.clear();
      this.flashes.clear();
      this.decals.clear();
      for (const b of this.beams.values()) { b.life = 0; b.line.visible = false; b.core.visible = false; }
    }

    startMatch() {
      this.audio.init();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      this.ui.closeAllModals();
      this.ui.el.menu.classList.add('hidden');
      this.ui.el.end.classList.add('hidden');
      this.ui.showPause(false);
      this.ui.showDeath(false, null);
      this.ui.showScoreboard(false);
      this.ui.setHud(true);
      this.ui.clearFeeds();
      this._clearTransient();
      this.arena.resetItems();

      this.matchTime = RA.MATCH_TIME;
      this.matchDuration = 0;
      this.countdownT = 3.0;
      this._cdStage = 3;
      this.firstBlood = true;
      this.playerKillsThisLife = 0;
      this._lowTimeTick = 0;
      this.state = 'countdown';
      this.paused = false;
      this.freeze = true;
      this.zoom = false;
      this.autoFire = false;
      this.ui.el['hud-fraglimit'].textContent = this.settings.fragLimit;

      // (re)build the bot roster from existing instances
      const n = this.settings.bots;
      const old = this.bots.slice();
      const bots = [];
      for (let i = 0; i < n; i++) {
        let b = old[i];
        if (!b) b = new RA.Bot(RA.BOT_PROFILES[i], i + 1, this);
        b.frags = 0; b.deaths = 0; b.shots = 0; b.hits = 0; b.alive = false;
        b.model.visible = false; b.beamActive = false; b.target = null; b.lastAttacker = null;
        b.path = []; b.pathIndex = 0; b.goalNode = -1; b.goalItem = null; b.goalTimer = 0;
        b.repathTimer = 0; b.goalHold = 0; b.goalType = 'roam'; b.padLock = 0; b.padCooldown = 0;
        b.justLaunched = false; b.targetVisible = false;
        bots.push(b);
      }
      for (let i = n; i < old.length; i++) {
        if (old[i].model.parent) old[i].model.parent.remove(old[i].model);
        old[i].alive = false;
      }
      this.bots = bots;
      this.entities = [this.player].concat(bots);

      // reset the player's score
      const p = this.player;
      p.frags = 0; p.deaths = 0; p.shots = 0; p.hits = 0; p.alive = false; p.vel.set(0, 0, 0);
      p.lastAttacker = null;
      for (const e of this.entities) {
        const sp = this.pickSpawn(e);
        this._spawnEntity(e, sp, true);
      }
      this.player.spawnProtect = 0.001;
      this.recoilPitch = 0; this.shake = 0; this.landDip = 0; this.stepOffset = 0; this.viewKick = 0; this.swayX = 0; this.swayY = 0;
      this.bobT = 0; this.time = 0;
      this.ui.clearAnnounce();
      this.ui.announce('3', 'GÖR DIG REDO', 'count', 0.8);
      this.audio.play('tick', { vol: 0.8 });
      this.ui.syncMap();
      this._requestLock();
      this.lastTime = performance.now();
    }

    _doPause() {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      if (this.paused) return;
      this.paused = true;
      this.keys.clear();
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false;
      this.ui.setZoom(false);
      this.ui.showScoreboard(false);
      const rows = this.getRanking();
      const rank = rows.findIndex((r) => r.id === 0) + 1;
      this.ui.fillPauseStats({ rank, frags: this.player.frags, deaths: this.player.deaths, timeStr: RA.formatTime(this.matchTime) });
      this.ui.showPause(true);
      this.audio.play('uiClick', { vol: 0.6 });
    }

    _doResume() {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      if (this._resumeTimer) { clearTimeout(this._resumeTimer); this._resumeTimer = null; }
      this.ui.showPause(false);
      this.ui.closeAllModals();
      this.paused = false;
      this.lastTime = performance.now();
    }

    resume() {
      this.audio.init();
      if (!this.paused) return;
      this._requestLock();
      if (this._resumeTimer) clearTimeout(this._resumeTimer);
      // Resuming must never get stuck, even if the browser silently refuses pointer lock.
      // If the lock was granted, pointerlockchange has already resumed the match.
      this._resumeTimer = setTimeout(() => {
        this._resumeTimer = null;
        if (!this.paused) return;
        const locked = this.hasLock || document.pointerLockElement === this.canvas;
        this._doResume();
        if (!locked) this.ui.pickupFeed('MUSEN ÄR INTE LÅST', 'KLICKA PÅ SPELPLANEN', '#ffb02e');
      }, 320);
    }

    endMatch(reason) {
      if (this.state === 'ended') return;
      this.state = 'ended';
      this.freeze = true;
      this.paused = false;
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false; this.keys.clear();
      this.viewRoot.visible = false;
      this.ui.setZoom(false);
      this.ui.showScoreboard(false);
      this.ui.showDeath(false, null);
      this.ui.clearAnnounce();
      const rows = this.getRanking();
      const rank = rows.findIndex((r) => r.id === 0) + 1;
      const win = rank === 1;
      if (document.pointerLockElement) document.exitPointerLock();
      this.ui.showEnd({
        win, reason, rank, total: rows.length,
        frags: this.player.frags, deaths: this.player.deaths,
        duration: RA.formatTime(Math.max(1, this.matchDuration)),
        rows, playerId: 0,
      });
      this.audio.play(win ? 'win' : 'lose', { vol: 0.9 });
    }

    getRanking() {
      return this.entities
        .map((e) => ({
          id: e.id, name: e.isPlayer ? this.player.name : e.name, css: e.isPlayer ? this.player.css : e.profile.css,
          title: e.isPlayer ? 'Du' : e.profile.title, isPlayer: !!e.isPlayer, frags: e.frags, deaths: e.deaths,
        }))
        .sort((a, b) => (b.frags - a.frags) || (a.deaths - b.deaths) || (a.isPlayer ? -1 : b.isPlayer ? 1 : 0));
    }

    pickSpawn(ent) {
      const sps = this.arena.spawnPoints;
      let best = null, bestScore = -Infinity;
      for (const sp of sps) {
        let minD = 999, blocked = false;
        for (const o of this.entities) {
          if (o === ent || !o.alive) continue;
          const d = Math.sqrt((o.pos.x - sp.x) * (o.pos.x - sp.x) + (o.pos.z - sp.z) * (o.pos.z - sp.z) + (o.pos.y - sp.y) * (o.pos.y - sp.y) * 4);
          if (d < 3.6) { blocked = true; break; }
          if (d < minD) minD = d;
        }
        if (blocked) continue;
        const score = Math.min(minD, 30) + Math.random() * 6;
        if (score > bestScore) { bestScore = score; best = sp; }
      }
      if (!best) best = sps[U.randInt(0, sps.length - 1)];
      return best;
    }

    _spawnEntity(ent, sp, initial) {
      if (ent.isPlayer) {
        const p = this.player;
        p.pos.set(sp.x, sp.y, sp.z);
        p.vel.set(0, 0, 0);
        p.yaw = sp.yaw; p.pitch = 0;
        p.health = P.maxHealth; p.armor = 0; p.alive = true; p.onGround = true;
        p.weapons = { mg: true }; p.ammo = { shells: 0, rockets: 0, slugs: 0, cells: 0 };
        p.currentWeapon = 'mg'; p.lastWeapon = 'mg';
        p.fireCooldown = 0.25; p.switchTimer = 0; p.switchLower = 0; p.switchSwapped = true;
        p.spawnProtect = initial ? 0.001 : P.spawnProtection;
        p.padLock = 0; p.padCooldown = 0; p.respawnTimer = 0; p.deathT = 0; p.hurt = 0;
        p.emptyCd = 0; p.jumpBuf = 0; p.stepTimer = 0; p.heartbeat = 0; p.lastAttacker = null;
        p.killsThisLife = 0;
        this.playerKillsThisLife = 0;
        this.zoom = false; this.ui.setZoom(false);
        this.showViewModel('mg');
        this.viewRoot.visible = true;
        this.ui.showDeath(false, null);
        if (!initial) {
          this.audio.play('respawn', { vol: 0.85 });
          this._spawnBurst(p.pos, 0x36e2ff, 0.7);
          this.landDip = 0; this.stepOffset = 0;
          this.recoilPitch = 0; this.shake = 0;
        }
      } else {
        ent.spawn(sp, this);
        ent.spawnProtect = initial ? 0.001 : P.botSpawnProtection;
        ent.frags = ent.frags; ent.deaths = ent.deaths;
        if (!initial) {
          this._spawnBurst(ent.pos, ent.color, 0.7);
          this.sfxAt('respawn', ent.pos, 0.5, 1.1);
        }
      }
    }

    _spawnBurst(pos, color, scale) {
      const s = scale || 1;
      const c = new T.Vector3(pos.x, pos.y + 1.0, pos.z);
      this.flashes.spawn(c, color, 0.7 * s, 3.4 * s, 0.35, 0.75);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.2;
        this.particles.spawn(pos.x + Math.cos(a) * 0.3, pos.y + 0.1 + Math.random() * 1.6, pos.z + Math.sin(a) * 0.3,
          Math.cos(a) * r * 1.6, 1.2 + Math.random() * 2.2, Math.sin(a) * r * 1.6,
          { color, life: 0.5 + Math.random() * 0.3, size: 0.3 * s, sizeEnd: 0.03, drag: 2.2, gravity: 1.5 });
      }
    }

    respawnBot(bot) {
      const sp = this.pickSpawn(bot);
      this._spawnEntity(bot, sp, false);
    }

    respawnPlayer() {
      const sp = this.pickSpawn(this.player);
      const keepFrags = this.player.frags, keepDeaths = this.player.deaths;
      this._spawnEntity(this.player, sp, false);
      this.player.frags = keepFrags; this.player.deaths = keepDeaths;
    }

    // ------------------------------------------------------------- weapon helpers (player)
    hasAmmo(ent, id) {
      const def = RA.WEAPONS[id];
      if (!def.ammo) return true;
      return (ent.ammo[def.ammo] || 0) > 0;
    }

    consumeAmmo(ent, id) {
      const def = RA.WEAPONS[id];
      if (!def.ammo) return;
      ent.ammo[def.ammo] = Math.max(0, (ent.ammo[def.ammo] || 0) - 1);
      if (ent.isBot && !this.hasAmmo(ent, id) && ent.currentWeapon === id) {
        // bot ran dry mid-burst; it will pick a new weapon on its next weapon tick
        ent.weaponTimer = Math.min(ent.weaponTimer, 0.05);
        ent.burstLeft = 0;
      }
    }

    switchWeapon(p, id) {
      if (!p.alive || this.freeze) return;
      if (!p.weapons[id]) return;
      if (p.currentWeapon === id && p.switchTimer <= 0) return;
      if (p.currentWeapon === id) return;
      const dur = (id === 'rocket' || id === 'rail') ? 0.42 : 0.3;
      p.lastWeapon = p.currentWeapon;
      p.currentWeapon = id;
      p.switchTimer = dur; p.switchDur = dur; p.switchSwapped = false;
      this.zoom = false;
      this.ui.setZoom(false);
      this.audio.play('switch', { vol: 0.6 });
    }

    _cycleWeapon(dir, previous) {
      const p = this.player;
      if (!p.alive) return;
      if (previous) {
        if (p.lastWeapon !== p.currentWeapon && p.weapons[p.lastWeapon]) this.switchWeapon(p, p.lastWeapon);
        return;
      }
      const idx = WEAPON_ORDER.indexOf(p.currentWeapon);
      for (let k = 1; k <= 6; k++) {
        const id = WEAPON_ORDER[(idx + dir * k + 600) % 6];
        if (p.weapons[id]) { this.switchWeapon(p, id); return; }
      }
    }

    dirFromAngles(yaw, pitch) {
      const cp = Math.cos(pitch);
      return new T.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    }

    _playerFire() {
      const p = this.player, id = p.currentWeapon, def = RA.WEAPONS[id];
      if (!this.hasAmmo(p, id)) {
        if (p.emptyCd <= 0) {
          p.emptyCd = 0.3;
          this.audio.play('empty', { vol: 0.7 });
        }
        if (id !== 'mg') {
          p.emptyCd = 0.45;
          this.switchWeapon(p, 'mg');
        }
        return;
      }
      const eye = new T.Vector3(p.pos.x, p.pos.y + P.eyeHeight, p.pos.z);
      const dir = this.dirFromAngles(p.yaw, p.pitch);
      const ok = this.weaponFire(p, id, eye, dir, { spread: def.spread, isPlayer: true });
      if (!ok) return;
      this.consumeAmmo(p, id);
      p.shots++;
      p.fireCooldown = def.interval;
      this.recoilPitch += def.kick;
      this.viewKick = Math.min(1.35, this.viewKick + 1);
      this.viewFlash = 1;
      this.addShake(def.shake * 0.5);
    }

    addShake(v) {
      this.shake = Math.min(1.2, this.shake + v);
    }

    checkPads(ent) {
      if (ent.padLock > 0 || ent.padCooldown > 0 || !ent.onGround) return false;
      if (ent.pos.y > 0.5) return false;
      for (const pad of this.arena.pads) {
        const dx = ent.pos.x - pad.x, dz = ent.pos.z - pad.z;
        if (dx * dx + dz * dz < 1.3 * 1.3) {
          ent.vel.set(pad.vx, pad.vy, pad.vz);
          ent.onGround = false;
          ent.padLock = 0.95; ent.padCooldown = 0.65;
          if (ent.isBot) ent.onPadLaunch();
          pad.flash = 1;
          if (ent.isPlayer) {
            this.addShake(0.16);
            this.audio.play('pad', { vol: 0.85 });
          } else {
            this.sfxAt('pad', { x: pad.x, y: 0.6, z: pad.z }, 0.7);
          }
          this.flashes.spawn(new T.Vector3(pad.x, 0.5, pad.z), pad.color, 1.2, 4.2, 0.35, 0.7);
          return true;
        }
      }
      return false;
    }

    // ------------------------------------------------------------- player update
    updatePlayer(dt) {
      const p = this.player, keys = this.keys;
      if (p.spawnProtect > 0) p.spawnProtect = Math.max(0, p.spawnProtect - dt);
      if (p.fireCooldown > 0) p.fireCooldown -= dt;
      if (p.padCooldown > 0) p.padCooldown -= dt;
      if (p.padLock > 0) p.padLock -= dt;
      if (p.emptyCd > 0) p.emptyCd -= dt;
      if (p.jumpBuf > 0) p.jumpBuf -= dt;
      if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt * 1.2);
      if (p.switchTimer > 0) {
        p.switchTimer -= dt;
        if (!p.switchSwapped && p.switchTimer <= p.switchDur * 0.5) {
          p.switchSwapped = true;
          this.showViewModel(p.currentWeapon);
        }
        if (p.switchTimer <= 0) {
          p.switchTimer = 0; p.switchLower = 0; p.switchSwapped = true;
          this.showViewModel(p.currentWeapon);
        } else {
          const t = 1 - p.switchTimer / p.switchDur;
          p.switchLower = Math.sin(t * Math.PI);
        }
      }
      if (!p.alive) {
        p.deathT += dt;
        p.respawnTimer -= dt;
        this.ui.updateRespawn(p.respawnTimer, P.playerRespawnTime);
        if (p.respawnTimer <= 0) this.respawnPlayer();
        return;
      }
      if (p.health > 100) p.health = Math.max(100, p.health - dt * 1.0);
      const active = !this.freeze;
      if (active) {
        p.heartbeat = Math.max(0, p.heartbeat - dt);
        if (p.health <= 30 && p.health > 0) {
          if (p.heartbeat <= 0) {
            p.heartbeat = p.health <= 15 ? 0.6 : 0.86;
            this.audio.play('heartbeat', { vol: U.clamp(0.35 + (30 - p.health) / 42, 0.35, 0.92) });
          }
        } else if (p.heartbeat > 0.25) p.heartbeat = 0.25;
      }
      let fwd = 0, strafe = 0;
      if (active) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
      }
      const wl = Math.hypot(fwd, strafe);
      if (wl > 0) { fwd /= wl; strafe /= wl; }
      p.fwdInput = fwd; p.strafeInput = strafe;
      const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      const wishX = -sy * fwd + cy * strafe;
      const wishZ = -cy * fwd - sy * strafe;
      const padLocked = p.padLock > 0;
      if (!padLocked) {
        if (p.onGround) {
          if (wl > 0) {
            p.vel.x = U.damp(p.vel.x, wishX * P.runSpeed, 14.5, dt);
            p.vel.z = U.damp(p.vel.z, wishZ * P.runSpeed, 14.5, dt);
          } else {
            p.vel.x = U.damp(p.vel.x, 0, 12.5, dt);
            p.vel.z = U.damp(p.vel.z, 0, 12.5, dt);
          }
        } else if (wl > 0) {
          const cur = p.vel.x * wishX + p.vel.z * wishZ;
          const add = Math.min(P.airAccel * P.airWishCap * dt, Math.max(0, P.runSpeed - cur));
          p.vel.x += wishX * add;
          p.vel.z += wishZ * add;
        }
        if (p.jumpBuf > 0 && p.onGround && active) {
          p.vel.y = P.jumpSpeed;
          p.onGround = false;
          p.jumpBuf = 0;
          this.audio.play('jump', { vol: 0.45 });
        }
      }
      const wasGrounded = p.onGround;
      const pyBefore = p.pos.y;
      const res = this.arena.moveBody(p.pos, p.vel, dt, p.radius, p.height, P.stepHeight, wasGrounded);
      p.onGround = res.onGround;
      if (res.landed) {
        if (res.impact > 3.5) {
          this.landDip = Math.min(0.26, this.landDip + res.impact * 0.013);
          this.audio.play('land', { vol: U.clamp(res.impact / 24, 0.2, 0.7) });
          this.addShake(Math.min(0.22, res.impact * 0.012));
        }
        if (p.padLock > 0) p.padLock = Math.min(p.padLock, 0.03);
      }
      if (padLocked && p.onGround && p.vel.y <= 0 && !res.landed) p.padLock = Math.min(p.padLock, 0.02);
      // Smooth out stair/traversal snaps by letting the camera ease into the new height.
      if (wasGrounded && p.onGround && p.padLock <= 0) {
        const dy = p.pos.y - pyBefore;
        if (Math.abs(dy) > 0.015 && Math.abs(dy) <= P.stepHeight + 0.08) {
          this.stepOffset = U.clamp(this.stepOffset - dy, -0.55, 0.55);
        }
      }
      // footsteps
      const hsp = Math.hypot(p.vel.x, p.vel.z);
      if (p.onGround && hsp > 3.2 && !padLocked) {
        p.stepTimer -= dt * (hsp / P.runSpeed);
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.36;
          this.audio.play('step', { vol: 0.42, rate: 0.9 + Math.random() * 0.22 });
        }
      } else if (p.stepTimer > 0.12) p.stepTimer = 0.12;

      this.checkPads(p);

      // scope & firing
      const wdef = RA.WEAPONS[p.currentWeapon];
      const canZoom = active && this.zoomHeld && wdef.id === 'rail' && p.switchTimer <= 0 && p.ammo.slugs > 0 && p.padLock <= 0;
      if (this.zoom !== canZoom) {
        this.zoom = canZoom;
        this.ui.setZoom(canZoom);
        if (canZoom) this.audio.play('switch', { vol: 0.35, rate: 1.6 });
      }
      if (active && this.fireHeld && p.fireCooldown <= 0 && p.switchTimer <= 0) this._playerFire();
      if (p.health > P.maxMegaHealth) p.health = P.maxMegaHealth;
    }

    // ------------------------------------------------------------- camera / view model
    updateCamera(dt) {
      const p = this.player, cam = this.camera;
      const speed = Math.hypot(p.vel.x, p.vel.z);
      this.shake = Math.max(0, this.shake - dt * 2.6);
      this.swayX = U.damp(this.swayX, 0, 9, dt);
      this.swayY = U.damp(this.swayY, 0, 9, dt);
      this.recoilPitch = U.damp(this.recoilPitch, 0, 9.5, dt);
      this.landDip = U.damp(this.landDip, 0, 8.5, dt);
      this.stepOffset = U.damp(this.stepOffset, 0, 12.5, dt);
      this.viewKick = U.damp(this.viewKick, 0, 13, dt);
      if (!p.alive) {
        const k = Math.min(1, 1 - Math.exp(-4.2 * Math.max(0, p.deathT)));
        cam.position.set(p.pos.x, p.pos.y + U.lerp(P.eyeHeight, 0.42, k), p.pos.z);
        cam.rotation.set(U.lerp(p.pitch, 0.12, k), p.yaw, p.deathRoll * k);
        this.viewRoot.visible = false;
      } else {
        const onG = p.onGround && p.padLock <= 0;
        const amp = onG ? Math.min(1, speed / P.runSpeed) : 0;
        this.bobT += dt * (onG ? (5.2 + speed * 0.95) : 2.2);
        const bobY = Math.sin(this.bobT * 2) * 0.026 * amp;
        const bobX = Math.cos(this.bobT) * 0.02 * amp;
        const sh = U.clamp(this.shake, 0, 1.1), sh2 = sh * sh, t = this.time;
        const shP = sh2 * (Math.sin(t * 53.1) + Math.sin(t * 37.7) * 0.6) * 0.022;
        const shY = sh2 * (Math.sin(t * 47.3 + 1.7) + Math.sin(t * 31.9) * 0.6) * 0.024;
        const shR = sh2 * Math.sin(t * 41.7 + 0.6) * 0.028;
        cam.position.set(p.pos.x + bobX * 0.45, p.pos.y + P.eyeHeight + bobY - this.landDip + this.stepOffset, p.pos.z);
        const roll = U.clamp(-(p.strafeInput || 0) * 0.014, -0.02, 0.02) + shR;
        cam.rotation.set(p.pitch + this.recoilPitch + shP, p.yaw + shY, roll);
        const zoomHide = this.zoom;
        this.viewRoot.visible = !zoomHide;
        if (!zoomHide) {
          const root = this.viewRoot;
          const sw = p.switchLower || 0;
          const kick = this.viewKick;
          const vb = this.viewBase;
          root.position.set(
            vb.x + bobX * 0.55 - this.swayX * 0.012,
            vb.y - bobY * 0.65 - sw * 0.42 - this.landDip * 0.45 + this.swayY * 0.008,
            vb.z + kick * 0.05
          );
          root.rotation.set(kick * 0.05, 0.02 + this.swayX * 0.022, sw * 0.4 - this.swayX * 0.012);
          this.viewFlash = Math.max(0, this.viewFlash - dt * 14);
          const vm = this.viewModels[this.viewModelCurrent];
          if (vm && vm.flash) {
            vm.flash.material.opacity = this.viewFlash * 0.95;
            const fs = 0.3 + this.viewFlash * 0.55 + Math.random() * 0.12 * this.viewFlash;
            vm.flash.scale.set(fs, fs, 1);
          }
        }
      }
      const targetFov = this.zoom ? RA.WEAPONS.rail.zoomFov : this.settings.fov;
      if (Math.abs(cam.fov - targetFov) > 0.02) {
        cam.fov = U.damp(cam.fov, targetFov, 13, dt);
        if (Math.abs(cam.fov - targetFov) < 0.06) cam.fov = targetFov;
        cam.updateProjectionMatrix();
      }
    }

    // ------------------------------------------------------------- match tick
    updateMatch(dt) {
      this.time += dt;
      this._hitmarkThisTick = false;

      if (this.state === 'countdown') {
        const prev = this.countdownT;
        this.countdownT -= dt;
        if (this.countdownT <= 0) {
          this.countdownT = 0;
          this.state = 'playing';
          this.freeze = false;
          this.player.spawnProtect = P.spawnProtection;
          for (const b of this.bots) b.spawnProtect = P.botSpawnProtection * 0.6;
          this.ui.announce('STRID!', 'FÖRST TILL ' + this.settings.fragLimit + ' FRAGS', 'fight', 1.4);
          this.audio.play('fight', { vol: 0.9 });
        } else {
          const stage = Math.ceil(this.countdownT);
          if (stage !== this._cdStage) {
            this._cdStage = stage;
            this.ui.announce(String(stage), 'GÖR DIG REDO', 'count', 0.72);
            this.audio.play('tick', { vol: 0.8 });
          }
        }
        if (prev > 0 && this.countdownT <= 0) this._cdStage = 0;
      } else {
        this.matchDuration += dt;
        this.matchTime -= dt;
        if (this.matchTime <= 10 && this.matchTime > 0) {
          const s = Math.ceil(this.matchTime);
          if (s !== this._lowTimeTick) { this._lowTimeTick = s; this.audio.play(s <= 3 ? 'tickHigh' : 'tick', { vol: 0.5 }); }
        }
        if (this.matchTime <= 0) {
          this.matchTime = 0;
          this.endMatch('time');
          return;
        }
      }

      // player
      this.updatePlayer(dt);

      // bots
      for (const b of this.bots) {
        if (b.alive && b.padLock <= 0) this.checkPads(b);
        b.update(dt, this);
      }

      // projectiles
      this.updateProjectiles(dt);

      // pickups
      this._handlePickups(dt);

      // fades / UI
      this.updateCamera(dt);
      this.arena.update(dt);
      this._updateEffects(dt);
      this._updateHud(dt);
    }

    _updateHud(dt) {
      const p = this.player, def = RA.WEAPONS[p.currentWeapon];
      const slots = {};
      for (const id of WEAPON_ORDER) {
        const w = RA.WEAPONS[id];
        const owned = !!p.weapons[id];
        const has = w.ammo ? p.ammo[w.ammo] : Infinity;
        slots[id] = {
          owned, active: id === p.currentWeapon, empty: owned && w.ammo && p.ammo[w.ammo] <= 0,
          ammoText: id === 'mg' ? '∞' : owned ? String(p.ammo[w.ammo]) : '–',
        };
      }
      this.ui.updateHud({
        health: p.health, armor: p.armor, alive: p.alive,
        weapon: def, weaponKind: WEAPON_KIND_LABEL[def.id], ammo: def.ammo ? p.ammo[def.ammo] : Infinity,
        ammoInfinite: !def.ammo, slots, timeStr: RA.formatTime(this.matchTime), timeLeft: this.matchTime,
        spawnProtect: p.spawnProtect, hurt: p.hurt, time: this.time,
      });
      this._miniboardT -= dt;
      if (this._miniboardT <= 0) {
        this._miniboardT = 0.22;
        const rows = this.getRanking().slice(0, 5).map((r, i) => ({ id: r.id, rank: i + 1, name: r.isPlayer ? 'DU' : r.name, frags: r.frags, css: r.css }));
        this.ui.updateMiniboard(rows, 0);
        if (!this.ui.el.scoreboard.classList.contains('hidden')) {
          this.ui.updateScoreboard(this.getRanking(), 0, this.matchTime, this.settings.fragLimit);
        }
      }
    }

    _updateEffects(dt) {
      this.particles.update(dt);
      this.tracers.update(dt);
      this.flashes.update(dt);
      this.decals.update(dt);
      for (const b of this.beams.values()) {
        if (b.life > 0) {
          b.life -= dt;
          if (b.life <= 0) { b.line.visible = false; b.core.visible = false; continue; }
          const k = U.clamp(b.life / 0.075, 0, 1);
          b.line.material.opacity = 0.95 * k;
          b.core.material.opacity = 0.9 * k;
          if (Math.random() < 0.7) this._jitterBeam(b);
        }
      }
    }

    updateMenuCamera(dt) {
      this.menuTime += dt;
      const t = this.menuTime;
      const mc = (this.arena && this.arena.menuCam) || { r: 20.5, y: 9.3, yAmp: 1.5, lookY: 3.2, lookAmp: 0.4, fov: 62, speed: 0.052 };
      const ang = t * mc.speed + 0.7;
      const r = mc.r;
      const cam = this.camera;
      cam.position.set(Math.sin(ang) * r, mc.y + Math.sin(t * 0.11) * mc.yAmp, Math.cos(ang) * r);
      cam.rotation.order = 'YXZ';
      cam.lookAt(0, mc.lookY + Math.sin(t * 0.09) * mc.lookAmp, 0);
      if (Math.abs(cam.fov - mc.fov) > 0.05) {
        cam.fov = U.damp(cam.fov, mc.fov, 4, dt);
        if (Math.abs(cam.fov - mc.fov) < 0.08) cam.fov = mc.fov;
        cam.updateProjectionMatrix();
      }
      this.arena.update(dt);
    }

    _frame(now) {
      requestAnimationFrame(this._frame);
      let dt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      if (!(dt > 0)) dt = 0.016;
      if (dt > 0.05) dt = 0.05;
      this._fpsFrames++; this._fpsTime += dt;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTime);
        this._fpsFrames = 0; this._fpsTime = 0;
        if (this.ui) this.ui.setFps(this.fps);
      }
      if (this.state === 'menu') {
        this.updateMenuCamera(dt);
      } else if (!this.paused) {
        if (this.state === 'countdown' || this.state === 'playing') {
          this.updateMatch(dt);
        } else if (this.state === 'ended') {
          this.time += dt;
          this.arena.update(dt);
          this._updateEffects(dt);
        }
      }
      this.renderer.render(this.scene, this.camera);
    }

    start() {
      requestAnimationFrame((t) => {
        this.lastTime = t;
        requestAnimationFrame(this._frame);
      });
    }

    // ------------------------------------------------------------- weapons & combat
    sfxAt(name, pos, vol, rate) {
      const cam = this.camera.position;
      const dx = pos.x - cam.x, dy = pos.y - cam.y, dz = pos.z - cam.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 80) return;
      let pan = 0;
      if (this.state === 'menu') {
        const e = this.camera.matrixWorld.elements;
        pan = U.clamp((dx * e[0] + dz * e[2]) / Math.max(4, dist) * 0.8, -0.85, 0.85);
      } else {
        const y = this.player.yaw;
        pan = U.clamp((dx * Math.cos(y) - dz * Math.sin(y)) / Math.max(3.5, dist) * 0.85, -0.85, 0.85);
      }
      const v = (vol === undefined ? 1 : vol) / (1 + dist * 0.06);
      if (v < 0.02) return;
      this.audio.play(name, { vol: v, pan, rate: rate || 1 });
    }

    _playWeaponSound(ent, id, volScale) {
      const vs = volScale === undefined ? 1 : volScale;
      if (ent.isPlayer) this.audio.play(id, { vol: 0.9 * vs });
      else this.sfxAt(id, ent.pos, 0.95 * vs, 0.94 + Math.random() * 0.12);
    }

    _muzzleFor(ent, origin, dir, rightAmt, upAmt, fwdAmt) {
      const rx = -dir.z, rz = dir.x;
      const rl = Math.hypot(rx, rz) || 1;
      const rxn = rx / rl, rzn = rz / rl;
      return new T.Vector3(
        origin.x + dir.x * fwdAmt + rxn * rightAmt,
        origin.y + dir.y * fwdAmt + upAmt,
        origin.z + dir.z * fwdAmt + rzn * rightAmt
      );
    }

    _spreadDir(dir, angle) {
      if (!(angle > 0)) return dir.clone();
      const rx = -dir.z, rz = dir.x;
      const rl = Math.hypot(rx, rz);
      const rxn = rl < 1e-4 ? 1 : rx / rl, rzn = rl < 1e-4 ? 0 : rz / rl;
      const ux = -rzn * dir.y;
      const uy = rzn * dir.x - rxn * dir.z;
      const uz = rxn * dir.y;
      const r = angle * Math.sqrt(Math.random());
      const th = Math.random() * Math.PI * 2;
      const cx = Math.cos(th) * r, sx = Math.sin(th) * r;
      const out = new T.Vector3(dir.x + rxn * cx + ux * sx, dir.y + uy * sx, dir.z + rzn * cx + uz * sx);
      out.normalize();
      return out;
    }

    _rayEntity(origin, dir, e, halfW, y0, y1) {
      let tmin = 0, tmax = Infinity;
      const px = e.pos.x, py = e.pos.y, pz = e.pos.z;
      for (let a = 0; a < 3; a++) {
        const o = a === 0 ? origin.x : a === 1 ? origin.y : origin.z;
        const d = a === 0 ? dir.x : a === 1 ? dir.y : dir.z;
        const lo = a === 0 ? px - halfW : a === 1 ? py + y0 : pz - halfW;
        const hi = a === 0 ? px + halfW : a === 1 ? py + y1 : pz + halfW;
        if (Math.abs(d) < 1e-8) {
          if (o < lo || o > hi) return null;
        } else {
          let t1 = (lo - o) / d, t2 = (hi - o) / d;
          if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) return null;
        }
      }
      return tmin;
    }

    traceShot(owner, origin, dir, range, pierce) {
      const wall = this.arena.raycastWorld(origin, dir, range);
      const wallT = wall ? wall.t : range;
      const hits = [];
      for (const e of this.entities) {
        if (e === owner || !e.alive) continue;
        const t = this._rayEntity(origin, dir, e, 0.46, 0.02, 1.84);
        if (t !== null && t > 0.05 && t < wallT - 0.01) {
          hits.push({ ent: e, t, point: new T.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t) });
        }
      }
      hits.sort((a, b) => a.t - b.t);
      const maxHits = pierce || 1;
      if (hits.length > maxHits) hits.length = maxHits;
      let end;
      if (hits.length) end = hits[hits.length - 1].point;
      else if (wall) end = wall.point;
      else end = new T.Vector3(origin.x + dir.x * range, origin.y + dir.y * range, origin.z + dir.z * range);
      return { hits, wall, end, wallT };
    }

    // Returns true when a shot was actually fired. Ammo is consumed by the caller.
    weaponFire(ent, id, origin, dir, opts) {
      const def = RA.WEAPONS[id], o = opts || {};
      const dmgScale = o.damageScale === undefined ? 1 : o.damageScale;
      const extraErr = o.error || 0;
      if (def.kind === 'beam') {
        this.weaponBeamTick(ent, id, origin, dir, { error: 0, damageScale: 1 });
        return true;
      }
      if (ent.isBot) {
        ent.flash = Math.min(1.2, (ent.flash || 0) + 0.9);
        ent.recoil = 1;
      }
      const muzzle = this._muzzleFor(ent, origin, dir, ent.isPlayer ? 0.17 : 0.2, ent.isPlayer ? -0.13 : -0.15, ent.isPlayer ? 0.75 : 0.85);
      this._playWeaponSound(ent, id, 1);
      if (id === 'mg' || id === 'plasma' || id === 'shotgun') this.viewFlash = Math.max(this.viewFlash, ent.isPlayer ? 0.8 : 0);

      if (def.kind === 'projectile') {
        let d;
        if (id === 'plasma') d = this._spreadDir(dir, def.spread + extraErr);
        else d = extraErr > 0 ? this._spreadDir(dir, extraErr) : dir.clone();
        this._spawnProjectile(ent, id, muzzle, d, dmgScale);
        this.particles.spawn(muzzle.x, muzzle.y, muzzle.z, dir.x * 2 + U.rand(-0.7, 0.7), dir.y * 2 + U.rand(-0.3, 0.6), dir.z * 2 + U.rand(-0.7, 0.7),
          { color: def.color, life: 0.2, size: 0.55, sizeEnd: 0.05, drag: 3, alpha: 0.6 });
        if (ent.isBot) this.flashes.spawn(muzzle, def.color, 0.5, 1.6, 0.1, 0.9);
        return true;
      }

      const isRail = id === 'rail';
      const isShotgun = id === 'shotgun';
      const pellets = isShotgun ? def.pellets : 1;
      for (let pi = 0; pi < pellets; pi++) {
        const spread = def.spread + extraErr * (isShotgun ? 0.55 : 1);
        const d = this._spreadDir(dir, spread);
        const tr = this.traceShot(ent, origin, d, def.range, isRail ? (def.pierce || 1) : 1);
        for (const h of tr.hits) {
          const dmg = def.damage * dmgScale * (isShotgun ? U.rand(0.9, 1.1) : 1);
          this.applyDamage(h.ent, dmg, ent, id, { point: h.point, dir: d });
          this._impactFX(h.point, d, def.tracer || def.color, true);
        }
        if (!tr.hits.length && tr.wall) {
          this._impactFX(tr.wall.point, d, def.tracer || def.color, false);
          if (isRail) this.decals.spawn(tr.wall.point, tr.wall.normal, 0.5, 0.45);
          else if (id === 'mg' && Math.random() < 0.5) this.decals.spawn(tr.wall.point, tr.wall.normal, 0.16, 0.5);
        }
        if (isRail) {
          this._railFX(muzzle, tr.end, def.color);
        } else if (isShotgun) {
          if (pi % 2 === 0) this.tracers.spawn(muzzle, tr.end, def.tracer, 0.02, 0.07, 0.5);
        } else {
          if (pi % 2 === 0 || Math.random() < 0.7) this.tracers.spawn(muzzle, tr.end, def.tracer, 0.026, 0.075, 0.85);
        }
      }
      if (ent.isBot && id !== 'rail') this.flashes.spawn(muzzle, def.color, 0.4, 1.15, 0.075, 0.9);
      return true;
    }

    weaponBeamTick(ent, id, origin, dir, opts) {
      const def = RA.WEAPONS[id], o = opts || {};
      this._playWeaponSound(ent, id, 0.62);
      const err = o.error || 0;
      const d = err > 0 ? this._spreadDir(dir, err) : dir.clone();
      const tr = this.traceShot(ent, origin, d, def.range, 1);
      const start = ent.isPlayer
        ? this._muzzleFor(ent, origin, d, 0.16, -0.12, 0.6)
        : this._muzzleFor(ent, origin, d, 0.2, -0.15, 0.85);
      const end = tr.end;
      this._updateBeamVisual(ent, start, end);
      if (tr.hits.length) {
        const h = tr.hits[0];
        const dmg = def.damage * (o.damageScale === undefined ? 1 : o.damageScale);
        this.applyDamage(h.ent, dmg, ent, id, { point: h.point, dir: d });
        if (Math.random() < 0.55) this._impactFX(h.point, d, def.tracer, true);
      } else if (tr.wall && Math.random() < 0.6) {
        this._impactFX(tr.wall.point, d, def.tracer, false);
      }
      return end;
    }

    _updateBeamVisual(ent, start, end) {
      let b = this.beams.get(ent.id);
      if (!b) {
        const segs = 9;
        const geo = new T.BufferGeometry();
        const pos = new Float32Array((segs + 1) * 3);
        geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
        const mat = new T.LineBasicMaterial({ color: 0xaef6ff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
        const line = new T.Line(geo, mat);
        line.frustumCulled = false; line.visible = false; line.renderOrder = 7;
        this.scene.add(line);
        const geo2 = new T.BufferGeometry();
        const pos2 = new Float32Array(6);
        geo2.setAttribute('position', new T.BufferAttribute(pos2, 3).setUsage(T.DynamicDrawUsage));
        const mat2 = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
        const core = new T.Line(geo2, mat2);
        core.frustumCulled = false; core.visible = false; core.renderOrder = 7;
        this.scene.add(core);
        b = { line, core, pos, pos2, life: 0, start: new T.Vector3(), end: new T.Vector3(), segs };
        this.beams.set(ent.id, b);
      }
      b.life = 0.075;
      b.start.copy(start); b.end.copy(end);
      this._jitterBeam(b);
    }

    _jitterBeam(b) {
      const s = b.start, e = b.end;
      const dx = e.x - s.x, dy = e.y - s.y, dz = e.z - s.z;
      const len = Math.max(0.01, Math.hypot(dx, dy, dz));
      let ax = -dz / len, az = dx / len;
      const al = Math.hypot(ax, az);
      if (al < 1e-4) { ax = 1; az = 0; } else { ax /= al; az /= al; }
      const bx = (dy * az) / len, by = (dz * ax - dx * az) / len, bz = (-dy * ax) / len;
      const segs = b.segs, amp = Math.min(0.4, 0.07 + len * 0.026);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const env = Math.sin(t * Math.PI);
        const j1 = (Math.random() * 2 - 1) * amp * env, j2 = (Math.random() * 2 - 1) * amp * env;
        b.pos[i * 3] = s.x + dx * t + ax * j1 + bx * j2;
        b.pos[i * 3 + 1] = s.y + dy * t + by * j2;
        b.pos[i * 3 + 2] = s.z + dz * t + az * j1 + bz * j2;
      }
      b.pos2[0] = s.x; b.pos2[1] = s.y; b.pos2[2] = s.z;
      b.pos2[3] = e.x; b.pos2[4] = e.y; b.pos2[5] = e.z;
      b.line.geometry.attributes.position.needsUpdate = true;
      b.core.geometry.attributes.position.needsUpdate = true;
      b.line.visible = true; b.core.visible = true;
    }

    _railFX(start, end, color) {
      this.tracers.spawn(start, end, 0xffffff, 0.07, 0.44, 0.95);
      this.tracers.spawn(start, end, color, 0.24, 0.36, 0.85);
      for (let i = 0; i < 10; i++) {
        const t = (i + Math.random()) / 10;
        const px = start.x + (end.x - start.x) * t, py = start.y + (end.y - start.y) * t, pz = start.z + (end.z - start.z) * t;
        this.particles.spawn(px, py, pz, U.rand(-0.8, 0.8), U.rand(-0.3, 1.2), U.rand(-0.8, 0.8),
          { color, life: 0.35 + Math.random() * 0.35, size: 0.5, sizeEnd: 0.03, drag: 2.5, alpha: 0.85 });
      }
      this.flashes.spawn(end, color, 0.6, 2.1, 0.22, 0.8);
      this.flashes.spawn(start, color, 0.3, 1.0, 0.1, 0.8);
    }

    _impactFX(point, dir, color, entityHit) {
      this.flashes.spawn(point, entityHit ? 0xffffff : color, 0.24, entityHit ? 0.95 : 0.7, 0.12, 0.85);
      if (!entityHit) {
        const now = performance.now();
        if (now - (this._lastWallSfxTime || 0) > 38) {
          this._lastWallSfxTime = now;
          this.sfxAt('wallHit', point, 0.32, 0.9 + Math.random() * 0.25);
        }
      }
      const n = entityHit ? 5 : 7;
      for (let i = 0; i < n; i++) {
        const s = 1.2 + Math.random() * 3.4;
        this.particles.spawn(point.x, point.y, point.z,
          -dir.x * s * 0.5 + U.rand(-2.6, 2.6), -dir.y * s * 0.5 + U.rand(-1.2, 2.8), -dir.z * s * 0.5 + U.rand(-2.6, 2.6),
          { color: entityHit ? 0xffd2a0 : (Math.random() < 0.5 ? color : 0xfff0d0), life: 0.2 + Math.random() * 0.26, size: 0.2, sizeEnd: 0.02, drag: 2.4, gravity: -8, alpha: 0.9 });
      }
    }

    // ------------------------------------------------------------- damage & death
    applyDamage(target, rawAmount, attacker, weaponId, opts) {
      const o = opts || {};
      if (!target.alive || !(rawAmount > 0)) return 0;
      const self = attacker === target;
      if (target.spawnProtect > 0 && !self) {
        if (o.point) this.flashes.spawn(o.point, 0x36e2ff, 0.4, 1.4, 0.16, 0.85);
        if (target.isPlayer) this.audio.play('armorHit', { vol: 0.3, rate: 1.35 });
        return 0;
      }
      let dmg = rawAmount, absorbed = 0;
      if (!self && target.armor > 0) {
        absorbed = Math.min(target.armor, dmg * P.armorAbsorb);
        target.armor -= absorbed;
        dmg -= absorbed;
      }
      dmg = Math.min(dmg, target.health);
      target.health -= dmg;
      const total = dmg + absorbed;
      if (total <= 0) return 0;
      if (target.isPlayer) {
        this._playerHurt(total, absorbed, attacker, weaponId);
      } else {
        target.flash = Math.max(target.flash || 0, 0.85);
        const now = performance.now();
        if (!target._labelAt || now - target._labelAt > 70) { target._labelAt = now; target.updateLabel(); }
        if (attacker && attacker !== target && attacker.alive) {
          if (!target.target || !target.target.alive || Math.random() < 0.65) {
            target.target = attacker;
            target.thinkTimer = 0.15;
            const diff = RA.DIFFICULTIES[this.settings.difficulty] || RA.DIFFICULTIES.normal;
            target.reaction = Math.min(target.reaction === undefined ? 0.2 : target.reaction, diff.reaction * 0.55);
          }
        }
        if (attacker && attacker.isPlayer && target.health > 0) {
          this._hitmarkTime = now;
          this.ui.hitmarker(false);
          this.audio.play('hitmarker', { vol: 0.5 });
        }
      }
      if (target.health <= 0.0001) {
        target.health = 0;
        this.handleKill(target, attacker, weaponId);
      }
      return total;
    }

    _playerHurt(total, absorbed, attacker, weaponId) {
      const p = this.player;
      p.lastAttacker = attacker || null;
      p.hurt = Math.min(1.0, p.hurt + total / 55 + 0.08);
      this.addShake(Math.min(0.6, 0.06 + total / 75));
      if (attacker && attacker !== p && attacker.alive) {
        this.ui.damageFrom(attacker.pos.x - p.pos.x, attacker.pos.z - p.pos.z, p.yaw);
      }
      const hpDmg = total - absorbed;
      if (absorbed > 0.5) this.audio.play('armorHit', { vol: U.clamp(0.3 + absorbed / 40, 0.3, 0.8) });
      if (hpDmg > 0.5) this.audio.play('hurt', { vol: U.clamp(0.3 + hpDmg / 45, 0.3, 0.95), rate: 0.92 + Math.random() * 0.16 });
    }

    _deathBurst(victim) {
      const pos = new T.Vector3(victim.pos.x, victim.pos.y + 1.0, victim.pos.z);
      const col = victim.isPlayer ? 0x36e2ff : victim.color;
      this.flashes.spawn(pos, col, 1.0, 4.8, 0.32, 0.9);
      this.flashes.spawn(pos, 0xffd9a0, 0.5, 2.4, 0.2, 0.9);
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, el = Math.random() * 1.2 - 0.2, sp = 2 + Math.random() * 5.5;
        this.particles.spawn(pos.x + U.rand(-0.3, 0.3), pos.y + U.rand(-0.7, 0.6), pos.z + U.rand(-0.3, 0.3),
          Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 1.5, Math.sin(a) * Math.cos(el) * sp,
          { color: i % 3 === 0 ? 0xffc070 : col, life: 0.45 + Math.random() * 0.5, size: 0.42, sizeEnd: 0.04, drag: 2.0, gravity: -7, alpha: 0.95 });
      }
    }

    handleKill(victim, attacker, weaponId) {
      const wdef = RA.WEAPONS[weaponId] || { name: 'Arenan', short: '???' };
      const suicide = !attacker || attacker === victim;
      victim.alive = false;
      victim.deaths++;
      if (!suicide) attacker.frags++;
      else victim.frags = Math.max(0, victim.frags - 1);

      this._deathBurst(victim);

      const mine = (!suicide && attacker.isPlayer) || victim.isPlayer;
      const killerCss = suicide ? '#ffffff' : (attacker.isPlayer ? '#36e2ff' : attacker.profile.css);
      const victimCss = victim.isPlayer ? '#36e2ff' : victim.profile.css;
      this.ui.killfeed(suicide ? '' : attacker.name, killerCss, wdef.short || '???', victim.isPlayer ? 'DU' : victim.name, victimCss, mine, suicide);

      if (victim.isPlayer) {
        const p = this.player;
        p.respawnTimer = P.playerRespawnTime;
        p.deathT = 0;
        p.deathRoll = (Math.random() < 0.5 ? -1 : 1) * 0.62;
        p.vel.x *= 0.25; p.vel.z *= 0.25;
        this.fireHeld = false; this.zoomHeld = false; this.zoom = false;
        this.ui.setZoom(false);
        this.ui.showDeath(true, suicide ? { self: true, weapon: wdef.name.toUpperCase() } : { name: attacker.name, css: attacker.profile.css, weapon: wdef.name.toUpperCase() });
        this.audio.play('death', { vol: 0.9 });
        this.addShake(0.45);
        this.ui.clearAnnounce();
      } else {
        victim.onDeath();
        this.sfxAt('death', victim.pos, 0.6, 1.25);
      }

      if (!suicide && attacker.isPlayer) {
        this.audio.play('kill', { vol: 0.95 });
        this.ui.hitmarker(true);
        this.playerKillsThisLife = (this.playerKillsThisLife || 0) + 1;
        const streak = this.playerKillsThisLife;
        if (streak === 3) this.ui.announce('TRIPLE FRAG', 'DU ÄR OSTOPPLIG', 'orange', 1.0);
        else if (streak === 5) this.ui.announce('RAMPAGE', 'ARENAN TILLHÖR DIG', 'orange', 1.2);
      }
      if (this.firstBlood && !suicide) {
        this.firstBlood = false;
        const isMine = attacker.isPlayer;
        this.ui.announce('FÖRSTA BLOD', isMine ? 'DU RITADE FÖRST' : attacker.name + ' DRAPADE ' + (victim.isPlayer ? 'DIG' : victim.name), isMine ? 'orange' : 'red', 1.1);
        this.audio.play('fight', { vol: 0.55 });
      }
      if (this.state === 'playing') {
        const limit = this.settings.fragLimit;
        let reached = false;
        for (const e of this.entities) if (e.frags >= limit) { reached = true; break; }
        if (reached) this.endMatch('frags');
      }
    }

    // ------------------------------------------------------------- projectiles
    _spawnProjectile(ent, id, start, dir, dmgScale) {
      const def = RA.WEAPONS[id];
      const pool = this.projMeshes[id];
      let mesh = null;
      for (const m of pool) if (!m.visible) { mesh = m; break; }
      if (!mesh) { mesh = pool.shift(); pool.push(mesh); }
      mesh.visible = true;
      mesh.position.copy(start);
      if (id === 'rocket') mesh.lookAt(start.x - dir.x * 4, start.y - dir.y * 4, start.z - dir.z * 4);
      const pr = {
        id, owner: ent, pos: start.clone(),
        vel: new T.Vector3(dir.x * def.speed, dir.y * def.speed, dir.z * def.speed),
        life: id === 'rocket' ? 6 : 2.6, dmgScale: dmgScale === undefined ? 1 : dmgScale, mesh,
      };
      this.projectiles.push(pr);
    }

    _releaseProjectile(pr) {
      if (pr.mesh) { pr.mesh.visible = false; pr.mesh = null; }
    }

    _explodeProjectile(pr, directEnt) {
      if (pr.id === 'rocket') this.explodeAt(pr.pos, pr.owner, 'rocket', directEnt, pr.dmgScale);
    }

    updateProjectiles(dt) {
      const list = this.projectiles;
      for (let i = list.length - 1; i >= 0; i--) {
        const pr = list[i];
        const def = RA.WEAPONS[pr.id];
        pr.life -= dt;
        if (pr.life <= 0) {
          this._explodeProjectile(pr, null);
          this._releaseProjectile(pr);
          list.splice(i, 1);
          continue;
        }
        const speed = pr.vel.length();
        const dir = new T.Vector3(pr.vel.x / speed, pr.vel.y / speed, pr.vel.z / speed);
        const dist = speed * dt;
        const wall = this.arena.raycastWorld(pr.pos, dir, dist + 0.06);
        let wallT = wall ? wall.t : Infinity;
        let hitEnt = null, hitT = wallT;
        for (const e of this.entities) {
          if (!e.alive || e === pr.owner) continue;
          const t = this._rayEntity(pr.pos, dir, e, 0.5, 0.02, 1.86);
          if (t !== null && t > 0.05 && t < hitT) { hitT = t; hitEnt = e; }
        }
        if (hitEnt || wall) {
          const tHit = Math.min(hitT, dist + 0.06);
          pr.pos.addScaledVector(dir, Math.max(0, tHit - 0.04));
          pr.mesh.position.copy(pr.pos);
          if (pr.id === 'plasma') {
            if (hitEnt) {
              this.applyDamage(hitEnt, def.damage * pr.dmgScale, pr.owner, 'plasma', { point: pr.pos.clone(), dir });
              this._impactFX(pr.pos, dir, def.color, true);
            } else if (wall) {
              this._impactFX(wall.point, dir, def.color, false);
              if (Math.random() < 0.5) this.decals.spawn(wall.point, wall.normal, 0.32, 0.35, 0x120a24);
            }
            this.flashes.spawn(pr.pos, 0xc9a2ff, 0.7, 2.2, 0.16, 0.75);
            for (let k = 0; k < 5; k++) {
              this.particles.spawn(pr.pos.x, pr.pos.y, pr.pos.z, U.rand(-2.5, 2.5), U.rand(-1, 2.5), U.rand(-2.5, 2.5),
                { color: 0xb07bff, life: 0.25 + Math.random() * 0.2, size: 0.3, sizeEnd: 0.03, drag: 2.6, gravity: -4, alpha: 0.85 });
            }
          } else {
            this.explodeAt(pr.pos, pr.owner, 'rocket', hitEnt, pr.dmgScale);
          }
          this._releaseProjectile(pr);
          list.splice(i, 1);
          continue;
        }
        pr.pos.addScaledVector(dir, dist);
        pr.mesh.position.copy(pr.pos);
        if (pr.id === 'rocket') {
          this._trailAcc = (this._trailAcc || 0) + dt * 95;
          let guard = 0;
          while (this._trailAcc >= 1 && guard++ < 8) {
            this._trailAcc -= 1;
            this.particles.spawn(
              pr.pos.x - dir.x * 0.35 + U.rand(-0.1, 0.1), pr.pos.y - dir.y * 0.35 + U.rand(-0.1, 0.1), pr.pos.z - dir.z * 0.35 + U.rand(-0.1, 0.1),
              U.rand(-0.6, 0.6) - dir.x * 1.4, U.rand(-0.3, 0.8) - dir.y * 1.4, U.rand(-0.6, 0.6) - dir.z * 1.4,
              { color: Math.random() < 0.35 ? 0xffe0a0 : 0xff7a2a, life: 0.3 + Math.random() * 0.26, size: 0.55, sizeEnd: 0.06, drag: 2.8, alpha: 0.72 });
          }
        } else if (Math.random() < dt * 55) {
          this.particles.spawn(pr.pos.x - dir.x * 0.2, pr.pos.y - dir.y * 0.2, pr.pos.z - dir.z * 0.2, U.rand(-0.5, 0.5), U.rand(-0.2, 0.6), U.rand(-0.5, 0.5),
            { color: 0x9b6bff, life: 0.26, size: 0.42, sizeEnd: 0.03, drag: 2.2, alpha: 0.68 });
        }
      }
    }

    explodeAt(pos, owner, weaponId, directEnt, dmgScale) {
      const def = RA.WEAPONS.rocket;
      const scale = dmgScale === undefined ? 1 : dmgScale;
      this.flashes.spawn(pos, 0xffb060, 1.4, 10.5, 0.34, 1.0);
      this.flashes.spawn(pos, 0xfff2d8, 0.7, 5.5, 0.18, 1.0);
      this.flashes.spawn(pos, 0xff5a20, 1.0, 7.0, 0.5, 0.5);
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * Math.PI * 2, el = Math.acos(2 * Math.random() - 1), sp = 2.5 + Math.random() * 9;
        const vx = Math.sin(el) * Math.cos(a) * sp, vy = Math.cos(el) * sp * 0.85 + 1.6, vz = Math.sin(el) * Math.sin(a) * sp;
        const hot = Math.random();
        this.particles.spawn(pos.x + U.rand(-0.15, 0.15), pos.y + U.rand(-0.15, 0.15), pos.z + U.rand(-0.15, 0.15), vx, vy, vz,
          { color: hot < 0.3 ? 0xfff0c0 : hot < 0.65 ? 0xffb040 : 0xff5a22, life: 0.35 + Math.random() * 0.55, size: 0.65 + Math.random() * 0.5, sizeEnd: 0.06, drag: 2.8, gravity: -6, alpha: 0.95 });
      }
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.2;
        this.particles.spawn(pos.x, pos.y + 0.1, pos.z, Math.cos(a) * sp, U.rand(0.4, 2.2), Math.sin(a) * sp,
          { color: 0x33405a, life: 0.7 + Math.random() * 0.6, size: 0.9 + Math.random() * 0.6, sizeEnd: 0.3, drag: 2.0, gravity: 0.6, alpha: 0.35 });
      }
      const floorY = this.arena.floorHeightAt(pos.x, pos.z, pos.y + 0.35, 0.1);
      if (floorY > -50 && pos.y - floorY < 0.7) {
        this.decals.spawn(new T.Vector3(pos.x, floorY, pos.z), new T.Vector3(0, 1, 0), 2.4, 0.55);
      }
      this.sfxAt('explosion', pos, 1.0, 0.92 + Math.random() * 0.14);
      const camD = this.camera.position.distanceTo(pos);
      this.addShake(U.clamp(1.0 - camD / 28, 0, 1) * 0.55);

      const radius = def.radius;
      const ents = this.entities.slice();
      for (const e of ents) {
        if (!e.alive) continue;
        const cx = e.pos.x, cy = e.pos.y + 0.95, cz = e.pos.z;
        const dx = cx - pos.x, dy = cy - pos.y, dz = cz - pos.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const self = e === owner;
        if (e !== directEnt && dist > radius) continue;
        let dmg, fall;
        if (e === directEnt) { dmg = def.damage + def.splash * (def.directSplash || 0); fall = 1; }
        else {
          fall = U.clamp(1 - dist / radius, 0, 1);
          dmg = def.splashMin + (def.splash - def.splashMin) * fall;
        }
        if (self) { dmg *= def.selfScale; fall = Math.max(0.42, fall); }
        dmg *= scale;
        const dl = Math.max(0.001, dist);
        const nx = dx / dl, ny = dy / dl, nz = dz / dl;
        if (self) {
          const imp = 15.8 * fall;
          e.vel.x += nx * imp * 0.5;
          e.vel.z += nz * imp * 0.5;
          e.vel.y = Math.max(e.vel.y, 0) + Math.max(ny, 0.55) * imp + 2.0;
          e.onGround = false;
        } else {
          const imp = e === directEnt ? 9.5 : 9.5 * fall;
          e.vel.x += nx * imp;
          e.vel.z += nz * imp;
          if (ny > 0.15) { e.vel.y += ny * imp * 0.9; e.onGround = false; }
        }
        this.applyDamage(e, dmg, owner, 'rocket', { point: new T.Vector3(cx, cy, cz), dir: new T.Vector3(nx, ny, nz), splash: true });
      }
    }

    // ------------------------------------------------------------- pickups
    _handlePickups(dt) {
      const items = this.arena.items;
      for (const e of this.entities) {
        if (!e.alive) continue;
        for (const it of items) {
          if (!it.active) continue;
          const dx = e.pos.x - it.pos.x, dz = e.pos.z - it.pos.z;
          const rr = it.radius + 0.45;
          if (dx * dx + dz * dz > rr * rr) continue;
          const dy = e.pos.y - it.pos.y;
          if (dy < -0.75 || dy > 1.1) continue;
          if (this.tryPickup(e, it)) this.arena.takeItem(it);
        }
      }
    }

    _pickupFX(it, ent, color) {
      const p = new T.Vector3(it.pos.x, it.baseY - 0.15, it.pos.z);
      this.flashes.spawn(p, color, 0.8, 2.7, 0.3, 0.7);
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.1;
        this.particles.spawn(it.pos.x + U.rand(-0.3, 0.3), it.pos.y + 0.4 + Math.random() * 0.7, it.pos.z + U.rand(-0.3, 0.3),
          Math.cos(a) * r, 1.4 + Math.random() * 2.2, Math.sin(a) * r,
          { color, life: 0.4 + Math.random() * 0.25, size: 0.3, sizeEnd: 0.03, drag: 2.4, gravity: 1.0, alpha: 0.9 });
      }
      if (ent.isBot) this.sfxAt(it.def.kind === 'weapon' ? 'pickupWeapon' : 'pickup', it.pos, 0.4, 1.0);
    }

    tryPickup(ent, it) {
      const def = it.def;
      const hex = (c) => '#' + c.toString(16).padStart(6, '0');
      if (def.kind === 'weapon') {
        const w = def.weapon, wdef = RA.WEAPONS[w], at = wdef.ammo, max = RA.AMMO[at].max;
        const owned = !!ent.weapons[w];
        const cur = ent.ammo[at] || 0;
        if (owned && cur >= max) return false;
        const add = Math.min(max - cur, WEAPON_GRANT[w]);
        ent.weapons[w] = true;
        ent.ammo[at] = cur + add;
        if (ent.isPlayer) {
          this.audio.play('pickupWeapon', { vol: 0.85 });
          this.ui.pickupFeed(def.pickupLine, owned ? '+' + add + ' ' + RA.AMMO[at].name.toUpperCase() : 'NYTT VAPEN', hex(wdef.color));
          if (!owned) this.switchWeapon(ent, w);
          else if (!this.hasAmmo(ent, ent.currentWeapon)) this.switchWeapon(ent, w);
        } else {
          if (!owned || Math.random() < 0.35) {
            ent.lastWeapon = ent.currentWeapon;
            ent.currentWeapon = w;
            ent.switchTimer = 0.2;
            ent.fireCooldown = Math.max(ent.fireCooldown, 0.25);
            ent.setGun(this, w);
          }
          ent.weaponTimer = 0.15;
        }
        this._pickupFX(it, ent, wdef.color);
        return true;
      }
      if (def.kind === 'ammo') {
        const at = def.ammo, max = RA.AMMO[at].max, cur = ent.ammo[at] || 0;
        if (cur >= max) return false;
        const add = Math.min(max - cur, RA.AMMO[at].pickup);
        ent.ammo[at] = cur + add;
        if (ent.isPlayer) {
          this.audio.play('pickup', { vol: 0.8, rate: 1.05 });
          this.ui.pickupFeed(def.pickupLine, '+' + add + ' ' + RA.AMMO[at].name.toUpperCase(), hex(def.color));
        }
        this._pickupFX(it, ent, def.color);
        return true;
      }
      if (def.kind === 'health') {
        if (def.mega) {
          if (ent.health >= P.maxMegaHealth) return false;
          ent.health = Math.min(P.maxMegaHealth, ent.health + def.amount);
        } else {
          if (ent.health >= P.maxHealth) return false;
          ent.health = Math.min(P.maxHealth, ent.health + def.amount);
        }
        if (ent.isPlayer) {
          this.audio.play('pickup', { vol: 0.85, rate: def.mega ? 0.85 : 1.15 });
          this.ui.pickupFeed(def.pickupLine, def.mega ? 'HÄLSA ÖVER 100' : '+' + def.amount + ' HÄLSA', '#59ffa8');
        }
        if (ent.isBot) ent.updateLabel();
        this._pickupFX(it, ent, def.color);
        return true;
      }
      if (def.kind === 'armor') {
        if (ent.armor >= P.maxArmor) return false;
        const add = Math.min(P.maxArmor - ent.armor, def.amount);
        ent.armor += add;
        if (ent.isPlayer) {
          this.audio.play('pickup', { vol: 0.85, rate: 0.92 });
          this.ui.pickupFeed(def.pickupLine, '+' + Math.round(add) + ' RUSTNING', '#49b6ff');
        }
        if (ent.isBot) ent.updateLabel();
        this._pickupFX(it, ent, def.color);
        return true;
      }
      return false;
    }
  }

  RA.Game = Game;
})();
