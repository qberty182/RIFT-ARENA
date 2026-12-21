/* RIFT ARENA – match flow, player controls, weapons, effect orchestration and bots */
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
  // ================================================================ game
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.settings = this._loadSettings();
      this.audio = new RA.AudioEngine();
      this.audio.volume = this.settings.volume;
      if (this.audio.setMusicVolume) this.audio.setMusicVolume(this.settings.musicVolume);

      // scene, camera and the graphics runtime (renderer setup lives in gfx.js)
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(this.settings.fov, 16 / 9, 0.06, 900);
      this.camera.rotation.order = 'YXZ';
      this.scene.add(this.camera);
      this.gfx = new RA.Gfx(canvas, this.scene, this.camera);
      this.renderer = this.gfx.renderer;

      RA.texAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.arena = new RA.Arena(this.scene, this.renderer, this.settings.map);
      this.gfx.setBatchStats(this.arena.batchStats);
      this.arena.applyLayout(this._layout());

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
      this._pendingEnd = null;
      this.teamMode = false;
      this.zones = null;
      this.zoneScore = [0, 0];
      this._zoneGroup = null;
      this.firstBlood = true;
      this.playerKillsThisLife = 0;
      this.playerBestStreak = 0;
      this.playerMultiKills = 0;
      this.playerMultiKillTimer = 0;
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
          if (typeof o.musicVolume === 'number') s.musicVolume = U.clamp(o.musicVolume, 0, 1);
          if (typeof o.musicChoice === 'string' && (RA.MUSIC_CHOICES || []).some((c) => c.id === o.musicChoice)) s.musicChoice = o.musicChoice;
          if (o.quality === 'high' || o.quality === 'performance') s.quality = o.quality;
          if (RA.DIFFICULTIES[o.difficulty]) s.difficulty = o.difficulty;
          if (typeof o.bots === 'number') s.bots = U.clamp(Math.round(o.bots), 3, 7);
          if (typeof o.fragLimit === 'number') s.fragLimit = U.clamp(Math.round(o.fragLimit), 5, 50);
          if (RA.MAPS && RA.MAPS[o.map]) s.map = o.map;
          if (RA.MODES && RA.MODES[o.mode]) s.mode = o.mode;
          if (RA.LAYOUTS && RA.LAYOUTS[o.loadout]) s.loadout = o.loadout;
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
      if (key === 'mode' || key === 'loadout') {
        // Mode and weapon layout are locked during a match; they are chosen in the main menu.
        if (this.state !== 'menu') { if (this.ui) this.ui.syncSettings(this.settings); return; }
        if (key === 'mode' && !(RA.MODES && RA.MODES[value])) return;
        if (key === 'loadout' && !(RA.LAYOUTS && RA.LAYOUTS[value])) return;
      }
      if (this.settings[key] === value) return;
      this.settings[key] = value;
      this._saveSettings();
      if (key === 'loadout') this.arena.applyLayout(this._layout());
      this._applySettings(false);
    }

    _switchMap(mapId) {
      this._clearTransient();
      this._disposeZones();
      if (this.arena) this.arena.dispose();
      this.arena = new RA.Arena(this.scene, this.renderer, mapId);
      this.arena.applyLayout(this._layout());
      this.gfx.setBatchStats(this.arena.batchStats);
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
      const s = this.settings;
      this.audio.setVolume(s.volume);
      if (this.audio.setMusicVolume) this.audio.setMusicVolume(s.musicVolume);
      this._syncMusic();
      this.gfx.configure(s.quality, this.arena.sun, { initial: initial });
      if (!initial) this._resize();
      if (this.ui) {
        this.ui.syncSettings(s);
        if (s.showFps) this.ui.el['fps-counter'].classList.remove('hidden');
      }
    }

    // Soundtrack choice: 'auto' follows the menu/map, any specific id plays that track everywhere.
    _musicTrack() {
      const choice = this.settings.musicChoice || 'auto';
      if (choice !== 'auto' && RA.MUSIC_CHOICES && RA.MUSIC_CHOICES.some((c) => c.id === choice) &&
          RA.MUSIC_DATA && Object.prototype.hasOwnProperty.call(RA.MUSIC_DATA, choice)) return choice;
      if (this.state === 'menu') return 'menu';
      if (this.settings.map === 'jungle') return 'jungle';
      if (this.settings.map === 'cathedral') return 'battle8';
      return 'rift';
    }

    _syncMusic() {
      if (this.audio && this.audio.setMusicTrack) this.audio.setMusicTrack(this._musicTrack());
    }

    _resize() {
      const w = window.innerWidth, h = window.innerHeight;
      this.gfx.resize(w, h);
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
      this.particles = new RA.Effects.Particles(this.scene, 1500);
      this.tracers = new RA.Effects.Tracers(this.scene, 32);
      this.flashes = new RA.Effects.Flashes(this.scene, 18);
      this.decals = new RA.Effects.Decals(this.scene, 26);
      this.shells = new RA.Effects.Shells(this.scene, 24);
      this.gore = new RA.Effects.Gore(this.scene);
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
        frags: 0, deaths: 0, shots: 0, hits: 0, damage: 0, lastShotTime: -99,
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
        if (this.zoom) {
          const zd = (RA.WEAPONS[p.currentWeapon] || {}).zoomFov || this.settings.fov;
          sens *= zd / this.settings.fov;
        }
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
          // Only swallow Tab while a match is running. In menus and modals Tab keeps its
          // normal keyboard-focus behaviour.
          if ((this.state === 'playing' || this.state === 'countdown') && !this.paused && !this.ui.anyModalOpen()) {
            e.preventDefault();
            this._setScoreboardVisible(true);
          }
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
        this.ui.updateScoreboard(this.getRanking(), 0, this.matchTime, this._goalLimit());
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
      this._pendingEnd = null;
      this.paused = false;
      this.freeze = true;
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false;
      this.keys.clear();
      this.ui.showScoreboard(false);
      this.ui.showDeath(false, null);
      this.ui.setZoom(false);
      this.ui.setSpeedFx(0);
      this.ui.clearFeeds();
      this.ui.showMenu();
      this.viewRoot.visible = false;
      for (const b of this.bots) { b.alive = false; b.model.visible = false; }
      this._clearTransient();
      this._disposeZones();
      this.teamMode = false;
      this.player.team = null;
      for (const b of this.bots) b.team = null;
      this.arena.resetItems();
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuTime = 0;
      this._syncMusic();
      if (this.audio.setMusicDucked) this.audio.setMusicDucked(false);
      this.ui.updateObjective(null);
      if (this.ui && this.ui.syncMap) this.ui.syncMap();
      // Bots and transient shadow casters were just hidden. The menu intentionally does not
      // refresh shadows on a cadence, so request one explicit rebuild for the first menu frame.
      if (this.gfx) this.gfx.invalidateShadows();
    }

    _clearTransient() {
      for (const pr of this.projectiles) this._releaseProjectile(pr);
      this.projectiles.length = 0;
      this.particles.clear();
      this.tracers.clear();
      this.flashes.clear();
      this.decals.clear();
      this.shells.clear();
      this.gore.clear();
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
      this.arena.applyLayout(this._layout());

      this.matchTime = RA.MATCH_TIME;
      this.matchDuration = 0;
      this.countdownT = 3.0;
      this._cdStage = 3;
      this.firstBlood = true;
      this.playerKillsThisLife = 0;
      this.playerBestStreak = 0;
      this.playerMultiKills = 0;
      this.playerMultiKillTimer = 0;
      this._lowTimeTick = 0;
      this._pendingEnd = null;
      this.state = 'countdown';
      this.paused = false;
      this.freeze = true;
      this.zoom = false;
      this.ui.setZoom(false);
      this.ui.setSpeedFx(0);
      this.autoFire = false;
      this.ui.syncSettings(this.settings);

      // (re)build the bot roster from existing instances
      const n = this.settings.bots;
      const old = this.bots.slice();
      const bots = [];
      for (let i = 0; i < n; i++) {
        let b = old[i];
        if (!b) b = new RA.Bot(RA.BOT_PROFILES[i], i + 1, this);
        b.frags = 0; b.deaths = 0; b.shots = 0; b.hits = 0; b.damage = 0; b.lastShotTime = -99; b.alive = false;
        b.model.visible = false; b.beamActive = false; b.target = null; b.lastAttacker = null;
        b.path = []; b.pathIndex = 0; b.goalNode = -1; b.goalItem = null; b.goalTimer = 0;
        b.repathTimer = 0; b.goalHold = 0; b.goalType = 'roam'; b.padLock = 0; b.padCooldown = 0;
        b.justLaunched = false; b.targetVisible = false;
        bots.push(b);
      }
      for (let i = n; i < old.length; i++) {
        old[i].alive = false;
        if (old[i].dispose) old[i].dispose();
        else if (old[i].model.parent) old[i].model.parent.remove(old[i].model);
      }
      this.bots = bots;
      this.entities = [this.player].concat(bots);
      this._assignTeams();
      if (this._mode().id === 'dom') this._buildZones();

      // reset the player's score
      const p = this.player;
      p.frags = 0; p.deaths = 0; p.shots = 0; p.hits = 0; p.damage = 0; p.lastShotTime = -99; p.alive = false; p.vel.set(0, 0, 0);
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
      this._syncMusic();
      if (this.audio.setMusicDucked) this.audio.setMusicDucked(false);
      this._requestLock();
      this.lastTime = performance.now();
      // Make the newly spawned bots visible in the shadow map on the very first frame too.
      if (this.gfx) this.gfx.invalidateShadows();
    }

    _doPause() {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      if (this.paused) return;
      this.paused = true;
      this.keys.clear();
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false;
      this.ui.setZoom(false);
      this.ui.setSpeedFx(0);
      this.ui.showScoreboard(false);
      const rows = this.getRanking();
      const place = this._placement(rows);
      let teamText = null;
      if (this.teamMode) {
        const ts = this.getTeamScores() || [0, 0];
        teamText = 'BLÅ ' + Math.floor(ts[0]) + ' – ' + Math.floor(ts[1]) + ' RÖD';
      }
      this.ui.fillPauseStats({
        rank: place.rank, frags: this.player.frags, deaths: this.player.deaths, timeStr: RA.formatTime(this.matchTime),
        accuracy: this._accuracy(), damage: Math.round(this.player.damage || 0), teamText,
      });
      this.ui.showPause(true);
      if (this.audio.setMusicDucked) this.audio.setMusicDucked(true);
      this.audio.play('uiClick', { vol: 0.6 });
    }

    _doResume() {
      if (this.state !== 'playing' && this.state !== 'countdown') return;
      if (this._resumeTimer) { clearTimeout(this._resumeTimer); this._resumeTimer = null; }
      this.ui.showPause(false);
      this.ui.closeAllModals();
      this.paused = false;
      if (this.audio.setMusicDucked) this.audio.setMusicDucked(false);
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
      this._pendingEnd = null;
      this.freeze = true;
      this.paused = false;
      this.fireHeld = false; this.zoomHeld = false; this.zoom = false; this.keys.clear();
      this.viewRoot.visible = false;
      this.ui.setZoom(false);
      this.ui.setSpeedFx(0);
      this.ui.showScoreboard(false);
      this.ui.showDeath(false, null);
      this.ui.clearAnnounce();
      const rows = this.getRanking();
      const place = this._placement(rows);
      const win = place.win;
      const teamScores = this.teamMode ? this.getTeamScores().map((v) => Math.floor(v)) : null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.ui.showEnd({
        win, draw: !!place.draw, reason, rank: place.rank, total: place.total,
        frags: this.player.frags, deaths: this.player.deaths,
        duration: RA.formatTime(Math.max(1, this.matchDuration)),
        rows, playerId: 0,
        accuracy: this._accuracy(), damage: Math.round(this.player.damage || 0),
        bestStreak: this.playerBestStreak, shots: this.player.shots, hits: this.player.hits,
        teams: this.teamMode, teamScores, playerTeam: this.player.team || 0,
      });
      this.audio.play(win ? 'win' : 'lose', { vol: 0.9 });
      if (this.audio.setMusicDucked) this.audio.setMusicDucked(false);
    }

    getRanking() {
      const ts = this.getTeamScores() || [0, 0];
      return this.entities
        .map((e) => ({
          id: e.id, name: e.isPlayer ? this.player.name : e.name, css: e.isPlayer ? this.player.css : e.profile.css,
          title: e.isPlayer ? 'Du' : e.profile.title, role: e.isPlayer ? null : (e.profile.role || null),
          team: this.teamMode ? e.team : null,
          isPlayer: !!e.isPlayer, frags: e.frags, deaths: e.deaths,
        }))
        .sort((a, b) => {
          if (this.teamMode) {
            if (ts[b.team] !== ts[a.team]) return ts[b.team] - ts[a.team];
            if (a.team !== b.team) return a.team - b.team;
          }
          return (b.frags - a.frags) || (a.deaths - b.deaths) || (a.isPlayer ? -1 : b.isPlayer ? 1 : 0);
        });
    }

    _accuracy() {
      const p = this.player;
      return p.shots > 0 ? Math.round((p.hits / p.shots) * 100) : 0;
    }

    // ------------------------------------------------------------- mode & loadout helpers
    _mode() { return RA.MODES[this.settings.mode] || RA.MODES.dm; }
    _layout() { return RA.LAYOUTS[this.settings.loadout] || RA.LAYOUTS.classic; }
    _layoutInfinite(ammo) { const L = this._layout(); return !!(L.infinite && L.infinite.indexOf(ammo) >= 0); }
    _damageMult(id) { const L = this._layout(); return (L.damageMult && L.damageMult[id]) || 1; }
    _goalLimit() { return this.settings.fragLimit * (this._mode().goalScale || 1); }

    _assignTeams() {
      const mode = this._mode();
      this.teamMode = (mode.teams || 0) === 2;
      this.player.team = 0;
      if (!this.teamMode) { for (const b of this.bots) b.team = null; return; }
      // Player + allied bots share team 0 ("BLÅ"); the rest form team 1 ("RÖD").
      const allies = Math.ceil((this.bots.length - 1) / 2);
      this.bots.forEach((b, i) => { b.team = i < allies ? 0 : 1; });
    }

    _applyLoadout(ent) {
      const L = this._layout();
      const startW = (L.startWeapons && L.startWeapons.length) ? L.startWeapons : ['mg'];
      ent.weapons = {};
      ent.ammo = { shells: 0, rockets: 0, slugs: 0, cells: 0 };
      for (const w of startW) ent.weapons[w] = true;
      for (const k in (L.startAmmo || {})) ent.ammo[k] = L.startAmmo[k];
      ent.currentWeapon = startW[0];
      ent.lastWeapon = startW[0];
      ent.fireCooldown = 0.25; ent.switchTimer = 0; ent.switchLower = 0; ent.switchSwapped = true;
      if (ent.isBot) {
        ent.burstLeft = 0; ent.burstCooldown = 0; ent.beamActive = false;
        ent.setGun(this, ent.currentWeapon);
      } else {
        this.showViewModel(ent.currentWeapon);
      }
    }

    _fallbackWeapon(ent) {
      for (const id of WEAPON_ORDER) {
        if (id === ent.currentWeapon) continue;
        if (ent.weapons[id] && this.hasAmmo(ent, id)) return id;
      }
      return null;
    }

    _placement(rows) {
      rows = rows || this.getRanking();
      if (this.teamMode) {
        const ts = this.getTeamScores();
        const my = this.player.team || 0;
        const mine = ts[my], theirs = ts[1 - my];
        const draw = mine === theirs;
        const win = mine > theirs;
        return { rank: win || draw ? 1 : 2, total: 2, win, draw };
      }
      const rank = rows.findIndex((r) => r.id === 0) + 1;
      return { rank, total: rows.length, win: rank === 1, draw: false };
    }

    getTeamScores() {
      if (this.zones) return [this.zoneScore[0], this.zoneScore[1]];
      if (!this.teamMode) return null;
      const ts = [0, 0];
      for (const e of this.entities) if (e.team === 0 || e.team === 1) ts[e.team] += e.frags;
      return ts;
    }

    _objectiveInfo() {
      const mode = this._mode();
      if (!(mode.teams || 0)) return null;
      const ts = this.getTeamScores() || [0, 0];
      return {
        mode: mode.id,
        scores: [Math.floor(ts[0]), Math.floor(ts[1])],
        limit: this._goalLimit(),
        zones: this.zones ? this.zones.map((z) => ({
          id: z.id, name: z.name, owner: z.owner, progress: z.progress, contested: z.contested,
          capturing: z.counts[0] > z.counts[1] ? 0 : z.counts[1] > z.counts[0] ? 1 : -1,
        })) : null,
      };
    }

    // ------------------------------------------------------------- Domination zones
    _buildZones() {
      this._disposeZones();
      const defs = (RA.ZONES && RA.ZONES[this.settings.map]) || [];
      const group = new T.Group();
      group.name = 'domination-zones';
      this.scene.add(group);
      this._zoneGroup = group;
      this.zoneScore = [0, 0];
      this.zones = [];
      for (const d of defs) {
        const ringMat = new T.MeshBasicMaterial({ color: 0x9fb3d1, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide });
        const ring = new T.Mesh(new T.TorusGeometry(d.r, 0.085, 8, 72), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(d.x, d.y + 0.08, d.z);
        group.add(ring);
        const discMat = new T.MeshBasicMaterial({ color: 0x9fb3d1, transparent: true, opacity: 0.05, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide });
        const disc = new T.Mesh(new T.CircleGeometry(d.r, 56), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(d.x, d.y + 0.045, d.z);
        group.add(disc);
        const wallMat = new T.MeshBasicMaterial({ color: 0x9fb3d1, transparent: true, opacity: 0.05, depthWrite: false, toneMapped: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide });
        const wall = new T.Mesh(new T.CylinderGeometry(d.r, d.r, 2.5, 48, 1, true), wallMat);
        wall.position.set(d.x, d.y + 1.3, d.z);
        group.add(wall);
        const label = this._makeZoneLabel();
        label.position.set(d.x, d.y + 3.35, d.z);
        group.add(label);
        const z = {
          id: d.id, name: d.name, x: d.x, y: d.y, z: d.z, r: d.r,
          owner: -1, progress: 0, capTeam: -1, contested: false, counts: [0, 0],
          ring, disc, wall, label, ringMat, discMat, wallMat, phase: Math.random() * 6.28, _labelKey: '',
        };
        this._drawZoneLabel(z);
        this.zones.push(z);
      }
      this._refreshZoneVisuals(0);
    }

    _makeZoneLabel() {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 160;
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.minFilter = T.LinearFilter;
      const spr = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, fog: false }));
      spr.scale.set(4.4, 1.375, 1);
      spr.userData = { canvas: c, tex };
      return spr;
    }

    _drawZoneLabel(z) {
      const ud = z.label.userData, c = ud.canvas, g = c.getContext('2d');
      const key = z.owner + ':' + (z.contested ? 1 : 0);
      if (z._labelKey === key) return;
      z._labelKey = key;
      const col = z.owner === 0 ? RA.TEAMS[0].css : z.owner === 1 ? RA.TEAMS[1].css : '#c8d6ee';
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(5,9,17,0.82)';
      g.fillRect(6, 8, c.width - 12, c.height - 16);
      g.fillStyle = col;
      g.fillRect(6, 8, 12, c.height - 16);
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = '700 104px "Rajdhani", "Arial Narrow", Arial, sans-serif';
      g.fillStyle = col;
      g.fillText(z.id, 34, 86);
      g.font = '700 42px "Rajdhani", "Arial Narrow", Arial, sans-serif';
      g.fillStyle = '#f4f7ff';
      g.fillText(z.name, 150, 64);
      g.font = '600 26px "Share Tech Mono", Consolas, monospace';
      g.fillStyle = z.contested ? '#ffd166' : col;
      g.fillText(z.contested ? 'KONTESTERAD' : z.owner === 0 ? 'BLÅT LAG' : z.owner === 1 ? 'RÖTT LAG' : 'NEUTRAL', 150, 114);
      ud.tex.needsUpdate = true;
    }

    _refreshZoneVisuals() {
      if (!this.zones) return;
      const t = this.time;
      for (const z of this.zones) {
        const col = z.owner === 0 ? RA.TEAMS[0].color : z.owner === 1 ? RA.TEAMS[1].color : 0x9fb3d1;
        const capturing = z.progress > 0.02;
        const captureCol = z.counts[0] > z.counts[1] ? RA.TEAMS[0].color : RA.TEAMS[1].color;
        const active = z.contested ? 0xffd166 : (capturing ? captureCol : col);
        z.ringMat.color.setHex(active);
        z.discMat.color.setHex(active);
        z.wallMat.color.setHex(active);
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + z.phase);
        z.ringMat.opacity = 0.72 + 0.2 * pulse + (capturing ? 0.1 : 0);
        z.discMat.opacity = 0.04 + (z.contested ? 0.06 : 0) + z.progress * 0.07;
        z.wallMat.opacity = 0.028 + 0.028 * pulse + z.progress * 0.07 + (z.contested ? 0.04 : 0);
        const s = 1 + (capturing ? 0.015 : 0) + 0.008 * Math.sin(t * 2.4 + z.phase);
        z.ring.scale.set(s, s, 1);
        z.label.position.y = z.y + 3.35 + Math.sin(t * 1.3 + z.phase) * 0.08;
      }
    }

    _setZoneOwner(z, team) {
      const prev = z.owner;
      z.owner = team;
      z.progress = 0;
      z.capTeam = -1;
      if (team === 0) {
        this.ui.announce('ZON ' + z.id + ' SÄKRAD', 'BLÅT LAG KONTROLLERAR ' + z.name, 'orange', 1.0);
        this.audio.play('fight', { vol: 0.55 });
      } else if (prev < 0) {
        this.ui.announce('ZON ' + z.id + ' ERÖVRAD', 'RÖTT LAG TAR ' + z.name, 'red', 1.0);
        this.audio.play('tickHigh', { vol: 0.55 });
      } else {
        this.ui.announce('ZON ' + z.id + ' FÖRLORAD', 'RÖTT LAG KONTROLLERAR ' + z.name, 'red', 1.0);
        this.audio.play('tickHigh', { vol: 0.55 });
      }
    }

    _updateZones(dt) {
      const zs = this.zones;
      if (!zs || !zs.length) return;
      const mode = this._mode();
      const capTime = mode.captureTime || 3.1;
      for (const z of zs) {
        let c0 = 0, c1 = 0;
        for (const e of this.entities) {
          if (!e.alive) continue;
          const dx = e.pos.x - z.x, dz = e.pos.z - z.z;
          if (dx * dx + dz * dz > z.r * z.r) continue;
          if (Math.abs(e.pos.y - z.y) > RA.ZONE_VY) continue;
          if (e.team === 0) c0++; else if (e.team === 1) c1++;
        }
        z.counts[0] = c0; z.counts[1] = c1;
        z.contested = c0 > 0 && c1 > 0;
        if (c0 > 0 && c1 === 0) {
          if (z.owner !== 0) {
            // A new team taking over starts from zero: partial progress never carries over
            // from the other team.
            if (z.capTeam !== 0) { z.capTeam = 0; z.progress = 0; }
            z.progress = Math.min(1, z.progress + dt / capTime);
            if (z.progress >= 1) { this._setZoneOwner(z, 0); }
          } else { z.capTeam = -1; z.progress = Math.max(0, z.progress - dt * 1.5); }
        } else if (c1 > 0 && c0 === 0) {
          if (z.owner !== 1) {
            if (z.capTeam !== 1) { z.capTeam = 1; z.progress = 0; }
            z.progress = Math.min(1, z.progress + dt / capTime);
            if (z.progress >= 1) { this._setZoneOwner(z, 1); }
          } else { z.capTeam = -1; z.progress = Math.max(0, z.progress - dt * 1.5); }
        } else if (!(c0 > 0 && c1 > 0)) {
          if (z.owner >= 0) z.progress = Math.max(0, z.progress - dt * RA.ZONE_PROGRESS_DECAY * 0.6);
          else z.progress = Math.max(0, z.progress - dt * RA.ZONE_PROGRESS_DECAY);
          if (z.progress <= 0) z.capTeam = -1;
        }
        this._drawZoneLabel(z);
      }
      for (const z of zs) {
        // No points while an enemy is inside the zone: they are taking it over (or contesting
        // it). Ownership only pays while the zone is free of enemies.
        const enemyInside = z.owner >= 0 && z.counts[1 - z.owner] > 0;
        if (z.owner >= 0 && !z.contested && !enemyInside) this.zoneScore[z.owner] += dt * (mode.pointsPerSecond || 1);
      }
      this._refreshZoneVisuals();
      const lim = this._goalLimit();
      if (this.zoneScore[0] >= lim || this.zoneScore[1] >= lim) this._pendingEnd = 'score';
    }

    _disposeZones() {
      if (this._zoneGroup) {
        this.scene.remove(this._zoneGroup);
        this._zoneGroup.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
          for (const m of mats) { if (m && m.map) m.map.dispose(); if (m) m.dispose(); }
        });
      }
      this._zoneGroup = null;
      this.zones = null;
      this.zoneScore = [0, 0];
    }

    pickSpawn(ent) {
      const sps = this.arena.spawnPoints;
      let best = null, bestScore = -Infinity;
      for (const sp of sps) {
        let minD = 999, blocked = false;
        for (const o of this.entities) {
          if (o === ent || !o.alive) continue;
          // Team modes spawn you away from enemies; allies do not block a spawn point.
          if (this.teamMode && o.team === ent.team) continue;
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
        this._applyLoadout(p);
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
        this._applyLoadout(ent);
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
      if (this._layoutInfinite(def.ammo)) return true;
      return (ent.ammo[def.ammo] || 0) > 0;
    }

    consumeAmmo(ent, id) {
      const def = RA.WEAPONS[id];
      if (!def.ammo) return;
      if (this._layoutInfinite(def.ammo)) return;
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
          const fb = this._fallbackWeapon(p) || (p.weapons.mg ? 'mg' : null);
          if (fb) this.switchWeapon(p, fb);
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
          ent.padLock = pad.lock || 0.95; ent.padCooldown = 0.65;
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

    // Rift portals: stepping through the swirling disc in Smältkatedralen sends the body to
    // the linked portal's approach point. The short cooldown also covers the pad trigger.
    _checkTeleporters(ent) {
      const tps = this.arena.teleporters;
      if (!tps || !tps.length || ent.padCooldown > 0 || !ent.alive) return false;
      for (const tp of tps) {
        const dx = ent.pos.x - tp.x, dz = ent.pos.z - tp.z;
        if (dx * dx + dz * dz > tp.r * tp.r || Math.abs(ent.pos.y - tp.y) > 1.2) continue;
        const dest = tps[tp.to];
        if (!dest) continue;
        const fromX = ent.pos.x, fromZ = ent.pos.z;
        ent.pos.set(dest.ax, dest.y + 0.03, dest.az);
        ent.vel.set(0, 0, 0);
        ent.yaw = dest.ayaw;
        if (ent.pitch !== undefined) ent.pitch = 0;
        ent.onGround = true; ent.padCooldown = 1.4; ent.padLock = 0;
        if (ent.isBot) { ent.path = []; ent.pathIndex = 0; ent.goalHold = 0; ent.repathTimer = 0; ent.targetVisible = false; ent.justLaunched = false; }
        const col = tp.color || 0x4fe7ff;
        this.flashes.spawn(new T.Vector3(fromX, 1.4, fromZ), col, 0.9, 3.6, 0.32, 0.7);
        this.flashes.spawn(new T.Vector3(ent.pos.x, 1.3, ent.pos.z), col, 0.9, 3.8, 0.32, 0.8);
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2, sp = 1.4 + Math.random() * 3.2;
          this.particles.spawn(ent.pos.x, ent.pos.y + 0.5 + Math.random() * 1.3, ent.pos.z,
            Math.cos(a) * sp, 0.7 + Math.random() * 1.8, Math.sin(a) * sp,
            { color: i % 2 ? col : 0xdff9ff, life: 0.32 + Math.random() * 0.3, size: 0.22, sizeEnd: 0.03, drag: 2.8, gravity: -1.2, alpha: 0.9 });
        }
        if (ent.isPlayer) {
          this.addShake(0.14);
          this.audio.play('pad', { vol: 0.62, rate: 1.38 });
          this.viewFlash = Math.max(this.viewFlash || 0, 0.34);
        } else {
          this.sfxAt('pad', ent.pos, 0.5, 1.3);
        }
        return true;
      }
      return false;
    }

    // ------------------------------------------------------------- player update
    // Dust puffs + a soft floor glow when the player jumps or lands hard.
    _landDust(p, k) {
      k = U.clamp(k, 0.1, 1.5);
      const col = this.settings.map === 'jungle' ? 0xa9c6a4 : (this.settings.map === 'cathedral' ? 0xffb478 : 0xb9cce6);
      const n = Math.round(5 + 8 * k);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (0.9 + Math.random() * 2.2) * (0.55 + k);
        this.particles.spawn(p.pos.x + Math.cos(a) * 0.22, p.pos.y + 0.08 + Math.random() * 0.08, p.pos.z + Math.sin(a) * 0.22,
          Math.cos(a) * sp, 0.25 + Math.random() * 0.8, Math.sin(a) * sp,
          { color: col, life: 0.32 + Math.random() * 0.3, size: 0.24, sizeEnd: 0.72, drag: 3.4, gravity: 0.5, alpha: 0.2 });
      }
      this.flashes.spawn(new T.Vector3(p.pos.x, p.pos.y + 0.1, p.pos.z), col, 0.45, 1.6 + 1.4 * k, 0.2, 0.26);
    }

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
          this._landDust(p, 0.24);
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
          this._landDust(p, U.clamp(res.impact / 18, 0.25, 1.4));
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
      const canZoom = active && this.zoomHeld && !!wdef && !!wdef.zoomFov && p.switchTimer <= 0 && p.padLock <= 0;
      if (this.zoom !== canZoom) {
        this.zoom = canZoom;
        this.ui.setZoom(canZoom, wdef);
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
      let fx = 0;
      if (p.alive && this.state === 'playing' && !this.freeze && !this.paused) {
        const airBoost = U.clamp((Math.abs(p.vel.y) - 4) / 16, 0, 1);
        const runBoost = U.clamp((speed - P.runSpeed * 1.25) / (P.runSpeed * 0.9), 0, 1);
        fx = U.clamp(Math.max(runBoost, airBoost * 0.8), 0, 1);
      }
      if (this.ui && this.ui.setSpeedFx) this.ui.setSpeedFx(fx);
      const curDef = RA.WEAPONS[p.currentWeapon];
      const targetFov = this.zoom && curDef ? curDef.zoomFov : this.settings.fov + fx * 6;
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
      if (this.playerMultiKillTimer > 0) {
        this.playerMultiKillTimer = Math.max(0, this.playerMultiKillTimer - dt);
        if (this.playerMultiKillTimer === 0) this.playerMultiKills = 0;
      }

      if (this.state === 'countdown') {
        const prev = this.countdownT;
        this.countdownT -= dt;
        if (this.countdownT <= 0) {
          this.countdownT = 0;
          this.state = 'playing';
          this.freeze = false;
          this.player.spawnProtect = P.spawnProtection;
          for (const b of this.bots) b.spawnProtect = P.botSpawnProtection * 0.6;
          const goalText = this._mode().id === 'dom'
            ? 'FÖRST TILL ' + this._goalLimit() + ' POÄNG'
            : 'FÖRST TILL ' + this._goalLimit() + ' FRAGS';
          this.ui.announce('STRID!', goalText, 'fight', 1.4);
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
      if (this.player.alive) this._checkTeleporters(this.player);

      // bots
      for (const b of this.bots) {
        if (b.alive && b.padLock <= 0) this.checkPads(b);
        b.update(dt, this);
        if (b.alive) this._checkTeleporters(b);
      }

      // Environmental hazard: the lava pits in Smältkatedralen are lethal once the body
      // drops below the rim. The death is treated as a self-kill with its own "Smältan" reason.
      if (this.arena.hazardAt) {
        if (this.player.alive && this.arena.hazardAt(this.player.pos.x, this.player.pos.y, this.player.pos.z)) {
          this.handleKill(this.player, null, 'lava');
        }
        for (const b of this.bots) {
          if (b.alive && this.arena.hazardAt(b.pos.x, b.pos.y, b.pos.z)) this.handleKill(b, null, 'lava');
        }
      }

      // projectiles
      this.updateProjectiles(dt);

      // Domination: capture zones and tick the score (never during the countdown).
      if (this.state === 'playing' && this.zones) this._updateZones(dt);

      // pickups
      this._handlePickups(dt);

      // fades / UI
      this.updateCamera(dt);
      this.arena.update(dt);
      this._updateEffects(dt);
      this._updateHud(dt);

      // Deferred so the killing shot itself is included in shots/hits/accuracy before
      // endMatch freezes the stats for the end screen.
      if (this._pendingEnd) {
        const reason = this._pendingEnd;
        this._pendingEnd = null;
        this.endMatch(reason);
      }
    }

    _updateHud(dt) {
      const p = this.player, def = RA.WEAPONS[p.currentWeapon];
      const slots = {};
      for (const id of WEAPON_ORDER) {
        const w = RA.WEAPONS[id];
        const owned = !!p.weapons[id];
        const inf = !w.ammo || this._layoutInfinite(w.ammo);
        slots[id] = {
          owned, active: id === p.currentWeapon, empty: owned && !!w.ammo && !inf && (p.ammo[w.ammo] || 0) <= 0,
          ammoText: inf ? (owned ? '∞' : '–') : owned ? String(p.ammo[w.ammo] || 0) : '–',
        };
      }
      this.ui.updateHud({
        health: p.health, armor: p.armor, alive: p.alive,
        weapon: def, weaponKind: WEAPON_KIND_LABEL[def.id], ammo: def.ammo ? (p.ammo[def.ammo] || 0) : Infinity,
        ammoInfinite: !def.ammo || this._layoutInfinite(def.ammo), slots, timeStr: RA.formatTime(this.matchTime), timeLeft: this.matchTime,
        spawnProtect: p.spawnProtect, hurt: p.hurt, time: this.time,
      });
      this.ui.updateObjective(this._objectiveInfo());
      this._miniboardT -= dt;
      if (this._miniboardT <= 0) {
        this._miniboardT = 0.22;
        const ranking = this.getRanking();
        let shown = ranking.slice(0, 5);
        if (!shown.some((r) => r.isPlayer)) {
          // Always keep your own row visible, even when you are outside the top five.
          const me = ranking.find((r) => r.isPlayer);
          if (me) shown = shown.slice(0, 4).concat([me]);
        }
        const rows = shown.map((r) => ({
          id: r.id, rank: ranking.indexOf(r) + 1, name: r.isPlayer ? 'DU' : r.name, frags: r.frags, css: r.css,
        }));
        this.ui.updateMiniboard(rows, 0);
        if (!this.ui.el.scoreboard.classList.contains('hidden')) {
          this.ui.updateScoreboard(this.getRanking(), 0, this.matchTime, this._goalLimit());
        }
      }
    }

    _updateEffects(dt) {
      this.particles.update(dt);
      this.tracers.update(dt);
      this.flashes.update(dt);
      this.decals.update(dt);
      this.shells.update(dt);
      this.gore.update(dt, this.arena);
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
      const realDt = dt;
      if (dt > 0.05) dt = 0.05;
      // Measure FPS with the real frame time – measuring the clamped simulation step made it
      // impossible for the counter to show anything below 20 FPS.
      this._fpsFrames++; this._fpsTime += Math.min(realDt, 0.5);
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTime);
        this._fpsFrames = 0; this._fpsTime = 0;
        if (this.gfx) this.gfx.setFps(this.fps);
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
      // The orbit camera in the menu does not change the fixed directional shadow map, so only
      // refresh it after quality/map invalidation there. Matches refresh every other frame.
      this.gfx.render({ shadowCadence: (this.state === 'menu' || this.paused) ? 0 : undefined });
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
        if (this.teamMode && owner && e.team === owner.team) continue; // no friendly fire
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
      ent.lastShotTime = this.time;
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
      if (ent.isPlayer) {
        if (id === 'mg' || id === 'shotgun') this._ejectShell(ent, id);
        // thin muzzle smoke wisps
        const wisps = id === 'shotgun' ? 3 : id === 'rocket' ? 3 : 1;
        for (let i = 0; i < wisps; i++) {
          this.particles.spawn(muzzle.x + U.rand(-0.08, 0.08), muzzle.y + U.rand(-0.06, 0.06), muzzle.z + U.rand(-0.08, 0.08),
            dir.x * U.rand(0.5, 1.7) + U.rand(-0.35, 0.35), U.rand(0.15, 0.7), dir.z * U.rand(0.5, 1.7) + U.rand(-0.35, 0.35),
            { color: 0xb9c7db, life: 0.35 + Math.random() * 0.35, size: 0.12, sizeEnd: 0.5, drag: 2.3, alpha: 0.13 });
        }
      }

      if (def.kind === 'projectile') {
        let d;
        if (id === 'plasma') d = this._spreadDir(dir, def.spread + extraErr);
        else d = extraErr > 0 ? this._spreadDir(dir, extraErr) : dir.clone();
        // The muzzle sits in front of the eye. If a wall is closer than that, spawn the
        // projectile just before the wall instead of inside it – hugging a wall used to let
        // rockets and plasma bolts tunnel through thin cover.
        const md = muzzle.distanceTo(origin);
        const wallHit = this.arena.raycastWorld(origin, d, md + 0.05);
        if (wallHit && wallHit.t < md) {
          const t = Math.max(0.04, wallHit.t - 0.04);
          muzzle.set(origin.x + d.x * t, origin.y + d.y * t, origin.z + d.z * t);
        }
        this._spawnProjectile(ent, id, muzzle, d, dmgScale);
        this.particles.spawn(muzzle.x, muzzle.y, muzzle.z, dir.x * 2 + U.rand(-0.7, 0.7), dir.y * 2 + U.rand(-0.3, 0.6), dir.z * 2 + U.rand(-0.7, 0.7),
          { color: def.color, life: 0.2, size: 0.55, sizeEnd: 0.05, drag: 3, alpha: 0.6 });
        if (ent.isBot) this.flashes.spawn(muzzle, def.color, 0.5, 1.6, 0.1, 0.9);
        return true;
      }

      const isRail = id === 'rail';
      const isShotgun = id === 'shotgun';
      const pellets = isShotgun ? def.pellets : 1;
      let dealtTotal = 0;
      for (let pi = 0; pi < pellets; pi++) {
        const spread = def.spread + extraErr * (isShotgun ? 0.55 : 1);
        const d = this._spreadDir(dir, spread);
        const tr = this.traceShot(ent, origin, d, def.range, isRail ? (def.pierce || 1) : 1);
        for (const h of tr.hits) {
          const dmg = def.damage * dmgScale * this._damageMult(id) * (isShotgun ? U.rand(0.9, 1.1) : 1);
          dealtTotal += this.applyDamage(h.ent, dmg, ent, id, { point: h.point, dir: d });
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
      // Accuracy counts trigger pulls that actually did damage – one hit per shotgun blast
      // or piercing rail shot, not one per pellet.
      if (dealtTotal > 0) ent.hits = (ent.hits || 0) + 1;
      if (ent.isBot && id !== 'rail') this.flashes.spawn(muzzle, def.color, 0.4, 1.15, 0.075, 0.9);
      return true;
    }

    // Eject one tumbling brass casing from the player's gun toward the lower right.
    _ejectShell(ent, id) {
      const p = ent, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      const rx = cy, rz = -sy;         // camera right
      const fx = -sy, fz = -cy;        // camera forward
      const pos = new T.Vector3(
        p.pos.x + rx * 0.22 + fx * 0.38,
        p.pos.y + P.eyeHeight - 0.24,
        p.pos.z + rz * 0.22 + fz * 0.38
      );
      const spd = id === 'shotgun' ? 2.4 + Math.random() * 0.9 : 1.7 + Math.random() * 0.9;
      const vel = new T.Vector3(
        p.vel.x * 0.75 + rx * spd + fx * U.rand(-0.2, 0.5),
        U.rand(1.4, 2.5) + Math.max(0, p.vel.y) * 0.35,
        p.vel.z * 0.75 + rz * spd + fz * U.rand(-0.2, 0.5)
      );
      if (this.shells) this.shells.spawn(pos, vel);
    }

    weaponBeamTick(ent, id, origin, dir, opts) {
      const def = RA.WEAPONS[id], o = opts || {};
      ent.lastShotTime = this.time;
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
        const dmg = def.damage * (o.damageScale === undefined ? 1 : o.damageScale) * this._damageMult(id);
        const dealt = this.applyDamage(h.ent, dmg, ent, id, { point: h.point, dir: d });
        if (dealt > 0) ent.hits = (ent.hits || 0) + 1;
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
      if (this.teamMode && attacker && attacker !== target && attacker.team === target.team) return 0;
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
      if (absorbed > 0.5 && o.point) {
        // Armour hits throw a handful of bright cyan sparks off the plating.
        for (let i = 0; i < 5; i++) {
          this.particles.spawn(o.point.x, o.point.y, o.point.z,
            U.rand(-2.4, 2.4), U.rand(-0.4, 2.8), U.rand(-2.4, 2.4),
            { color: i % 2 ? 0x8be9ff : 0xffffff, life: 0.16 + Math.random() * 0.22, size: 0.22, sizeEnd: 0.02, drag: 2.6, gravity: -6, alpha: 0.9 });
        }
      }
      if (attacker && attacker !== target) attacker.damage = (attacker.damage || 0) + total;
      if (target.isPlayer) {
        this._playerHurt(total, absorbed, attacker, weaponId);
      } else {
        target.flash = Math.max(target.flash || 0, 0.85);
        const now = performance.now();
        if (!target._labelAt || now - target._labelAt > 70) { target._labelAt = now; target.updateLabel(); }
        if (attacker && attacker !== target && attacker.alive) {
          target.lastAttacker = attacker;
          target.lastHurtTime = this.time;
          if (!target.target || !target.target.alive || Math.random() < 0.65) {
            target.target = attacker;
            target.thinkTimer = 0.15;
            // Taking a hit tells the bot roughly where the attacker is, even from behind.
            target.lastSeenPos.copy(attacker.pos);
            target.lastSeenTime = this.time;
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

    _deathBurst(victim, attacker, weaponId) {
      const pos = new T.Vector3(victim.pos.x, victim.pos.y + 1.0, victim.pos.z);
      if (victim.isPlayer) {
        // The first-person death camera sits inside the body, so it keeps the old light burst.
        this.flashes.spawn(pos, 0x36e2ff, 1.0, 4.8, 0.32, 0.9);
        this.flashes.spawn(pos, 0xffd9a0, 0.5, 2.4, 0.2, 0.9);
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2, el = Math.random() * 1.2 - 0.2, sp = 2 + Math.random() * 5.5;
          this.particles.spawn(pos.x + U.rand(-0.3, 0.3), pos.y + U.rand(-0.7, 0.6), pos.z + U.rand(-0.3, 0.3),
            Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 1.5, Math.sin(a) * Math.cos(el) * sp,
            { color: i % 3 === 0 ? 0xffc070 : 0x36e2ff, life: 0.45 + Math.random() * 0.5, size: 0.42, sizeEnd: 0.04, drag: 2.0, gravity: -7, alpha: 0.95 });
        }
        return;
      }
      // The gladiator bots burst into blood, armour plates and limbs. A faint crimson pop gives
      // the spray some light without the old neon sparks washing the red out to orange.
      let dx = 0, dz = 0;
      if (attacker && attacker !== victim) {
        dx = victim.pos.x - attacker.pos.x;
        dz = victim.pos.z - attacker.pos.z;
      } else {
        const a = Math.random() * Math.PI * 2;
        dx = Math.cos(a); dz = Math.sin(a);
      }
      let power = 1;
      if (weaponId === 'shotgun') power = 1.22;
      else if (weaponId === 'rocket') power = 1.38;
      else if (weaponId === 'rail') power = 1.28;
      else if (weaponId === 'plasma' || weaponId === 'lightning') power = 1.1;
      if (!attacker || attacker === victim) power *= 0.9;
      this.flashes.spawn(pos, 0x8e0c18, 0.7, 2.1, 0.16, 0.26);
      this.gore.explode(victim.pos, dx, dz, victim.color, power, this.arena);
    }

    handleKill(victim, attacker, weaponId) {
      const wdef = RA.WEAPONS[weaponId] || (weaponId === 'lava' ? { name: 'Smältan', short: 'LAVA' } : { name: 'Arenan', short: '???' });
      const suicide = !attacker || attacker === victim;
      victim.alive = false;
      victim.deaths++;
      if (!suicide) attacker.frags++;
      else victim.frags = Math.max(0, victim.frags - 1);

      this._deathBurst(victim, attacker, weaponId);

      const mine = (!suicide && attacker.isPlayer) || victim.isPlayer;
      const killerCss = suicide ? '#ffffff' : (attacker.isPlayer ? '#36e2ff' : attacker.profile.css);
      const victimCss = victim.isPlayer ? '#36e2ff' : victim.profile.css;
      this.ui.killfeed(suicide ? '' : attacker.name, killerCss, wdef.short || '???', victim.isPlayer ? 'DU' : victim.name, victimCss, mine, suicide);

      if (victim.isPlayer) {
        const p = this.player;
        this.playerKillsThisLife = 0;
        this.playerMultiKills = 0;
        this.playerMultiKillTimer = 0;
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
        // A rocket fired before dying can still land after death – that frag counts, but it
        // must not extend the next life's kill streak.
        if (attacker.alive) {
          this.playerKillsThisLife = (this.playerKillsThisLife || 0) + 1;
          const streak = this.playerKillsThisLife;
          if (streak > this.playerBestStreak) this.playerBestStreak = streak;
          // Quick multi-kills: consecutive frags inside the multi-kill window.
          this.playerMultiKills = this.playerMultiKillTimer > 0 ? (this.playerMultiKills || 0) + 1 : 1;
          this.playerMultiKillTimer = RA.MULTIKILL_WINDOW || 3.2;
          const streakDef = (RA.STREAKS || []).find((s) => s.kills === streak) || null;
          const multiDef = streakDef ? null : ((RA.MULTIKILLS || []).find((m) => m.kills === this.playerMultiKills) || null);
          const award = streakDef || multiDef;
          if (award) {
            this.ui.announce(award.main, award.sub, streakDef ? 'streak' : 'orange', streakDef ? 1.25 : 1.0);
            if (this.audio.sayAnnouncer) this.audio.sayAnnouncer(award.voice);
            this.ui.killFlash('streak');
            this.addShake(streakDef ? 0.16 + (streakDef.tier || 1) * 0.02 : 0.09);
          } else {
            this.ui.killFlash('kill');
            this.addShake(0.06);
          }
          // Gold is reserved for streak/multi-kill awards. A normal frag is pure splatter.
          if (award) {
            const kp = new T.Vector3(victim.pos.x, victim.pos.y + 1.5, victim.pos.z);
            this.flashes.spawn(kp, 0xffd27a, 0.8, 3.6, 0.3, 0.5);
            for (let i = 0; i < 10; i++) {
              const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4;
              this.particles.spawn(kp.x, kp.y - 0.4, kp.z, Math.cos(a) * sp, 0.8 + Math.random() * 3.5, Math.sin(a) * sp,
                { color: i % 2 ? 0xffd27a : 0xfff4d6, life: 0.35 + Math.random() * 0.4, size: 0.3, sizeEnd: 0.03, drag: 2.4, gravity: -6, alpha: 0.9 });
            }
          }
          this.viewKick = Math.min(1.2, (this.viewKick || 0) + (award ? 0.9 : 0.45));
        }
      }
      if (this.firstBlood && !suicide) {
        this.firstBlood = false;
        const isMine = attacker.isPlayer;
        this.ui.announce('FÖRSTA BLOD', isMine ? 'DU RITADE FÖRST' : attacker.name + ' DRAPADE ' + (victim.isPlayer ? 'DIG' : victim.name), isMine ? 'orange' : 'red', 1.1);
        this.audio.play('fight', { vol: 0.55 });
        if (this.audio.sayAnnouncer) this.audio.sayAnnouncer('firstBlood');
      }
      if (this.state === 'playing') {
        const mode = this._mode();
        const limit = this._goalLimit();
        let reached = false;
        if (mode.id === 'dom') {
          // Domination is decided by zone score (checked in _updateZones), not by frags.
          reached = false;
        } else if (this.teamMode) {
          const ts = this.getTeamScores();
          reached = ts[0] >= limit || ts[1] >= limit;
        } else {
          for (const e of this.entities) if (e.frags >= limit) { reached = true; break; }
        }
        // Finish the current match tick first: the killing shot still has to update
        // shots/hits/damage before endMatch freezes the stats for the end screen.
        if (reached) this._pendingEnd = 'frags';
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
          if (this.teamMode && pr.owner && e.team === pr.owner.team) continue;
          const t = this._rayEntity(pr.pos, dir, e, 0.5, 0.02, 1.86);
          if (t !== null && t > 0.05 && t < hitT) { hitT = t; hitEnt = e; }
        }
        if (hitEnt || wall) {
          const tHit = Math.min(hitT, dist + 0.06);
          pr.pos.addScaledVector(dir, Math.max(0, tHit - 0.04));
          pr.mesh.position.copy(pr.pos);
          if (pr.id === 'plasma') {
            if (hitEnt) {
              const dealt = this.applyDamage(hitEnt, def.damage * pr.dmgScale * this._damageMult('plasma'), pr.owner, 'plasma', { point: pr.pos.clone(), dir });
              if (dealt > 0 && pr.owner) pr.owner.hits = (pr.owner.hits || 0) + 1;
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
      let hitDealt = 0;
      for (const e of ents) {
        if (!e.alive) continue;
        const cx = e.pos.x, cy = e.pos.y + 0.95, cz = e.pos.z;
        const dx = cx - pos.x, dy = cy - pos.y, dz = cz - pos.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const self = e === owner;
        if (this.teamMode && !self && owner && e.team === owner.team) continue;
        if (e !== directEnt && dist > radius) continue;
        // Cover matters: only entities with line of sight to the blast are hurt (a direct
        // hit always counts). Splash used to damage through floors, platforms and crates.
        const centre = new T.Vector3(cx, cy, cz);
        if (e !== directEnt && !self && !this.arena.hasLineOfSight(pos, centre)) continue;
        const shielded = e.spawnProtect > 0 && !self;
        let dmg, fall;
        if (e === directEnt) { dmg = def.damage + def.splash * (def.directSplash || 0); fall = 1; }
        else {
          fall = U.clamp(1 - dist / radius, 0, 1);
          dmg = def.splashMin + (def.splash - def.splashMin) * fall;
        }
        if (self) { dmg *= def.selfScale; fall = Math.max(0.42, fall); }
        dmg *= scale * this._damageMult('rocket');
        const dl = Math.max(0.001, dist);
        const nx = dx / dl, ny = dy / dl, nz = dz / dl;
        if (!shielded) {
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
        }
        const dealt = this.applyDamage(e, dmg, owner, 'rocket', { point: centre, dir: new T.Vector3(nx, ny, nz), splash: true });
        if (dealt > 0 && !self) hitDealt += dealt;
      }
      if (hitDealt > 0 && owner) owner.hits = (owner.hits || 0) + 1;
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
