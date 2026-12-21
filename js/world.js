/* RIFT ARENA – level geometry, collision, physics helpers, jump pads and pickups */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const U = RA.util;
  const WALKWAY_Y = RA.WALKWAY_Y;
  const PLATFORM_Y = RA.PLATFORM_Y;
  const WALL = RA.ARENA_HALF;
  const EPS = 0.001;

  function aabbOverlap(x, y, z, r, h, b, shrink) {
    const s = shrink === undefined ? EPS : shrink;
    return (
      x + r > b.x1 + s && x - r < b.x2 - s &&
      z + r > b.z1 + s && z - r < b.z2 - s &&
      y + h > b.y1 + s && y < b.y2 - s
    );
  }

  class Arena {
    constructor(scene, renderer, mapId) {
      this.scene = scene;
      this.renderer = renderer;
      this.mapId = mapId === 'jungle' && RA.JungleMap ? 'jungle'
        : (mapId === 'cathedral' && RA.CathedralMap ? 'cathedral' : 'rift');
      this.tex = RA.getTextures();
      this.colliders = [];
      this.items = [];
      this.pads = [];
      this.spawnPoints = [];
      this.time = 0;
      this.anim = { rings: [], pads: [], signs: [], sway: [] };
      this.menuCam = { r: 20.5, y: 9.3, yAmp: 1.5, lookY: 3.2, lookAmp: 0.4, fov: 62, speed: 0.052 };
      this.root = new T.Group();
      this.root.name = 'arena';
      scene.add(this.root);
      this._makeMaterials();
      if (this.mapId === 'jungle') {
        RA.JungleMap.build(this);
        RA.JungleMap.buildNavigation(this);
      } else if (this.mapId === 'cathedral' && RA.CathedralMap) {
        scene.fog = null;
        RA.CathedralMap.build(this);
        RA.CathedralMap.buildNavigation(this);
      } else {
        scene.fog = null;
        this.buildSky();
        this.buildLights();
        this.buildArena();
        this.buildJumpPads();
        this.buildItems();
        this.buildSpawnPoints();
        RA.buildNavigation(this);
        this.buildDust();
      }
      // Bake immutable scenery after every builder and the navigation graph is done. Animated
      // props, pickups, jump-pad rings, signs and the sky are listed in `keep` and stay live.
      this.batchStats = this._bakeGraphics();
    }

    _bakeGraphics() {
      const keep = [];
      const add = (o) => { if (o) keep.push(o); };
      for (const key of ['sky', 'planet', 'moon', 'dust', 'fireflies']) add(this[key]);
      for (const key of ['rings', 'signs', 'sway']) {
        for (const a of (this.anim[key] || [])) { add(a.mesh); add(a.sprite); add(a.sign); add(a.obj); }
      }
      for (const p of (this.pads || [])) { add(p.group); add(p.ring); add(p.inner); add(p.halo); add(p.beam); }
      for (const it of (this.items || [])) { add(it.group); add(it.ped); add(it.pedRing); add(it.halo); }
      for (const f of (this.flames || [])) add(f.obj);
      for (const m of (this.mist || [])) add(m.sp);
      // The cathedral is a single large hall (62 m); 20 m cells keep its bake in ~a dozen
      // spatial buckets per material instead of fragmenting the same walls over 16 cells.
      return RA.Batch.batchStatic(this.root, { keep, cellSize: this.mapId === 'cathedral' ? 20 : 16, label: this.mapId });
    }

    dispose() {
      if (!this.root) return;
      if (this.scene) {
        this.scene.remove(this.root);
        if (this.scene.fog) this.scene.fog = null;
      }
      // A DirectionalLight owns its shadow render target. Removing the light does not release
      // that GPU texture, so every arena rebuild (map switch) would otherwise leak a 2048² map.
      if (this.sun && this.sun.shadow && this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
      // Textures shared by RA.getTextures() (glow, pad, crates…) outlive any single map and are
      // also used by effects outside this root. Per-arena clones (repeat variants, planet/sign
      // canvases, jungle material textures) are owned here and must be released or every map
      // switch leaks GPU memory.
      const shared = new Set();
      if (this.tex) for (const key of Object.keys(this.tex)) {
        const t = this.tex[key];
        if (t && t.isTexture) shared.add(t);
      }
      const owned = new Set();
      const mapSlots = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap',
        'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap', 'gradientMap', 'matcap'];
      this.root.traverse((o) => {
        // InstancedMesh keeps its instanceMatrix outside geometry.attributes; only its own
        // dispose() releases that GPU buffer (used by the jungle vine canopy).
        if (o.isInstancedMesh && o.dispose) o.dispose();
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const m of mats) {
          if (!m) continue;
          // Cached prop materials belong to visuals.js and are reused by weapons/templates that
          // outlive this arena; neither the material nor any texture it might gain in the future
          // is owned here.
          if (m.userData && m.userData.shared) continue;
          for (const key of mapSlots) {
            const t = m[key];
            if (t && t.isTexture && !shared.has(t)) owned.add(t);
          }
          if (m.dispose) m.dispose();
        }
      });
      for (const t of owned) t.dispose();
      this.colliders.length = 0;
      this.items.length = 0;
      this.pads.length = 0;
      this.spawnPoints.length = 0;
      this.anim = { rings: [], pads: [], signs: [], sway: [] };
      this.root = null;
    }

    // ------------------------------------------------------------ materials
    _makeMaterials() {
      const tex = this.tex;
      this.mats = {
        floor: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.floor, 8, 8), roughness: 0.64, metalness: 0.34, color: 0xd7dfef }),
        wall: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.wall, 8, 2), roughness: 0.72, metalness: 0.32, color: 0xc9d2e4 }),
        deckLong: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.deck, 2.4, 28), roughness: 0.58, metalness: 0.45, color: 0xd2dbeb }),
        deckWide: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.deck, 23.2, 2.4), roughness: 0.58, metalness: 0.45, color: 0xd2dbeb }),
        deckPlatform: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.deck, 6.5, 6.5), roughness: 0.55, metalness: 0.46, color: 0xd6dff0 }),
        deckStep: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.deck, 2.2, 0.5), roughness: 0.6, metalness: 0.42, color: 0xcfd8ea }),
        metal: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.metal, 2, 2), roughness: 0.5, metalness: 0.62, color: 0xb4c0d6 }),
        metalDark: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.metal, 1.5, 1.5), roughness: 0.55, metalness: 0.64, color: 0x6d7a92 }),
        platformSide: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.metal, 5, 0.8), roughness: 0.48, metalness: 0.6, color: 0x93a2bd }),
        pylon: new T.MeshStandardMaterial({ map: RA.cloneRepeat(tex.metal, 1, 4), roughness: 0.45, metalness: 0.68, color: 0x7d8aa5 }),
        crateA: new T.MeshStandardMaterial({ map: tex.crateA, roughness: 0.68, metalness: 0.28, color: 0xe2d6c8 }),
        crateB: new T.MeshStandardMaterial({ map: tex.crateB, roughness: 0.66, metalness: 0.32, color: 0xd6e0ef }),
        black: new T.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.8, metalness: 0.3 }),
        barrier: new T.MeshStandardMaterial({ color: 0x2a3345, roughness: 0.5, metalness: 0.6 }),
      };
      const basic = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
      this.basic = {
        orange: basic(0xff7a2a), cyan: basic(0x36e2ff), warm: basic(0xffc98a),
        dimOrange: new T.MeshBasicMaterial({ color: 0xa84314, toneMapped: false }),
        dimCyan: new T.MeshBasicMaterial({ color: 0x167a99, toneMapped: false }),
      };
    }

    // ------------------------------------------------------------ sky
    buildSky() {
      const skyGeo = new T.SphereGeometry(430, 32, 20);
      const skyMat = new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          precision highp float;
          varying vec3 vDir;
          uniform float uTime;
          float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float vnoise(vec3 p) {
            vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            float n = mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
            return n;
          }
          float fbm(vec3 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
            return v;
          }
          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(vec3(0.16, 0.05, 0.13), vec3(0.055, 0.03, 0.13), smoothstep(0.42, 0.62, h));
            col = mix(col, vec3(0.008, 0.013, 0.045), smoothstep(0.58, 0.95, h));
            float sun = pow(max(dot(d, normalize(vec3(-0.62, 0.07, -0.78))), 0.0), 8.0);
            col += vec3(1.0, 0.34, 0.12) * sun * 0.55;
            col += vec3(1.0, 0.65, 0.35) * pow(max(dot(d, normalize(vec3(-0.62, 0.07, -0.78))), 0.0), 90.0) * 0.8;
            float band = smoothstep(0.46, 0.76, fbm(d * 2.5 + vec3(1.7, 0.2, 4.2))) * smoothstep(0.0, 0.38, d.y + 0.25);
            vec3 neb = mix(vec3(0.30, 0.08, 0.50), vec3(0.04, 0.26, 0.42), fbm(d * 4.2 + 2.0));
            col += neb * band * 0.7;
            vec3 sp = d * 240.0;
            vec3 cell = floor(sp);
            float rnd = hash(cell);
            if (rnd > 0.9925) {
              vec3 f = fract(sp) - 0.5;
              float s = smoothstep(0.26, 0.0, length(f));
              float tw = 0.65 + 0.35 * sin(uTime * 1.7 + rnd * 90.0);
              col += mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.8, 0.6), step(0.997, rnd)) * s * tw * smoothstep(0.0, 0.28, d.y);
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      this.sky = new T.Mesh(skyGeo, skyMat);
      this.sky.renderOrder = -100;
      this.sky.frustumCulled = false;
      this.root.add(this.sky);

      // Ringed gas giant hanging in the north-west sky.
      const planet = new T.Mesh(
        new T.SphereGeometry(56, 48, 32),
        new T.MeshBasicMaterial({ map: RA.makePlanetTexture(), fog: false })
      );
      planet.position.set(-150, 128, -275);
      planet.rotation.z = 0.28;
      this.root.add(planet);
      this.planet = planet;
      const ringMat = new T.MeshBasicMaterial({ color: 0xd8b2ff, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false, fog: false });
      const ring = new T.Mesh(new T.RingGeometry(72, 118, 96, 1), ringMat);
      ring.position.copy(planet.position);
      ring.rotation.set(1.16, 0.18, 0.3);
      this.root.add(ring);
      const ring2 = new T.Mesh(new T.RingGeometry(124, 132, 96, 1), new T.MeshBasicMaterial({ color: 0xffb37a, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false, fog: false }));
      ring2.position.copy(planet.position);
      ring2.rotation.copy(ring.rotation);
      this.root.add(ring2);
      this.moon = new T.Mesh(new T.SphereGeometry(13, 24, 16), new T.MeshBasicMaterial({ color: 0x93a6cc, fog: false }));
      this.moon.position.set(190, 150, -250);
      this.root.add(this.moon);
    }

    // ------------------------------------------------------------ lights
    buildLights() {
      const hemi = new T.HemisphereLight(0x8ea6ff, 0x2a1a16, 0.95);
      this.root.add(hemi);
      const dir = new T.DirectionalLight(0xd2dcff, 2.15);
      dir.position.set(-26, 42, -20);
      dir.target.position.set(0, 0, 0);
      dir.castShadow = true;
      dir.shadow.mapSize.set(2048, 2048);
      dir.shadow.camera.left = -34; dir.shadow.camera.right = 34;
      dir.shadow.camera.top = 34; dir.shadow.camera.bottom = -34;
      dir.shadow.camera.near = 4; dir.shadow.camera.far = 110;
      dir.shadow.bias = -0.0005;
      dir.shadow.normalBias = 0.045;
      this.root.add(dir);
      this.root.add(dir.target);
      this.sun = dir;

      // Colored key lights: a cold core in the middle and warm industrial corners.
      const pts = [
        { c: 0x35d8ff, i: 190, d: 0, x: 0, y: 8.5, z: 0, dist: 38 },
        { c: 0xff6a2a, i: 105, d: 0, x: -18, y: 7.2, z: -18, dist: 30 },
        { c: 0xff7a35, i: 105, d: 0, x: 18, y: 7.2, z: -18, dist: 30 },
        { c: 0xff6a2a, i: 100, d: 0, x: 18, y: 7.2, z: 18, dist: 30 },
        { c: 0xff7a35, i: 100, d: 0, x: -18, y: 7.2, z: 18, dist: 30 },
      ];
      this.pointLights = [];
      for (const p of pts) {
        const l = new T.PointLight(p.c, p.i, p.dist, 1.75);
        l.position.set(p.x, p.y, p.z);
        this.root.add(l);
        this.pointLights.push(l);
      }
    }

    // ------------------------------------------------------------ collision / physics
    _solid(x1, x2, y1, y2, z1, z2) {
      this.colliders.push({ x1, x2, y1, y2, z1, z2 });
    }

    _solidCenter(cx, cy, cz, sx, sy, sz) {
      this._solid(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2);
    }

    collidesAt(x, y, z, r, h) {
      const cs = this.colliders;
      for (let i = 0; i < cs.length; i++) {
        if (aabbOverlap(x, y, z, r, h, cs[i])) return true;
      }
      return false;
    }

    floorHeightAt(x, z, maxY, r) {
      const rr = r || 0;
      let best = -Infinity;
      const cs = this.colliders;
      for (let i = 0; i < cs.length; i++) {
        const b = cs[i];
        if (x + rr > b.x1 && x - rr < b.x2 && z + rr > b.z1 && z - rr < b.z2) {
          if (b.y2 <= maxY + 1e-4 && b.y2 > best) best = b.y2;
        }
      }
      return best;
    }

    _moveAxis(pos, r, h, axis, delta) {
      if (axis === 'x') pos.x += delta; else if (axis === 'y') pos.y += delta; else pos.z += delta;
      let hit = false;
      const cs = this.colliders;
      for (let it = 0; it < 3; it++) {
        let any = false;
        for (let i = 0; i < cs.length; i++) {
          const b = cs[i];
          if (!aabbOverlap(pos.x, pos.y, pos.z, r, h, b)) continue;
          if (axis === 'x') pos.x = delta > 0 ? b.x1 - r - 0.0005 : b.x2 + r + 0.0005;
          else if (axis === 'z') pos.z = delta > 0 ? b.z1 - r - 0.0005 : b.z2 + r + 0.0005;
          else pos.y = delta > 0 ? b.y1 - h - 0.0005 : b.y2 + 0.0005;
          any = true; hit = true;
        }
        if (!any) break;
      }
      return hit;
    }

    _moveHorizAxis(pos, r, h, axis, delta, stepH, canStep) {
      if (Math.abs(delta) < 1e-9) return { hit: false, stepped: false };
      const bx = pos.x, by = pos.y, bz = pos.z;
      let hit = this._moveAxis(pos, r, h, axis, delta);
      if (hit && canStep && stepH > 0) {
        pos.x = bx; pos.y = by; pos.z = bz;
        const upHit = this._moveAxis(pos, r, h, 'y', stepH);
        if (!upHit) {
          const hit2 = this._moveAxis(pos, r, h, axis, delta);
          if (!hit2) {
            const downHit = this._moveAxis(pos, r, h, 'y', -(stepH + 0.02));
            if (downHit && pos.y >= by - 0.03 && pos.y <= by + stepH + 0.03) {
              return { hit: false, stepped: true };
            }
          }
        }
        pos.x = bx; pos.y = by; pos.z = bz;
        hit = this._moveAxis(pos, r, h, axis, delta);
      }
      return { hit, stepped: false };
    }

    // Integrates an entity body against the static world. Mutates pos and vel.
    moveBody(pos, vel, dt, radius, height, stepH, wasGrounded, opts) {
      const o = opts || {};
      const gravity = o.gravity === undefined ? RA.PHYS.gravity : o.gravity;
      let grounded = !!wasGrounded;
      let landed = false, hitWall = false, stepped = false, impact = 0;
      let remaining = Math.min(dt, 0.05);
      let guard = 0;
      while (remaining > 1e-6 && guard++ < 5) {
        const sub = Math.min(remaining, 0.02);
        remaining -= sub;
        if (!o.noGravity) vel.y -= gravity * sub;

        const rx = this._moveHorizAxis(pos, radius, height, 'x', vel.x * sub, stepH, grounded);
        if (rx.hit) { vel.x = 0; hitWall = true; }
        if (rx.stepped) stepped = true;
        const rz = this._moveHorizAxis(pos, radius, height, 'z', vel.z * sub, stepH, grounded);
        if (rz.hit) { vel.z = 0; hitWall = true; }
        if (rz.stepped) stepped = true;

        if (grounded && vel.y <= 0) {
          // Stay glued to stairs and small drops; real ledges let us fall.
          const yBefore = pos.y;
          const drop = stepH + 0.045 + (-vel.y * sub);
          const hit = this._moveAxis(pos, radius, height, 'y', -drop);
          if (hit) {
            if (pos.y < yBefore - 0.02) stepped = true;
            vel.y = 0;
            grounded = true;
          } else {
            pos.y = yBefore;
            grounded = false;
          }
        } else {
          const vy = vel.y * sub;
          const hit = this._moveAxis(pos, radius, height, 'y', vy);
          if (hit) {
            if (vel.y < 0) {
              landed = true; grounded = true;
              impact = Math.max(impact, -vel.y);
            }
            vel.y = 0;
          } else if (vy > 0) {
            grounded = false;
          }
        }
      }
      if (pos.y < -8) { landed = false; }
      return { onGround: grounded, landed, hitWall, stepped, impact };
    }

    // Ray against all solid axis-aligned boxes. Returns nearest hit or null.
    raycastWorld(origin, dir, maxDist) {
      const cs = this.colliders;
      let best = maxDist, hit = null;
      for (let i = 0; i < cs.length; i++) {
        const b = cs[i];
        let tmin = 0.001, tmax = best, axis = -1, sign = 0, miss = false;
        for (let a = 0; a < 3; a++) {
          const o = a === 0 ? origin.x : a === 1 ? origin.y : origin.z;
          const d = a === 0 ? dir.x : a === 1 ? dir.y : dir.z;
          const lo = a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1;
          const hi = a === 0 ? b.x2 : a === 1 ? b.y2 : b.z2;
          if (Math.abs(d) < 1e-9) {
            if (o < lo || o > hi) { miss = true; break; }
          } else {
            let t1 = (lo - o) / d, t2 = (hi - o) / d;
            const s = d > 0 ? -1 : 1;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            if (t1 > tmin) { tmin = t1; axis = a; sign = s; }
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax + 1e-6) { miss = true; break; }
          }
        }
        if (miss || axis < 0 || tmin > best) continue;
        best = tmin;
        const nx = axis === 0 ? sign : 0, ny = axis === 1 ? sign : 0, nz = axis === 2 ? sign : 0;
        hit = {
          t: tmin, box: b,
          point: new T.Vector3(origin.x + dir.x * tmin, origin.y + dir.y * tmin, origin.z + dir.z * tmin),
          normal: new T.Vector3(nx, ny, nz),
        };
      }
      return hit;
    }

    // Returns true if there is an unobstructed line between two points.
    hasLineOfSight(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-4) return true;
      const dir = new T.Vector3(dx / len, dy / len, dz / len);
      const hit = this.raycastWorld(a, dir, len - 0.05);
      return !hit;
    }

    buildDust() {
      const N = 280;
      const arr = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        arr[i * 3] = U.rand(-26, 26);
        arr[i * 3 + 1] = U.rand(0.4, 12);
        arr[i * 3 + 2] = U.rand(-26, 26);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(arr, 3));
      const mat = new T.PointsMaterial({ color: 0xa9c8ff, size: 0.055, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
      this.dust = new T.Points(geo, mat);
      this.dust.frustumCulled = false;
      this.root.add(this.dust);
    }

    // ------------------------------------------------------------ static mesh helpers
    _box(w, h, d, mat, x, y, z, cast, receive) {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (cast) m.castShadow = true;
      if (receive) m.receiveShadow = true;
      this.static.add(m);
      return m;
    }

    _plane(w, d, mat, x, y, z, receive) {
      const m = new T.Mesh(new T.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      if (receive !== false) m.receiveShadow = true;
      this.static.add(m);
      return m;
    }

    // One solid stair step from the floor up to yTop, with a deck cap and glowing lip.
    _step(x1, x2, z1, z2, yTop, lip) {
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1;
      this._box(w, yTop, d, this.mats.metal, cx, yTop / 2, cz, true, true);
      this._plane(w - 0.04, d - 0.04, this.mats.deckStep, cx, yTop + 0.007, cz, true);
      const ny = yTop - 0.032;
      if (lip === 'z1') this._box(w, 0.05, 0.045, this.basic.orange, cx, ny, z1 - 0.022);
      else if (lip === 'z2') this._box(w, 0.05, 0.045, this.basic.orange, cx, ny, z2 + 0.022);
      else if (lip === 'x1') this._box(0.045, 0.05, d, this.basic.orange, x1 - 0.022, ny, cz);
      else if (lip === 'x2') this._box(0.045, 0.05, d, this.basic.orange, x2 + 0.022, ny, cz);
      this._solid(x1, x2, 0, yTop, z1, z2);
    }

    // ------------------------------------------------------------ arena shell
    buildArena() {
      this.static = new T.Group();
      this.static.name = 'static';
      this.root.add(this.static);
      const M = this.mats;

      // floor slab and collision floor
      this._box(60, 1.2, 60, M.black, 0, -0.61, 0);
      this._plane(60, 60, M.floor, 0, 0.002, 0, true);
      this._solid(-40, 40, -4, 0, -40, 40);

      // outer walls: visual + collision
      this._box(2, 14, 60, M.wall, -29, 7, 0, false, true);
      this._box(2, 14, 60, M.wall, 29, 7, 0, false, true);
      this._box(56, 14, 2, M.wall, 0, 7, -29, false, true);
      this._box(56, 14, 2, M.wall, 0, 7, 29, false, true);
      this._solid(-31, -WALL, 0, 22, -31, 31);
      this._solid(WALL, 31, 0, 22, -31, 31);
      this._solid(-WALL, WALL, 0, 22, -31, -WALL);
      this._solid(-WALL, WALL, 0, 22, WALL, 31);
      // wall crown trim
      this._box(0.5, 0.45, 57, M.metalDark, -27.85, 14.15, 0);
      this._box(0.5, 0.45, 57, M.metalDark, 27.85, 14.15, 0);
      this._box(55.3, 0.45, 0.5, M.metalDark, 0, 14.15, -27.85);
      this._box(55.3, 0.45, 0.5, M.metalDark, 0, 14.15, 27.85);

      this._buildWalkways();
      this._buildPlatform();
      this._buildTowerStairs();
      this._buildGroundProps();
      this._buildDecor();
    }

    _buildWalkways() {
      const M = this.mats, wy = WALKWAY_Y, th = 0.45;
      // west / east strips
      for (const s of [-1, 1]) {
        const cx = s * 25.6;
        this._box(4.8, th, 56, M.metalDark, cx, wy - th / 2, 0, false, false);
        this._plane(4.8, 56, M.deckLong, cx, wy + 0.006, 0, true);
        this._solid(cx - 2.4, cx + 2.4, wy - th, wy, -28, 28);
        // glowing inner lip, underside strip and outer trim
        this._box(0.06, 0.1, 56, this.basic.orange, cx - s * 2.4, wy - 0.22, 0);
        this._box(0.18, 0.05, 46, s < 0 ? this.basic.dimCyan : this.basic.dimOrange, cx, wy - th - 0.03, 0);
      }
      // north / south strips
      for (const s of [-1, 1]) {
        const cz = s * 25.6;
        this._box(46.4, th, 4.8, M.metalDark, 0, wy - th / 2, cz, false, false);
        this._plane(46.4, 4.8, M.deckWide, 0, wy + 0.007, cz, true);
        this._solid(-23.2, 23.2, wy - th, wy, cz - 2.4, cz + 2.4);
        this._box(46.4, 0.1, 0.06, this.basic.orange, 0, wy - 0.22, cz - s * 2.4);
        this._box(38, 0.05, 0.18, s < 0 ? this.basic.dimOrange : this.basic.dimCyan, 0, wy - th - 0.03, cz);
      }
      // support columns along the inner edge
      const cols = [];
      for (const s of [-1, 1]) {
        for (const v of [-15.5, -7.75, 7.75, 15.5]) {
          cols.push([s * 23.55, v]);
          cols.push([v, s * 23.55]);
        }
      }
      for (const [cx, cz] of cols) {
        this._box(0.6, wy - th, 0.6, M.pylon, cx, (wy - th) / 2, cz, true, true);
        this._box(0.82, 0.28, 0.82, M.metalDark, cx, 0.14, cz, true, true);
        this._box(0.82, 0.26, 0.82, M.metalDark, cx, wy - th - 0.13, cz, false, false);
        const vertical = Math.abs(cx) < Math.abs(cz);
        if (vertical) {
          const zs = cz > 0 ? cz - 0.32 : cz + 0.32;
          this._box(0.09, 2.5, 0.045, cz > 0 ? this.basic.cyan : this.basic.orange, cx, 2.05, zs);
        } else {
          const xs = cx > 0 ? cx - 0.32 : cx + 0.32;
          this._box(0.045, 2.5, 0.09, cx > 0 ? this.basic.cyan : this.basic.orange, xs, 2.05, cz);
        }
        this._solidCenter(cx, (wy - th) / 2, cz, 0.6, wy - th, 0.6);
      }
    }

    _buildPlatform() {
      const M = this.mats, py = PLATFORM_Y, h = 6.5;
      this._box(13, py, 13, M.platformSide, 0, py / 2, 0, false, true);
      this._plane(13, 13, M.deckPlatform, 0, py + 0.006, 0, true);
      this._solid(-h, h, 0, py, -h, h);
      // edge trims
      this._box(12.9, 0.05, 0.08, this.basic.cyan, 0, py + 0.02, -h + 0.03);
      this._box(12.9, 0.05, 0.08, this.basic.cyan, 0, py + 0.02, h - 0.03);
      this._box(0.08, 0.05, 12.9, this.basic.orange, -h + 0.03, py + 0.02, 0);
      this._box(0.08, 0.05, 12.9, this.basic.orange, h - 0.03, py + 0.02, 0);
      // glowing side bands
      for (const s of [-1, 1]) {
        this._box(0.05, 0.1, 9.4, this.basic.dimCyan, s * (h + 0.026), 1.25, 0);
        this._box(9.4, 0.1, 0.05, this.basic.dimCyan, 0, 1.25, s * (h + 0.026));
        this._box(0.05, 0.08, 2.6, this.basic.orange, s * (h + 0.03), 0.72, s * 4.8);
        this._box(2.6, 0.08, 0.05, this.basic.orange, s * 4.8, 0.72, s * (h + 0.03));
      }
      // corner pylons with cold strips
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const px = sx * 4.7, pz = sz * 4.7;
        this._box(1.1, 1.9, 1.1, M.pylon, px, py + 0.95, pz, true, true);
        this._box(1.32, 0.15, 1.32, M.metalDark, px, py + 1.93, pz, true, true);
        this._box(1.22, 0.2, 1.22, M.metalDark, px, py + 0.1, pz, false, true);
        this._box(0.08, 1.2, 0.08, this.basic.cyan, px - sx * 0.57, py + 1.0, pz - sz * 0.57);
        this._box(0.32, 0.08, 0.61, this.basic.orange, px, py + 1.72, pz - sz * 0.6);
        this._solidCenter(px, py + 0.95, pz, 1.1, 1.9, 1.1);
      }
      // center dais rings
      const dais = this._box(1, 1, 1, M.metalDark, 0, py + 0.035, 0);
      dais.geometry.dispose();
      dais.geometry = new T.CylinderGeometry(1.0, 1.15, 0.07, 24);
      const ring1 = new T.Mesh(new T.TorusGeometry(1.42, 0.045, 8, 48), this.basic.cyan);
      ring1.rotation.x = Math.PI / 2; ring1.position.set(0, py + 0.06, 0); this.root.add(ring1);
      const ring2 = new T.Mesh(new T.TorusGeometry(1.75, 0.02, 6, 48), this.basic.dimOrange);
      ring2.rotation.x = Math.PI / 2; ring2.position.set(0, py + 0.06, 0); this.root.add(ring2);
      this.anim.rings.push({ mesh: ring1, speed: 0.25, axis: 'z' });
      this.anim.rings.push({ mesh: ring2, speed: -0.4, axis: 'z' });

      // four short staircases, three solid steps on each side
      for (let side = 0; side < 4; side++) {
        for (let k = 1; k <= 3; k++) {
          const d1 = h + (k - 1) * 0.62, d2 = d1 + 0.62, top = py - k * 0.45;
          if (side === 0) this._step(d1, d2, -1.6, 1.6, top, 'x2');       // east
          else if (side === 1) this._step(-d2, -d1, -1.6, 1.6, top, 'x1'); // west
          else if (side === 2) this._step(-1.6, 1.6, d1, d2, top, 'z2');   // south
          else this._step(-1.6, 1.6, -d2, -d1, top, 'z1');                  // north
        }
      }
    }

    _buildTowerStairs() {
      const M = this.mats, wy = WALKWAY_Y, RISE = wy / 12, DEPTH = 0.62, COUNT = 12;
      const landingMat = new T.MeshStandardMaterial({ map: RA.cloneRepeat(this.tex.deck, 2.4, 0.65), roughness: 0.58, metalness: 0.45, color: 0xd2dbeb });
      const specs = [
        { name: 'west', axis: 'z', dir: 1, crossC: -21.0, start: -16.2, land: [-23.2, -18.2, -9.62, -8.28], lip: 'z1', landLip: 'x2', support: [-18.55, -8.95] },
        { name: 'east', axis: 'z', dir: -1, crossC: 21.0, start: 16.2, land: [18.2, 23.2, 8.28, 9.62], lip: 'z2', landLip: 'x1', support: [18.55, 8.95] },
        { name: 'north', axis: 'x', dir: -1, crossC: -21.0, start: 16.2, land: [8.28, 9.62, -23.2, -18.2], lip: 'x2', landLip: 'z2', support: [8.95, -18.55] },
        { name: 'south', axis: 'x', dir: 1, crossC: 21.0, start: -16.2, land: [-9.62, -8.28, 18.2, 23.2], lip: 'x1', landLip: 'z1', support: [-8.95, 18.55] },
      ];
      for (const sp of specs) {
        const HALF = 2.2;
        for (let i = 1; i <= COUNT; i++) {
          const top = i * RISE;
          const a = sp.start + sp.dir * (i - 1) * DEPTH;
          const b = a + sp.dir * DEPTH;
          const lo = Math.min(a, b), hi = Math.max(a, b);
          if (sp.axis === 'z') this._step(sp.crossC - HALF, sp.crossC + HALF, lo, hi, top, sp.lip);
          else this._step(lo, hi, sp.crossC - HALF, sp.crossC + HALF, top, sp.lip);
        }
        const [x1, x2, z1, z2] = sp.land;
        const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1;
        this._box(w, 0.4, d, M.metalDark, cx, wy - 0.2, cz, true, true);
        this._plane(w - 0.03, d - 0.03, landingMat, cx, wy + 0.008, cz, true);
        this._solid(x1, x2, wy - 0.4, wy, z1, z2);
        if (sp.landLip === 'z1') this._box(w, 0.09, 0.06, this.basic.orange, cx, wy - 0.1, z1 - 0.02);
        else if (sp.landLip === 'z2') this._box(w, 0.09, 0.06, this.basic.orange, cx, wy - 0.1, z2 + 0.02);
        else if (sp.landLip === 'x1') this._box(0.06, 0.09, d, this.basic.orange, x1 - 0.02, wy - 0.1, cz);
        else if (sp.landLip === 'x2') this._box(0.06, 0.09, d, this.basic.orange, x2 + 0.02, wy - 0.1, cz);
        // slim support column beneath the landing
        const sx = sp.support[0], sz = sp.support[1];
        this._box(0.5, wy - 0.4, 0.5, M.pylon, sx, (wy - 0.4) / 2, sz, true, true);
        this._box(0.68, 0.25, 0.68, M.metalDark, sx, 0.125, sz, true, true);
        this._solidCenter(sx, (wy - 0.4) / 2, sz, 0.5, wy - 0.4, 0.5);
        const alongX = sp.landLip === 'z1' || sp.landLip === 'z2';
        if (alongX) this._box(0.07, 2.6, 0.05, this.basic.cyan, sx, 2.1, sz + (sz > 0 ? -0.27 : 0.27));
        else this._box(0.05, 2.6, 0.07, this.basic.cyan, sx + (sx > 0 ? -0.27 : 0.27), 2.1, sz);
      }
    }

    _buildGroundProps() {
      const M = this.mats;
      const crate = (cx, cz, size, height, baseY, variant) => {
        this._box(size, height, size, variant ? M.crateB : M.crateA, cx, baseY + height / 2, cz, true, true);
        this._solidCenter(cx, baseY + height / 2, cz, size, height, size);
      };
      // NW cluster
      crate(-12.8, -12.8, 2.4, 2.4, 0, 0);
      crate(-15.1, -13.8, 1.6, 1.6, 0, 1);
      crate(-12.8, -12.8, 1.25, 1.3, 2.4, 1);
      // NE cluster
      crate(12.8, -12.6, 2.2, 2.2, 0, 0);
      crate(14.9, -10.7, 1.5, 1.5, 0, 1);
      crate(12.8, -12.6, 1.2, 1.25, 2.2, 1);
      // SW cluster
      crate(-12.7, 12.6, 2.2, 2.2, 0, 1);
      crate(-14.8, 10.7, 1.5, 1.5, 0, 0);
      // SE cluster
      crate(12.8, 12.7, 2.4, 2.4, 0, 0);
      crate(15.1, 13.9, 1.6, 1.6, 0, 1);
      crate(12.8, 12.7, 1.25, 1.3, 2.4, 0);

      // corner reactor pylons
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const px = sx * 17.2, pz = sz * 17.2;
        this._box(1.5, 8.2, 1.5, M.pylon, px, 4.1, pz, true, true);
        this._box(1.9, 0.45, 1.9, M.metalDark, px, 0.225, pz, true, true);
        this._box(1.86, 0.4, 1.86, M.metalDark, px, 8.22, pz, true, true);
        this._box(0.9, 0.5, 0.9, M.metalDark, px, 8.62, pz, true, true);
        this._box(0.1, 5.6, 0.07, this.basic.orange, px - sx * 0.76, 4.5, pz);
        this._box(0.07, 5.6, 0.1, this.basic.cyan, px, 4.5, pz - sz * 0.76);
        this._box(0.42, 0.14, 0.07, this.basic.orange, px, 1.35, pz - sz * 0.76);
        this._box(0.07, 0.14, 0.42, this.basic.cyan, px - sx * 0.76, 1.35, pz);
        const halo = RA.glowSprite(sx * sz > 0 ? 0xff7a2a : 0x35dcff, 3.6, 0.4);
        halo.position.set(px, 8.9, pz);
        halo.material.fog = false;
        this.root.add(halo);
        this.anim.signs.push({ sprite: halo, base: 0.4, phase: px + pz });
        this._solidCenter(px, 4.1, pz, 1.5, 8.2, 1.5);
      }

      // low cover barricades on the four approaches
      const barricades = [
        { x: 0, z: -10.6, w: 4.2, d: 0.8, axis: 'x' },
        { x: 0, z: 10.6, w: 4.2, d: 0.8, axis: 'x' },
        { x: 10.6, z: 0, w: 0.8, d: 4.2, axis: 'z' },
        { x: -10.6, z: 0, w: 0.8, d: 4.2, axis: 'z' },
      ];
      for (const b of barricades) {
        const h = 1.15;
        this._box(b.w, h, b.d, M.barrier, b.x, h / 2, b.z, true, true);
        this._box(b.w + 0.08, 0.14, b.d + 0.08, M.metalDark, b.x, h + 0.07, b.z, true, true);
        if (b.axis === 'x') {
          this._box(b.w * 0.62, 0.08, b.d + 0.1, this.basic.orange, b.x, 0.52, b.z);
          this._box(0.16, 0.45, b.d + 0.1, this.basic.dimCyan, b.x - b.w / 2 + 0.14, 0.28, b.z);
          this._box(0.16, 0.45, b.d + 0.1, this.basic.dimCyan, b.x + b.w / 2 - 0.14, 0.28, b.z);
        } else {
          this._box(b.w + 0.1, 0.08, b.d * 0.62, this.basic.orange, b.x, 0.52, b.z);
          this._box(b.w + 0.1, 0.45, 0.16, this.basic.dimCyan, b.x, 0.28, b.z - b.d / 2 + 0.14);
          this._box(b.w + 0.1, 0.45, 0.16, this.basic.dimCyan, b.x, 0.28, b.z + b.d / 2 - 0.14);
        }
        this._solidCenter(b.x, h / 2, b.z, b.w, h, b.d);
      }
    }

    _buildDecor() {
      const M = this.mats;
      const signs = [
        { title: 'RIFT ARENA', sub: 'DEATHMATCH // SECTOR 09', color: '#ff7a2a', wall: 'N' },
        { title: 'NO MERCY', sub: 'ENTER // FIGHT // SURVIVE', color: '#36e2ff', wall: 'E' },
        { title: 'DEATHMATCH', sub: 'FIRST TO FRAG LIMIT WINS', color: '#ff7a2a', wall: 'S' },
        { title: 'RIFT ARENA', sub: 'SECTOR 09 // FREE FOR ALL', color: '#36e2ff', wall: 'W' },
      ];
      for (const s of signs) {
        const mat = new T.MeshBasicMaterial({ map: RA.makeSignTexture(s.title, s.sub, s.color), transparent: true, depthWrite: false, toneMapped: false, fog: false });
        const m = new T.Mesh(new T.PlaneGeometry(14, 3.5), mat);
        if (s.wall === 'N') { m.position.set(0, 9.9, -WALL + 0.08); }
        else if (s.wall === 'S') { m.position.set(0, 9.9, WALL - 0.08); m.rotation.y = Math.PI; }
        else if (s.wall === 'E') { m.position.set(WALL - 0.08, 9.9, 0); m.rotation.y = -Math.PI / 2; }
        else { m.position.set(-WALL + 0.08, 9.9, 0); m.rotation.y = Math.PI / 2; }
        this.root.add(m);
        this.anim.signs.push({ sign: m, phase: Math.random() * 10 });
      }
      // wall pilasters and lamps
      const pil = [-18.6, -9.3, 9.3, 18.6];
      const lampPos = [-18.6, -9.3, 9.3, 18.6];
      for (const wall of ['N', 'S', 'E', 'W']) {
        for (let i = 0; i < pil.length; i++) {
          const p = pil[i];
          const isN = wall === 'N', isS = wall === 'S', isE = wall === 'E';
          const zOff = isN ? -WALL + 0.17 : isS ? WALL - 0.17 : 0;
          const xOff = isE ? WALL - 0.17 : wall === 'W' ? -WALL + 0.17 : 0;
          if (isN || isS) {
            this._box(1.05, 14, 0.34, M.metalDark, p, 7, zOff, false, true);
            this._box(0.09, 7.4, 0.05, i % 2 ? this.basic.dimCyan : this.basic.dimOrange, p, 8.2, zOff + (isN ? 0.19 : -0.19));
          } else {
            this._box(0.34, 14, 1.05, M.metalDark, xOff, 7, p, false, true);
            this._box(0.05, 7.4, 0.09, i % 2 ? this.basic.dimCyan : this.basic.dimOrange, xOff + (isE ? -0.19 : 0.19), 8.2, p);
          }
        }
        for (let i = 0; i < lampPos.length; i++) {
          const p = lampPos[i];
          const cold = i % 2 === 0;
          const col = cold ? 0x36e2ff : 0xff7a2a;
          const isN = wall === 'N', isS = wall === 'S', isE = wall === 'E';
          let lx, lz, sx = 2.5, sz = 0.16;
          if (isN) { lx = p; lz = -WALL + 0.2; }
          else if (isS) { lx = p; lz = WALL - 0.2; }
          else { lx = isE ? WALL - 0.2 : -WALL + 0.2; lz = p; sx = 0.16; sz = 2.5; }
          this._box(sx, 0.42, sz, M.black, lx, 6.25, lz);
          const alongX = isN || isS;
          const barMat = cold ? this.basic.cyan : this.basic.orange;
          const fx = lx + (isE ? -0.09 : wall === 'W' ? 0.09 : 0);
          const fz = lz + (isN ? 0.09 : isS ? -0.09 : 0);
          if (alongX) this._box(2.05, 0.09, 0.09, barMat, fx, 6.25, fz);
          else this._box(0.09, 0.09, 2.05, barMat, fx, 6.25, fz);
          const gx = isE ? lx - 0.14 : wall === 'W' ? lx + 0.14 : lx;
          const gz = isN ? lz + 0.14 : isS ? lz - 0.14 : lz;
          const halo = RA.glowSprite(col, 3.1, 0.32);
          halo.position.set(gx, 6.25, gz);
          halo.material.fog = false;
          this.root.add(halo);
          this.anim.signs.push({ sprite: halo, base: 0.32, phase: p + (cold ? 1 : 3) });
        }
      }

      // holographic beacon ring above the central platform
      const ringSpecs = [
        { r: 2.7, tube: 0.06, mat: this.basic.cyan, y: 9.1, tilt: 0.0, speed: 0.35, arc: 1.6 },
        { r: 3.6, tube: 0.075, mat: this.basic.orange, y: 10.0, tilt: 0.16, speed: -0.26, arc: 1.35 },
        { r: 4.6, tube: 0.04, mat: this.basic.cyan, y: 11.2, tilt: -0.12, speed: 0.2, arc: 1.5 },
      ];
      for (const r of ringSpecs) {
        const mesh = new T.Mesh(new T.TorusGeometry(r.r, r.tube, 8, 64, Math.PI * 2 * r.arc), r.mat);
        mesh.position.set(0, r.y, 0);
        mesh.rotation.x = Math.PI / 2 + r.tilt;
        mesh.rotation.z = Math.random() * 3;
        this.root.add(mesh);
        this.anim.rings.push({ mesh, speed: r.speed, axis: 'z' });
        const halo = RA.glowSprite(r.mat === this.basic.cyan ? 0x35dcff : 0xff7a2a, r.r * 1.9, 0.2);
        halo.position.set(0, r.y, 0);
        halo.material.fog = false;
        this.root.add(halo);
        this.anim.signs.push({ sprite: halo, base: 0.2, phase: r.y });
      }
      const pillarMat = new T.MeshBasicMaterial({ color: 0x3ad8ff, transparent: true, opacity: 0.11, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
      const pillar = new T.Mesh(new T.CylinderGeometry(0.07, 0.65, 12, 18, 1, true), pillarMat);
      pillar.position.set(0, 8.0, 0);
      this.root.add(pillar);
      const core = RA.glowSprite(0x8beaff, 7.5, 0.55);
      core.position.set(0, 9.4, 0);
      core.material.fog = false;
      this.root.add(core);
      this.anim.signs.push({ sprite: core, base: 0.5, phase: 0.5 });
      const core2 = RA.glowSprite(0xffa24a, 3.0, 0.50);
      core2.position.set(0, 9.4, 0);
      core2.material.fog = false;
      this.root.add(core2);
      this.anim.signs.push({ sprite: core2, base: 0.45, phase: 2.2 });
    }

    buildJumpPads() {
      const M = this.mats;
      const defs = [
        { id: 'north', x: 0, z: -16, tx: 0, ty: WALKWAY_Y, tz: -25.6, color: 0xff7a2a, mat: this.basic.orange },
        { id: 'south', x: 0, z: 16, tx: 0, ty: WALKWAY_Y, tz: 25.6, color: 0x35dcff, mat: this.basic.cyan },
        { id: 'east', x: 16, z: 0, tx: 25.6, ty: WALKWAY_Y, tz: 0, color: 0xff7a2a, mat: this.basic.orange },
        { id: 'west', x: -16, z: 0, tx: -25.6, ty: WALKWAY_Y, tz: 0, color: 0x35dcff, mat: this.basic.cyan },
      ];
      const padMat = new T.MeshBasicMaterial({ map: this.tex.pad, transparent: true, toneMapped: false, depthWrite: false, fog: false });
      const landMat = new T.MeshBasicMaterial({ map: this.tex.pad, transparent: true, opacity: 0.6, color: 0xcfeaff, depthWrite: false, toneMapped: false, fog: false });
      const T_FLIGHT = 0.95;
      for (const d of defs) {
        const g = new T.Group();
        g.position.set(d.x, 0, d.z);
        const base = new T.Mesh(new T.CylinderGeometry(1.34, 1.46, 0.1, 28), M.metalDark);
        base.position.y = 0.05; base.receiveShadow = true; g.add(base);
        const top = new T.Mesh(new T.PlaneGeometry(2.56, 2.56), padMat);
        top.rotation.x = -Math.PI / 2; top.position.y = 0.108; g.add(top);
        const ring = new T.Mesh(new T.TorusGeometry(1.27, 0.055, 8, 36), d.mat);
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; g.add(ring);
        const inner = new T.Mesh(new T.TorusGeometry(0.58, 0.035, 6, 24), d.mat === this.basic.orange ? this.basic.cyan : this.basic.orange);
        inner.rotation.x = Math.PI / 2; inner.position.y = 0.16; g.add(inner);
        const beamMat = new T.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.055, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
        const beam = new T.Mesh(new T.CylinderGeometry(0.55, 1.12, 2.3, 24, 1, true), beamMat);
        beam.position.y = 1.25; g.add(beam);
        const halo = RA.glowSprite(d.color, 3.0, 0.34);
        halo.position.y = 0.4; halo.material.fog = false; g.add(halo);
        // landing target marker on the walkway above
        const land = new T.Mesh(new T.PlaneGeometry(3.0, 3.0), landMat);
        land.rotation.x = -Math.PI / 2;
        land.position.set(d.tx, d.ty + 0.018, d.tz);
        this.root.add(land);
        this.root.add(g);
        const vx = (d.tx - d.x) / T_FLIGHT;
        const vz = (d.tz - d.z) / T_FLIGHT;
        const vy = (d.ty + 0.5 * RA.PHYS.gravity * T_FLIGHT * T_FLIGHT) / T_FLIGHT;
        this.pads.push({ id: d.id, x: d.x, z: d.z, tx: d.tx, ty: d.ty, tz: d.tz, vx, vy, vz, color: d.color, group: g, ring, inner, halo, beam, flash: 0, phase: Math.random() * 6 });
      }
    }

    _addItem(type, x, y, z) {
      const def = RA.ITEMS[type];
      if (!this._pedGeo) {
        this._pedGeo = new T.CylinderGeometry(0.5, 0.58, 0.1, 12);
        this._pedRingGeo = new T.TorusGeometry(0.52, 0.028, 6, 24);
      }
      const glowCol = RA.itemGlowColor(type);
      const ped = new T.Mesh(this._pedGeo, this.mats.metalDark);
      ped.position.set(x, y + 0.05, z);
      ped.receiveShadow = true;
      this.root.add(ped);
      const ringMat = new T.MeshBasicMaterial({ color: glowCol, toneMapped: false, fog: false });
      const pedRing = new T.Mesh(this._pedRingGeo, ringMat);
      pedRing.rotation.x = Math.PI / 2;
      pedRing.position.set(x, y + 0.115, z);
      this.root.add(pedRing);

      const group = RA.buildItemMesh(type);
      const baseScale = def.kind === 'weapon' ? 0.92 : type === 'health_mega' ? 1.05 : def.kind === 'ammo' ? 0.92 : 1.02;
      const baseY = y + (type === 'health_mega' ? 1.28 : 0.98);
      group.scale.setScalar(baseScale);
      group.position.set(x, baseY, z);
      group.rotation.y = Math.random() * 6.28;
      const haloSize = def.kind === 'weapon' ? 2.3 : type === 'health_mega' ? 3.1 : type === 'armor_heavy' ? 2.2 : def.kind === 'armor' ? 1.8 : def.kind === 'ammo' ? 1.25 : 1.5;
      const halo = RA.glowSprite(glowCol, haloSize, 0.42);
      halo.position.set(0, 0.02, 0);
      halo.material.fog = false;
      group.add(halo);
      this.root.add(group);
      const radius = def.kind === 'weapon' ? 1.35 : type === 'health_mega' ? 1.65 : 1.45;
      const item = { type, def, pos: new T.Vector3(x, y, z), group, ped, pedRing, halo, active: true, enabled: true, timer: 0, phase: Math.random() * 6.28, baseY, baseScale, radius, pop: 0, haloOpacity: 0.42 };
      halo.material.opacity = 0.42;
      halo.userData.baseOpacity = 0.42;
      group.userData.item = item;
      this.items.push(item);
      return item;
    }

    buildItems() {
      // weapons
      this._addItem('weapon_shotgun', -10.8, 0, 6.6);
      this._addItem('weapon_shotgun', 10.8, 0, -6.6);
      this._addItem('weapon_rocket', 0, WALKWAY_Y, -25.6);
      this._addItem('weapon_rail', 0, WALKWAY_Y, 25.6);
      this._addItem('weapon_plasma', 25.6, WALKWAY_Y, 0);
      this._addItem('weapon_lightning', -25.6, WALKWAY_Y, 0);
      // health & armor
      this._addItem('health_mega', 0, PLATFORM_Y, 0);
      this._addItem('health_small', 25.2, 0, 7.2);
      this._addItem('health_small', -25.2, 0, -7.2);
      this._addItem('health_small', 7.2, 0, 25.2);
      this._addItem('health_small', -7.2, 0, -25.2);
      this._addItem('armor_shard', -25.2, 0, -25.2);
      this._addItem('armor_shard', 25.2, 0, 25.2);
      this._addItem('armor_heavy', 25.2, 0, -25.2);
      this._addItem('armor_heavy', -25.2, 0, 25.2);
      // ammo: ground and walkway caches
      this._addItem('ammo_shells', -10.8, 0, 3.6);
      this._addItem('ammo_shells', 10.8, 0, -3.6);
      this._addItem('ammo_shells', 21.6, WALKWAY_Y, -25.6);
      this._addItem('ammo_shells', -21.6, WALKWAY_Y, 25.6);
      this._addItem('ammo_rockets', 7.2, 0, -21.6);
      this._addItem('ammo_rockets', -7.2, 0, 21.6);
      this._addItem('ammo_rockets', -25.6, WALKWAY_Y, -21.6);
      this._addItem('ammo_rockets', 25.6, WALKWAY_Y, 21.6);
      this._addItem('ammo_slugs', 25.6, WALKWAY_Y, 25.2);
      this._addItem('ammo_slugs', -25.6, WALKWAY_Y, -25.2);
      this._addItem('ammo_slugs', -3.6, WALKWAY_Y, 25.6);
      this._addItem('ammo_slugs', 3.6, WALKWAY_Y, -25.6);
      this._addItem('ammo_cells', -25.6, WALKWAY_Y, 25.2);
      this._addItem('ammo_cells', 25.6, WALKWAY_Y, -25.2);
      this._addItem('ammo_cells', -3.6, WALKWAY_Y, -25.6);
      this._addItem('ammo_cells', 3.6, WALKWAY_Y, 25.6);
      this._addItem('ammo_cells', 25.6, WALKWAY_Y, 7.2);
      this._addItem('ammo_cells', -25.6, WALKWAY_Y, -7.2);
    }

    // Pick the spawn yaw that looks into open space. Facing the arena centre blindly used to
    // leave several Rift spawns staring into a pillar two metres away.
    pickSpawnYaw(x, y, z) {
      const eye = new T.Vector3(x, y + 1.64, z);
      const centerYaw = Math.atan2(x, z);
      const steps = 24;
      let bestYaw = centerYaw, bestScore = -Infinity;
      for (let i = 0; i < steps; i++) {
        const yaw = centerYaw + (i / steps) * Math.PI * 2;
        const dir = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const hit = this.raycastWorld(eye, dir, 26);
        const dist = hit ? hit.t : 26;
        const off = Math.abs(U.angleDelta(centerYaw, yaw));
        // Prefer long sight lines, but stay as close to "towards the middle" as possible.
        const score = Math.min(dist, 14) + (dist >= 14 ? 2 : 0) - off * 1.6;
        if (score > bestScore) { bestScore = score; bestYaw = yaw; }
      }
      return bestYaw;
    }

    buildSpawnPoints() {
      const raw = [
        [-8.9, 0, -3.3], [8.9, 0, -3.3], [8.9, 0, 3.3], [-8.9, 0, 3.3],
        [-19.2, 0, -3.2], [19.2, 0, -3.2], [19.2, 0, 3.2], [-19.2, 0, 3.2],
        [-3.3, 0, -19.2], [3.3, 0, -19.2], [3.3, 0, 19.2], [-3.3, 0, 19.2],
        [21.6, 0, -21.6], [-21.6, 0, -21.6], [-21.6, 0, 21.6], [21.6, 0, 21.6],
        [4.9, PLATFORM_Y, 0], [-4.9, PLATFORM_Y, 0], [0, PLATFORM_Y, 4.9], [0, PLATFORM_Y, -4.9],
        [25.6, WALKWAY_Y, 18.0], [-25.6, WALKWAY_Y, -18.0], [-18.0, WALKWAY_Y, 25.6], [18.0, WALKWAY_Y, -25.6],
      ];
      for (const [x, y, z] of raw) {
        if (this.collidesAt(x, y + 0.03, z, 0.47, 1.7)) continue;
        this.spawnPoints.push({ x, y: y + 0.002, z, yaw: this.pickSpawnYaw(x, y + 0.002, z), node: -1 });
      }
    }

    takeItem(item) {
      item.active = false;
      item.timer = item.def.respawn;
      item.group.visible = false;
      item.pedRing.material.color.setHex(0x2a3345);
    }

    reviveItem(item) {
      if (item.enabled === false) {
        item.active = false; item.timer = 0;
        item.group.visible = false; item.pedRing.visible = false;
        if (item.ped) item.ped.visible = false;
        return;
      }
      item.active = true;
      item.timer = 0;
      item.group.visible = true;
      item.pedRing.visible = true;
      if (item.ped) item.ped.visible = true;
      item.pop = 1;
      item.pedRing.material.color.setHex(RA.itemGlowColor(item.type));
    }

    resetItems() {
      for (const it of this.items) this.reviveItem(it);
    }

    // Weapon layouts control which weapons (and their ammo) appear on the map. Health and
    // armor stay; pickups for weapons outside the layout are hidden and never respawn.
    applyLayout(layout) {
      const weapons = layout && layout.weapons;
      for (const it of this.items) {
        let ok = true;
        if (weapons) {
          const inf = layout.infinite || [];
          if (it.def.kind === 'weapon') {
            ok = weapons.indexOf(it.def.weapon) >= 0;
            // Arcade layouts have infinite ammo – weapon and ammo pickups for those guns
            // would be unpickable clutter, so leave them out of the arena.
            if (ok && inf.indexOf(RA.WEAPONS[it.def.weapon].ammo || '') >= 0) ok = false;
          }
          else if (it.def.kind === 'ammo') {
            ok = inf.indexOf(it.def.ammo) < 0 && weapons.some((w) => RA.WEAPONS[w] && RA.WEAPONS[w].ammo === it.def.ammo);
          }
        }
        it.enabled = ok;
        if (!ok) {
          it.active = false; it.timer = 0;
          it.group.visible = false; it.pedRing.visible = false;
          if (it.ped) it.ped.visible = false;
        } else if (it.ped) {
          it.ped.visible = true;
        }
      }
      this.resetItems();
    }

    update(dt, time) {
      this.time += dt;
      const tt = this.time;
      if (this.mapId === 'jungle' && RA.JungleMap) RA.JungleMap.update(this, dt, tt);
      if (this.mapId === 'cathedral' && RA.CathedralMap) RA.CathedralMap.update(this, dt, tt);
      if (this.sky && this.sky.material && this.sky.material.uniforms && this.sky.material.uniforms.uTime) {
        this.sky.material.uniforms.uTime.value = tt;
      }
      if (this.planet) this.planet.rotation.y += dt * 0.0045;
      if (this.dust) {
        this.dust.rotation.y += dt * (this.mapId === 'jungle' ? -0.005 : 0.004);
        if (this.mapId === 'jungle') this.dust.position.y = Math.sin(tt * 0.35) * 0.25;
      }
      for (const r of this.anim.rings) r.mesh.rotation[r.axis] += r.speed * dt;
      for (const s of this.anim.sway || []) {
        s.obj.rotation[s.axis || 'z'] = s.base + Math.sin(tt * s.speed + s.phase) * s.amp;
      }
      for (const s of this.anim.signs) {
        if (s.sprite) {
          const sp = s.speed || 1.8;
          const amp = s.amp === undefined ? 0.18 : s.amp;
          s.sprite.material.opacity = s.base * ((1 - amp) + amp * Math.sin(tt * sp + s.phase));
        } else if (s.sign) {
          const flick = Math.sin(tt * 0.9 + s.phase) > 0.985 ? 0.72 : 1;
          s.sign.material.opacity = flick;
        }
      }
      for (const p of this.pads) {
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 2.2);
        p.ring.rotation.z += dt * (1.0 + p.flash * 5);
        p.inner.rotation.z -= dt * (1.7 + p.flash * 7);
        p.halo.material.opacity = 0.27 + 0.09 * Math.sin(tt * 2.6 + p.phase) + p.flash * 0.45;
        const hs = 3.0 + p.flash * 0.9 + 0.15 * Math.sin(tt * 3.1 + p.phase);
        p.halo.scale.set(hs, hs, 1);
        p.beam.material.opacity = 0.05 + 0.022 * Math.sin(tt * 2.2 + p.phase) + p.flash * 0.24;
        p.beam.scale.set(1 + p.flash * 0.35, 1 + p.flash * 0.12, 1 + p.flash * 0.35);
      }
      for (const it of this.items) {
        if (it.enabled === false) continue;
        if (!it.active) {
          it.timer -= dt;
          if (it.timer <= 0) this.reviveItem(it);
          continue;
        }
        it.phase += dt;
        it.pop = Math.max(0, it.pop - dt * 2.6);
        it.group.position.y = it.baseY + Math.sin(tt * 2.0 + it.phase) * 0.095;
        const spin = it.def.kind === 'weapon' ? 1.1 : it.type === 'health_mega' ? 0.9 : 0.72;
        it.group.rotation.y += dt * spin;
        const popScale = it.pop > 0 ? 1 + Math.sin(it.pop * Math.PI) * 0.28 : 1;
        it.group.scale.setScalar(it.baseScale * popScale);
        it.halo.material.opacity = it.haloOpacity * (0.78 + 0.22 * Math.sin(tt * 3.0 + it.phase)) + (it.pop > 0 ? it.pop * 0.3 : 0);
        const ps = 1 + (it.pop > 0 ? it.pop * 0.35 : 0);
        it.pedRing.scale.setScalar(ps);
        it.pedRing.rotation.z += dt * 0.4;
      }
    }
  }

  // __APPEND_NAV__
  RA.Arena = Arena;
})();
