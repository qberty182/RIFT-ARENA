/* RIFT ARENA – pooled visual effects: particles, tracers, flashes, decals, shells and gore.
 *
 * Kept apart from game orchestration so effect tuning does not require editing the match loop.
 * Every pool allocates its buffers/materials once; spawn() only writes into preallocated arrays
 * or recycles a hidden mesh. Clear pools through Game._clearTransient() between matches.
 */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const U = RA.util;
  const _tmpColor = new T.Color();
  function rgbOf(hex) { _tmpColor.setHex(hex); return [_tmpColor.r, _tmpColor.g, _tmpColor.b]; }

  // Upload only the live prefix of a particle pool. Marking whole 1500-element attributes dirty
  // every frame made WebGL re-upload dead particles too; addUpdateRange() has existed since r159.
  function uploadPointRange(count, aPos, aCol, aSize, aAlpha) {
    if (!count) return;
    for (const [attr, itemSize] of [[aPos, 3], [aCol, 3], [aSize, 1], [aAlpha, 1]]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * itemSize);
      attr.needsUpdate = true;
    }
  }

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
      uploadPointRange(w, this.aPos, this.aCol, this.aSize, this.aAlpha);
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

  // ================================================================ spent shell casings
  // Small brass casings ejected from the player's machine gun and shotgun. They tumble,
  // fall, bounce once or twice and fade – pure cosmetic juice, updated every frame.
  class Shells {
    constructor(scene, n) {
      this.geo = new T.CylinderGeometry(0.018, 0.024, 0.075, 6);
      this.list = [];
      for (let i = 0; i < n; i++) {
        const mat = new T.MeshStandardMaterial({ color: 0xe0b25a, metalness: 0.85, roughness: 0.3, emissive: 0x3a2200, transparent: true, opacity: 1 });
        const mesh = new T.Mesh(this.geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        scene.add(mesh);
        this.list.push({ mesh, mat, vel: new T.Vector3(), spin: new T.Vector3(), life: 0, bounces: 0 });
      }
      this.cursor = 0;
    }
    spawn(pos, vel) {
      const s = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      s.mesh.position.copy(pos);
      s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.vel.copy(vel);
      s.spin.set(U.rand(-13, 13), U.rand(-13, 13), U.rand(-13, 13));
      s.life = 1.35;
      s.bounces = 0;
      s.mat.opacity = 1;
      s.mesh.visible = true;
    }
    update(dt) {
      for (const s of this.list) {
        if (s.life <= 0) continue;
        s.life -= dt;
        if (s.life <= 0) { s.mesh.visible = false; continue; }
        s.vel.y -= 22 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        if (s.mesh.position.y < 0.035) {
          s.mesh.position.y = 0.035;
          s.vel.y = Math.abs(s.vel.y) * 0.36;
          s.vel.x *= 0.62; s.vel.z *= 0.62;
          s.spin.multiplyScalar(0.6);
          s.bounces++;
          if (s.bounces > 2) s.life = Math.min(s.life, 0.4);
        }
        s.mesh.rotation.x += s.spin.x * dt;
        s.mesh.rotation.y += s.spin.y * dt;
        s.mesh.rotation.z += s.spin.z * dt;
        s.mat.opacity = Math.min(1, s.life / 0.35);
      }
    }
    clear() { for (const s of this.list) { s.life = 0; s.mesh.visible = false; } }
  }

  // ================================================================ death splatter
  // Normal-blended blood droplets. The additive spark pool turned red into a neon glow, so
  // gore gets its own solid point cloud with ragged drop edges and a wet highlight.
  class BloodParticles {
    constructor(scene, max) {
      this.max = max || 760;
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
        transparent: true, depthWrite: false, blending: T.NormalBlending,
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
          'void main(){',
          '  vec2 c = gl_PointCoord - 0.5; float d = length(c); float ang = atan(c.y, c.x);',
          '  float edge = 0.44 + 0.045 * sin(ang * 3.0 + 1.3) + 0.028 * sin(ang * 7.0 + 0.4);',
          '  float a = 1.0 - smoothstep(edge - 0.06, edge, d);',
          '  if (a * vA < 0.004) discard;',
          '  float wet = smoothstep(0.17, 0.015, length(c - vec2(-0.11, -0.12)));',
          '  vec3 col = vC + vec3(0.16, 0.035, 0.03) * wet;',
          '  gl_FragColor = vec4(col, a * vA);',
          '  #include <colorspace_fragment>',
          '}',
        ].join('\n'),
      });
      this.points = new T.Points(geo, mat);
      this.points.frustumCulled = false;
      this.points.renderOrder = 6;
      scene.add(this.points);
      this.geo = geo;
    }

    spawn(x, y, z, vx, vy, vz, o) {
      let i;
      if (this.count < this.max) i = this.count++;
      else { i = this.cursor; this.cursor = (this.cursor + 1) % this.max; }
      const c = rgbOf(o.color === undefined ? 0x800811 : o.color);
      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
      const l = o.life || 0.6;
      this.life[i] = l; this.maxLife[i] = l;
      this.s0[i] = o.size || 0.22; this.s1[i] = o.sizeEnd === undefined ? 0.05 : o.sizeEnd;
      this.cr[i] = c[0]; this.cg[i] = c[1]; this.cb[i] = c[2];
      this.a0[i] = o.alpha === undefined ? 0.95 : o.alpha;
      this.drag[i] = o.drag === undefined ? 0.6 : o.drag;
      this.grav[i] = o.gravity === undefined ? -13 : o.gravity;
    }

    update(dt) {
      let w = 0;
      for (let i = 0; i < this.count; i++) {
        let l = this.life[i] - dt;
        if (l <= 0) continue;
        const dr = Math.exp(-this.drag[i] * dt);
        const x = this.px[i] + this.vx[i] * dt, y = this.py[i] + this.vy[i] * dt, z = this.pz[i] + this.vz[i] * dt;
        const vx = this.vx[i] * dr, vy = (this.vy[i] + this.grav[i] * dt) * dr, vz = this.vz[i] * dr;
        this.life[i] = l;
        const t = 1 - l / this.maxLife[i];
        const sz = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
        const al = this.a0[i] * Math.min(1, l / (this.maxLife[i] * 0.5));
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
      uploadPointRange(w, this.aPos, this.aCol, this.aSize, this.aAlpha);
    }

    clear() { this.count = 0; this.geo.setDrawRange(0, 0); }
  }

  // Irregular blood splats stuck to floors and walls. Three procedural alpha textures keep
  // each pool of decals varied without loading extra files.
  class BloodDecals {
    constructor(scene, n) {
      this.geo = new T.PlaneGeometry(1, 1);
      this.textures = [this._makeTexture(7), this._makeTexture(23), this._makeTexture(41)];
      this.list = [];
      this.zAxis = new T.Vector3(0, 0, 1);
      this.normal = new T.Vector3();
      for (let i = 0; i < n; i++) {
        const mat = new T.MeshBasicMaterial({
          map: this.textures[0], color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false,
        });
        const mesh = new T.Mesh(this.geo, mat);
        mesh.visible = false;
        mesh.renderOrder = 2;
        scene.add(mesh);
        this.list.push({ mesh, mat, life: 0, maxLife: 18, op: 1 });
      }
      this.cursor = 0;
    }

    _makeTexture(seed) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      let s = (seed * 7919 + 17) % 2147483646 + 1;
      const rnd = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
      g.clearRect(0, 0, 128, 128);
      g.save();
      g.translate(64 + (rnd() - 0.5) * 5, 64 + (rnd() - 0.5) * 5);
      const base = 27 + rnd() * 5;
      const N = 30;
      const pts = [];
      for (let i = 0; i < N; i++) {
        const a = i / N * Math.PI * 2;
        const r = base * (0.8 + rnd() * rnd() * 0.55);
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      g.fillStyle = '#5b050d';
      g.beginPath();
      g.moveTo((pts[N - 1][0] + pts[0][0]) / 2, (pts[N - 1][1] + pts[0][1]) / 2);
      for (let i = 0; i < N; i++) {
        const p = pts[i], q = pts[(i + 1) % N];
        g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      g.closePath(); g.fill();
      // Long radial smears that sell the impact direction of the splash.
      for (let i = 0; i < 16; i++) {
        const a = rnd() * Math.PI * 2, d0 = base * (0.72 + rnd() * 0.35), d1 = base * (1.25 + rnd() * 1.05);
        const w = 0.8 + rnd() * 2.6;
        g.save(); g.rotate(a);
        g.fillStyle = rnd() < 0.5 ? '#790914' : '#4a040b';
        g.beginPath();
        g.moveTo(d0, -w * 0.55);
        g.quadraticCurveTo((d0 + d1) / 2, -w, d1, 0);
        g.quadraticCurveTo((d0 + d1) / 2, w, d0, w * 0.55);
        g.closePath(); g.fill();
        g.restore();
      }
      // Detached droplets cast outwards, some stretched into little tails.
      for (let i = 0; i < 40; i++) {
        const a = rnd() * Math.PI * 2, d = base * (1.15 + rnd() * 1.6);
        const len = 0.9 + rnd() * rnd() * 4.8, rr = 0.6 + rnd() * 2.7;
        g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(a);
        g.fillStyle = rnd() < 0.4 ? '#8d0d1b' : '#52040b';
        g.beginPath(); g.ellipse(0, 0, len, rr, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // Dark pooled centre and a few wet glints.
      const grad = g.createRadialGradient(-base * 0.18, -base * 0.22, 1, 0, 0, base * 0.92);
      grad.addColorStop(0, 'rgba(175,20,36,0.42)');
      grad.addColorStop(0.45, 'rgba(105,8,19,0.30)');
      grad.addColorStop(1, 'rgba(40,2,6,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(0, 0, base, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 9; i++) {
        const a = rnd() * Math.PI * 2, rr = rnd() * base * 0.55;
        g.fillStyle = 'rgba(245,110,120,' + (0.10 + rnd() * 0.12).toFixed(2) + ')';
        g.beginPath();
        g.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, 1 + rnd() * 2.2, 0.7 + rnd() * 1.2, rnd() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
      t.anisotropy = RA.texAniso || 1;
      t.needsUpdate = true;
      return t;
    }

    spawn(point, normal, size, opacity, variant) {
      const d = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      d.mesh.position.copy(point).addScaledVector(normal, 0.018);
      this.normal.copy(normal);
      d.mesh.quaternion.setFromUnitVectors(this.zAxis, this.normal);
      d.mesh.rotateZ(Math.random() * Math.PI * 2);
      d.mesh.scale.set(size * U.rand(0.78, 1.25), size, 1);
      if (variant !== undefined) d.mat.map = this.textures[variant % this.textures.length];
      else d.mat.map = this.textures[(Math.random() * this.textures.length) | 0];
      d.op = opacity === undefined ? 0.92 : opacity;
      d.mat.opacity = d.op;
      d.life = d.maxLife = 18;
      d.mesh.visible = true;
    }

    update(dt) {
      for (const d of this.list) {
        if (d.life <= 0) continue;
        d.life -= dt;
        if (d.life <= 0) { d.life = 0; d.mesh.visible = false; continue; }
        d.mat.opacity = d.op * Math.min(1, d.life / 2.5);
      }
    }

    clear() { for (const d of this.list) { d.life = 0; d.mesh.visible = false; } }
  }

  // Dismembered armour plates, helmets and limbs. They tumble under gravity, bounce on the
  // arena floors and slowly fade, so a dead bot leaves a short-lived corpse splash behind.
  class GoreChunks {
    constructor(scene, n) {
      this.geos = {
        torso: new T.BoxGeometry(0.42, 0.46, 0.25),
        limb: new T.BoxGeometry(0.16, 0.4, 0.17),
        head: new T.BoxGeometry(0.28, 0.3, 0.3),
        chunk: new T.DodecahedronGeometry(0.11, 0),
      };
      this.list = [];
      for (let i = 0; i < n; i++) {
        const mat = new T.MeshStandardMaterial({
          color: 0x283244, metalness: 0.55, roughness: 0.55, emissive: 0x000000,
          emissiveIntensity: 0.6, transparent: true, opacity: 1,
        });
        const mesh = new T.Mesh(this.geos.chunk, mat);
        mesh.visible = false;
        mesh.castShadow = true;
        scene.add(mesh);
        this.list.push({
          mesh, mat, vel: new T.Vector3(), spin: new T.Vector3(), life: 0, maxLife: 1,
          bleed: 0, bounces: 0, rested: false, floorOff: 0.09,
        });
      }
      this.cursor = 0;
    }

    spawn(kind, x, y, z, vx, vy, vz, color, glow) {
      const s = this.list[this.cursor];
      this.cursor = (this.cursor + 1) % this.list.length;
      s.mesh.geometry = this.geos[kind] || this.geos.chunk;
      s.mesh.position.set(x, y, z);
      s.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      s.mesh.scale.setScalar(U.rand(0.84, 1.14));
      s.mesh.visible = true;
      s.vel.set(vx, vy, vz);
      s.spin.set(U.rand(-11, 11), U.rand(-11, 11), U.rand(-11, 11));
      s.mat.color.setHex(color);
      s.mat.emissive.setHex(glow || 0x000000);
      s.mat.emissiveIntensity = glow ? 0.42 : 0.0;
      s.mat.opacity = 1;
      s.life = s.maxLife = U.rand(7.5, 10.5);
      s.bleed = U.rand(0.012, 0.08);
      s.bounces = 0; s.rested = false;
      s.floorOff = kind === 'torso' ? 0.2 : kind === 'head' ? 0.17 : kind === 'limb' ? 0.1 : 0.09;
      return s;
    }

    update(dt, arena) {
      for (const s of this.list) {
        if (s.life <= 0) continue;
        s.life -= dt;
        if (s.life <= 0) { s.life = 0; s.mesh.visible = false; continue; }
        if (s.life < 1.2) s.mat.opacity = Math.max(0, s.life / 1.2);
        if (s.rested) continue;
        s.vel.y -= 21 * dt;
        if (s.vel.y < -26) s.vel.y = -26;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += s.spin.x * dt;
        s.mesh.rotation.y += s.spin.y * dt;
        s.mesh.rotation.z += s.spin.z * dt;
        const fy = arena.floorHeightAt(s.mesh.position.x, s.mesh.position.z, s.mesh.position.y + 0.3, 0.04);
        if (fy > -50 && s.mesh.position.y - s.floorOff < fy) {
          s.mesh.position.y = fy + s.floorOff;
          s.bleed = 0;
          if (s.vel.y < -1.3) {
            s.bounces++;
            s.vel.y = -s.vel.y * 0.31;
            s.vel.x *= 0.58; s.vel.z *= 0.58;
            s.spin.multiplyScalar(0.62);
          } else {
            s.vel.y = 0;
            s.vel.x *= Math.max(0, 1 - 8 * dt);
            s.vel.z *= Math.max(0, 1 - 8 * dt);
            s.spin.multiplyScalar(Math.max(0, 1 - 9 * dt));
            if (Math.abs(s.vel.x) + Math.abs(s.vel.z) < 0.14) {
              s.vel.x = 0; s.vel.z = 0; s.spin.set(0, 0, 0); s.rested = true;
            }
          }
        }
        if (s.mesh.position.y < -12) { s.life = 0; s.mesh.visible = false; }
      }
    }

    clear() { for (const s of this.list) { s.life = 0; s.mesh.visible = false; } }
  }

  class Gore {
    constructor(scene) {
      this.blood = new BloodParticles(scene, 760);
      this.splats = new BloodDecals(scene, 96);
      this.chunks = new GoreChunks(scene, 56);
    }

    explode(pos, dx, dz, accent, power, arena) {
      const p = power || 1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) { dx = 1; dz = 0; } else { dx /= len; dz /= len; }
      const rx = -dz, rz = dx;
      const cx = pos.x, cy = pos.y, cz = pos.z;
      const cols = [0x8a0a16, 0xb00f1e, 0xcf1728, 0x62060e];
      const count = Math.round(74 * (0.82 + 0.22 * p));
      for (let i = 0; i < count; i++) {
        const jet = i < 28;
        const a = Math.random() * Math.PI * 2;
        const cone = jet ? 0.42 : 1.2;
        const lat = Math.cos(a) * cone * U.rand(0.15, 1);
        const sp = (jet ? U.rand(5.4, 10.4) : U.rand(1.4, 5.2)) * p;
        const big = i % 6 === 0;
        const size = big ? U.rand(0.4, 0.6) : (jet ? U.rand(0.14, 0.34) : U.rand(0.2, 0.5));
        this.blood.spawn(
          cx + U.rand(-0.24, 0.24) + dx * U.rand(0, 0.15),
          cy + U.rand(0.3, 1.66),
          cz + U.rand(-0.24, 0.24) + dz * U.rand(0, 0.15),
          (dx + rx * lat) * sp + U.rand(-0.9, 0.9),
          (jet ? U.rand(0.2, 2.6) : U.rand(0.4, 3.4)) + Math.sin(a) * cone * 0.9,
          (dz + rz * lat) * sp + U.rand(-0.9, 0.9),
          {
            color: cols[i % cols.length], life: U.rand(0.5, 1.1),
            size, sizeEnd: U.rand(0.05, 0.12),
            drag: jet ? 0.45 : 0.7, gravity: -13, alpha: U.rand(0.8, 0.98),
          }
        );
      }
      // A short, dark haze behind the solid droplets.
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, sp = U.rand(0.5, 2.6) * p;
        this.blood.spawn(
          cx + U.rand(-0.3, 0.3), cy + U.rand(0.4, 1.5), cz + U.rand(-0.3, 0.3),
          (dx * 0.5 + Math.cos(a)) * sp, U.rand(0.1, 1.7), (dz * 0.5 + Math.sin(a)) * sp,
          { color: 0x5a0710, life: U.rand(0.45, 0.8), size: U.rand(0.42, 0.72), sizeEnd: U.rand(1.05, 1.5), drag: 2.6, gravity: -1.1, alpha: 0.28 }
        );
      }
      this._splatSurfaces(pos, dx, dz, rx, rz, p, arena);
      const armor = 0x283244, armor2 = 0x39445b, suit = 0x121722, meat = 0x70101a;
      const launch = (kind, ox, oy, oz, spd, color, glow) => {
        const v = U.rand(spd * 0.65, spd * 1.25) * p;
        this.chunks.spawn(
          kind, cx + ox, cy + oy, cz + oz,
          dx * v * 0.8 + rx * U.rand(-1, 1) * 2.6 + U.rand(-1.1, 1.1),
          U.rand(2.6, 5.8) * p + oy * 0.3,
          dz * v * 0.8 + rz * U.rand(-1, 1) * 2.6 + U.rand(-1.1, 1.1),
          color, glow
        );
      };
      launch('torso', 0, 1.12, 0, 3.6, armor, 0);
      launch('head', 0, 1.74, 0, 4.9, armor2, accent || 0);
      launch('limb', -0.26, 0.72, 0.02, 4.2, armor2, 0);
      launch('limb', 0.26, 0.72, 0.02, 4.2, armor2, 0);
      launch('limb', -0.24, 0.24, 0, 4.0, armor2, 0);
      launch('limb', 0.24, 0.24, 0, 4.0, suit, 0);
      for (let i = 0; i < 8; i++) {
        // Mostly torn crimson meat and dark plating; only one small glowing core carries the
        // victim's accent colour so the gore stays red instead of reading as orange confetti.
        const core = i === 3;
        const glow = core ? (accent || 0) : 0;
        const color = core ? (accent || armor2) : (i % 2 === 0 ? meat : armor2);
        launch('chunk', U.rand(-0.28, 0.28), U.rand(0.3, 1.55), U.rand(-0.2, 0.2), U.rand(3.0, 5.3), color, glow);
      }
    }

    _splatSurfaces(pos, dx, dz, rx, rz, p, arena) {
      const startY = pos.y + 0.8;
      const floor = (x, z, size, opacity) => {
        const hit = arena.raycastWorld(new T.Vector3(x, startY, z), new T.Vector3(0, -1, 0), 14);
        if (hit && hit.normal.y > 0.65) this.splats.spawn(hit.point, hit.normal, size, opacity);
      };
      floor(pos.x, pos.z, U.rand(1.45, 1.95) * p, 0.96);
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, r = U.rand(0.65, 1.55);
        floor(pos.x + Math.cos(a) * r, pos.z + Math.sin(a) * r, U.rand(0.42, 0.95) * p, 0.88);
      }
      // Droplets thrown in the killing direction leave a trail on the floor.
      for (let i = 0; i < 3; i++) {
        const d = 0.85 + i * 0.62 + U.rand(-0.15, 0.2) * p, lat = U.rand(-0.55, 0.55);
        floor(pos.x + dx * d + rx * lat, pos.z + dz * d + rz * lat, U.rand(0.38, 0.8) * p, 0.9);
      }
      // If the spray hits a wall, leave a high-back-splash there too.
      const org = new T.Vector3();
      for (let i = 0; i < 4; i++) {
        const ang = (i - 1.5) * 0.3 + U.rand(-0.09, 0.09);
        const cs = Math.cos(ang), sn = Math.sin(ang);
        const dir = new T.Vector3(dx * cs - dz * sn, U.rand(-0.22, 0.32), dx * sn + dz * cs).normalize();
        org.set(pos.x + dir.x * 0.25, startY + U.rand(0.05, 0.55) + dir.y * 0.4, pos.z + dir.z * 0.25);
        const hit = arena.raycastWorld(org, dir, 4.6 * p);
        if (hit && hit.t > 0.45 && Math.abs(hit.normal.y) < 0.55) {
          this.splats.spawn(hit.point, hit.normal, U.rand(0.72, 1.35) * p, 0.92);
        }
      }
    }

    update(dt, arena) {
      this.blood.update(dt);
      this.splats.update(dt);
      this.chunks.update(dt, arena);
      // Flying chunks keep shedding a thin trail of drops until they hit the floor.
      for (const s of this.chunks.list) {
        if (s.life <= 0 || s.bleed <= 0) continue;
        s.bleed -= dt;
        if (s.bleed > 0) continue;
        s.bleed = 0.035 + Math.random() * 0.06;
        const q = s.mesh.position;
        this.blood.spawn(q.x, q.y, q.z,
          -s.vel.x * 0.12 + U.rand(-0.5, 0.5), U.rand(-0.2, 0.7), -s.vel.z * 0.12 + U.rand(-0.5, 0.5),
          { color: Math.random() < 0.5 ? 0x930c19 : 0x65070f, life: 0.38 + Math.random() * 0.35, size: U.rand(0.07, 0.16), sizeEnd: 0.03, drag: 0.5, gravity: -12, alpha: 0.85 });
      }
    }

    getState() {
      return {
        blood: this.blood.count,
        splats: this.splats.list.filter((d) => d.life > 0).length,
        chunks: this.chunks.list.filter((s) => s.life > 0).length,
      };
    }

    clear() { this.blood.clear(); this.splats.clear(); this.chunks.clear(); }
  }


  RA.Effects = { Particles, Tracers, Flashes, Decals, Shells, BloodParticles, BloodDecals, GoreChunks, Gore };
})();
