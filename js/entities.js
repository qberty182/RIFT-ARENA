/* RIFT ARENA – arena gladiator bots: AI, navigation, aiming, firing and model animation */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const U = RA.util;
  const P = RA.PHYS;
  const WEAPON_ORDER = RA.WEAPON_ORDER;

  // Fallback play-style so a profile without traits still behaves like a baseline bot.
  const DEFAULT_TRAITS = {
    aggro: 1, aim: 1, reaction: 1, strafe: 1, jump: 1, range: 1, speed: 1,
    caution: 1, loot: 1, focus: 1, weaponBias: {},
  };
  const traitsOf = (profile) => Object.assign({}, DEFAULT_TRAITS, (profile && profile.traits) || {});

  class Bot {
    constructor(profile, id, game) {
      this.id = id;
      this.game = game;
      this.isBot = true;
      this.isPlayer = false;
      this.profile = profile;
      this.name = profile.name;
      this.color = profile.color;
      this.pos = new T.Vector3(0, 0, 0);
      this.vel = new T.Vector3(0, 0, 0);
      this.radius = P.playerRadius;
      this.height = P.playerHeight;
      this.yaw = 0; this.pitch = 0;
      this.health = 100; this.armor = 0; this.alive = false;
      this.frags = 0; this.deaths = 0; this.shots = 0; this.hits = 0;
      this.onGround = true; this.padLock = 0; this.padCooldown = 0;
      this.spawnProtect = 0;
      this.lastAttacker = null; this.lastHurtTime = -99;

      this.model = RA.buildBotModel(profile);
      this.model.visible = false;
      game.scene.add(this.model);
      this.ud = this.model.userData;
      this.gunMount = this.ud.gunMount;
      this.gunMountBaseZ = this.gunMount.position.z;
      this.gunMesh = null; this.gunType = null;

      // floating name + health bar
      this.labelCanvas = document.createElement('canvas');
      this.labelCanvas.width = 256; this.labelCanvas.height = 76;
      this.labelCtx = this.labelCanvas.getContext('2d');
      this.labelTex = new T.CanvasTexture(this.labelCanvas);
      this.labelTex.colorSpace = T.SRGBColorSpace;
      this.labelTex.minFilter = T.LinearFilter;
      this.labelSprite = new T.Sprite(new T.SpriteMaterial({ map: this.labelTex, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, fog: false }));
      this.labelSprite.scale.set(1.85, 0.55, 1);
      this.labelSprite.position.set(0, 2.42, 0);
      this.labelSprite.renderOrder = 5;
      this.model.add(this.labelSprite);

      this.weapons = { mg: true };
      this.ammo = { shells: 0, rockets: 0, slugs: 0, cells: 0 };
      this.currentWeapon = 'mg';
      this.flash = 0; this.recoil = 0; this.walkPhase = Math.random() * 6;
      this.respawnTimer = 0;
      this.path = []; this.pathIndex = 0;
      this.goalNode = -1; this.goalType = 'roam'; this.goalItem = null;
      this.lastPos = new T.Vector3();
      this.target = null; this.targetVisible = false; this.targetDist = 999;
      this.desiredMag = 0;
      this.lastDamager = null;
      this.lastAttacker = null; this.lastHurtTime = -99;
      this.lastSeenPos = new T.Vector3(); this.lastSeenTime = -99;
      this.healThinkTimer = 0;
      this.goalZone = null;
      this.traits = traitsOf(profile);
    }

    eye() {
      return new T.Vector3(this.pos.x, this.pos.y + 1.5, this.pos.z);
    }

    targetPoint(ent) {
      return new T.Vector3(ent.pos.x, ent.pos.y + 1.15, ent.pos.z);
    }

    distTo(ent) {
      const dx = ent.pos.x - this.pos.x, dz = ent.pos.z - this.pos.z;
      const dy = (ent.pos.y + 1.15) - (this.pos.y + 1.5);
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    spawn(sp, game) {
      this.pos.set(sp.x, sp.y, sp.z);
      this.vel.set(0, 0, 0);
      this.yaw = sp.yaw;
      this.pitch = 0;
      this.health = P.maxHealth; this.armor = 0;
      this.alive = true;
      this.onGround = true; this.padLock = 0; this.padCooldown = 0;
      this.spawnProtect = P.botSpawnProtection;
      this.weapons = { mg: true };
      this.ammo = { shells: 0, rockets: 0, slugs: 0, cells: 0 };
      this.currentWeapon = 'mg';
      this.lastWeapon = 'mg';
      this.fireCooldown = 0.45; this.switchTimer = 0; this.weaponTimer = 0.2;
      this.beamActive = false; this.burstLeft = 0; this.burstCooldown = 0;
      this.model.visible = true;
      this.model.position.copy(this.pos);
      this.model.rotation.y = this.yaw;
      this.labelSprite.visible = true;
      this.flash = 0; this.recoil = 0; this.applyFlash();
      this.target = null; this.targetVisible = false; this.targetDist = 999;
      this.lastAttacker = null; this.lastHurtTime = -99;
      this.lastSeenPos.set(0, 0, 0); this.lastSeenTime = -99;
      this.healThinkTimer = 0;
      this.goalZone = null;
      this.reaction = 0; this.thinkTimer = 0.15; this.weaponTimer = 0.2;
      this.path = []; this.pathIndex = 0; this.goalNode = -1; this.goalItem = null; this.goalType = 'roam';
      this.goalTimer = 0.1; this.goalHold = 0; this.repathTimer = 0.1;
      this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeTimer = U.rand(0.5, 1.2);
      this.jumpCooldown = U.rand(0.8, 2.2);
      this.stuckCheck = 0.8; this.lastPos.copy(this.pos);
      this.justLaunched = false; this.justLanded = false;
      this.walkPhase = Math.random() * 6;
      this.setGun(game, 'mg');
      this.updateLabel();
    }

    onDeath() {
      this.alive = false;
      this.model.visible = false;
      this.beamActive = false;
      this.vel.set(0, 0, 0);
      this.respawnTimer = P.botRespawnTime + U.rand(0, 0.6);
      this.path = [];
      this.target = null;
    }

    onPadLaunch() {
      this.justLaunched = true;
      this.targetVisible = false;
    }

    setGun(game, id) {
      if (this.gunType === id && this.gunMesh) return;
      if (this.gunMesh) {
        this.gunMount.remove(this.gunMesh);
        this.gunMesh = null;
      }
      const template = game.weaponTemplates[id];
      if (!template) return;
      const g = template.clone(true);
      g.scale.setScalar(0.9);
      g.position.set(0, 0, 0.14);
      g.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
      this.gunMount.add(g);
      this.gunMesh = g;
      this.gunType = id;
    }

    applyFlash() {
      const mats = this.ud.flashMats;
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (this.flash > 0) {
          m.emissive.setHex(0xff3a22);
          m.emissiveIntensity = this.flash * 1.6;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    }

    updateLabel() {
      const g = this.labelCtx, c = this.labelCanvas;
      g.clearRect(0, 0, c.width, c.height);
      // name plate
      g.fillStyle = 'rgba(5,9,17,0.78)';
      g.fillRect(4, 2, 248, 70);
      g.fillStyle = this.profile.css;
      g.fillRect(4, 2, 6, 70);
      g.font = '700 32px "Rajdhani", "Arial Narrow", Arial, sans-serif';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.strokeText(this.name, 20, 27);
      g.fillStyle = '#f4f7ff';
      g.fillText(this.name, 20, 27);
      if (this.armor > 0) {
        g.textAlign = 'right';
        g.font = '700 21px "Share Tech Mono", Consolas, monospace';
        g.fillStyle = '#5cc0ff';
        g.fillText('◈ ' + Math.round(this.armor), 246, 26);
        g.textAlign = 'left';
      }
      // health bar
      g.fillStyle = 'rgba(0,0,0,0.82)';
      g.fillRect(18, 50, 222, 13);
      const frac = U.clamp(this.health / 100, 0, 1);
      const col = this.health > 100 ? '#61f2ff' : frac > 0.5 ? '#59ffa8' : frac > 0.25 ? '#ffb02e' : '#ff4d3d';
      g.fillStyle = col;
      g.fillRect(18, 50, 222 * frac, 13);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(18, 50, 222 * frac, 3);
      this.labelTex.needsUpdate = true;
    }

    // ------------------------------------------------------------ update loop
    update(dt, game) {
      if (!this.alive) {
        if (game.state === 'playing') {
          this.respawnTimer -= dt;
          if (this.respawnTimer <= 0) game.respawnBot(this);
        }
        return;
      }
      const diff = RA.DIFFICULTIES[game.settings.difficulty] || RA.DIFFICULTIES.normal;

      // timers
      if (this.fireCooldown > 0) this.fireCooldown -= dt;
      if (this.switchTimer > 0) this.switchTimer -= dt;
      if (this.padCooldown > 0) this.padCooldown -= dt;
      if (this.jumpCooldown > 0) this.jumpCooldown -= dt;
      if (this.burstCooldown > 0) this.burstCooldown -= dt;
      if (this.reaction > 0) this.reaction -= dt;
      if (this.strafeTimer > 0) this.strafeTimer -= dt;
      if (this.repathTimer > 0) this.repathTimer -= dt;
      if (this.thinkTimer > 0) this.thinkTimer -= dt;
      if (this.weaponTimer > 0) this.weaponTimer -= dt;
      if (this.goalTimer > 0) this.goalTimer -= dt;
      if (this.stuckCheck > 0) this.stuckCheck -= dt;
      if (this.healThinkTimer > 0) this.healThinkTimer -= dt;
      if (this.padLock > 0) {
        this.padLock -= dt;
        if (this.padLock <= 0 && this.justLaunched) {
          this.justLaunched = false; this.path = []; this.repathTimer = 0; this.goalHold = 0;
        }
      }
      if (this.spawnProtect > 0) this.spawnProtect -= dt;
      // Mega Health decays above 100 hp for bots too, exactly like it does for the player.
      if (this.health > P.maxHealth) {
        this.health = Math.max(P.maxHealth, this.health - dt);
        this._megaLabelT = (this._megaLabelT || 0) - dt;
        if (this._megaLabelT <= 0) { this._megaLabelT = 0.25; this.updateLabel(); }
      }
      if (this.flash > 0) {
        this.flash = Math.max(0, this.flash - dt * 5.5);
        this.applyFlash();
      }

      // don't think while the match countdown is running
      if (game.freeze) {
        this.syncModel(dt, 0, 0);
        return;
      }

      this.beamActive = false;

      // ---------------------------------------------------------- target
      if (!this.target || !this.target.alive || this.thinkTimer <= 0) {
        this.chooseTarget(game, diff, !this.target || !this.target.alive);
        this.thinkTimer = 0.3 + Math.random() * 0.25;
      }

      // ---------------------------------------------------------- weapon choice
      if (this.weaponTimer <= 0) {
        this.weaponTimer = 0.4 + Math.random() * 0.35;
        this.chooseWeapon(game, diff);
      }

      // ---------------------------------------------------------- movement
      let desired = { x: 0, z: 0, mag: 0 };
      let inCombat = false;
      const tr = this.traits;
      if (this.padLock > 0) {
        // ballistic flight – no air steering
        this.desiredMag = 0;
      } else {
        // A badly hurt bot breaks off to look for health instead of fighting to the death.
        const hasHealGoal = this.goalType === 'item' && this.goalItem && this.goalItem.def.kind === 'health' && this.goalItem.active;
        if (this.health < 56 * tr.caution && this.healThinkTimer <= 0 && !hasHealGoal) {
          this.healThinkTimer = 0.8;
          // Only re-plan when a health pickup actually exists; otherwise keep the current
          // goal and path instead of dropping what the bot was doing every 0.8 s.
          const anyHealth = game.arena.items.some((it) => it.active && it.def.kind === 'health');
          if (anyHealth) {
            this.chooseGoal(game, diff);
            this.path = []; this.repathTimer = 0; this.goalHold = 0;
          }
        }
        const wdef = RA.WEAPONS[this.currentWeapon];
        const retreating = this.goalType === 'item' && this.goalItem && this.goalItem.def.kind === 'health' && this.goalItem.active && this.health < 58 * tr.caution;
        const combatRange = wdef.id === 'rail' ? 30 : wdef.id === 'shotgun' ? 13 : wdef.id === 'lightning' ? 15 : wdef.id === 'rocket' ? 25 : 21;
        // In Domination a bot on its way to a zone keeps moving there even while shooting;
        // once inside the zone it strafes/fights as usual.
        const pushingObjective = game.settings.mode === 'dom' && this.goalType === 'zone' && this.goalZone && !this._inZone(this.goalZone);
        inCombat = !!(this.target && this.target.alive && this.targetVisible && this.targetDist < combatRange && !retreating && !pushingObjective);
        if (inCombat) {
          desired = this._combatMove(game, diff, dt);
          this.navMode = false;
        } else {
          desired = this._followPath(game, diff, dt);
          this.navMode = true;
        }
        this.desiredMag = desired.mag || 0;
        // occasional combat hops
        if (this.onGround && this.jumpCooldown <= 0) {
          let chance = 0;
          if (inCombat) chance = diff.jumpChance * 1.05 * tr.jump * dt;
          else if (desired.mag > 1) chance = diff.jumpChance * 0.12 * tr.jump * dt;
          if (Math.random() < chance) this._jump(game);
        }
        const rate = this.onGround ? 12.5 : 3.1;
        this.vel.x = U.damp(this.vel.x, desired.x, rate, dt);
        this.vel.z = U.damp(this.vel.z, desired.z, rate, dt);
      }

      const wasGrounded = this.onGround;
      const res = game.arena.moveBody(this.pos, this.vel, dt, this.radius, this.height, P.stepHeight, wasGrounded);
      this.onGround = res.onGround;
      if (res.landed && res.impact > 4.5) {
        game.sfxAt('land', this.pos, U.clamp(res.impact / 24, 0.12, 0.45));
      }
      if (res.landed && this.justLaunched) this.padLock = Math.min(this.padLock, 0.04);

      // ---------------------------------------------------------- aim & fire
      // Re-check visibility after moving: a shot is only fired at a target the bot can actually
      // see from where it is standing right now (a stale pre-move flag let bots fire into cover).
      this.refreshTarget(game, diff);
      const eye = this.eye();
      const hasTarget = !!(this.target && this.target.alive);
      const memoryValid = hasTarget && (this.targetVisible || game.time - this.lastSeenTime < (diff.memory || 2.2));
      const aiming = hasTarget && this.targetVisible;
      let aimYawDesired = 0, aimPitchDesired = 0, hasAim = false;
      if (hasTarget && (aiming || memoryValid)) {
        let tx, ty, tz;
        if (aiming) {
          const tp = this.targetPoint(this.target);
          const wdef = RA.WEAPONS[this.currentWeapon];
          if (wdef.kind === 'projectile') {
            const tt = Math.min(1.2, this.targetDist / wdef.speed) * diff.lead;
            tp.x += this.target.vel.x * tt; tp.z += this.target.vel.z * tt;
            tp.y += this.target.vel.y * tt * 0.35;
          }
          tx = tp.x; ty = tp.y; tz = tp.z;
        } else {
          // Look for the enemy where it was last seen/heard instead of tracking it through walls.
          tx = this.lastSeenPos.x; ty = this.lastSeenPos.y + 1.15; tz = this.lastSeenPos.z;
        }
        const dx = tx - eye.x, dy = ty - eye.y, dz = tz - eye.z;
        aimYawDesired = Math.atan2(-dx, -dz);
        aimPitchDesired = Math.atan2(dy, Math.hypot(dx, dz));
        hasAim = true;
      } else if (this.navMode && desired.mag > 1) {
        aimYawDesired = Math.atan2(-desired.x, -desired.z);
        aimPitchDesired = 0;
        hasAim = true;
      } else {
        const sp = Math.hypot(this.vel.x, this.vel.z);
        if (sp > 1.5) {
          aimYawDesired = Math.atan2(-this.vel.x, -this.vel.z);
          aimPitchDesired = 0;
          hasAim = true;
        }
      }
      if (hasAim) {
        // While reacting, the bot has only just noticed the target – turning is slower.
        const maxTurn = diff.turnSpeed * (aiming ? 1.0 : 0.7) * (this.reaction > 0 ? 0.38 : 1);
        const dyaw = U.angleDelta(this.yaw, aimYawDesired);
        this.yaw += U.clamp(dyaw, -maxTurn * dt, maxTurn * dt);
        this.pitch = U.damp(this.pitch, aimPitchDesired, 11, dt);
      }

      if (aiming && this.reaction <= 0 && this.fireCooldown <= 0 && this.switchTimer <= 0) {
        const wdef = RA.WEAPONS[this.currentWeapon];
        const yawErr = Math.abs(U.angleDelta(this.yaw, aimYawDesired));
        const pitchErr = Math.abs(this.pitch - aimPitchDesired);
        const dist = this.targetDist;
        let ok = yawErr < 0.24 && pitchErr < 0.28 && game.hasAmmo(this, wdef.id);
        if (wdef.id === 'rocket' && dist < 4.8) ok = false;
        if (wdef.id === 'shotgun' && dist > 25) ok = false;
        if (wdef.kind === 'beam' && dist > wdef.range * 0.95) ok = false;
        if (ok) {
          const tp = this._aimPointWithLead(game, diff, eye);
          const dir = new T.Vector3(tp.x - eye.x, tp.y - eye.y, tp.z - eye.z).normalize();
          this._tryFire(game, diff, eye, dir, dist);
        }
      }

      // ---------------------------------------------------------- stuck detection
      if (this.stuckCheck <= 0) {
        this.stuckCheck = 0.7;
        const moved = Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z);
        if (this.navMode && this.desiredMag > 0.8 && moved < 0.16 && this.onGround && this.padLock <= 0) {
          this._jump(game);
          this.goalTimer = 0; this.repathTimer = 0; this.path = []; this.goalHold = 0;
          this.strafeDir *= -1;
        }
        this.lastPos.set(this.pos.x, this.pos.y, this.pos.z);
      }

      // ---------------------------------------------------------- animation & visuals
      this.syncModel(dt, dt, wasGrounded);
      this.labelSprite.visible = game.camera.position.distanceToSquared(this.pos) < 52 * 52;
    }

    _aimPointWithLead(game, diff, eye) {
      const tp = this.targetPoint(this.target);
      const wdef = RA.WEAPONS[this.currentWeapon];
      if (wdef.kind === 'projectile') {
        const tt = Math.min(1.2, this.targetDist / wdef.speed) * diff.lead;
        tp.x += this.target.vel.x * tt; tp.z += this.target.vel.z * tt;
        tp.y += this.target.vel.y * tt * 0.35;
      }
      // extra vertical centre bias for close targets so pellets do not sail overhead
      return tp;
    }

    _jump(game) {
      if (!this.onGround) return;
      this.vel.y = P.jumpSpeed;
      this.onGround = false;
      this.jumpCooldown = U.rand(1.1, 2.6) / Math.max(0.4, this.traits.jump);
      game.sfxAt('jump', this.pos, 0.28, 1.1);
    }

    _combatMove(game, diff, dt) {
      if (!this.target) return { x: 0, z: 0, mag: 0 };
      const arena = game.arena;
      const tr = this.traits;
      const dx = this.target.pos.x - this.pos.x, dz = this.target.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const fx = dx / dist, fz = dz / dist;
      if (this.strafeTimer <= 0) {
        this.strafeTimer = U.rand(0.45, 1.25);
        if (Math.random() < Math.min(0.98, 0.78 * diff.strafe * tr.strafe)) this.strafeDir *= -1;
      }
      const w = this.currentWeapon;
      const ideal = (w === 'shotgun' ? 4.6 : w === 'lightning' ? 7 : w === 'plasma' ? 9.5 : w === 'rocket' ? 10.5 : w === 'rail' ? 14.5 : 12) * tr.range;
      let radial = 0;
      if (dist > ideal + 1.8) radial = 1;
      else if (dist < ideal - 2.6) radial = -0.95;
      else if (!this.targetVisible) radial = 0.6;
      const levelY = this.pos.y;
      const safe = (ox, oz) => {
        if (arena.collidesAt(ox, levelY + 0.14, oz, 0.36, 1.58)) return false;
        const fh = arena.floorHeightAt(ox, oz, levelY + 0.68, 0.08);
        return fh >= levelY - 0.64;
      };
      const buildVec = (sd) => {
        let mx = fx * radial + -fz * sd * 0.95;
        let mz = fz * radial + fx * sd * 0.95;
        const l = Math.hypot(mx, mz);
        if (l < 1e-4) return { x: 0, z: 0 };
        return { x: mx / l, z: mz / l };
      };
      let v = buildVec(this.strafeDir);
      const probe = 1.25;
      if (v.x || v.z) {
        if (!safe(this.pos.x + v.x * probe, this.pos.z + v.z * probe)) {
          this.strafeDir *= -1;
          this.strafeTimer = U.rand(0.5, 1.0);
          v = buildVec(this.strafeDir);
          if (!safe(this.pos.x + v.x * probe, this.pos.z + v.z * probe)) {
            // both strafes unsafe (narrow ledge): stand and shoot or move toward target
            let mx = fx * (radial > 0 ? 1 : 0), mz = fz * (radial > 0 ? 1 : 0);
            if (!(mx || mz) || !safe(this.pos.x + mx * probe, this.pos.z + mz * probe)) { mx = 0; mz = 0; }
            v = { x: mx, z: mz };
          }
        }
      }
      const speed = diff.moveSpeed * tr.speed * (w === 'rail' ? 0.84 : 0.92);
      return { x: v.x * speed, z: v.z * speed, mag: speed * (v.x || v.z ? 1 : 0) };
    }

    _followPath(game, diff, dt) {
      const nav = game.arena.nav;
      if (this.goalHold > 0) {
        this.goalHold -= dt;
        return { x: 0, z: 0, mag: 0 };
      }
      if (this.goalTimer <= 0 || (this.goalItem && !this.goalItem.active)) {
        this.chooseGoal(game, diff);
      }
      if (this.repathTimer <= 0 || !this.path.length) {
        const startId = nav.nearestNode(this.pos.x, this.pos.y, this.pos.z);
        if (startId < 0 || this.goalNode < 0) { this.goalTimer = 0; return { x: 0, z: 0, mag: 0 }; }
        this.path = nav.findPath(startId, this.goalNode);
        this.pathIndex = 0;
        this.repathTimer = 0.9 + Math.random() * 0.8;
        if (!this.path.length) { this.goalTimer = 0; return { x: 0, z: 0, mag: 0 }; }
        if (this.path.length > 1) {
          const n0 = nav.nodes[this.path[0]];
          if (Math.hypot(n0.x - this.pos.x, n0.z - this.pos.z) < 0.65 && Math.abs(n0.y - this.pos.y) < 0.9) this.pathIndex = 1;
        }
      }
      // advance through reached nodes
      while (this.pathIndex < this.path.length) {
        const nd = nav.nodes[this.path[this.pathIndex]];
        const hd = Math.hypot(nd.x - this.pos.x, nd.z - this.pos.z);
        const yd = Math.abs(nd.y - this.pos.y);
        const reach = nd.type === 'pad' ? 0.8 : (nd.type === 'tstep' || nd.type === 'pstep') ? 0.56 : 0.7;
        if (hd < reach && yd < 1.3) { this.pathIndex++; continue; }
        break;
      }
      if (this.pathIndex >= this.path.length) {
        // Domination: the zone nav node is reached – hold the zone until the next goal tick.
        if (this.goalType === 'zone') {
          this.goalHold = 0.35 + Math.random() * 0.45;
          this.goalTimer = 0;
          this.repathTimer = 0;
          this.path = [];
          return { x: 0, z: 0, mag: 0 };
        }
        // The nav node is only an approach point. Walk the last metres straight onto an item
        // so pickups with a small radius are not missed – and keep the goal while it is active.
        if (this.goalType === 'item' && this.goalItem && this.goalItem.active) {
          const it = this.goalItem;
          const idx = it.pos.x - this.pos.x, idz = it.pos.z - this.pos.z;
          const ihd = Math.hypot(idx, idz);
          if (ihd < 4.2 && Math.abs(it.pos.y - this.pos.y) < 1.7) {
            const speed = diff.moveSpeed * this.traits.speed * 0.9;
            if (ihd > 0.35) return { x: (idx / ihd) * speed, z: (idz / ihd) * speed, mag: speed };
            return { x: 0, z: 0, mag: 0 };
          }
          this.goalItem = null;
        }
        this.goalHold = 0.22 + Math.random() * 0.3;
        this.goalTimer = 0;
        if (this.goalType !== 'hunt') this.goalItem = null;
        this.repathTimer = 0;
        this.path = [];
        return { x: 0, z: 0, mag: 0 };
      }
      const nd = nav.nodes[this.path[this.pathIndex]];
      let dx = nd.x - this.pos.x, dz = nd.z - this.pos.z;
      const hd = Math.hypot(dx, dz) || 1;
      dx /= hd; dz /= hd;
      const speed = diff.moveSpeed * this.traits.speed * (this.goalType === 'hunt' ? 1.03 : 0.96);
      return { x: dx * speed, z: dz * speed, mag: speed };
    }

    // Perception: a bot only notices what is inside its field of view with a clear line of
    // sight – or what it hears, gets shot by, or remembers for a short while. No 360° radar.
    chooseTarget(game, diff, forceNew) {
      const eye = this.eye();
      const tr = this.traits;
      const now = game.time;
      const halfFov = ((diff.fovDeg || 118) * Math.PI) / 360;
      const viewR = diff.viewRange * 1.3;
      const hearR = diff.hearing || 15;
      const memory = diff.memory || 2.2;
      const prev = this.target;
      const prevInMemory = !!(prev && prev.alive && now - this.lastSeenTime < memory);
      let best = null, bestScore = Infinity;
      for (const e of game.entities) {
        if (e === this || !e.alive) continue;
        if (game.teamMode && e.team === this.team) continue; // never target a teammate
        const tp = this.targetPoint(e);
        const dx = tp.x - eye.x, dy = tp.y - eye.y, dz = tp.z - eye.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > Math.max(viewR, hearR * 2.5)) continue;
        let seen = false;
        if (d <= viewR) {
          const ang = Math.abs(U.angleDelta(this.yaw, Math.atan2(-dx, -dz)));
          if (ang <= halfFov && game.arena.hasLineOfSight(eye, tp)) seen = true;
        }
        const shotAge = now - (e.lastShotTime === undefined ? -99 : e.lastShotTime);
        const noisy = shotAge >= 0 && shotAge < 1.5 && d <= hearR * 1.8;
        // Nearby footsteps: only a moving/jumping enemy is noticed by close-range hearing.
        // Standing still behind cover keeps you hidden.
        const moving = !!(e.vel && (Math.hypot(e.vel.x, e.vel.z) > 2.2 || Math.abs(e.vel.y) > 2.5));
        const close = d <= hearR * 0.5 && moving;
        const grudge = e === this.lastAttacker && now - this.lastHurtTime < 2.6 && d <= hearR * 2.4;
        const remembered = e === prev && prevInMemory;
        if (!seen && !noisy && !close && !grudge && !remembered) continue;
        let score;
        if (seen) score = d * (0.64 - 0.10 * tr.aggro) - 10 - (tr.aggro - 1) * 4;
        else score = d * 0.95 + 6 - (tr.aggro - 1) * 2;
        if (e.spawnProtect > 0) score += 13;
        if (e === prev) score -= forceNew ? 0 : 3.5 * tr.focus;
        if (e.isPlayer) score -= 2.0;
        if (grudge) score -= 5.5;
        score += Math.random() * 1.5;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      if (best && best !== prev) {
        this.target = best;
        this.reaction = diff.reaction * U.rand(0.85, 1.25) * tr.reaction;
        this.repathTimer = Math.min(this.repathTimer, 0.15);
        this.weaponTimer = Math.min(this.weaponTimer, 0.15);
        this.goalTimer = Math.min(this.goalTimer, 0.4);
        // Initial hint: investigate where the target is right now. refreshTarget refines this
        // to "last seen" when the target is only heard or remembered.
        this.lastSeenTime = now;
        this.lastSeenPos.copy(best.pos);
      } else if (best) {
        this.target = best;
      } else if (!prevInMemory) {
        this.target = null;
      }
    }

    refreshTarget(game, diff) {
      const e = this.target;
      if (!e || !e.alive) { this.targetVisible = false; this.targetDist = 999; return; }
      const eye = this.eye();
      const tp = this.targetPoint(e);
      const dx = tp.x - eye.x, dy = tp.y - eye.y, dz = tp.z - eye.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      this.targetDist = d;
      const viewR = diff.viewRange * 1.3;
      let visible = false;
      if (d <= viewR) {
        const halfFov = ((diff.fovDeg || 118) * Math.PI) / 360;
        visible = Math.abs(U.angleDelta(this.yaw, Math.atan2(-dx, -dz))) <= halfFov && game.arena.hasLineOfSight(eye, tp);
      }
      if (visible) {
        // Re-acquiring a target costs a reaction beat too – flanking actually works.
        if (!this.targetVisible) {
          this.reaction = Math.max(this.reaction, diff.reaction * U.rand(0.75, 1.1) * this.traits.reaction);
        }
        this.targetVisible = true;
        this.lastSeenTime = game.time;
        this.lastSeenPos.copy(e.pos);
      } else {
        this.targetVisible = false;
        if (game.time - this.lastSeenTime > (diff.memory || 2.2)) {
          this.target = null;
          this.targetVisible = false;
          this.targetDist = 999;
        }
      }
    }

    _reliableWeapon() {
      const game = this.game;
      for (const id of WEAPON_ORDER) {
        if (id === 'mg' || !this.weapons[id]) continue;
        const def = RA.WEAPONS[id];
        if (game && game.hasAmmo && game.hasAmmo(this, id)) return true;
        if ((this.ammo[def.ammo] || 0) > 0) return true;
      }
      return false;
    }

    chooseWeapon(game, diff) {
      const dist = this.target ? this.targetDist : 18;
      const vis = !!(this.target && this.target.alive && this.targetVisible);
      let best = null, bestScore = -Infinity;
      for (const id of WEAPON_ORDER) {
        if (!this.weapons[id] || !game.hasAmmo(this, id)) continue;
        const w = RA.WEAPONS[id];
        let s = 0;
        switch (id) {
          case 'mg':
            s = 4.0 + (dist > 15 ? 1.2 : 0);
            break;
          case 'shotgun':
            if (!vis) s = 3.0;
            else if (dist < 8.5) s = 9.4 - dist * 0.18;
            else if (dist < 16) s = 6.6 - (dist - 8.5) * 0.35;
            else s = 0.7;
            break;
          case 'rocket':
            if (!vis) s = 7.4;
            else if (dist >= 5.2 && dist <= 30) s = 8.2 + diff.rocketChance * 6 - Math.max(0, dist - 22) * 0.15;
            else if (dist < 5.2) s = 0.4;
            else s = 5.0;
            break;
          case 'rail':
            if (!vis) s = 7.2;
            else if (dist > 5) s = 8.6 + (dist > 12 ? 0.5 : 0) - (dist < 9 ? 1.2 : 0);
            else s = 4.0;
            break;
          case 'plasma':
            if (!vis) s = 5.4;
            else if (dist < 26) s = 7.9 - dist * 0.055 + (dist < 12 ? 0.4 : 0);
            else s = 3.4;
            break;
          case 'lightning':
            if (!vis) s = 4.2;
            else if (dist < w.range * 0.93) s = 8.7 - dist * 0.065;
            else s = 1.0;
            break;
          default: break;
        }
        // Personal favourites nudge the choice; focus decides how sticky the current gun is.
        if (this.traits.weaponBias) s += this.traits.weaponBias[id] || 0;
        s += Math.random() * 0.7;
        if (id === this.currentWeapon) s += this.traits.focus;
        if (s > bestScore) { bestScore = s; best = id; }
      }
      // If nothing has ammo left, keep the current (empty) weapon. Falling back to 'mg'
      // here used to hand bots a free machine gun in layouts that do not include it.
      if (!best) return;
      if (best !== this.currentWeapon) {
        this.lastWeapon = this.currentWeapon;
        this.currentWeapon = best;
        this.switchTimer = 0.22;
        this.fireCooldown = Math.max(this.fireCooldown, 0.32);
        this.burstLeft = 0; this.burstCooldown = 0;
        this.beamActive = false;
        this.setGun(game, best);
        game.sfxAt('switch', this.pos, 0.35, 1.1);
      }
    }

    _setItemGoal(item, ttl) {
      this.goalItem = item;
      this.goalType = 'item';
      this.goalZone = null;
      this.goalNode = this.game ? this.game.arena.nav.nearestNodeToItem(item) : -1;
      this.goalTimer = ttl;
      this.repathTimer = 0;
      this.path = [];
    }

    // Pick the Domination zone that helps the team most right now: prefer unfinished
    // captures and contested zones, then enemy/neutral zones, and defend a threatened one.
    _chooseZone(game) {
      const zones = game.zones;
      if (!zones || !zones.length) return null;
      const my = this.team;
      let best = null, bestScore = Infinity;
      for (const z of zones) {
        const d = Math.hypot(z.x - this.pos.x, z.z - this.pos.z);
        let s = d;
        if (z.owner !== my) s -= 11;
        if (z.owner === 1 - my) s -= 4;
        if (z.progress > 0.02 && z.owner !== my) s -= 7 * z.progress;
        if (z.contested && z.owner === my) s -= 8;
        if (z.contested && z.owner !== my) s -= 6;
        if (z.owner === my && !z.contested) s += 9;
        s += Math.random() * 4;
        if (s < bestScore) { bestScore = s; best = z; }
      }
      return best;
    }

    _inZone(z) {
      if (!z) return false;
      const dx = this.pos.x - z.x, dz = this.pos.z - z.z;
      return dx * dx + dz * dz <= z.r * z.r && Math.abs(this.pos.y - z.y) <= RA.ZONE_VY;
    }

    chooseGoal(game, diff) {
      const arena = game.arena, items = arena.items;
      const nav = arena.nav;
      const itemDist = (it) => Math.hypot(it.pos.x - this.pos.x, it.pos.z - this.pos.z) + Math.abs(it.pos.y - this.pos.y) * 2.5;
      const reliable = this._reliableWeapon();
      const hasTarget = !!(this.target && this.target.alive);
      const tr = this.traits;

      // 1. heal when hurt
      if (this.health < 56 * tr.caution || (this.health < 84 * tr.caution && !this.targetVisible)) {
        let best = null, bs = Infinity;
        for (const it of items) {
          if (!it.active || it.def.kind !== 'health') continue;
          let s = itemDist(it) - (it.type === 'health_mega' ? 8 * tr.loot : 0) - (it === this.goalItem ? 4 : 0) + Math.random() * 3;
          if (s < bs) { bs = s; best = it; }
        }
        if (best) { this._setItemGoal(best, 3.5 + Math.random() * 1.5); return; }
      }
      // 2. Domination: the objective comes first. Bots only detour for gear when they need
      //    it and a pickup is close by – or now and then – so they keep contesting zones
      //    instead of spending the whole match chasing armor and weapons.
      const dom = game.settings.mode === 'dom' && game.zones && game.zones.length > 0;
      if (dom) {
        const needsArmor = this.armor < 34 * tr.loot;
        const needsGun = !reliable;
        let detour = false;
        if (needsArmor || needsGun) {
          detour = Math.random() < 0.35 || items.some((it) => {
            if (!it.active) return false;
            if (it.def.kind === 'armor' && needsArmor) return itemDist(it) < 16;
            if (it.def.kind === 'weapon' && needsGun && !this.weapons[it.def.weapon]) return itemDist(it) < 16;
            return false;
          });
        }
        if (!detour) {
          const zone = this._chooseZone(game);
          if (zone) {
            this.goalType = 'zone';
            this.goalItem = null;
            this.goalZone = zone;
            this.goalNode = nav.nearestNode(zone.x, zone.y, zone.z);
            this.goalTimer = 1.2 + Math.random() * 0.8;
            this.repathTimer = 0;
            this.path = [];
            return;
          }
        }
      }
      // 2. grab armor when naked
      if (this.armor < 34 * tr.loot) {
        let best = null, bs = Infinity;
        for (const it of items) {
          if (!it.active || it.def.kind !== 'armor') continue;
          const s = itemDist(it) - (it.type === 'armor_heavy' ? 4 * tr.loot : 0) + Math.random() * 3;
          if (s < bs) { bs = s; best = it; }
        }
        if (best) { this._setItemGoal(best, 4 + Math.random() * 1.5); return; }
      }
      // 3. no useful weapon yet: find one
      if (!reliable) {
        let best = null, bs = Infinity;
        for (const it of items) {
          if (!it.active || it.def.kind !== 'weapon') continue;
          const w = it.def.weapon;
          if (this.weapons[w]) continue;
          let s = itemDist(it) - (w === 'rocket' || w === 'rail' ? 5 : 2) - (tr.weaponBias[w] || 0) * 2.5 + Math.random() * 4;
          if (s < bs) { bs = s; best = it; }
        }
        if (best) { this._setItemGoal(best, 5 + Math.random() * 1.5); return; }
      }
      // 3b. Domination objective: take or defend a zone (before optional pickups).
      if (game.settings.mode === 'dom' && game.zones && game.zones.length) {
        const zone = this._chooseZone(game);
        if (zone) {
          this.goalType = 'zone';
          this.goalItem = null;
          this.goalZone = zone;
          this.goalNode = nav.nearestNode(zone.x, zone.y, zone.z);
          this.goalTimer = 1.2 + Math.random() * 0.8;
          this.repathTimer = 0;
          this.path = [];
          return;
        }
      }
      // 4. opportunistic pickups when not actively fighting
      const allowItems = !this.targetVisible || this.health < 46 * tr.caution;
      if (allowItems && (!hasTarget || Math.random() < Math.min(0.95, 0.7 * tr.loot))) {
        let best = null, bs = Infinity;
        for (const it of items) {
          if (!it.active) continue;
          let s = itemDist(it);
          if (it.def.kind === 'weapon') {
            const w = it.def.weapon, at = RA.WEAPONS[w].ammo;
            const owned = this.weapons[w];
            const am = this.ammo[at] || 0;
            if (!owned) s -= (w === 'rocket' || w === 'rail' ? 9 : 5) + (tr.weaponBias[w] || 0) * 2.5;
            else if (am < 8) s -= 3;
            else s += 14;
          } else if (it.def.kind === 'ammo') {
            const at = it.def.ammo;
            let uses = false;
            for (const id of WEAPON_ORDER) {
              if (this.weapons[id] && RA.WEAPONS[id].ammo === at) { uses = true; break; }
            }
            if (!uses) s += 22;
            else if ((this.ammo[at] || 0) < 10) s -= 3;
            else s += 8;
          } else if (it.def.kind === 'health') {
            if (this.health >= 86) s += 16; else s -= 3;
          } else if (it.def.kind === 'armor') {
            if (this.armor >= 105) s += 14; else if (this.armor < 35) s -= 6;
          }
          s += Math.random() * 5;
          if (it === this.goalItem) s -= 2.5;
          if (s < bs) { bs = s; best = it; }
        }
        if (best) { this._setItemGoal(best, 4 + Math.random() * 2); return; }
      }
      // 5. hunt the current target
      if (hasTarget) {
        this.goalType = 'hunt';
        this.goalItem = null;
        this.goalZone = null;
        // Hunt where the target was last seen/heard – not its true position behind a wall.
        const hx = this.targetVisible ? this.target.pos.x : this.lastSeenPos.x;
        const hy = this.targetVisible ? this.target.pos.y : this.lastSeenPos.y;
        const hz = this.targetVisible ? this.target.pos.z : this.lastSeenPos.z;
        this.goalNode = nav.nearestNode(hx, hy, hz);
        this.goalTimer = 1.1 + Math.random() * 0.6;
        this.repathTimer = 0;
        this.path = [];
        return;
      }
      // 6. roam toward a random spawn area
      let goal = -1;
      if (arena.spawnPoints.length) {
        const sp = arena.spawnPoints[U.randInt(0, arena.spawnPoints.length - 1)];
        goal = sp.node >= 0 ? sp.node : nav.nearestNode(sp.x, sp.y, sp.z);
      }
      if (goal < 0) {
        for (let tries = 0; tries < 20; tries++) {
          const nd = nav.nodes[U.randInt(0, nav.nodes.length - 1)];
          if (nd.type === 'ground' || nd.type === 'walkway' || nd.type === 'platform') { goal = nd.id; break; }
        }
      }
      this.goalType = 'roam';
      this.goalItem = null;
      this.goalZone = null;
      this.goalNode = goal;
      this.goalTimer = 3 + Math.random() * 2;
      this.repathTimer = 0;
      this.path = [];
    }

    _tryFire(game, diff, eye, dir, dist) {
      const id = this.currentWeapon;
      const wdef = RA.WEAPONS[id];
      if (id === 'mg' && this.burstLeft <= 0) {
        if (this.burstCooldown > 0) { this.fireCooldown = 0.05; return; }
        this.burstLeft = U.randInt(4, 9);
      }
      this.shots++;
      const tgtSpeed = this.target ? Math.hypot(this.target.vel.x, this.target.vel.y, this.target.vel.z) : 0;
      let err = diff.aimError * this.traits.aim * (0.55 + Math.random() * 0.8) * (1 + Math.min(1, tgtSpeed / 13) * 0.25);
      if (id === 'rail') err *= 1.12;
      if (wdef.kind === 'projectile') err *= 0.7;
      if (wdef.kind === 'beam') {
        game.weaponBeamTick(this, id, eye, dir, { error: err * 0.75, damageScale: diff.damage });
        this.beamActive = true;
        game.consumeAmmo(this, id);
        this.fireCooldown = wdef.interval * diff.fireGap * (0.92 + Math.random() * 0.16);
        this.recoil = 0.8;
        return;
      }
      const ok = game.weaponFire(this, id, eye, dir, { error: err, damageScale: diff.damage, isBot: true });
      if (!ok) return;
      game.consumeAmmo(this, id);
      this.recoil = 1;
      if (id === 'mg') {
        this.burstLeft--;
        this.fireCooldown = wdef.interval * (0.94 + Math.random() * 0.12);
        if (this.burstLeft <= 0) this.burstCooldown = U.rand(0.32, 0.85) * diff.fireGap;
      } else {
        this.fireCooldown = wdef.interval * diff.fireGap * (0.9 + Math.random() * 0.2);
      }
    }

    syncModel(dt) {
      this.walkPhase += dt * (1.5 + Math.hypot(this.vel.x, this.vel.z) * 1.3);
      this.model.position.copy(this.pos);
      this.model.rotation.y = this.yaw;
      const ud = this.ud;
      const sp = Math.hypot(this.vel.x, this.vel.z);
      const lerp = 1 - Math.exp(-12 * dt);
      const swing = this.onGround ? Math.sin(this.walkPhase) * Math.min(0.62, sp * 0.075) : 0.24;
      ud.legL.rotation.x += ((this.onGround ? swing : -0.34) - ud.legL.rotation.x) * lerp;
      ud.legR.rotation.x += ((this.onGround ? -swing : 0.32) - ud.legR.rotation.x) * lerp;
      ud.torso.position.y = 1.04 + (this.onGround ? Math.abs(Math.sin(this.walkPhase)) * 0.032 * Math.min(1, sp * 0.12) : 0.016);
      const aimTilt = this.targetVisible ? U.clamp(this.pitch * 0.35, -0.28, 0.28) : 0;
      ud.torso.rotation.x += (aimTilt - ud.torso.rotation.x) * lerp;
      const rightDot = this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw);
      ud.torso.rotation.z += (U.clamp(-rightDot * 0.016, -0.14, 0.14) - ud.torso.rotation.z) * lerp;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 7.5);
      this.gunMount.position.z = this.gunMountBaseZ + this.recoil * 0.12;
      this.gunMount.rotation.x = -this.recoil * 0.08;
      const now = performance.now();
      let intensity = 1.25;
      if (this.spawnProtect > 0) intensity += 1.0 + Math.sin(now * 0.014) * 0.7;
      ud.accent.emissiveIntensity = intensity;
      ud.visor.emissiveIntensity = 2.6 + (this.spawnProtect > 0 ? 1.2 + Math.sin(now * 0.014) * 0.8 : 0);
    }

    // Called when a smaller bot roster replaces this fighter. Body batches and label
    // canvas/texture are owned by the bot; the gun clone is deliberately skipped because it
    // shares geometry and cached materials with game.weaponTemplates.
    dispose() {
      const model = this.model;
      if (!model) return;
      const gunParts = new Set();
      if (this.gunMesh) this.gunMesh.traverse((o) => gunParts.add(o));
      const materials = new Set();
      model.traverse((o) => {
        if (!o.isMesh || gunParts.has(o)) return;
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m) materials.add(m);
      });
      for (const m of materials) {
        if (m.userData && m.userData.shared) continue;
        if (m.dispose) m.dispose();
      }
      if (this.labelSprite && this.labelSprite.material) this.labelSprite.material.dispose();
      if (this.labelTex) this.labelTex.dispose();
      if (model.parent) model.parent.remove(model);
      this.gunMesh = null;
      this.gunType = null;
    }
  }

  RA.Bot = Bot;
})();
