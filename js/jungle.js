/* RIFT ARENA – Djungeltempel: procedural jungle ruins, temple, vegetation, pads, items and navigation */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const WALL = RA.ARENA_HALF;      // 28 m inner wall face
  const WY = RA.WALKWAY_Y;         // 4.4 m terraces and temple bridges
  const TY = RA.JUNGLE_TEMPLE_Y;   // 2.7 m temple summit
  const WALL_H = 12;

  // ------------------------------------------------------------------ layout
  // All gameplay geometry lives here so rendering, collision and navigation agree.
  const L = {
    // Temple ziggurat tiers: half-width and top height (rise 0.54 per tier, climbable by step-up).
    tiers: [
      { hw: 9.6, y: 0.54 }, { hw: 8.0, y: 1.08 }, { hw: 6.4, y: 1.62 }, { hw: 4.8, y: 2.16 }, { hw: 3.4, y: 2.7 },
    ],
    north: { x1: -26, x2: 26, z1: -28, z2: -22 },
    south: { x1: -26, x2: 26, z1: 22, z2: 28 },
    eastWing: { x1: 20, x2: 26, z1: -22, z2: 6, stairAt: 6, stairDir: 1 },   // stairs descend toward +z
    westWing: { x1: -26, x2: -20, z1: -6, z2: 22, stairAt: -6, stairDir: -1 }, // stairs descend toward -z
    stairs: { steps: 7, rise: 0.55, run: 0.95, innerX: 21.3, outerX: 24.7 },
    pads: [
      { id: 'north', x: 0, z: -13, tx: 0, ty: WY, tz: -24.4, color: 0xffb03a, alt: 0x3fe6c8 },
      { id: 'south', x: 0, z: 13, tx: 0, ty: WY, tz: 24.4, color: 0x3fe6c8, alt: 0xffb03a },
      { id: 'east', x: 12, z: -12.2, tx: 23.0, ty: WY, tz: -12.2, color: 0xffb03a, alt: 0x3fe6c8 },
      { id: 'west', x: -12, z: 8.2, tx: -23.0, ty: WY, tz: 8.2, color: 0x3fe6c8, alt: 0xffb03a },
    ],
    // Decorative + collidable pillars [x, z, size, height]
    columns: {
      northFront: [[-21.5, -23.3], [-12.5, -23.3], [12.5, -23.3]],
      northBack: [[-17.5, -27.3], [-6.5, -27.3], [6.5, -27.3], [17.5, -27.3]],
      southFront: [[-12.5, 23.3], [12.5, 23.3], [21.5, 23.3]],
      southBack: [[-17.5, 27.3], [-6.5, 27.3], [6.5, 27.3], [17.5, 27.3]],
      southGate: [[-4.2, 26.6], [4.2, 26.6]],
      eastOuter: [[25.45, -18.0], [25.45, -10.0], [25.45, -2.0]],
      westOuter: [[-25.45, 2.0], [-25.45, 10.0], [-25.45, 18.0]],
    },
    totems: [[16.8, -17.2], [-16.8, -17.2], [16.8, 17.2], [-16.8, 17.2]],
    giantTrees: [[21.2, 18.6], [-21.2, -18.6]],
    // Low broken walls on the ground [cx, cz, sx, sy, sz]
    walls: [
      [-14.6, 0, 1.0, 2.0, 4.6], [14.6, 0, 1.0, 2.0, 4.6],
      [-6.8, -18.4, 3.0, 1.9, 0.9], [6.8, -18.4, 3.0, 1.9, 0.9],
      [-6.8, 18.4, 3.0, 1.9, 0.9], [6.8, 18.4, 3.0, 1.9, 0.9],
    ],
    // Mossy stone blocks [cx, cz, sx, sy, sz]
    blocks: [
      [18.6, 13.9, 1.8, 1.7, 1.6], [-18.6, -13.9, 1.8, 1.7, 1.6],
      [12.4, -4.2, 2.2, 1.6, 1.8], [-12.4, 4.2, 2.2, 1.6, 1.8],
      [-12.0, -16.0, 2.2, 1.6, 2.2], [12.0, 16.0, 2.2, 1.6, 2.2],
    ],
  };

  // ------------------------------------------------------------------ helpers
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
  const rr = (rnd, a, b) => a + rnd() * (b - a);

  function canvasTex(w, h, draw, rx, ry) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = Math.min(8, RA.texAniso || 4);
    if (rx !== undefined) tex.repeat.set(rx, ry === undefined ? rx : ry);
    return tex;
  }

  // ------------------------------------------------------------------ procedural textures
  function wrappedBlob(g, w, h, x, y, r, rgb, alpha) {
    for (let ox = -w; ox <= w; ox += w) {
      for (let oy = -h; oy <= h; oy += h) {
        const px = x + ox, py = y + oy;
        if (px + r < 0 || px - r > w || py + r < 0 || py - r > h) continue;
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function drawGround(g, w, h) {
    const rnd = seeded(101);
    g.fillStyle = '#2f3a1d';
    g.fillRect(0, 0, w, h);
    const cols = ['61,79,36', '72,94,40', '53,69,31', '84,103,44', '42,54,26', '75,61,37', '87,73,43', '35,48,24'];
    for (let i = 0; i < 70; i++) {
      wrappedBlob(g, w, h, rnd() * w, rnd() * h, 30 + rnd() * 85, pick(rnd, cols), (0.3 + rnd() * 0.35).toFixed(2));
    }
    // grass blades and leaf litter
    for (let i = 0; i < 620; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.strokeStyle = pick(rnd, ['#6d7f3a', '#7f9144', '#5b6e30', '#8a7a3e', '#4e6229', '#75603a', '#93a24e']);
      g.globalAlpha = 0.3 + rnd() * 0.45;
      g.lineWidth = 1 + rnd() * 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 9, y + (rnd() - 0.5) * 9); g.stroke();
    }
    // pebbles
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.22 + rnd() * 0.3;
      g.fillStyle = pick(rnd, ['#8a8a74', '#6e705c', '#9a967c']);
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.5 + rnd() * 4, 1 + rnd() * 2.5, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  function makeBlockDrawer(pal, mortar, moss, seed, rows, bwRatio) {
    return function (g, w, h) {
      const rnd = seeded(seed);
      const R = rows || 4;
      const bh = h / R;
      const bw = w / (bwRatio || 4);
      g.fillStyle = mortar; g.fillRect(0, 0, w, h);
      for (let r = 0; r < R; r++) {
        const off = (r % 2) * bw * 0.5;
        for (let c = -1; c <= Math.ceil(w / bw); c++) {
          const bx = c * bw + off, by = r * bh;
          g.fillStyle = pick(rnd, pal);
          g.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
          g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(bx + 3, by + 3, bw - 6, 4); g.fillRect(bx + 3, by + 3, 4, bh - 6);
          g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(bx + 3, by + bh - 7, bw - 6, 4); g.fillRect(bx + bw - 7, by + 3, 4, bh - 6);
          for (let k = 0; k < 12; k++) {
            g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.07)';
            g.fillRect(bx + 6 + rnd() * (bw - 12), by + 6 + rnd() * (bh - 12), 1 + rnd() * 3, 1 + rnd() * 3);
          }
          if (rnd() < 0.38) {
            g.strokeStyle = 'rgba(22,26,18,0.45)'; g.lineWidth = 1.3;
            let px = bx + 10 + rnd() * Math.max(4, bw - 20), py = by + 8;
            g.beginPath(); g.moveTo(px, py);
            for (let s = 0; s < 4; s++) { px += (rnd() - 0.5) * 22; py += (bh - 16) / 4; g.lineTo(px, py); }
            g.stroke();
          }
        }
      }
      const mossCols = ['72,108,48', '88,124,52', '54,86,40', '106,132,58', '62,96,44'];
      const blobs = Math.round(46 * moss);
      for (let i = 0; i < blobs; i++) {
        wrappedBlob(g, w, h, rnd() * w, rnd() * h, 10 + rnd() * 38, pick(rnd, mossCols), (0.28 + rnd() * 0.32).toFixed(2));
      }
      for (let i = 0; i < Math.round(22 * moss); i++) {
        const x = rnd() * w, y = rnd() * h * 0.6, len = 40 + rnd() * 120;
        const gr = g.createLinearGradient(0, y, 0, y + len);
        gr.addColorStop(0, 'rgba(70,105,46,0.4)'); gr.addColorStop(1, 'rgba(70,105,46,0)');
        g.fillStyle = gr; g.fillRect(x, y, 3 + rnd() * 6, len);
      }
    };
  }

  function drawBark(g, w, h) {
    const rnd = seeded(303);
    g.fillStyle = '#4a3a28'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, bw = 3 + rnd() * 10;
      g.fillStyle = pick(rnd, ['#3c2e1f', '#5a482f', '#42331f', '#665238', '#33271a']);
      g.globalAlpha = 0.5;
      let px = x;
      for (let y = 0; y < h; y += 32) { px += (rnd() - 0.5) * 10; g.fillRect(px, y, bw, 36); }
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 44; i++) {
      g.strokeStyle = 'rgba(20,14,8,0.5)'; g.lineWidth = 1 + rnd() * 1.5;
      const x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y + 16 + rnd() * 40); g.stroke();
    }
    for (let i = 0; i < 16; i++) wrappedBlob(g, w, h, rnd() * w, rnd() * h, 12 + rnd() * 26, '74,112,48', '0.45');
  }

  function drawVine(g, w, h) {
    const rnd = seeded(404);
    g.clearRect(0, 0, w, h);
    const stem = (x0, amp, phase, len, col, lw) => {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
      g.beginPath();
      for (let y = 0; y <= len; y += 8) {
        const x = x0 + Math.sin(y * 0.018 + phase) * amp * (0.35 + (y / len) * 0.8);
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    };
    stem(w * 0.5, 22, 0.4, h * 0.96, '#3b6e32', 7);
    stem(w * 0.42, 14, 2.1, h * 0.62, '#4c8a3c', 4);
    stem(w * 0.6, 16, 4.2, h * 0.7, '#345f2c', 4);
    for (let i = 0; i < 34; i++) {
      const y = 22 + (i / 34) * (h - 58) + (rnd() - 0.5) * 14;
      const t = y / h;
      const side = i % 2 === 0 ? -1 : 1;
      const x = w * 0.5 + Math.sin(y * 0.018 + 0.4) * 22 * (0.35 + t) + side * (10 + rnd() * 16);
      const rx = 9 + rnd() * 9, ry = 4 + rnd() * 4;
      g.save(); g.translate(x, y); g.rotate(side * (0.5 + rnd() * 0.7));
      g.fillStyle = pick(rnd, ['#4f9a3f', '#66b34a', '#3e8234', '#74c156', '#5aa544']);
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(24,52,20,0.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-rx, 0); g.lineTo(rx, 0); g.stroke();
      g.restore();
    }
    for (let i = 0; i < 5; i++) {
      const x = w * (0.3 + rnd() * 0.4), y = h * (0.2 + rnd() * 0.65);
      g.fillStyle = pick(rnd, ['#ffd36b', '#ff9ab0', '#fff2d0']);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        g.beginPath(); g.arc(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, 3.6, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
    }
  }

  function drawRuneBand(g, w, h) {
    const rnd = seeded(505);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#9dffe8'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = '#3ef0c8'; g.shadowBlur = 12;
    const cell = 64;
    for (let i = 0; i < Math.round(w / cell); i++) {
      const cx = i * cell + cell / 2, cy = h / 2;
      const glyph = Math.floor(rnd() * 6);
      g.lineWidth = 4.5;
      g.beginPath();
      if (glyph === 0) { g.moveTo(cx - 12, cy - 20); g.lineTo(cx, cy); g.lineTo(cx - 12, cy + 20); g.moveTo(cx, cy); g.lineTo(cx + 14, cy); g.lineTo(cx + 14, cy + 16); }
      else if (glyph === 1) { g.arc(cx, cy, 14, 0, Math.PI * 2); g.moveTo(cx, cy - 22); g.lineTo(cx, cy + 22); }
      else if (glyph === 2) { g.moveTo(cx - 14, cy + 18); g.lineTo(cx, cy - 20); g.lineTo(cx + 14, cy + 18); g.moveTo(cx - 8, cy + 4); g.lineTo(cx + 8, cy + 4); }
      else if (glyph === 3) { g.moveTo(cx - 14, cy - 16); g.lineTo(cx + 14, cy - 16); g.moveTo(cx + 8, cy - 16); g.lineTo(cx - 6, cy + 18); g.moveTo(cx - 12, cy + 10); g.lineTo(cx + 14, cy + 10); }
      else if (glyph === 4) { g.rect(cx - 12, cy - 14, 24, 28); g.moveTo(cx - 12, cy - 14); g.lineTo(cx + 12, cy + 14); }
      else { g.moveTo(cx - 16, cy); g.quadraticCurveTo(cx, cy - 24, cx + 16, cy); g.quadraticCurveTo(cx, cy + 24, cx - 16, cy); }
      g.stroke();
    }
    g.shadowBlur = 0;
  }

  function makeJungleTextures(arena) {
    const stonePal = ['#7e816c', '#757a69', '#888b74', '#6c7261', '#818672', '#90937c'];
    const ruinPal = ['#5e6555', '#565d4e', '#676d5b', '#4f5747', '#6d7360', '#5a6252'];
    const pavePal = ['#8c8c76', '#7f836e', '#97977f', '#787d69', '#8e917b', '#a0a088'];
    const jt = {
      ground: canvasTex(512, 512, drawGround),
      stone: canvasTex(512, 512, makeBlockDrawer(stonePal, '#2c3025', 0.8, 202, 4, 4)),
      ruin: canvasTex(512, 512, makeBlockDrawer(ruinPal, '#232a1f', 1.45, 204, 5, 3.2)),
      pave: canvasTex(512, 512, makeBlockDrawer(pavePal, '#2e3327', 1.05, 206, 4, 4)),
      bark: canvasTex(256, 512, drawBark),
      vine: canvasTex(256, 512, drawVine),
      rune: canvasTex(512, 96, drawRuneBand),
    };
    jt.vine.wrapS = T.ClampToEdgeWrapping;
    arena.jtex = jt;
    arena._jclones = [];
    arena._jmatCache = {};
  }

  function jTex(arena, name, rx, ry) {
    const base = arena.jtex[name];
    if (!base) return null;
    const t = base.clone();
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    arena._jclones.push(t);
    return t;
  }

  function jMat(arena, kind, rx, ry, color, opts) {
    const key = kind + '|' + rx.toFixed(2) + '|' + ry.toFixed(2) + '|' + (color || 0) + '|' + (opts ? JSON.stringify(opts) : '');
    if (arena._jmatCache[key]) return arena._jmatCache[key];
    const rough = (kind === 'ground' || kind === 'bark') ? 0.96 : 0.88;
    const m = new T.MeshStandardMaterial(Object.assign({
      map: jTex(arena, kind, rx, ry), roughness: rough, metalness: 0.02, color: color === undefined ? 0xffffff : color,
    }, opts || {}));
    arena._jmatCache[key] = m;
    return m;
  }

  // ------------------------------------------------------------------ materials
  function makeMaterials(arena) {
    arena.mats = {
      metalDark: jMat(arena, 'stone', 1, 1, 0x596052),
      black: new T.MeshStandardMaterial({ color: 0x10150f, roughness: 0.95, metalness: 0 }),
    };
    const basic = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
    arena.basic = {
      amber: basic(0xffb03a), teal: basic(0x3fe6c8),
      flameCore: basic(0xfff1b8), flameMid: basic(0xffb347), flameOuter: basic(0xff7a1e),
      rune: new T.MeshBasicMaterial({ map: arena.jtex.rune, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false, side: T.DoubleSide }),
      darkGreen: new T.MeshStandardMaterial({ color: 0x2a4a28, roughness: 0.9, metalness: 0 }),
      leafDark: new T.MeshStandardMaterial({ color: 0x24522c, roughness: 0.88, metalness: 0, flatShading: true }),
      leafMid: new T.MeshStandardMaterial({ color: 0x3a7a38, roughness: 0.86, metalness: 0, flatShading: true }),
      leafLight: new T.MeshStandardMaterial({ color: 0x5fa346, roughness: 0.84, metalness: 0, flatShading: true }),
      leafPalm: new T.MeshStandardMaterial({ color: 0x4f9a3e, roughness: 0.82, metalness: 0, side: T.DoubleSide, flatShading: true }),
      leafPalmLight: new T.MeshStandardMaterial({ color: 0x70b84f, roughness: 0.82, metalness: 0, side: T.DoubleSide, flatShading: true }),
      vine: new T.MeshStandardMaterial({ map: arena.jtex.vine, transparent: false, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.85, metalness: 0, color: 0xe6f0d8 }),
      firefly: new T.PointsMaterial({ color: 0xe4ffb0, size: 0.12, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }),
      glowBud: new T.MeshBasicMaterial({ color: 0x8fffe0, toneMapped: false }),
      water: new T.MeshStandardMaterial({ color: 0x1d3a36, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.85 }),
    };
  }

  // ------------------------------------------------------------------ sky, fog & lights
  function buildSky(arena) {
    arena.scene.fog = new T.FogExp2(0x8fae8d, 0.0125);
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
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(11.7, 4.1); a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 hor = vec3(0.94, 0.72, 0.44);
          vec3 mid = vec3(0.44, 0.62, 0.52);
          vec3 zen = vec3(0.10, 0.31, 0.44);
          vec3 col = mix(hor, mid, smoothstep(-0.02, 0.16, h));
          col = mix(col, zen, smoothstep(0.08, 0.62, h));
          vec3 sunDir = normalize(vec3(-0.55, 0.30, 0.45));
          float sd = max(dot(d, sunDir), 0.0);
          col += vec3(1.0, 0.68, 0.34) * pow(sd, 9.0) * 0.28;
          col += vec3(1.0, 0.90, 0.68) * pow(sd, 150.0) * 0.85;
          float cl = fbm(d.xz / max(0.16, abs(d.y) + 0.28) * 1.5 + vec2(uTime * 0.006, 0.0));
          cl = smoothstep(0.46, 0.78, cl) * smoothstep(0.03, 0.26, h);
          col = mix(col, vec3(0.96, 0.92, 0.82), cl * 0.48);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    arena.sky = new T.Mesh(new T.SphereGeometry(430, 32, 20), skyMat);
    arena.sky.renderOrder = -100;
    arena.sky.frustumCulled = false;
    arena.root.add(arena.sky);
  }

  function buildLights(arena) {
    const hemi = new T.HemisphereLight(0xd6ecd0, 0x27301c, 0.95);
    arena.root.add(hemi);
    const dir = new T.DirectionalLight(0xffe2b0, 2.45);
    dir.position.set(-24, 37, 20);
    dir.target.position.set(0, 0, 0);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -36; dir.shadow.camera.right = 36;
    dir.shadow.camera.top = 36; dir.shadow.camera.bottom = -36;
    dir.shadow.camera.near = 4; dir.shadow.camera.far = 120;
    dir.shadow.bias = -0.0005;
    dir.shadow.normalBias = 0.055;
    arena.root.add(dir);
    arena.root.add(dir.target);
    arena.sun = dir;
    arena.pointLights = [];
    arena.brazierLights = [];
    arena.root.add(new T.AmbientLight(0x6f8f78, 0.28));
  }

  // Register a brazier light that flickers in the per-frame jungle update.
  function addBrazierLight(arena, color, intensity, dist, x, y, z) {
    const l = new T.PointLight(color, intensity, dist, 1.9);
    l.position.set(x, y, z);
    arena.root.add(l);
    arena.pointLights.push(l);
    arena.brazierLights.push({ light: l, base: intensity, phase: Math.random() * 6.28 });
    return l;
  }

  // ------------------------------------------------------------------ decor helpers
  function addRuneBand(arena, w, h, x, y, z, rotY, opacity, rep) {
    const mat = new T.MeshBasicMaterial({
      map: jTex(arena, 'rune', rep || Math.max(1, Math.round(w / 4.4)), 1),
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false,
      side: T.DoubleSide, opacity: opacity === undefined ? 0.9 : opacity,
    });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY || 0;
    arena.static.add(m);
    arena.anim.signs.push({ sprite: null, sign: m, phase: Math.random() * 6.28 });
    return m;
  }

  function addVine(arena, x, topY, z, len, rotY, width) {
    // Vines all share one material. Keep only their transform recipe here and draw the whole
    // canopy as one InstancedMesh (buildVineInstances); the old one-group-per-vine approach cost
    // 190 draw calls in the jungle. `updateVines` replays the same gentle pendulum sway on the
    // instance matrices, so the look is preserved without one material/draw per plant.
    if (!arena.vineData) arena.vineData = [];
    const data = {
      x, topY, z, len, rotY: rotY || 0, width: width || 0.62,
      amp: 0.025 + len * 0.004, speed: 0.6 + len * 0.045, phase: Math.random() * 6.28,
    };
    arena.vineData.push(data);
    return data;
  }

  const _vinePos = new T.Vector3();
  const _vineQuat = new T.Quaternion();
  const _vineScale = new T.Vector3();
  const _vineMatrix = new T.Matrix4();
  const _vineEuler = new T.Euler(0, 0, 0, 'XYZ');

  function buildVineInstances(arena) {
    const list = arena.vineData || [];
    if (!list.length) return;
    const geo = new T.PlaneGeometry(1, 1);
    geo.translate(0, -0.5, 0); // pivot at the attachment point, like the old Groups
    const mesh = new T.InstancedMesh(geo, arena.basic.vine, list.length);
    mesh.name = 'vine_instances';
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    arena.vines = mesh;
    arena.root.add(mesh);
    updateVines(arena, 0);
  }

  function updateVines(arena, tt) {
    const list = arena.vineData, mesh = arena.vines;
    if (!mesh || !list) return;
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      _vineEuler.set(Math.sin(tt * d.speed + d.phase) * d.amp, d.rotY, 0, 'XYZ');
      _vineQuat.setFromEuler(_vineEuler);
      _vinePos.set(d.x, d.topY, d.z);
      _vineScale.set(d.width, d.len, 1);
      _vineMatrix.compose(_vinePos, _vineQuat, _vineScale);
      mesh.setMatrixAt(i, _vineMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // Animated flame made of layered cones plus a glow halo.
  function addFlame(arena, x, y, z, scale, color, halo) {
    const s = scale || 1;
    const g = new T.Group();
    g.position.set(x, y, z);
    const outer = new T.Mesh(new T.ConeGeometry(0.2 * s, 0.62 * s, 6), arena.basic.flameOuter);
    outer.position.y = 0.31 * s; g.add(outer);
    const mid = new T.Mesh(new T.ConeGeometry(0.14 * s, 0.46 * s, 6), arena.basic.flameMid);
    mid.position.y = 0.25 * s + 0.04 * s; g.add(mid);
    const core = new T.Mesh(new T.ConeGeometry(0.08 * s, 0.3 * s, 6), arena.basic.flameCore);
    core.position.y = 0.2 * s + 0.06 * s; g.add(core);
    const sp = RA.glowSprite(color || 0xffb050, (halo || 1.9) * s, 0.5);
    sp.position.y = 0.34 * s; sp.material.fog = false; g.add(sp);
    arena.static.add(g);
    arena.anim.signs.push({ sprite: sp, base: 0.5, phase: Math.random() * 6.28, speed: 7 + Math.random() * 4, amp: 0.22 });
    arena.anim.sway.push({ obj: g, axis: 'z', base: 0, amp: 0, speed: 0, phase: 0 });
    arena.flames.push({ obj: g, sp, baseY: y, phase: Math.random() * 6.28, s });
    return g;
  }

  // Brazier bowl on top of a pillar or plinth.
  function addBrazier(arena, x, y, z, size, color, withLight, lightIntensity, lightDist) {
    const s = size || 1;
    const bowl = new T.Mesh(new T.CylinderGeometry(0.36 * s, 0.2 * s, 0.26 * s, 10), jMat(arena, 'stone', 1, 0.5, 0x6a6f5e));
    bowl.position.set(x, y + 0.13 * s, z);
    bowl.castShadow = true;
    arena.static.add(bowl);
    addFlame(arena, x, y + 0.24 * s, z, 1.25 * s, color, 2.2 * s);
    if (withLight) addBrazierLight(arena, 0xffa64d, lightIntensity || 55, lightDist || 18, x, y + 1.0, z);
  }

  function addColumn(arena, baseX, baseY, baseZ, size, height, opts) {
    const o = opts || {};
    const plinthMat = jMat(arena, 'stone', 1, 0.5, 0xbcc3ad);
    const shaftMat = jMat(arena, 'stone', 0.45, Math.max(1, height / 1.7), o.tint || 0xd2d6c4);
    addBox(arena, size * 1.32, 0.32, size * 1.32, plinthMat, baseX, baseY + 0.16, baseZ, true, true);
    addBox(arena, size, height - 0.62, size, shaftMat, baseX, baseY + 0.32 + (height - 0.62) / 2, baseZ, true, true);
    addBox(arena, size * 1.28, 0.3, size * 1.28, plinthMat, baseX, baseY + height - 0.15, baseZ, true, true);
    if (o.collide !== false) arena._solidCenter(baseX, baseY + height / 2, baseZ, size * 1.08, height, size * 1.08);
    // moss collar on the plinth and optional hanging vines
    addBox(arena, size * 1.4, 0.07, size * 1.4, jMat(arena, 'stone', 1, 0.4, 0x6f8a55), baseX, baseY + 0.035, baseZ, false, true);
    if (o.vine) {
      const n = o.vine;
      for (let i = 0; i < n; i++) {
        const face = (o.vineFace === undefined ? i : o.vineFace + i) % 4;
        const off = (i % 2 === 0 ? -1 : 1) * size * (0.22 + (i % 3) * 0.12);
        const len = 0.9 + ((i * 0.37 + baseX * 0.11 + baseZ * 0.07) % 1.1 + 1.1) % 1.1 * 1.3;
        const top = baseY + height - 0.25;
        if (face === 0) addVine(arena, baseX + off, top, baseZ + size * 0.58, len, 0, 0.5);
        else if (face === 1) addVine(arena, baseX + off, top, baseZ - size * 0.58, len, Math.PI, 0.5);
        else if (face === 2) addVine(arena, baseX + size * 0.58, top, baseZ + off, len, -Math.PI / 2, 0.5);
        else addVine(arena, baseX - size * 0.58, top, baseZ + off, len, Math.PI / 2, 0.5);
      }
    }
  }

  // ------------------------------------------------------------------ ground, floor and perimeter walls
  function buildGroundAndWalls(arena) {
    const M = arena.mats;
    // Visual ground extends far beyond the walls so the jungle horizon has a floor.
    const floor = new T.Mesh(new T.PlaneGeometry(150, 150), jMat(arena, 'ground', 27, 27, 0xd6ddc2));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    arena.static.add(floor);
    arena._solid(-40, 40, -4, 0, -40, 40);

    // Perimeter ruins: four thick walls overgrown with jungle.
    const wallMatX = jMat(arena, 'ruin', 10, 2.6, 0xd9dfd0);
    const wallMatZ = jMat(arena, 'ruin', 10, 2.6, 0xd9dfd0);
    addBox(arena, 2, WALL_H, 60, wallMatX, -29, WALL_H / 2, 0, false, true);
    addBox(arena, 2, WALL_H, 60, wallMatX, 29, WALL_H / 2, 0, false, true);
    addBox(arena, 56, WALL_H, 2, wallMatZ, 0, WALL_H / 2, -29, false, true);
    addBox(arena, 56, WALL_H, 2, wallMatZ, 0, WALL_H / 2, 29, false, true);
    arena._solid(-31, -WALL, 0, 26, -31, 31);
    arena._solid(WALL, 31, 0, 26, -31, 31);
    arena._solid(-WALL, WALL, 0, 26, -31, -WALL);
    arena._solid(-WALL, WALL, 0, 26, WALL, 31);

    // Carved cornice band and stone pilasters along the inner faces.
    const trimMat = jMat(arena, 'stone', 6, 0.6, 0xb9c0aa);
    const pilMat = jMat(arena, 'stone', 0.5, 2.6, 0xc6ccb6);
    for (const s of [-1, 1]) {
      addBox(arena, 0.34, 0.42, 56, trimMat, s * (WALL - 0.15), 6.1, 0, false, true);
      addBox(arena, 56, 0.42, 0.34, trimMat, 0, 6.1, s * (WALL - 0.15), false, true);
      for (let v = -24; v <= 24; v += 8) {
        addBox(arena, 0.36, 11.4, 0.8, pilMat, s * (WALL - 0.16), 5.8, v, true, true);
        addBox(arena, 0.8, 11.4, 0.36, pilMat, v, 5.8, s * (WALL - 0.16), true, true);
      }
    }
    // Glowing rune friezes high on the walls, above the terraces.
    addRuneBand(arena, 50, 0.5, 0, 8.05, -WALL + 0.03, 0, 0.8, 12);
    addRuneBand(arena, 50, 0.5, 0, 8.05, WALL - 0.03, Math.PI, 0.8, 12);
    addRuneBand(arena, 50, 0.5, WALL - 0.03, 6.75, 0, -Math.PI / 2, 0.65, 12);
    addRuneBand(arena, 50, 0.5, -WALL + 0.03, 6.75, 0, Math.PI / 2, 0.65, 12);
  }

  // ------------------------------------------------------------------ central stepped temple
  function buildTemple(arena) {
    const tiers = L.tiers;
    const sideMats = [0xd6d9c8, 0xcdd2c0, 0xd9dccb, 0xc8cdba, 0xdfe1d0];
    for (let k = 0; k < tiers.length; k++) {
      const t = tiers[k];
      const w = t.hw * 2;
      const prevY = k === 0 ? 0 : tiers[k - 1].y;
      const mat = jMat(arena, 'stone', w / 4.2, Math.max(0.6, t.y / 1.4), sideMats[k]);
      addBox(arena, w, t.y, w, mat, 0, t.y / 2, 0, k < 2, true);
      // top paving on the exposed ring of each tier
      const topMat = jMat(arena, 'pave', w / 3.4, w / 3.4, 0xd9dcc8);
      const cap = new T.Mesh(new T.PlaneGeometry(w - 0.04, w - 0.04), topMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = t.y + 0.006;
      cap.receiveShadow = true;
      arena.static.add(cap);
      arena._solid(-t.hw, t.hw, 0, t.y, -t.hw, t.hw);

      // Glowing rune band on the visible riser of every tier.
      const bandY = prevY + (t.y - prevY) * 0.52;
      const bh = Math.min(0.34, (t.y - prevY) * 0.62);
      addRuneBand(arena, w - 0.9, bh, 0, bandY, t.hw + 0.02, 0, 0.88, Math.max(2, Math.round(w / 4.2)));
      addRuneBand(arena, w - 0.9, bh, 0, bandY, -t.hw - 0.02, Math.PI, 0.88, Math.max(2, Math.round(w / 4.2)));
      addRuneBand(arena, w - 0.9, bh, t.hw + 0.02, bandY, 0, Math.PI / 2, 0.88, Math.max(2, Math.round(w / 4.2)));
      addRuneBand(arena, w - 0.9, bh, -t.hw - 0.02, bandY, -Math.PI / 2, 0.88, Math.max(2, Math.round(w / 4.2)));

      // Overgrown corners: hanging vines and mossy buttress blocks on each tier.
      for (let c = 0; c < 4; c++) {
        const sx = c < 2 ? -1 : 1, sz = c % 2 === 0 ? -1 : 1;
        const vx = sx * (t.hw - 0.55), vz = sz * (t.hw + 0.03);
        const vlen = 0.55 + ((k * 5 + c * 3) % 5) * 0.22;
        addVine(arena, vx, t.y + 0.015, vz, vlen, 0, 0.55);
        addVine(arena, sx * (t.hw + 0.03), t.y + 0.015, sz * (t.hw - 0.5), vlen * 0.9, sx * Math.PI / 2, 0.55);
      }
      // subtle protruding corner stones (visual only)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(arena, 0.5, 0.3, 0.5, jMat(arena, 'stone', 0.6, 0.4, 0xb7bea8), sx * (t.hw - 0.06), t.y + 0.12, sz * (t.hw - 0.06), false, true);
      }
    }

    // Summit dais with rotating rune rings around the mega-health pedestal.
    const dais = new T.Mesh(new T.CylinderGeometry(1.34, 1.46, 0.1, 28), jMat(arena, 'stone', 2, 0.5, 0x7e8572));
    dais.position.set(0, TY + 0.05, 0);
    dais.receiveShadow = true;
    arena.static.add(dais);
    const ring1 = new T.Mesh(new T.TorusGeometry(1.58, 0.045, 8, 48), arena.basic.teal);
    ring1.rotation.x = Math.PI / 2; ring1.position.set(0, TY + 0.1, 0);
    arena.static.add(ring1);
    const ring2 = new T.Mesh(new T.TorusGeometry(1.92, 0.026, 6, 48), arena.basic.amber);
    ring2.rotation.x = Math.PI / 2; ring2.position.set(0, TY + 0.1, 0);
    arena.static.add(ring2);
    arena.anim.rings.push({ mesh: ring1, speed: 0.22, axis: 'z' });
    arena.anim.rings.push({ mesh: ring2, speed: -0.36, axis: 'z' });

    // Four corner braziers frame the summit.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * 2.85, pz = sz * 2.85;
      addBox(arena, 0.42, 1.12, 0.42, jMat(arena, 'stone', 0.4, 1.2, 0xbfc5b0), px, TY + 0.56, pz, true, true);
      addBox(arena, 0.6, 0.16, 0.6, jMat(arena, 'stone', 0.6, 0.3, 0xaab29e), px, TY + 1.18, pz, true, true);
      arena._solidCenter(px, TY + 0.62, pz, 0.44, 1.24, 0.44);
      addBrazier(arena, px, TY + 1.26, pz, 0.9, 0xffb050, false, 46, 16);
    }
    // Two warm lights are enough on the summit; the other two braziers glow without a light.
    addBrazierLight(arena, 0xffa64d, 46, 17, 2.85, TY + 2.3, -2.85);
    addBrazierLight(arena, 0xffa64d, 46, 17, -2.85, TY + 2.3, 2.85);

    // Carved totem reliefs on the ground level corners of the temple (visual).
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const gx = sx * (tiers[0].hw + 0.05), gz = sz * (tiers[0].hw + 0.05);
      addBox(arena, 0.9, 1.3, 0.9, jMat(arena, 'stone', 0.8, 1.2, 0x8f9682), gx, 0.65, gz, true, true);
      const glow = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.3), arena.basic.teal);
      glow.position.set(gx + sx * 0.18, 1.62, gz + sz * 0.18);
      glow.rotation.y = Math.PI / 4;
      arena.static.add(glow);
    }
  }

  // ------------------------------------------------------------------ northern and southern terraces
  function buildTerrace(arena, side) {
    // side: -1 = north, +1 = south
    const z1 = side < 0 ? -28 : 22, z2 = side < 0 ? -22 : 28;
    const cz = (z1 + z2) / 2, depth = z2 - z1;
    const frontZ = side < 0 ? -22 : 22;
    const faceRot = side < 0 ? 0 : Math.PI; // normal pointing toward the arena centre
    const baseMat = jMat(arena, 'ruin', 9, 1.05, 0xd2d8c8);
    addBox(arena, 52, WY, depth, baseMat, 0, WY / 2, cz, false, true);
    arena._solid(-26, 26, 0, WY, z1, z2);
    const top = new T.Mesh(new T.PlaneGeometry(52, depth - 0.04), jMat(arena, 'pave', 13, 1.6, 0xd6dac6));
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, WY + 0.006, cz);
    top.receiveShadow = true;
    arena.static.add(top);
    // Cornice lip and glowing rune band on the arena-facing side.
    addBox(arena, 52.2, 0.26, 0.34, jMat(arena, 'stone', 12, 0.5, 0xbcc3ad), 0, WY - 0.13, frontZ - side * 0.08, true, true);
    addRuneBand(arena, 48, 0.52, 0, WY - 0.82, frontZ - side * 0.025, faceRot, 0.86, 12);
    // Under-lip shadow block and corner buttresses to ground the mass.
    addBox(arena, 52, 0.35, 0.5, jMat(arena, 'stone', 12, 0.45, 0x8b9280), 0, 1.15, frontZ - side * 0.05, false, true);
    for (const sx of [-24.4, 24.4]) {
      addBox(arena, 1.6, WY, 1.1, jMat(arena, 'ruin', 1.2, 1.0, 0xc8cfbe), sx, WY / 2, frontZ - side * 0.1, true, true);
    }

    const cols = arena.cols;
    // Front row pillars on the terrace edge.
    const front = side < 0 ? cols.northFront : cols.southFront;
    for (let i = 0; i < front.length; i++) {
      const [x, z] = front[i];
      addColumn(arena, x, WY, z, 0.9, 3.3, { vine: i % 2 === 0 ? 2 : 1 });
    }
    // Back row pillars against the boundary wall.
    const back = side < 0 ? cols.northBack : cols.southBack;
    for (let i = 0; i < back.length; i++) {
      const [x, z] = back[i];
      addColumn(arena, x, WY, z, 1.0, 4.5, { vine: 2, tint: 0xc4cab8 });
    }
    // Wall-mounted braziers between the back pillars.
    for (const x of [-22.5, 0, 22.5]) {
      const z = side * 27.1;
      addBox(arena, 0.34, 1.3, 0.34, jMat(arena, 'stone', 0.4, 1.2, 0x9aa18c), x, WY + 0.65, z, true, true);
      arena._solidCenter(x, WY + 0.65, z, 0.36, 1.3, 0.36);
      addBrazier(arena, x, WY + 1.3, z, 0.85, 0xffb050, x === 0, 40, 16);
    }

    if (side > 0) {
      // Southern shrine gate: two massive pillars with a stepped lintel and glowing runes.
      const gateZ = 26.6, gateH = 4.0;
      for (const gx of [-4.2, 4.2]) {
        addBox(arena, 1.5, 0.4, 1.5, jMat(arena, 'stone', 1, 0.5, 0xb4bba6), gx, WY + 0.2, gateZ, true, true);
        addBox(arena, 1.15, gateH - 0.7, 1.15, jMat(arena, 'stone', 0.55, 2.2, 0xd0d5c2), gx, WY + 0.4 + (gateH - 0.7) / 2, gateZ, true, true);
        addBox(arena, 1.5, 0.32, 1.5, jMat(arena, 'stone', 1, 0.5, 0xb4bba6), gx, WY + gateH - 0.15, gateZ, true, true);
        arena._solidCenter(gx, WY + gateH / 2, gateZ, 1.3, gateH, 1.3);
        addBrazier(arena, gx, WY + gateH + 0.12, gateZ, 0.9, 0xffc060, false);
      }
      addBox(arena, 11.4, 0.95, 1.5, jMat(arena, 'ruin', 2.4, 0.6, 0xc9cfbd), 0, WY + gateH + 0.48, gateZ, true, true);
      addBox(arena, 7.0, 0.6, 1.3, jMat(arena, 'stone', 2, 0.5, 0xb7bea9), 0, WY + gateH + 1.25, gateZ, true, true);
      addBox(arena, 2.6, 0.5, 1.1, jMat(arena, 'stone', 1, 0.5, 0xa9b19c), 0, WY + gateH + 1.8, gateZ, true, true);
      addRuneBand(arena, 8.6, 0.46, 0, WY + gateH + 0.48, gateZ - 0.77, Math.PI, 0.95, 5);
      addRuneBand(arena, 8.6, 0.46, 0, WY + gateH + 0.48, gateZ + 0.77, 0, 0.75, 5);
      // Hanging vines drape from the lintel.
      for (const vx of [-3.0, -1.1, 1.3, 3.2]) addVine(arena, vx, WY + gateH, gateZ - 0.62, 1.2 + Math.abs(vx) * 0.28, Math.PI, 0.6);
      addBrazierLight(arena, 0xffa64d, 50, 18, 0, WY + 6.0, 25.4);
    }

    // Vines spilling over the front edge.
    const rnd = seeded(side < 0 ? 611 : 733);
    for (let i = 0; i < 7; i++) {
      const x = rr(rnd, -24, 24);
      addVine(arena, x, WY + 0.02, frontZ - side * 0.32, rr(rnd, 1.3, 2.9), faceRot, rr(rnd, 0.7, 1.0));
    }
  }

  // ------------------------------------------------------------------ east/west temple bridges with staircases
  function buildStairs(arena, x1, x2, topZ, dir) {
    // dir = +1: steps descend toward +z; dir = -1: toward -z.
    const st = L.stairs;
    const mat = jMat(arena, 'stone', 1.3, 0.5, 0xd0d5c2);
    const capMat = jMat(arena, 'pave', 1.4, 0.5, 0xd8dcc8);
    const cx = (x1 + x2) / 2, w = x2 - x1;
    for (let k = 1; k <= st.steps; k++) {
      const top = WY - k * st.rise;
      const d1 = Math.abs(topZ - (dir > 0 ? 6 : -6)); // always measured from |z|=6
      const za = (dir > 0 ? 6 : -6) + dir * (k - 1) * st.run;
      const zb = za + dir * st.run;
      const z1 = Math.min(za, zb), z2 = Math.max(za, zb);
      const cz = (z1 + z2) / 2;
      addBox(arena, w, top, z2 - z1, mat, cx, top / 2, cz, true, true);
      const cap = new T.Mesh(new T.PlaneGeometry(w - 0.08, z2 - z1 - 0.08), capMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(cx, top + 0.006, cz);
      cap.receiveShadow = true;
      arena.static.add(cap);
      arena._solid(x1, x2, 0, top, z1, z2);
    }
  }

  function buildWing(arena, side) {
    // side: +1 = east wing (x 20..26, z -22..6), -1 = west wing (x -26..-20, z -6..22)
    const cx = side * 23, x1 = side > 0 ? 20 : -26, x2 = side > 0 ? 26 : -20;
    const z1 = side > 0 ? -22 : -6, z2 = side > 0 ? 6 : 22;
    const cz = (z1 + z2) / 2, depth = z2 - z1;
    addBox(arena, 6, WY, depth, jMat(arena, 'ruin', 1.4, 1.05, 0xd2d8c8), cx, WY / 2, cz, false, true);
    arena._solid(x1, x2, 0, WY, z1, z2);
    const top = new T.Mesh(new T.PlaneGeometry(6 - 0.04, depth - 0.04), jMat(arena, 'pave', 1.7, 7.2, 0xd6dac6));
    top.rotation.x = -Math.PI / 2;
    top.position.set(cx, WY + 0.006, cz);
    top.receiveShadow = true;
    arena.static.add(top);
    // Inner-edge cornice + rune band facing the arena.
    const innerX = side > 0 ? 20 : -20;
    const rot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    addBox(arena, 0.34, 0.26, depth + 0.2, jMat(arena, 'stone', 0.5, 8, 0xbcc3ad), innerX - side * 0.08, WY - 0.13, cz, true, true);
    addRuneBand(arena, depth - 3.2, 0.52, innerX - side * 0.025, WY - 0.82, cz, rot, 0.86, 8);
    addBox(arena, 0.5, 0.35, depth, jMat(arena, 'stone', 0.5, 8, 0x8b9280), innerX - side * 0.05, 1.15, cz, false, true);

    // Outer-edge pillars along the boundary side of the bridge.
    const outer = side > 0 ? arena.cols.eastOuter : arena.cols.westOuter;
    for (let i = 0; i < outer.length; i++) {
      addColumn(arena, outer[i][0], WY, outer[i][1], 0.8, 3.1, { vine: i === 1 ? 2 : 1 });
    }
    // Staircase at the free end.
    const stairX1 = side > 0 ? 21.3 : -24.7, stairX2 = side > 0 ? 24.7 : -21.3;
    buildStairs(arena, stairX1, stairX2, side > 0 ? 6 : -6, side > 0 ? 1 : -1);
    // Flanking plinths with flames beside the top of the stairs (outside the walking lane).
    const topZ = side > 0 ? 6 : -6, dir = side > 0 ? 1 : -1;
    for (const fx of [20.85, 25.15]) {
      addBox(arena, 0.55, 1.5, 0.55, jMat(arena, 'stone', 0.5, 1.2, 0xb4bba6), fx, 0.75, topZ + dir * 0.85, true, true);
      arena._solidCenter(fx, 0.75, topZ + dir * 0.85, 0.55, 1.5, 0.55);
      addBrazier(arena, fx, 1.5, topZ + dir * 0.85, 0.8, 0xffb050, fx === 20.85, 34, 13);
    }
    // Vines draping over the inner edge.
    const rnd = seeded(side > 0 ? 811 : 877);
    for (let i = 0; i < 6; i++) {
      const z = rr(rnd, z1 + 2.5, z2 - 2.5);
      addVine(arena, innerX - side * 0.32, WY + 0.02, z, rr(rnd, 1.4, 3.0), rot, rr(rnd, 0.7, 1.0));
    }
  }

  // ------------------------------------------------------------------ box helper
  function addBox(arena, w, h, d, mat, x, y, z, cast, receive) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (cast) m.castShadow = true;
    if (receive !== false) m.receiveShadow = true;
    arena.static.add(m);
    return m;
  }

  // ------------------------------------------------------------------ ground ruins, totems and giant trees
  function buildGiantTree(arena, x, z) {
    const trunkMat = jMat(arena, 'bark', 1.6, 2.4, 0xb9a98e);
    const trunk = new T.Mesh(new T.CylinderGeometry(0.52, 0.86, 9.0, 9, 3), trunkMat);
    trunk.position.set(x, 4.5, z);
    trunk.castShadow = true; trunk.receiveShadow = true;
    arena.static.add(trunk);
    // flared roots hugging the ground
    const rootMat = jMat(arena, 'bark', 0.5, 0.6, 0x9e9078);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + (x > 0 ? 0.3 : 0.8);
      const root = new T.Mesh(new T.ConeGeometry(0.26, 1.35, 5), rootMat);
      const g = new T.Group();
      g.position.set(x, 0.28, z);
      g.rotation.y = a;
      root.rotation.x = Math.PI / 2 - 0.2;
      root.position.set(0, 0.02, 0.62);
      root.castShadow = true;
      g.add(root);
      arena.static.add(g);
    }
    // low buttress ring collider (slightly narrower than the visual roots)
    arena._solidCenter(x, 2.7, z, 1.9, 5.4, 1.9);
    // moss patches on the trunk
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + (x > 0 ? 0.4 : 1.1);
      const moss = new T.Mesh(new T.SphereGeometry(0.36, 7, 5), arena.basic.darkGreen);
      moss.position.set(x + Math.cos(a) * 0.78, 0.75 + (k % 2) * 0.9, z + Math.sin(a) * 0.78);
      moss.scale.set(1, 1.5, 0.45);
      moss.rotation.y = -a + Math.PI / 2;
      arena.static.add(moss);
    }
    // massive canopy crown high above the arena
    const crownY = 9.8;
    const crownMats = [arena.basic.leafDark, arena.basic.leafMid, arena.basic.leafLight];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3;
      const r = k === 0 ? 0 : 1.6 + (k % 3) * 0.5;
      const blob = new T.Mesh(new T.IcosahedronGeometry(1.45 + (k % 3) * 0.28, 1), crownMats[k % 3]);
      blob.position.set(x + Math.cos(a) * r, crownY + ((k * 7) % 5) * 0.3 - 0.4, z + Math.sin(a) * r);
      blob.rotation.set(k * 0.7, k * 1.3, k * 0.4);
      blob.scale.set(1.15, 0.82, 1.15);
      blob.castShadow = true;
      arena.static.add(blob);
    }
    // hanging vine curtains from the crown
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      addVine(arena, x + Math.cos(a) * 1.35, crownY - 0.3, z + Math.sin(a) * 1.35, 1.8 + (k % 3) * 0.55, a + Math.PI / 2, 0.68);
    }
  }

  function buildTotem(arena, tx, tz) {
    const sx = Math.sign(tx), sz = Math.sign(tz);
    addBox(arena, 1.7, 0.46, 1.7, jMat(arena, 'stone', 1.2, 0.5, 0xa7ae99), tx, 0.23, tz, true, true);
    addBox(arena, 1.15, 2.5, 1.15, jMat(arena, 'stone', 1.1, 1.8, 0xbfc6b2), tx, 1.71, tz, true, true);
    // carved mask band facing the temple
    const faceX = tx - sx * 0.6, faceZ = tz - sz * 0.6;
    addBox(arena, 0.86, 1.0, 0.86, jMat(arena, 'stone', 0.8, 0.8, 0xaab19c), tx - sx * 0.16, 3.66, tz - sz * 0.02, true, true);
    const eyeMat = arena.basic.teal;
    for (const o of [faceX - sz * 0.24, faceX + sz * 0.24]) {
      const eye = new T.Mesh(new T.BoxGeometry(0.1, 0.16, 0.3), eyeMat);
      eye.position.set(o, 3.74, tz - sz * 0.6);
      arena.static.add(eye);
    }
    addBox(arena, 0.34, 0.2, 0.34, eyeMat, tx - sx * 0.62, 3.86, tz, false, true);
    for (const sy of [0.5, 0.58, 0.66]) {
      addBox(arena, 1.62, 0.09, 1.62, jMat(arena, 'stone', 1.2, 0.3, 0x99a18d), tx, 4.2 + (sy - 0.5) * 2.4, tz, true, true);
    }
    // crown stone and horns
    addBox(arena, 1.0, 0.3, 1.0, jMat(arena, 'stone', 0.8, 0.4, 0xb5bca7), tx, 5.15, tz, true, true);
    for (const s of [-1, 1]) {
      const horn = new T.Mesh(new T.ConeGeometry(0.16, 0.62, 5), jMat(arena, 'stone', 0.4, 0.4, 0x8c9480));
      horn.position.set(tx + s * 0.52, 5.45, tz);
      horn.rotation.z = -s * 0.42;
      horn.castShadow = true;
      arena.static.add(horn);
    }
    addVine(arena, tx + sz * 0.6, 4.05, tz - sz * 0.6, 1.3, 0, 0.5);
    addVine(arena, tx + 0.58, 3.1, tz + 0.58, 1.0, Math.PI / 4, 0.45);
    arena._solidCenter(tx, 2.6, tz, 1.36, 5.2, 1.36);
  }

  function buildGroundRuins(arena) {
    const rnd = seeded(1201);
    for (const [tx, tz] of L.totems) buildTotem(arena, tx, tz);
    for (const [gx, gz] of L.giantTrees) buildGiantTree(arena, gx, gz);

    // Broken mossy walls and stone blocks (with collision).
    const wallMat = jMat(arena, 'ruin', 2.0, 1.0, 0xc3cab8);
    for (const [cx, cz, sx, sy, sz] of L.walls) {
      addBox(arena, sx, sy, sz, wallMat, cx, sy / 2, cz, true, true);
      addBox(arena, sx + 0.22, 0.2, sz + 0.22, jMat(arena, 'stone', 1.4, 0.4, 0x8e9783), cx, sy + 0.03, cz, true, true);
      // jagged broken top blocks
      const n = sx > sz ? 3 : 1;
      const alongX = sx > sz;
      for (let k = 0; k < n; k++) {
        const off = n === 1 ? 0 : (k - 1) * (sx * 0.3);
        const bh = 0.18 + ((k + Math.round(cx * 3 + cz * 5)) % 3) * 0.1;
        const bw = alongX ? sx * 0.26 : sx * 0.84;
        const bd = alongX ? sz * 0.84 : sz * 0.26;
        addBox(arena, bw, bh, bd, wallMat, alongX ? cx + off : cx, sy + bh / 2 + 0.1, alongX ? cz : cz + off, true, true);
      }
      // moss blanket on top edges
      const vCount = alongX ? 3 : 1;
      for (let k = 0; k < vCount; k++) {
        const off = (k - (vCount - 1) / 2) * (alongX ? sx * 0.34 : sz * 0.34);
        const vy = 0.75 + rnd() * 0.3;
        addVine(arena, alongX ? cx + off : cx - sx * 0.5, sy - 0.05, alongX ? cz + sz * 0.5 : cz + off, vy, 0, 0.5);
        addVine(arena, alongX ? cx + off : cx + sx * 0.5, sy - 0.05, alongX ? cz - sz * 0.5 : cz + off, vy * 0.8, Math.PI, 0.5);
      }
      arena._solidCenter(cx, sy / 2, cz, sx, sy, sz);
    }
    for (const [cx, cz, sx, sy, sz] of L.blocks) {
      const mat = jMat(arena, 'ruin', 1.2, 0.9, 0xbfc6b4);
      addBox(arena, sx, sy, sz, mat, cx, sy / 2, cz, true, true);
      addBox(arena, sx * 0.62, 0.12, sz * 0.62, jMat(arena, 'stone', 0.8, 0.3, 0x9fa793), cx + sx * 0.12, sy + 0.08, cz - sz * 0.1, true, true);
      addBox(arena, sx + 0.06, 0.14, sz + 0.06, jMat(arena, 'stone', 1.2, 0.3, 0x8b9380), cx, 0.07, cz, true, true);
      const faceRot = Math.abs(cx) > Math.abs(cz) ? Math.PI / 2 : 0;
      addVine(arena, cx, sy + 0.02, cz + (faceRot === 0 ? sz * 0.5 : 0), 0.7 + rnd() * 0.5, 0, 0.55);
      addVine(arena, cx - sx * 0.5, sy + 0.02, cz + sz * 0.2, 0.65 + rnd() * 0.4, -Math.PI / 2, 0.5);
      arena._solidCenter(cx, sy / 2, cz, sx, sy, sz);
    }

    // Scattered low rubble slabs and mossy stepping stones (visual only, flush with ground).
    const slabMat = jMat(arena, 'pave', 0.8, 0.8, 0xb4bba6);
    const slabSpots = [
      [-9.6, 11.2, 1.8, 1.2, 0.09, 0.4], [9.8, -11.4, 1.6, 1.3, 0.08, -0.3],
      [-10.2, -10.6, 1.5, 1.0, 0.08, 0.7], [10.4, 10.8, 1.7, 1.1, 0.09, -0.5],
      [16.2, -6.4, 1.3, 1.6, 0.08, 0.25], [-16.4, 6.6, 1.4, 1.4, 0.08, -0.35],
      [-4.8, 15.2, 1.5, 0.9, 0.07, 0.2], [4.9, -15.1, 1.4, 1.0, 0.07, -0.25],
    ];
    for (const [x, z, w, d, h, r] of slabSpots) {
      const s = addBox(arena, w, h, d, slabMat, x, h / 2 + 0.004, z, false, true);
      s.rotation.y = r;
    }
    // Fallen column drums and a toppled capital.
    const drumMat = jMat(arena, 'stone', 0.9, 0.6, 0xbcc3af);
    const drums = [[15.4, -15.8, 0.7], [16.5, -15.4, 0.9], [-15.6, 15.9, 0.5], [19.6, -5.6, 1.0], [-19.5, 5.5, 0.3]];
    for (const [x, z, ry] of drums) {
      const dr = new T.Mesh(new T.CylinderGeometry(0.4, 0.42, 1.25, 10), drumMat);
      dr.position.set(x, 0.4, z);
      dr.rotation.z = Math.PI / 2;
      dr.rotation.y = ry;
      dr.castShadow = true; dr.receiveShadow = true;
      arena.static.add(dr);
    }
    // Puddles reflecting the canopy light.
    const puddleMat = arena.basic.water;
    for (const [x, z, rx, rz] of [[-9.0, -12.4, 1.5, 0.95], [9.3, 12.6, 1.35, 1.0], [16.8, -8.6, 1.1, 0.8], [-16.6, 8.7, 1.2, 0.85]]) {
      const p = new T.Mesh(new T.CircleGeometry(1, 20), puddleMat);
      p.rotation.x = -Math.PI / 2;
      p.scale.set(rx, rz, 1);
      p.position.set(x, 0.012, z);
      arena.static.add(p);
    }
  }

  // ------------------------------------------------------------------ lush vegetation
  function buildVegetation(arena) {
    const rnd = seeded(2001);
    const dummy = new T.Object3D();
    const setInst = (im, i, x, y, z, rx, ry, rz, sx, sy, sz) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    };
    const makeInst = (geo, mat, cap, cast) => {
      const im = new T.InstancedMesh(geo, mat, cap);
      im.castShadow = !!cast;
      im.receiveShadow = false;
      arena.static.add(im);
      return im;
    };

    // ---- perimeter rainforest skyline (outside the walls)
    const TRUNK_CAP = 150, LEAF_CAP = 620;
    const trunkGeo = new T.CylinderGeometry(0.55, 0.95, 1, 7, 1);
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = jMat(arena, 'bark', 1.2, 2.2, 0x8f8168);
    const trunks = makeInst(trunkGeo, trunkMat, TRUNK_CAP, false);
    const leafGeo = new T.IcosahedronGeometry(1, 1);
    const canA = makeInst(leafGeo, arena.basic.leafDark, LEAF_CAP, false);
    const canB = makeInst(leafGeo, arena.basic.leafMid, LEAF_CAP, false);
    const canC = makeInst(leafGeo, arena.basic.leafLight, LEAF_CAP, false);
    let nT = 0, nA = 0, nB = 0, nC = 0;
    // hand-placed tall emergents peeking over every side, then scattered fill
    const spots = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rr(rnd, -0.08, 0.08);
      const rad = rr(rnd, 34.5, 39.5);
      spots.push([Math.cos(a) * rad, Math.sin(a) * rad, rr(rnd, 9.5, 15.5)]);
    }
    for (let i = 0; i < 74; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = rr(rnd, 38, 56);
      spots.push([Math.cos(a) * rad, Math.sin(a) * rad, rr(rnd, 8, 14.5)]);
    }
    for (const [x, z, h] of spots) {
      if (Math.abs(x) < 32 && Math.abs(z) < 32) continue;
      if (nT >= TRUNK_CAP) break;
      const w = rr(rnd, 0.85, 1.5);
      setInst(trunks, nT++, x, 0, z, 0, rnd() * 6.28, 0, w, h, w);
      const blobs = 4 + Math.floor(rnd() * 3);
      for (let k = 0; k < blobs; k++) {
        const a = rnd() * Math.PI * 2, rad = k === 0 ? 0 : rr(rnd, 1.1, 2.9);
        const r = rr(rnd, 1.9, 3.3) * (h / 12);
        const y = h + rr(rnd, -0.6, 2.2) + (k === 0 ? 1.1 : 0);
        const bucket = Math.floor(rnd() * 3);
        const im = bucket === 0 ? canA : bucket === 1 ? canB : canC;
        const idx = bucket === 0 ? nA : bucket === 1 ? nB : nC;
        if (idx >= LEAF_CAP) continue;
        setInst(im, idx, x + Math.cos(a) * rad, y, z + Math.sin(a) * rad, rnd() * 3, rnd() * 3, rnd() * 3, r, r * 0.72, r);
        if (bucket === 0) nA++; else if (bucket === 1) nB++; else nC++;
      }
    }
    trunks.count = nT; canA.count = nA; canB.count = nB; canC.count = nC;
    for (const im of [trunks, canA, canB, canC]) im.instanceMatrix.needsUpdate = true;

    // ---- foliage overhanging the inner wall tops to soften the perimeter
    const overhang = [];
    for (let i = 0; i < 34; i++) {
      const side = i % 4;
      const along = rr(rnd, -26, 26);
      const inset = rr(rnd, -0.6, 1.4);
      let x, z;
      if (side === 0) { x = along; z = -WALL + inset; }
      else if (side === 1) { x = along; z = WALL - inset; }
      else if (side === 2) { x = WALL - inset; z = along; }
      else { x = -WALL + inset; z = along; }
      overhang.push([x, rr(rnd, 11.2, 13.0), z, rr(rnd, 1.3, 2.4)]);
    }
    for (let i = 0; i < overhang.length; i++) {
      const [x, y, z, r] = overhang[i];
      const bucket = i % 3;
      const im = bucket === 0 ? canA : bucket === 1 ? canB : canC;
      const idx = bucket === 0 ? nA : bucket === 1 ? nB : nC;
      if (idx >= LEAF_CAP) continue;
      setInst(im, idx, x, y, z, rnd() * 3, rnd() * 3, rnd() * 3, r, r * 0.68, r);
      if (bucket === 0) nA++; else if (bucket === 1) nB++; else nC++;
    }
    canA.count = nA; canB.count = nB; canC.count = nC;
    for (const im of [canA, canB, canC]) im.instanceMatrix.needsUpdate = true;

    // long vines spilling from the wall tops
    for (let i = 0; i < 26; i++) {
      const side = i % 4;
      const along = -24 + (i >> 2) * 6.9 + rr(rnd, -1.6, 1.6);
      const len = rr(rnd, 2.6, 5.4), w = rr(rnd, 0.9, 1.35);
      if (side === 0) addVine(arena, along, 11.9, -WALL + 0.12, len, 0, w);
      else if (side === 1) addVine(arena, along, 11.9, WALL - 0.12, len, Math.PI, w);
      else if (side === 2) addVine(arena, WALL - 0.12, 11.9, along, len, -Math.PI / 2, w);
      else addVine(arena, -WALL + 0.12, 11.9, along, len, Math.PI / 2, w);
    }

    // ---- low ferns / broadleaf plants around the ruins (no collision)
    const leafCap = 520;
    const leafShape = new T.IcosahedronGeometry(1, 0);
    const fernA = makeInst(leafShape, arena.basic.leafMid, leafCap, true);
    const fernB = makeInst(leafShape, arena.basic.leafLight, leafCap, true);
    let fA = 0, fB = 0;
    const plantSpots = [];
    let guard = 0;
    while (plantSpots.length < 74 && guard++ < 1400) {
      const x = rr(rnd, -27.2, 27.2), z = rr(rnd, -27.2, 27.2);
      if (arena.collidesAt(x, 0.12, z, 0.3, 0.6)) continue;
      const fh = arena.floorHeightAt(x, z, 0.8, 0.05);
      if (fh < -0.05) continue;
      // keep the stealth corridors around pads and item pedestals tidy
      let bad = false;
      for (const p of L.pads) if (Math.hypot(p.x - x, p.z - z) < 2.1) { bad = true; break; }
      if (bad) continue;
      // clusters: prefer near walls, ruins and trees
      const nearEdge = Math.max(Math.abs(x), Math.abs(z)) > 22.6;
      const nearRuin = L.blocks.some((b) => Math.hypot(b[0] - x, b[1] - z) < 3.0) ||
        L.walls.some((b) => Math.hypot(b[0] - x, b[1] - z) < 3.0) ||
        L.totems.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3.0);
      if (!nearEdge && !nearRuin && rnd() < 0.8) continue;
      if (plantSpots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.15)) continue;
      plantSpots.push([x, fh, z]);
    }
    for (let s = 0; s < plantSpots.length; s++) {
      const [x, y, z] = plantSpots[s];
      const big = rr(rnd, 0.8, 1.35);
      const leaves = 6 + Math.floor(rnd() * 3);
      for (let k = 0; k < leaves; k++) {
        const a = (k / leaves) * Math.PI * 2 + rr(rnd, -0.25, 0.25);
        const len = big * rr(rnd, 0.62, 1.05);
        const useB = (k + s) % 2 === 1;
        const im = useB ? fernB : fernA;
        const idx = useB ? fB : fA;
        if (idx >= leafCap) continue;
        const tilt = rr(rnd, 0.32, 0.62);
        const ex = x + Math.cos(a) * len * 0.62, ez = z + Math.sin(a) * len * 0.62;
        const ey = y + len * 0.34;
        setInst(im, idx, ex, ey, ez, 0, a, tilt, len, 0.07, len * 0.3);
        if (useB) fB++; else fA++;
      }
    }
    fernA.count = fA; fernB.count = fB;
    fernA.instanceMatrix.needsUpdate = true; fernB.instanceMatrix.needsUpdate = true;

    // ---- bioluminescent glow buds clustered on ruins and tree roots
    const budMat = arena.basic.glowBud;
    const budSpots = [
      [-10.2, 8.9], [10.4, -9.0], [-13.4, -7.8], [13.5, 8.0], [-15.0, 16.6], [15.1, -16.7],
      [18.9, 12.1], [-18.8, -12.0], [20.4, 20.2], [-20.5, -20.1], [-6.2, -16.4], [6.3, 16.3],
      [12.7, -16.8], [-12.8, 16.9], [17.1, 14.9], [-17.0, -14.8], [-9.1, -12.4], [9.2, 12.7],
    ];
    for (let i = 0; i < budSpots.length; i++) {
      const [x, z] = budSpots[i];
      const y = Math.max(0.05, arena.floorHeightAt(x, z, 1.2, 0.05));
      const bud = new T.Mesh(new T.SphereGeometry(0.085, 7, 5), budMat);
      bud.position.set(x, y + 0.12, z);
      arena.static.add(bud);
      const stem = new T.Mesh(new T.ConeGeometry(0.045, 0.16, 5), arena.basic.darkGreen);
      stem.position.set(x, y + 0.05, z);
      arena.static.add(stem);
      const sp = RA.glowSprite(i % 3 === 0 ? 0xffe08a : 0x7fffe0, 1.25 + (i % 3) * 0.35, 0.32);
      sp.position.set(x, y + 0.22, z);
      sp.material.fog = false;
      arena.static.add(sp);
      arena.anim.signs.push({ sprite: sp, base: 0.32, phase: i * 1.7, speed: 1.3, amp: 0.35 });
    }

    // ---- fireflies, drifting spores and low ground mist
    arena.buildDust();
    if (arena.dust) {
      arena.dust.material.map = arena.tex.glow;
      arena.dust.material.color.setHex(0xd9ffb0);
      arena.dust.material.size = 0.12;
      arena.dust.material.opacity = 0.5;
      arena.dust.material.needsUpdate = true;
    }
    const FN = 130;
    const fpos = new Float32Array(FN * 3);
    for (let i = 0; i < FN; i++) {
      fpos[i * 3] = rr(rnd, -26, 26);
      fpos[i * 3 + 1] = rr(rnd, 0.4, 9.5);
      fpos[i * 3 + 2] = rr(rnd, -26, 26);
    }
    const fgeo = new T.BufferGeometry();
    fgeo.setAttribute('position', new T.BufferAttribute(fpos, 3));
    const fmat = new T.PointsMaterial({ map: arena.tex.glow, color: 0xf2ff9c, size: 0.2, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
    const ff = new T.Points(fgeo, fmat);
    ff.frustumCulled = false;
    arena.root.add(ff);
    arena.fireflies = ff;
    arena.mist = [];
    const mistSpots = [[-21, 1.2, -19], [21, 1.4, 19], [-22, 1.1, 18], [22, 1.3, -18], [-10, 0.9, 22], [10, 1.0, -22], [17, 1.6, 3], [-17, 1.5, -3]];
    for (let i = 0; i < mistSpots.length; i++) {
      const [x, y, z] = mistSpots[i];
      const sp = RA.glowSprite(i % 2 === 0 ? 0xb9e6c4 : 0xd8efc0, 11 + (i % 3) * 3, 0.05);
      sp.position.set(x, y, z);
      sp.material.fog = true;
      sp.material.depthWrite = false;
      arena.root.add(sp);
      arena.mist.push({ sp, x, z, phase: i * 1.37, base: 0.045 + (i % 3) * 0.012 });
    }
  }

  // ------------------------------------------------------------------ ancient rune pads (jump pads)
  function buildJumpPads(arena) {
    const padMat = new T.MeshBasicMaterial({ map: arena.tex.pad, transparent: true, toneMapped: false, depthWrite: false, fog: false, color: 0xfff3e0 });
    const landMat = new T.MeshBasicMaterial({ map: arena.tex.pad, transparent: true, opacity: 0.62, color: 0xdfffe8, depthWrite: false, toneMapped: false, fog: false });
    const T_FLIGHT = 0.95;
    for (const d of L.pads) {
      const mat = d.color === 0xffb03a ? arena.basic.amber : arena.basic.teal;
      const altMat = d.color === 0xffb03a ? arena.basic.teal : arena.basic.amber;
      const g = new T.Group();
      g.position.set(d.x, 0, d.z);
      // stepped stone ring base with a glowing inset disc
      const base = new T.Mesh(new T.CylinderGeometry(1.36, 1.5, 0.12, 12), jMat(arena, 'stone', 1.2, 0.4, 0x8f9783));
      base.position.y = 0.06; base.receiveShadow = true; base.castShadow = true; g.add(base);
      const top = new T.Mesh(new T.PlaneGeometry(2.56, 2.56), padMat);
      top.rotation.x = -Math.PI / 2; top.position.y = 0.128; g.add(top);
      const ring = new T.Mesh(new T.TorusGeometry(1.27, 0.06, 8, 36), mat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; g.add(ring);
      const inner = new T.Mesh(new T.TorusGeometry(0.58, 0.038, 6, 24), altMat);
      inner.rotation.x = Math.PI / 2; inner.position.y = 0.18; g.add(inner);
      const beamMat = new T.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
      const beam = new T.Mesh(new T.CylinderGeometry(0.55, 1.12, 2.3, 16, 1, true), beamMat);
      beam.position.y = 1.27; g.add(beam);
      const halo = RA.glowSprite(d.color, 3.0, 0.34);
      halo.position.y = 0.42; halo.material.fog = false; g.add(halo);
      // landing target marker on the terrace / bridge above
      const land = new T.Mesh(new T.PlaneGeometry(3.0, 3.0), landMat);
      land.rotation.x = -Math.PI / 2;
      land.position.set(d.tx, d.ty + 0.018, d.tz);
      arena.root.add(land);
      arena.root.add(g);
      const vx = (d.tx - d.x) / T_FLIGHT;
      const vz = (d.tz - d.z) / T_FLIGHT;
      const vy = (d.ty + 0.5 * RA.PHYS.gravity * T_FLIGHT * T_FLIGHT) / T_FLIGHT;
      arena.pads.push({ id: d.id, x: d.x, z: d.z, tx: d.tx, ty: d.ty, tz: d.tz, vx, vy, vz, color: d.color, group: g, ring, inner, halo, beam, flash: 0, phase: Math.random() * 6 });
      // rune pylon beside each pad (non-blocking, low enough to stand clear)
      const ox = d.x + (d.x === 0 ? -Math.sign(d.z) * 1.85 : 0);
      const oz = d.z + (d.x !== 0 ? Math.sign(d.z) * 1.85 : 0);
      addBox(arena, 0.46, 1.05, 0.46, jMat(arena, 'stone', 0.5, 0.9, 0x9aa18c), ox, 0.525, oz, true, true);
      const cry = new T.Mesh(new T.OctahedronGeometry(0.16, 0), mat);
      cry.position.set(ox, 1.22, oz);
      arena.static.add(cry);
      arena.anim.rings.push({ mesh: cry, speed: 0.9, axis: 'y' });
    }
  }

  // ------------------------------------------------------------------ pickups
  function buildItems(arena) {
    const W = WY, TYv = TY;
    // weapons
    arena._addItem('weapon_rocket', 0, W, -25.9);
    arena._addItem('weapon_rail', 0, W, 25.9);
    arena._addItem('weapon_plasma', 23, W, -8.4);
    arena._addItem('weapon_lightning', -23, W, 12.6);
    arena._addItem('weapon_shotgun', -17.6, 0, -7.4);
    arena._addItem('weapon_shotgun', 17.6, 0, 7.4);
    // health & armor
    arena._addItem('health_mega', 0, TYv, 0);
    arena._addItem('health_small', -14.0, 0, 9.8);
    arena._addItem('health_small', 14.0, 0, -9.8);
    arena._addItem('health_small', 10.6, 0, 19.6);
    arena._addItem('health_small', -10.6, 0, -19.6);
    arena._addItem('health_small', 18.0, W, -25.0);
    arena._addItem('health_small', -18.0, W, 25.0);
    arena._addItem('armor_shard', -13.0, 0, 19.8);
    arena._addItem('armor_shard', 13.0, 0, -19.8);
    arena._addItem('armor_heavy', -18.4, 0, 12.6);
    arena._addItem('armor_heavy', 18.4, 0, -12.6);
    // ammo ground
    arena._addItem('ammo_shells', -17.6, 0, -5.0);
    arena._addItem('ammo_shells', 17.6, 0, 5.0);
    arena._addItem('ammo_rockets', 7.4, 0, -20.2);
    arena._addItem('ammo_rockets', -7.4, 0, 20.2);
    arena._addItem('ammo_cells', -19.2, 0, 20.6);
    arena._addItem('ammo_cells', 19.2, 0, -20.6);
    // ammo on terraces and bridges
    arena._addItem('ammo_shells', 7.5, W, -25.2);
    arena._addItem('ammo_shells', -7.5, W, 25.2);
    arena._addItem('ammo_rockets', -8.0, W, -25.2);
    arena._addItem('ammo_rockets', 8.0, W, 25.2);
    arena._addItem('ammo_slugs', -14.0, W, -25.2);
    arena._addItem('ammo_slugs', 14.0, W, 25.2);
    arena._addItem('ammo_slugs', 23, W, -17.2);
    arena._addItem('ammo_slugs', -23, W, 17.2);
    arena._addItem('ammo_cells', 14.0, W, -25.2);
    arena._addItem('ammo_cells', -14.0, W, 25.2);
    arena._addItem('ammo_cells', 23, W, 1.4);
    arena._addItem('ammo_cells', -23, W, 3.0);
  }

  // ------------------------------------------------------------------ spawn points
  function buildSpawns(arena) {
    const raw = [
      // ground ring around the temple
      [-5.4, 0, -13.6], [5.4, 0, -13.6], [5.4, 0, 13.6], [-5.4, 0, 13.6],
      [-16.0, 0, -11.6], [16.0, 0, 11.6], [16.2, 0, -6.0], [-16.2, 0, 6.0],
      [0, 0, -19.4], [0, 0, 19.4], [-15.4, 0, 16.4], [15.4, 0, -16.4],
      [-9.2, 0, 10.6], [9.2, 0, -10.6],
      // temple lower tier ring
      [8.8, 0.54, 0], [-8.8, 0.54, 0], [0, 0.54, 8.8], [0, 0.54, -8.8],
      // north and south terraces
      [-16.0, WY, -25.0], [-5.0, WY, -25.0], [5.0, WY, -25.0], [16.0, WY, -25.0],
      [-16.0, WY, 25.0], [-5.4, WY, 25.0], [5.4, WY, 25.0], [16.0, WY, 25.0],
      // east and west temple bridges
      [23.0, WY, -19.2], [23.0, WY, 3.4], [-23.0, WY, 19.2], [-23.0, WY, 0.0],
    ];
    for (const [x, y, z] of raw) {
      if (arena.collidesAt(x, y + 0.03, z, 0.47, 1.7)) continue;
      const fh = arena.floorHeightAt(x, z, y + 0.6, 0.05);
      if (fh < y - 0.12) continue;
      arena.spawnPoints.push({ x, y: y + 0.002, z, yaw: arena.pickSpawnYaw(x, y + 0.002, z), node: -1 });
    }
  }

  // ------------------------------------------------------------------ navigation graph
  function buildNavigation(arena) {
    const nodes = [];
    const adj = [];
    const indexByKey = new Map();
    const addNode = (x, y, z, type, key) => {
      const id = nodes.length;
      nodes.push({ id, x, y, z, type, edges: [] });
      adj.push([]);
      if (key) indexByKey.set(key, id);
      return id;
    };
    const addEdge = (a, b, type, directed) => {
      if (a === b || a === undefined || b === undefined || a < 0 || b < 0) return;
      if (adj[a].some((e) => e.to === b)) return;
      const A = nodes[a], B = nodes[b];
      const dist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
      const cost = type === 'pad' ? dist * 0.55 : dist;
      adj[a].push({ to: b, type: type || 'walk', cost });
      nodes[a].edges.push(b);
      if (!directed) {
        adj[b].push({ to: a, type: type || 'walk', cost });
        nodes[b].edges.push(a);
      }
    };
    const r3 = (v) => Math.round(v * 100) / 100;
    const gy = 0.003, wy = WY + 0.003, ty = TY + 0.003;

    // ---------------------------------------------------------- 1. ground grid (step 3.0)
    const coords = [];
    for (let i = 0; i <= 16; i++) coords.push(-24 + i * 3.0);
    for (const z of coords) {
      for (const x of coords) {
        if (arena.collidesAt(x, gy + 0.07, z, 0.31, 1.66)) continue;
        const fh = arena.floorHeightAt(x, z, gy + 0.6, 0.05);
        if (fh < gy - 0.1 || Math.abs(fh) > 0.06) continue;
        if (Math.abs(x) < 9.6 && Math.abs(z) < 9.6) continue;
        let nearPad = false;
        for (const p of L.pads) if (Math.hypot(p.x - x, p.z - z) < 1.3) { nearPad = true; break; }
        if (nearPad) continue;
        addNode(x, gy, z, 'ground', 'g:' + r3(x) + ':' + r3(z));
      }
    }

    // ---------------------------------------------------------- 2. temple tier rings (16 points per tier)
    const ringIds = [];
    for (let k = 0; k < 4; k++) {
      const s = L.tiers[k].hw - 0.8;
      const y = L.tiers[k].y + 0.003;
      const pts = [
        [s, 0], [s, s / 2], [s, s], [s / 2, s], [0, s], [-s / 2, s], [-s, s], [-s, s / 2],
        [-s, 0], [-s, -s / 2], [-s, -s], [-s / 2, -s], [0, -s], [s / 2, -s], [s, -s], [s, -s / 2],
      ];
      const ids = [];
      for (let i = 0; i < pts.length; i++) {
        const id = addNode(pts[i][0], y, pts[i][1], 'temple', 'tr:' + k + ':' + i);
        ids.push(id);
      }
      for (let i = 0; i < ids.length; i++) addEdge(ids[i], ids[(i + 1) % ids.length], 'walk');
      ringIds.push(ids);
    }
    // step up between tiers at the four edge midpoints
    for (let k = 0; k < 3; k++) {
      for (const i of [0, 4, 8, 12]) addEdge(ringIds[k][i], ringIds[k + 1][i], 'stair');
    }
    // ground approaches to tier 1
    const footMap = { 0: [10.6, 0], 4: [0, 10.6], 8: [-10.6, 0], 12: [0, -10.6] };
    for (const i of [0, 4, 8, 12]) {
      const [fx, fz] = footMap[i];
      const f = addNode(fx, gy, fz, 'tfoot', 'tfoot:' + i);
      addEdge(f, ringIds[0][i], 'stair');
    }
    // summit platform nodes around the mega-health dais
    const topPts = [[2.0, 0], [0, 2.0], [-2.0, 0], [0, -2.0]];
    const topIds = topPts.map((p, i) => addNode(p[0], ty, p[1], 'platform', 'top:' + i));
    for (let i = 0; i < 4; i++) addEdge(topIds[i], topIds[(i + 1) % 4], 'walk');
    addEdge(ringIds[3][0], topIds[0], 'stair');
    addEdge(ringIds[3][4], topIds[1], 'stair');
    addEdge(ringIds[3][8], topIds[2], 'stair');
    addEdge(ringIds[3][12], topIds[3], 'stair');

    // ---------------------------------------------------------- 3. terrace lanes
    const laneX = [-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24];
    for (let i = 0; i < laneX.length; i++) {
      addNode(laneX[i], wy, -25.1, 'walkway', 'n:' + laneX[i]);
      addNode(laneX[i], wy, 25.1, 'walkway', 's:' + laneX[i]);
    }
    for (let i = 0; i < laneX.length - 1; i++) {
      addEdge(indexByKey.get('n:' + laneX[i]), indexByKey.get('n:' + laneX[i + 1]), 'walk');
      addEdge(indexByKey.get('s:' + laneX[i]), indexByKey.get('s:' + laneX[i + 1]), 'walk');
    }

    // ---------------------------------------------------------- 4. east and west bridge lanes
    const eastZ = [-21, -16, -12, -8, -4, 0, 4];
    const westZ = [-4, 0, 4, 8, 12, 16, 21];
    const eIds = eastZ.map((z) => addNode(23, wy, z, 'walkway', 'e:' + z));
    const wIds = westZ.map((z) => addNode(-23, wy, z, 'walkway', 'w:' + z));
    for (let i = 0; i < eIds.length - 1; i++) addEdge(eIds[i], eIds[i + 1], 'walk');
    for (let i = 0; i < wIds.length - 1; i++) addEdge(wIds[i], wIds[i + 1], 'walk');
    addEdge(indexByKey.get('n:24'), eIds[0], 'walk');
    addEdge(indexByKey.get('s:-24'), wIds[wIds.length - 1], 'walk');

    // ---------------------------------------------------------- 5. staircases (step nodes named 'pstep')
    const st = L.stairs;
    {
      let prev = indexByKey.get('e:4');
      for (let k = 1; k <= st.steps; k++) {
        const z = 6 + (k - 0.5) * st.run;
        const y = WY - k * st.rise + 0.003;
        const id = addNode(23, y, z, 'pstep', 'est:' + k);
        addEdge(prev, id, 'stair');
        prev = id;
      }
      const foot = addNode(23, gy, 13.7, 'pfoot', 'efoot');
      addEdge(prev, foot, 'stair');
    }
    {
      let prev = indexByKey.get('w:-4');
      for (let k = 1; k <= st.steps; k++) {
        const z = -6 - (k - 0.5) * st.run;
        const y = WY - k * st.rise + 0.003;
        const id = addNode(-23, y, z, 'pstep', 'wst:' + k);
        addEdge(prev, id, 'stair');
        prev = id;
      }
      const foot = addNode(-23, gy, -13.7, 'pfoot', 'wfoot');
      addEdge(prev, foot, 'stair');
    }

    // ---------------------------------------------------------- 6. jump pads and their landing nodes
    const padNodes = {};
    for (const p of L.pads) {
      const pid = addNode(p.x, gy, p.z, 'pad', 'pad:' + p.id);
      const land = addNode(p.tx, p.ty + 0.003, p.tz, 'padland', 'land:' + p.id);
      addEdge(pid, land, 'pad', true);
      padNodes[p.id] = pid;
      let best = -1, bd = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (nd.type !== 'walkway' || Math.abs(nd.y - (p.ty + 0.003)) > 0.05) continue;
        const d = Math.hypot(nd.x - p.tx, nd.z - p.tz);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) addEdge(land, best, 'walk');
    }

    const start = indexByKey.get('g:0:-12') !== undefined ? indexByKey.get('g:0:-12') : undefined;
    RA.finalizeNavigation(arena, { nodes, adj, indexByKey, extra: { padNodes }, startNode: start });
  }

  // ------------------------------------------------------------------ per-frame animation
  function update(arena, dt, tt) {
    if (arena.brazierLights) {
      for (let i = 0; i < arena.brazierLights.length; i++) {
        const b = arena.brazierLights[i];
        const f = 0.88 + 0.09 * Math.sin(tt * 9.3 + b.phase) + 0.05 * Math.sin(tt * 17.7 + b.phase * 2.1);
        b.light.intensity = b.base * f;
      }
    }
    if (arena.flames) {
      for (let i = 0; i < arena.flames.length; i++) {
        const f = arena.flames[i];
        const w = Math.sin(tt * 11.5 + f.phase);
        const w2 = Math.sin(tt * 15.7 + f.phase * 1.7);
        f.obj.scale.set(1 + 0.07 * w2, 1 + 0.17 * w + 0.06 * w2, 1 + 0.07 * w);
        f.obj.rotation.y = tt * 0.8 + f.phase;
      }
    }
    if (arena.fireflies) {
      arena.fireflies.rotation.y += dt * 0.014;
      arena.fireflies.position.y = Math.sin(tt * 0.42) * 0.35;
    }
    if (arena.mist) {
      for (let i = 0; i < arena.mist.length; i++) {
        const m = arena.mist[i];
        m.sp.position.x = m.x + Math.sin(tt * 0.09 + m.phase) * 2.0;
        m.sp.position.z = m.z + Math.cos(tt * 0.07 + m.phase * 1.3) * 1.7;
        m.sp.material.opacity = m.base * (0.82 + 0.18 * Math.sin(tt * 0.27 + m.phase));
      }
    }
    if (arena.vines) updateVines(arena, tt);
    if (arena.sun) {
      arena.sun.intensity = 2.45;
    }
  }

  // ------------------------------------------------------------------ entry point
  function build(arena) {
    arena.static = new T.Group();
    arena.static.name = 'static';
    arena.root.add(arena.static);
    arena.flames = [];
    arena.vineData = [];
    arena.cols = L.columns;
    arena.menuCam = { r: 22.5, y: 11.8, yAmp: 1.6, lookY: 4.2, lookAmp: 0.4, fov: 60, speed: 0.045 };
    makeJungleTextures(arena);
    makeMaterials(arena);
    buildSky(arena);
    buildLights(arena);
    buildGroundAndWalls(arena);
    buildTemple(arena);
    buildTerrace(arena, -1);
    buildTerrace(arena, 1);
    buildWing(arena, 1);
    buildWing(arena, -1);
    buildGroundRuins(arena);
    buildVegetation(arena);
    buildVineInstances(arena);
    buildJumpPads(arena);
    buildItems(arena);
    buildSpawns(arena);
  }

  RA.JungleMap = { build, buildNavigation, update, layout: L };
})();
