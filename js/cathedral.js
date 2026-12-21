/* RIFT ARENA – Smältkatedralen: en gotisk katedral över en lavabassäng.
 *
 * Kartan är byggd runt ett upphöjt mittkors (2,5 m) med fyra broarmar över fyra lavafält.
 * Runt bassängen löper ett ambulatorium på marknivå; norr och söder finns två läktare (4,8 m)
 * med egna trappor, och fyra jump pads ger snabba vägar upp. Två portaler binder ihop
 * nordvästra och sydöstra hörnet. All geometri, kollision och navigationsnät delar layouten i L.
 */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;
  const HUB_Y = RA.CATHEDRAL_HUB_Y || 2.5;
  const GAL_Y = RA.CATHEDRAL_GAL_Y || 4.8;
  const LAVA_Y = RA.CATHEDRAL_LAVA_Y || -1.16;
  const WALL = 31;
  const BASIN = 17.5;
  const HUB_HALF = 5.85;
  const ARM_HALF = 2.7;
  const STAIR_RUN = 0.55;
  const STAIR_STEPS = 8;
  const STAIR_RISE = HUB_Y / STAIR_STEPS;
  const STAIR_START = 20.0;
  const STAIR_FOOT = STAIR_START + STAIR_RUN * STAIR_STEPS; // 24.4

  // ------------------------------------------------------------------ layout
  // Everything that gameplay, collision, navigation and the schematic rely on lives here.
  const L = {
    wall: WALL, basin: BASIN, hubY: HUB_Y, galleryY: GAL_Y, lavaY: LAVA_Y,
    hubHalf: HUB_HALF, armHalf: ARM_HALF, bridgeEnd: BASIN, landingEnd: STAIR_START,
    stair: { start: STAIR_START, steps: STAIR_STEPS, rise: STAIR_RISE, run: STAIR_RUN, foot: STAIR_FOOT },
    gallery: {
      x1: -14, x2: 14, backN: -30.7, frontN: -26.9, backS: 30.7, frontS: 26.9,
      laneZ: 28.8, steps: 10, rise: GAL_Y / 10, run: 0.42, footX: 18.2,
    },
    arms: [
      { id: 'n', dx: 0, dz: -1 },
      { id: 'e', dx: 1, dz: 0 },
      { id: 's', dx: 0, dz: 1 },
      { id: 'w', dx: -1, dz: 0 },
    ],
    pads: [
      { id: 'nw', x: -8.4, z: -22.4, tx: -8.4, ty: GAL_Y, tz: -28.8, color: 0xffb13a },
      { id: 'ne', x: 8.4, z: -22.4, tx: 8.4, ty: GAL_Y, tz: -28.8, color: 0x3fe6ff },
      { id: 'sw', x: -8.4, z: 22.4, tx: -8.4, ty: GAL_Y, tz: 28.8, color: 0x3fe6ff },
      { id: 'se', x: 8.4, z: 22.4, tx: 8.4, ty: GAL_Y, tz: 28.8, color: 0xffb13a },
    ],
    portals: [
      { id: 'a', x: -27.2, z: -27.2, to: 'b' },
      { id: 'b', x: 27.2, z: 27.2, to: 'a' },
    ],
    items: {
      weapons: [
        ['weapon_rocket', -25.5, 0, -8.3],
        ['weapon_rail', 25.5, 0, -8.3],
        ['weapon_lightning', -23.8, 0, 22.4],
        ['weapon_plasma', 0, GAL_Y, -28.8],
        ['weapon_shotgun', -11.0, 0, -25.3],
        ['weapon_shotgun', 11.0, 0, 25.3],
      ],
      health: [
        ['health_mega', 0, HUB_Y, 0],
        ['health_small', 0, 0, -28.5],
        ['health_small', 0, 0, 28.5],
        ['health_small', -24.4, 0, 17.2],
        ['health_small', 24.4, 0, 17.2],
        ['health_small', -27.9, 0, -15.4],
        ['health_small', 27.9, 0, -15.4],
        ['health_small', -10.5, GAL_Y, 28.8],
      ],
      armor: [
        ['armor_heavy', 0, GAL_Y, 28.8],
        ['armor_shard', -28.4, 0, 18.6],
        ['armor_shard', 28.4, 0, 18.6],
        ['armor_shard', -24.5, 0, -19.7],
        ['armor_shard', 24.5, 0, -19.7],
      ],
      ammo: [
        ['ammo_shells', -12.2, 0, -23.6],
        ['ammo_shells', 12.2, 0, 23.6],
        ['ammo_shells', -4.4, 0, -28.6],
        ['ammo_shells', 4.4, 0, 28.6],
        ['ammo_rockets', -28.0, 0, -5.2],
        ['ammo_rockets', -21.8, 0, -11.6],
        ['ammo_slugs', 28.0, 0, -5.2],
        ['ammo_slugs', 21.8, 0, -11.6],
        ['ammo_slugs', 10.5, GAL_Y, 28.8],
        ['ammo_cells', -27.2, 0, 22.8],
        ['ammo_cells', -20.4, 0, 22.8],
        ['ammo_cells', -10.5, GAL_Y, -28.8],
        ['ammo_cells', 10.5, GAL_Y, -28.8],
      ],
    },
    spawns: [
      // ground ambulatory
      [-9.0, 0, -27.8], [9.0, 0, -27.8], [-9.0, 0, 27.8], [9.0, 0, 27.8],
      [-21.8, 0, -21.2], [21.8, 0, -21.2], [-19.0, 0, 24.8], [19.0, 0, 24.8],
      [-6.6, 0, -20.8], [6.6, 0, -20.8], [-6.6, 0, 20.8], [6.6, 0, 20.8],
      [-28.7, 0, 5.8], [28.7, 0, 5.8], [-28.7, 0, -2.2], [28.7, 0, -2.2],
      [-10.8, 0, 28.1], [10.8, 0, 28.1], [-20.8, 0, -27.9], [20.8, 0, -27.9],
      // bridge arms and landings
      [-1.5, HUB_Y, -9.2], [1.5, HUB_Y, -9.2], [-1.5, HUB_Y, 9.2], [1.5, HUB_Y, 9.2],
      [-9.2, HUB_Y, -1.5], [-9.2, HUB_Y, 1.5], [9.2, HUB_Y, -1.5], [9.2, HUB_Y, 1.5],
      [-1.5, HUB_Y, -18.7], [1.5, HUB_Y, -18.7], [-1.5, HUB_Y, 18.7], [1.5, HUB_Y, 18.7],
      [-18.7, HUB_Y, -1.5], [-18.7, HUB_Y, 1.5], [18.7, HUB_Y, -1.5], [18.7, HUB_Y, 1.5],
      // galleries
      [-4.2, GAL_Y, -28.9], [4.2, GAL_Y, -28.9], [-4.2, GAL_Y, 28.9], [4.2, GAL_Y, 28.9],
    ],
  };

  // ------------------------------------------------------------------ small utilities
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  const rr = (rnd, a, b) => a + rnd() * (b - a);
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function canvasTex(w, h, paint, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    paint(g, w, h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = Math.min(8, RA.texAniso || 4);
    if (repeat !== undefined) tex.repeat.set(repeat, repeat);
    return tex;
  }

  // Soft, wrapping paint blob: keeps tiling stone/iron textures free from hard seams.
  function blob(g, w, h, x, y, r, rgb, alpha) {
    for (let ox = -w; ox <= w; ox += w) {
      for (let oy = -h; oy <= h; oy += h) {
        const px = x + ox, py = y + oy;
        if (px + r < 0 || px - r > w || py + r < 0 || py - r > h) continue;
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
        gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr;
        g.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
  }

  function setUV(geo, su, sv) {
    const uv = geo.attributes.uv;
    if (!uv) return geo;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    uv.needsUpdate = true;
    return geo;
  }

  // ------------------------------------------------------------------ procedural textures
  const STONE_PAL = ['#6a5b50', '#766458', '#5e5148', '#806c5e', '#574b44', '#6d5e53', '#897465', '#61544b'];
  const DARK_STONE = ['#4c413b', '#453b36', '#54463f', '#3d3531', '#5a4b42'];

  function drawStone(g, w, h) {
    const rnd = seeded(606);
    g.fillStyle = '#302823';
    g.fillRect(0, 0, w, h);
    const rows = 9;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rr(rnd, 0, 90);
      const y = r * rh;
      while (x < w) {
        const bw = rr(rnd, 88, 205);
        const x0 = Math.max(0, x), x1 = Math.min(w, x + bw);
        if (x1 > x0) {
          const base = pick(rnd, STONE_PAL);
          const gr = g.createLinearGradient(0, y, 0, y + rh);
          gr.addColorStop(0, base);
          gr.addColorStop(0.48, base);
          gr.addColorStop(1, 'rgba(10,8,8,0.44)');
          g.fillStyle = gr;
          g.fillRect(x0 + 1.5, y + 1.5, x1 - x0 - 3, rh - 3);
          // top-left bevel + bottom shadow
          g.strokeStyle = 'rgba(255,225,185,0.09)';
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(x0 + 3, y + 2); g.lineTo(x1 - 4, y + 2); g.stroke();
          g.strokeStyle = 'rgba(0,0,0,0.46)';
          g.beginPath(); g.moveTo(x0 + 3, y + rh - 2.5); g.lineTo(x1 - 4, y + rh - 2.5); g.stroke();
          // pitted/chipped surface
          for (let k = 0; k < 14; k++) {
            const px = rr(rnd, x0 + 5, x1 - 5), py = rr(rnd, y + 4, y + rh - 4);
            g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,200,0.055)';
            g.beginPath(); g.ellipse(px, py, rr(rnd, 1, 6), rr(rnd, 1, 3), rr(rnd, 0, 3), 0, 6.3); g.fill();
          }
          // a few old fissures
          if (rnd() < 0.34) {
            g.strokeStyle = 'rgba(8,6,6,0.58)';
            g.lineWidth = rr(rnd, 1, 2.2);
            let px = rr(rnd, x0 + 10, x1 - 10), py = rr(rnd, y + 5, y + rh - 8);
            g.beginPath(); g.moveTo(px, py);
            for (let k = 0; k < 5; k++) {
              px += rr(rnd, -16, 16); py += rr(rnd, 4, 13);
              g.lineTo(clamp(px, x0 + 4, x1 - 4), clamp(py, y + 4, y + rh - 4));
            }
            g.stroke();
          }
        }
        x += bw;
      }
      g.fillStyle = 'rgba(5,4,4,0.64)';
      g.fillRect(0, y, w, 2);
    }
    // soot, damp and smoke staining
    for (let i = 0; i < 26; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 50, 160), rnd() > 0.25 ? '8,6,6' : '88,39,22', (0.08 + rnd() * 0.18).toFixed(2));
    for (let i = 0; i < 9; i++) {
      const x = rnd() * w;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(4,3,3,0.42)'); gr.addColorStop(0.7, 'rgba(4,3,3,0.08)'); gr.addColorStop(1, 'rgba(4,3,3,0)');
      g.fillStyle = gr; g.fillRect(x, 0, rr(rnd, 10, 42), h);
    }
    // fine grain
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,232,200,0.04)' : 'rgba(0,0,0,0.10)';
      g.fillRect(rnd() * w, rnd() * h, rr(rnd, 1, 3), rr(rnd, 1, 2));
    }
    // warm dust catching the furnace glow near the top
    const topGlow = g.createLinearGradient(0, 0, 0, h * 0.45);
    topGlow.addColorStop(0, 'rgba(200,92,44,0.10)'); topGlow.addColorStop(1, 'rgba(200,92,44,0)');
    g.fillStyle = topGlow; g.fillRect(0, 0, w, h * 0.45);
  }

  function drawFloor(g, w, h) {
    const rnd = seeded(617);
    g.fillStyle = '#221c19';
    g.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let iy = 0; iy < n; iy++) {
      for (let ix = 0; ix < n; ix++) {
        const x = ix * s, y = iy * s;
        const pal = ['#5d4e42', '#51443b', '#695649', '#493e37', '#604f43', '#716053'];
        g.fillStyle = pick(rnd, pal);
        g.fillRect(x + 4, y + 4, s - 8, s - 8);
        // subtle stone veining
        for (let k = 0; k < 10; k++) {
          g.strokeStyle = rnd() > 0.5 ? 'rgba(255,220,180,0.045)' : 'rgba(0,0,0,0.18)';
          g.lineWidth = rr(rnd, 0.6, 2);
          g.beginPath();
          let px = x + rr(rnd, 8, s - 8), py = y + rr(rnd, 8, s - 8);
          g.moveTo(px, py);
          for (let j = 0; j < 4; j++) { px += rr(rnd, -30, 30); py += rr(rnd, -24, 24); g.lineTo(clamp(px, x + 6, x + s - 6), clamp(py, y + 6, y + s - 6)); }
          g.stroke();
        }
        // tarnished brass frame inlay
        g.strokeStyle = 'rgba(126,91,45,0.55)';
        g.lineWidth = 3;
        g.strokeRect(x + 14, y + 14, s - 28, s - 28);
        g.strokeStyle = 'rgba(255,185,90,0.16)';
        g.lineWidth = 1;
        g.strokeRect(x + 18, y + 18, s - 36, s - 36);
        // corner quatrefoil marks
        g.save(); g.translate(x + 27, y + 27); g.rotate(Math.PI / 4);
        g.fillStyle = 'rgba(150,105,50,0.55)'; g.fillRect(-5, -5, 10, 10);
        g.restore();
        g.save(); g.translate(x + s - 27, y + s - 27); g.rotate(Math.PI / 4);
        g.fillStyle = 'rgba(150,105,50,0.55)'; g.fillRect(-5, -5, 10, 10);
        g.restore();
        // dark centre medallion
        g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 5;
        g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.19, 0, 6.3); g.stroke();
        g.strokeStyle = 'rgba(212,155,84,0.21)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.19, 0, 6.3); g.stroke();
        g.strokeStyle = 'rgba(190,76,30,0.25)';
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 4 + Math.PI / 8;
          g.beginPath(); g.moveTo(x + s / 2 + Math.cos(a) * 12, y + s / 2 + Math.sin(a) * 12);
          g.lineTo(x + s / 2 + Math.cos(a) * s * 0.17, y + s / 2 + Math.sin(a) * s * 0.17); g.stroke();
        }
      }
    }
    // grout and soot
    g.strokeStyle = 'rgba(6,5,5,0.8)'; g.lineWidth = 7;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
    }
    for (let i = 0; i < 22; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 40, 150), '6,5,5', (0.08 + rnd() * 0.16).toFixed(2));
    for (let i = 0; i < 10; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 30, 90), '128,64,28', (0.04 + rnd() * 0.08).toFixed(2));
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = rnd() > 0.7 ? 'rgba(255,150,62,0.22)' : 'rgba(0,0,0,0.13)';
      g.fillRect(rnd() * w, rnd() * h, rr(rnd, 1, 2.5), rr(rnd, 1, 2));
    }
  }

  function drawDeck(g, w, h) {
    const rnd = seeded(628);
    g.fillStyle = '#2b2521'; g.fillRect(0, 0, w, h);
    // iron-bound stone tile with a gilded, red-glowing rune band
    g.fillStyle = '#4d4036'; g.fillRect(9, 9, w - 18, h - 18);
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = rnd() > 0.5 ? 'rgba(255,214,164,0.06)' : 'rgba(0,0,0,0.2)';
      g.lineWidth = rr(rnd, 1, 3);
      g.beginPath(); let px = rnd() * w, py = rnd() * h; g.moveTo(px, py);
      for (let k = 0; k < 3; k++) { px += rr(rnd, -60, 60); py += rr(rnd, -40, 40); g.lineTo(px, py); }
      g.stroke();
    }
    g.strokeStyle = '#0c0a09'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = 'rgba(160,104,50,0.86)'; g.lineWidth = 4; g.strokeRect(21, 21, w - 42, h - 42);
    g.strokeStyle = 'rgba(255,166,74,0.22)'; g.lineWidth = 1.5; g.strokeRect(28, 28, w - 56, h - 56);
    // central eight-point star / sanctus mark
    g.save(); g.translate(w / 2, h / 2);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.fillStyle = i % 2 ? 'rgba(175,103,42,0.55)' : 'rgba(105,65,34,0.62)';
      g.beginPath(); g.moveTo(0, -28); g.lineTo(12, 0); g.lineTo(0, 28); g.lineTo(-12, 0); g.closePath(); g.fill();
    }
    g.fillStyle = '#1a1513'; g.beginPath(); g.arc(0, 0, 24, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(255,154,60,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 24, 0, 6.3); g.stroke();
    g.fillStyle = 'rgba(255,158,56,0.85)'; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill();
    g.restore();
    // rivets at the corners
    for (const [rx, ry] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) {
      g.fillStyle = '#0b0909'; g.beginPath(); g.arc(rx, ry, 8, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(170,120,62,0.72)'; g.beginPath(); g.arc(rx - 2, ry - 2, 4, 0, 6.3); g.fill();
    }
    for (let i = 0; i < 18; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 18, 80), '5,4,4', (0.08 + rnd() * 0.16).toFixed(2));
  }

  function drawIron(g, w, h) {
    const rnd = seeded(639);
    g.fillStyle = '#1a1b1d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      g.strokeStyle = rnd() > 0.5 ? 'rgba(190,185,170,0.055)' : 'rgba(0,0,0,0.24)';
      g.lineWidth = rr(rnd, 0.6, 2.2);
      g.beginPath(); let px = rnd() * w, py = rnd() * h; g.moveTo(px, py);
      for (let k = 0; k < 3; k++) { px += rr(rnd, -50, 50); py += rr(rnd, -18, 18); g.lineTo(px, py); }
      g.stroke();
    }
    for (let i = 0; i < 20; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 22, 90), '122,57,24', (0.1 + rnd() * 0.2).toFixed(2));
    // riveted band
    for (let y of [74, 438]) {
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, y, w, 22);
      for (let x = 20; x < w; x += 46) {
        g.fillStyle = '#090909'; g.beginPath(); g.arc(x, y + 11, 7, 0, 6.3); g.fill();
        g.fillStyle = 'rgba(166,127,78,0.7)'; g.beginPath(); g.arc(x - 2, y + 9, 3.2, 0, 6.3); g.fill();
      }
    }
    for (let i = 0; i < 26; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 20, 80), '6,6,7', (0.08 + rnd() * 0.16).toFixed(2));
  }

  function drawWood(g, w, h) {
    const rnd = seeded(650);
    g.fillStyle = '#21130d'; g.fillRect(0, 0, w, h);
    const planks = 5, pw = w / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      g.fillStyle = pick(rnd, ['#3a2116', '#321c13', '#42261a', '#2c1810', '#3d2217']);
      g.fillRect(x + 2, 0, pw - 4, h);
      for (let k = 0; k < 28; k++) {
        g.strokeStyle = rnd() > 0.5 ? 'rgba(255,190,120,0.05)' : 'rgba(0,0,0,0.24)';
        g.lineWidth = rr(rnd, 0.7, 2.4);
        g.beginPath();
        let px = x + rr(rnd, 5, pw - 5), py = rnd() * h;
        g.moveTo(px, py);
        for (let j = 0; j < 5; j++) { px += rr(rnd, -5, 5); py += rr(rnd, 18, 48); g.lineTo(px, py); }
        g.stroke();
      }
      g.fillStyle = 'rgba(4,2,1,0.7)'; g.fillRect(x, 0, 2, h);
      // iron nails
      for (let y = 40; y < h; y += 150) {
        g.fillStyle = '#0a0807'; g.beginPath(); g.arc(x + 14, y, 4, 0, 6.3); g.fill();
        g.beginPath(); g.arc(x + pw - 14, y, 4, 0, 6.3); g.fill();
      }
    }
    for (let i = 0; i < 14; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 24, 100), '6,4,3', (0.1 + rnd() * 0.18).toFixed(2));
  }

  // Pointed-arch window helper used by both the glass painting and the stone window frames.
  function archOutline(g, x, y, w, h, inset) {
    const pad = inset === undefined ? 0 : inset;
    const l = x + pad, r = x + w - pad, top = y + pad, bot = y + h - pad;
    const spring = top + (bot - top) * 0.43;
    g.beginPath();
    g.moveTo(l, bot);
    g.lineTo(l, spring);
    g.quadraticCurveTo(l + w * 0.07, spring - (spring - top) * 0.62, x + w * 0.5, top);
    g.quadraticCurveTo(r - w * 0.07, spring - (spring - top) * 0.62, r, spring);
    g.lineTo(r, bot);
    g.closePath();
  }

  const GLASS_PALETTES = {
    amber: ['#ffb642', '#ff8a1f', '#ffd47a', '#da4c17', '#f6e3b3', '#b32c12', '#ffbf55', '#78210f'],
    ember: ['#ff6e1f', '#ffa13a', '#e13a12', '#ffd36e', '#9c1e0e', '#f8b35c', '#6b1a0e', '#ff8b2b'],
    violet: ['#6636ff', '#9a62ff', '#4f7cff', '#c5a3ff', '#ee7dff', '#2d34b8', '#8ea2ff', '#442393'],
    blue: ['#1da8e8', '#3fe6ff', '#6a7dff', '#d2f5ff', '#2c6acb', '#8d5cff', '#1b5c99', '#63b8ff'],
    rose: ['#ff7a35', '#ffc15c', '#a72e20', '#46b6d9', '#f3e6c0', '#6e3fa7', '#e74b23', '#2c87b0'],
  };

  function drawLancet(g, w, h, palette, seed) {
    const rnd = seeded(seed);
    g.clearRect(0, 0, w, h);
    g.save();
    archOutline(g, 0, 0, w, h, 0);
    g.clip();
    // deep night glass base with a warm/cool centre bloom
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#1a1318'); gr.addColorStop(0.4, '#26202d'); gr.addColorStop(1, '#120f14');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.44;
    const bloom = g.createRadialGradient(cx, cy, 10, cx, cy, h * 0.55);
    bloom.addColorStop(0, 'rgba(255,235,190,0.6)'); bloom.addColorStop(0.34, 'rgba(255,170,80,0.24)'); bloom.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bloom; g.fillRect(0, 0, w, h);
    // leaded mosaic panes
    const cols = 5, rows = 15;
    for (let r = 0; r < rows; r++) {
      const y0 = (r / rows) * h;
      for (let c = 0; c < cols; c++) {
        const x0 = (c / cols) * w + (r % 2 ? w / cols * 0.5 : 0);
        const pw = w / cols, ph = h / rows;
        g.fillStyle = pick(rnd, palette);
        g.globalAlpha = 0.42 + rnd() * 0.42;
        g.beginPath();
        g.moveTo(x0 + 2, y0 + 2);
        g.lineTo(x0 + pw - 2, y0 + 2 + rr(rnd, 0, 5));
        g.lineTo(x0 + pw - 2 + rr(rnd, -8, 8), y0 + ph - 2);
        g.lineTo(x0 + 2 + rr(rnd, -8, 8), y0 + ph - 2);
        g.closePath(); g.fill();
      }
    }
    g.globalAlpha = 1;
    // lead lines
    g.strokeStyle = 'rgba(7,7,9,0.92)'; g.lineWidth = 6;
    for (let c = 1; c < 5; c++) { g.beginPath(); g.moveTo(w * c / 5, 0); g.lineTo(w * c / 5, h); g.stroke(); }
    for (let r = 1; r < rows; r++) { g.beginPath(); g.moveTo(0, h * r / rows); g.lineTo(w, h * r / rows); g.stroke(); }
    // central figure / sacred flame motif
    g.save();
    g.translate(w / 2, h * 0.44);
    const shape = new Path2D();
    shape.moveTo(0, -h * 0.19);
    shape.bezierCurveTo(w * 0.22, -h * 0.06, w * 0.2, h * 0.11, 0, h * 0.18);
    shape.bezierCurveTo(-w * 0.2, h * 0.11, -w * 0.22, -h * 0.06, 0, -h * 0.19);
    g.fillStyle = 'rgba(255,240,190,0.34)'; g.fill(shape);
    g.strokeStyle = 'rgba(13,10,11,0.9)'; g.lineWidth = 9; g.stroke(shape);
    g.beginPath(); g.moveTo(0, -h * 0.14); g.lineTo(0, h * 0.14); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.11, h * 0.01); g.lineTo(w * 0.11, h * 0.01); g.stroke();
    g.restore();
    // diamond medallions down the sides
    for (let k = 0; k < 4; k++) {
      for (const sx of [0.19, 0.81]) {
        const dx = w * sx, dy = h * (0.22 + k * 0.2);
        g.save(); g.translate(dx, dy); g.rotate(Math.PI / 4);
        g.fillStyle = pick(rnd, palette); g.globalAlpha = 0.8; g.fillRect(-w * 0.054, -w * 0.054, w * 0.108, w * 0.108);
        g.globalAlpha = 1; g.strokeStyle = 'rgba(8,7,8,0.9)'; g.lineWidth = 5; g.strokeRect(-w * 0.054, -w * 0.054, w * 0.108, w * 0.108);
        g.restore();
      }
    }
    // inner border of small clear/amber glass
    g.strokeStyle = 'rgba(8,7,8,0.92)'; g.lineWidth = 14;
    archOutline(g, 10, 10, w - 20, h - 20, 0); g.stroke();
    g.strokeStyle = 'rgba(255,236,190,0.25)'; g.lineWidth = 3;
    archOutline(g, 18, 18, w - 36, h - 36, 0); g.stroke();
    // highlights / light spill
    const hi = g.createLinearGradient(0, 0, w, h);
    hi.addColorStop(0, 'rgba(255,250,230,0.24)'); hi.addColorStop(0.35, 'rgba(255,240,210,0)'); hi.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = hi; g.fillRect(0, 0, w, h);
    g.restore();
    // soot gathering at the sill
    g.save(); archOutline(g, 0, 0, w, h, 0); g.clip();
    const sill = g.createLinearGradient(0, h * 0.8, 0, h);
    sill.addColorStop(0, 'rgba(5,4,5,0)'); sill.addColorStop(1, 'rgba(5,4,5,0.68)');
    g.fillStyle = sill; g.fillRect(0, h * 0.8, w, h * 0.2);
    g.restore();
  }

  function drawRose(g, w, h, palette, seed) {
    const rnd = seeded(seed);
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = w * 0.47;
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.clip();
    const gr = g.createRadialGradient(cx, cy, R * 0.08, cx, cy, R);
    gr.addColorStop(0, '#fff1c2'); gr.addColorStop(0.16, '#ffd47e'); gr.addColorStop(0.42, '#ad3b18');
    gr.addColorStop(0.68, '#37171b'); gr.addColorStop(1, '#0c0b10');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const petals = 16;
    for (let ring = 0; ring < 3; ring++) {
      const r0 = R * (0.16 + ring * 0.25), r1 = R * (0.36 + ring * 0.24);
      const count = ring === 0 ? 8 : ring === 1 ? 12 : 16;
      for (let i = 0; i < count; i++) {
        const a0 = (i / count) * Math.PI * 2 + ring * 0.16;
        const a1 = ((i + 1) / count) * Math.PI * 2 + ring * 0.16;
        const am = (a0 + a1) / 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0);
        g.quadraticCurveTo(cx + Math.cos(a0 + 0.11) * r1 * 1.08, cy + Math.sin(a0 + 0.11) * r1 * 1.08,
          cx + Math.cos(am) * r1, cy + Math.sin(am) * r1);
        g.quadraticCurveTo(cx + Math.cos(a1 - 0.11) * r1 * 1.08, cy + Math.sin(a1 - 0.11) * r1 * 1.08,
          cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0);
        g.closePath();
        g.fillStyle = pick(rnd, palette);
        g.globalAlpha = 0.56 + rnd() * 0.34;
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(7,7,9,0.94)'; g.lineWidth = ring === 0 ? 11 : 8; g.stroke();
      }
    }
    // spokes and hub
    g.strokeStyle = 'rgba(6,6,8,0.95)'; g.lineWidth = 10;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.16, cy + Math.sin(a) * R * 0.16);
      g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
    }
    g.fillStyle = '#1a1012'; g.beginPath(); g.arc(cx, cy, R * 0.18, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(255,226,170,0.75)'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, R * 0.16, 0, 6.3); g.stroke();
    g.fillStyle = 'rgba(255,245,210,0.92)'; g.beginPath(); g.arc(cx, cy, R * 0.07, 0, 6.3); g.fill();
    // dark centre glyph (an inverted flame / rift mark)
    g.strokeStyle = 'rgba(14,10,12,0.9)'; g.lineWidth = 7;
    g.beginPath(); g.arc(cx, cy - R * 0.02, R * 0.09, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - R * 0.09); g.lineTo(cx, cy - R * 0.22); g.stroke();
    g.restore();
    // stone ring and tracery lobes around the rose
    g.strokeStyle = '#0b0909'; g.lineWidth = w * 0.035; g.beginPath(); g.arc(cx, cy, R + w * 0.01, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(170,115,62,0.85)'; g.lineWidth = w * 0.009; g.beginPath(); g.arc(cx, cy, R + w * 0.028, 0, 6.3); g.stroke();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.fillStyle = i % 3 ? 'rgba(141,88,42,0.8)' : 'rgba(255,166,72,0.6)';
      g.beginPath(); g.arc(cx + Math.cos(a) * (R + w * 0.012), cy + Math.sin(a) * (R + w * 0.012), w * 0.011, 0, 6.3); g.fill();
    }
  }

  function drawRuneCircle(g, w, h) {
    const rnd = seeded(671);
    g.clearRect(0, 0, w, h);
    const c = w / 2, R = w * 0.46;
    g.save(); g.translate(c, c);
    g.shadowColor = '#2bd9ff'; g.shadowBlur = 18;
    const ink = '#8ff2ff';
    g.strokeStyle = ink; g.lineCap = 'round';
    for (const [r, lw] of [[0.97, 5], [0.9, 2.4], [0.75, 3.2], [0.56, 2.2], [0.33, 2.8]]) {
      g.lineWidth = lw; g.beginPath(); g.arc(0, 0, R * r, 0, 6.3); g.stroke();
    }
    // eight-point compass star
    g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      g.beginPath(); g.moveTo(Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32);
      g.lineTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); g.stroke();
      g.beginPath(); g.moveTo(Math.cos(a + 0.2) * R * 0.72, Math.sin(a + 0.2) * R * 0.72);
      g.lineTo(Math.cos(a + 0.55) * R * 0.86, Math.sin(a + 0.55) * R * 0.86);
      g.lineTo(Math.cos(a + 0.25) * R * 0.9, Math.sin(a + 0.25) * R * 0.9); g.stroke();
    }
    // two interlocking triangles
    for (const rot of [0, Math.PI]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = rot + i * Math.PI * 2 / 3 - Math.PI / 2;
        const x = Math.cos(a) * R * 0.56, y = Math.sin(a) * R * 0.56;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.stroke();
    }
    // rune tick marks around the rim
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2;
      const r1 = R * 0.9, r2 = R * (i % 4 === 0 ? 0.98 : 0.94);
      g.lineWidth = i % 4 === 0 ? 4.2 : 2.2;
      g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke();
    }
    // invented glyphs in the outer band
    g.lineWidth = 3.2;
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * Math.PI * 2;
      const rr0 = R * 0.81;
      g.save(); g.translate(Math.cos(a) * rr0, Math.sin(a) * rr0); g.rotate(a + Math.PI / 2);
      const gs = R * 0.048;
      g.beginPath();
      if (i % 4 === 0) { g.moveTo(-gs, -gs); g.lineTo(0, gs); g.lineTo(gs, -gs); g.moveTo(-gs * 0.5, 0); g.lineTo(gs * 0.5, 0); }
      else if (i % 4 === 1) { g.moveTo(-gs, gs); g.lineTo(-gs, -gs); g.lineTo(gs, 0); g.lineTo(-gs, gs); }
      else if (i % 4 === 2) { g.arc(0, 0, gs * 0.7, 0.4, 5.7); g.moveTo(-gs, 0); g.lineTo(gs, 0); }
      else { g.moveTo(-gs, -gs); g.lineTo(gs, gs); g.moveTo(gs, -gs); g.lineTo(-gs, gs); g.strokeRect(-gs * 0.5, -gs * 0.5, gs, gs); }
      g.stroke(); g.restore();
    }
    // central sigil
    g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, R * 0.17, 0, 6.3); g.stroke();
    g.beginPath(); g.moveTo(0, -R * 0.2); g.quadraticCurveTo(R * 0.12, -R * 0.06, 0, R * 0.07);
    g.quadraticCurveTo(-R * 0.12, -R * 0.06, 0, -R * 0.2); g.stroke();
    g.restore();
  }

  function drawBanner(g, w, h) {
    const rnd = seeded(682);
    g.clearRect(0, 0, w, h);
    // tattered cloth silhouette
    g.beginPath();
    g.moveTo(w * 0.1, 0); g.lineTo(w * 0.9, 0);
    g.lineTo(w * 0.9, h * 0.86);
    g.lineTo(w * 0.78, h * 0.94); g.lineTo(w * 0.68, h * 0.88); g.lineTo(w * 0.56, h);
    g.lineTo(w * 0.44, h * 0.91); g.lineTo(w * 0.31, h * 0.97); g.lineTo(w * 0.22, h * 0.89);
    g.lineTo(w * 0.1, h * 0.95); g.closePath();
    const cloth = g.createLinearGradient(0, 0, w, h);
    cloth.addColorStop(0, '#5c1617'); cloth.addColorStop(0.4, '#8d261d'); cloth.addColorStop(0.7, '#5c1516'); cloth.addColorStop(1, '#371012');
    g.fillStyle = cloth; g.fill();
    g.save(); g.clip();
    // folds
    for (let i = 0; i < 8; i++) {
      const x = w * (0.14 + i * 0.1);
      const gr = g.createLinearGradient(x, 0, x + 34, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.5, 'rgba(255,170,120,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = gr; g.fillRect(x, 0, 42, h);
    }
    // gilded borders
    g.strokeStyle = '#d59c46'; g.lineWidth = 8; g.strokeRect(w * 0.14, 18, w * 0.72, h * 0.82);
    g.strokeStyle = 'rgba(255,222,154,0.55)'; g.lineWidth = 2; g.strokeRect(w * 0.18, 30, w * 0.64, h * 0.74);
    // sigil: a sunburst cross with a molten eye
    g.save(); g.translate(w * 0.5, h * 0.39);
    g.strokeStyle = '#e7aa4e'; g.fillStyle = '#e7aa4e'; g.lineWidth = 9;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      g.beginPath(); g.moveTo(Math.cos(a) * w * 0.23, Math.sin(a) * w * 0.23);
      g.lineTo(Math.cos(a) * w * 0.33, Math.sin(a) * w * 0.33); g.stroke();
    }
    g.beginPath(); g.arc(0, 0, w * 0.2, 0, 6.3); g.fillStyle = '#1b0b0c'; g.fill();
    g.strokeStyle = '#e7aa4e'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, w * 0.2, 0, 6.3); g.stroke();
    g.fillStyle = '#ffb14a';
    g.beginPath(); g.moveTo(0, -w * 0.14); g.quadraticCurveTo(w * 0.13, 0, 0, w * 0.14); g.quadraticCurveTo(-w * 0.13, 0, 0, -w * 0.14); g.fill();
    g.fillStyle = '#2b0d0d'; g.beginPath(); g.ellipse(0, 0, w * 0.035, w * 0.095, 0, 0, 6.3); g.fill();
    g.fillStyle = '#fff0c2'; g.beginPath(); g.arc(0, -w * 0.035, w * 0.02, 0, 6.3); g.fill();
    g.restore();
    // stitched rune rows
    g.fillStyle = 'rgba(240,188,104,0.68)'; g.font = '700 ' + Math.round(w * 0.11) + 'px Georgia, serif';
    g.textAlign = 'center';
    const rows = ['ᚱᛁᚠᛏ', 'ᛟᚱᛞᛟ', 'ᛞᛟᛗᛁᚾᚢᛋ'];
    for (let r = 0; r < rows.length; r++) g.fillText(rows[r], w * 0.5, h * (0.64 + r * 0.07));
    // soot & ash
    for (let i = 0; i < 12; i++) blob(g, w, h, rnd() * w, rnd() * h, rr(rnd, 20, 90), '10,6,6', (0.06 + rnd() * 0.16).toFixed(2));
    g.restore();
  }

  function drawRuneBand(g, w, h) {
    const rnd = seeded(693);
    g.clearRect(0, 0, w, h);
    g.save();
    g.shadowColor = '#ff5c1a'; g.shadowBlur = 16;
    g.strokeStyle = '#ff9b45'; g.fillStyle = '#ff9b45';
    g.lineCap = 'round';
    // border rails
    g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.16, 12); g.lineTo(w * 0.16, h - 12); g.stroke();
    g.beginPath(); g.moveTo(w * 0.84, 12); g.lineTo(w * 0.84, h - 12); g.stroke();
    const glyphs = 11;
    for (let i = 0; i < glyphs; i++) {
      const cy = 44 + i * (h - 88) / (glyphs - 1);
      g.save(); g.translate(w * 0.5, cy); g.rotate(rr(rnd, -0.08, 0.08));
      const s = w * 0.2;
      g.lineWidth = 7;
      g.beginPath();
      const kind = i % 6;
      if (kind === 0) { g.moveTo(-s, -s); g.lineTo(0, 0); g.lineTo(-s, s); g.moveTo(0, 0); g.lineTo(s, s); g.lineTo(s, -s); }
      else if (kind === 1) { g.moveTo(s, -s); g.lineTo(-s, -s); g.lineTo(-s, 0); g.lineTo(s, 0); g.lineTo(s, s); g.lineTo(-s, s); }
      else if (kind === 2) { g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(-s, -s * 0.5); g.lineTo(0, 0); g.lineTo(s, -s * 0.5); g.moveTo(-s, s * 0.5); g.lineTo(s, s * 0.5); }
      else if (kind === 3) { g.moveTo(-s, s); g.lineTo(s, -s); g.moveTo(s, -s); g.lineTo(s, s); g.moveTo(-s, -s); g.lineTo(-s, s); g.lineTo(s, s); }
      else if (kind === 4) { g.arc(0, 0, s * 0.75, 0.4, 5.7); g.moveTo(0, -s); g.lineTo(0, s); g.moveTo(-s * 0.7, 0); g.lineTo(s * 0.7, 0); }
      else { g.moveTo(s, -s); g.lineTo(-s, 0); g.lineTo(s, s); g.moveTo(-s, 0); g.lineTo(0, 0); }
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  function drawSmoke(g, w, h) {
    g.clearRect(0, 0, w, h);
    const rnd = seeded(704);
    for (let i = 0; i < 28; i++) {
      const x = w * (0.5 + rr(rnd, -0.3, 0.3)), y = h * (0.5 + rr(rnd, -0.3, 0.3)), r = rr(rnd, 18, 65);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,' + (0.07 + rnd() * 0.1).toFixed(2) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // fade at edges so the sprite never shows a square
    const edge = g.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.5);
    edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.9)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = edge; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }

  function drawFlame(g, w, h) {
    g.clearRect(0, 0, w, h);
    // A soft teardrop flame: pale core, amber body and a wide ember halo.
    const halo = g.createRadialGradient(w * 0.5, h * 0.58, 2, w * 0.5, h * 0.58, w * 0.5);
    halo.addColorStop(0, 'rgba(255,170,70,0.55)'); halo.addColorStop(0.45, 'rgba(255,95,25,0.18)'); halo.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = halo; g.fillRect(0, 0, w, h);
    const body = g.createLinearGradient(0, h * 0.12, 0, h * 0.94);
    body.addColorStop(0, 'rgba(255,120,24,0)');
    body.addColorStop(0.22, 'rgba(255,114,22,0.82)');
    body.addColorStop(0.6, 'rgba(255,168,48,0.96)');
    body.addColorStop(1, 'rgba(255,90,18,0)');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.05);
    g.bezierCurveTo(w * 0.7, h * 0.3, w * 0.88, h * 0.58, w * 0.66, h * 0.84);
    g.quadraticCurveTo(w * 0.5, h * 0.99, w * 0.34, h * 0.84);
    g.bezierCurveTo(w * 0.12, h * 0.58, w * 0.3, h * 0.3, w * 0.5, h * 0.05);
    g.closePath(); g.fill();
    const core = g.createRadialGradient(w * 0.5, h * 0.68, 1, w * 0.5, h * 0.68, w * 0.22);
    core.addColorStop(0, 'rgba(255,252,220,0.98)'); core.addColorStop(0.45, 'rgba(255,220,130,0.7)'); core.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = core; g.beginPath(); g.ellipse(w * 0.5, h * 0.67, w * 0.2, h * 0.2, 0, 0, 6.3); g.fill();
  }

  function drawPortal(g, w, h) {
    const rnd = seeded(715);
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = w * 0.49;
    g.save(); g.translate(cx, cy);
    // deep violet-blue vortex
    const bg = g.createRadialGradient(0, 0, 2, 0, 0, R);
    bg.addColorStop(0, 'rgba(240,252,255,1)'); bg.addColorStop(0.18, 'rgba(130,240,255,0.98)');
    bg.addColorStop(0.42, 'rgba(45,116,220,0.92)'); bg.addColorStop(0.72, 'rgba(46,24,112,0.86)'); bg.addColorStop(1, 'rgba(5,5,15,0.9)');
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill();
    // spiral arms
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = k % 2 ? 'rgba(150,245,255,0.62)' : 'rgba(147,122,255,0.55)';
      g.lineWidth = 5 - k * 0.6;
      g.shadowColor = '#63e5ff'; g.shadowBlur = 14;
      g.beginPath();
      for (let i = 0; i <= 56; i++) {
        const t = i / 56;
        const a = k * Math.PI * 2 / 5 + t * 3.1;
        const r = R * (0.06 + t * 0.87);
        const px = Math.cos(a) * r * (1.0 - 0.12 * Math.sin(a * 2 + k));
        const py = Math.sin(a) * r * 0.92;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    g.shadowBlur = 0;
    // glowing flecks spiralling in
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.28, r = R * (0.2 + rnd() * 0.68);
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(100,235,255,0.7)';
      g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, rr(rnd, 0.8, 3.2), 0, 6.3); g.fill();
    }
    // outer rune rim
    g.strokeStyle = '#b7f7ff'; g.lineWidth = 5; g.globalAlpha = 0.9;
    g.beginPath(); g.arc(0, 0, R * 0.94, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(180,230,255,0.4)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, R * 0.86, 0, 6.3); g.stroke();
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.283;
      g.strokeStyle = i % 2 ? '#ebd6b3' : '#9ff4ff'; g.lineWidth = i % 4 === 0 ? 5 : 2.5;
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.87, Math.sin(a) * R * 0.87);
      g.lineTo(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93);
      g.stroke();
    }
    // bright event-horizon ring and centre
    const ring = g.createRadialGradient(0, 0, R * 0.16, 0, 0, R * 0.32);
    ring.addColorStop(0, 'rgba(255,255,255,0.95)'); ring.addColorStop(0.4, 'rgba(190,250,255,0.75)'); ring.addColorStop(1, 'rgba(100,200,255,0)');
    g.fillStyle = ring; g.beginPath(); g.arc(0, 0, R * 0.32, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(245,253,255,0.97)'; g.beginPath(); g.arc(0, 0, R * 0.11, 0, 6.3); g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ textures & materials
  function makeTextures(arena) {
    const ct = {};
    ct.stone = canvasTex(1024, 1024, drawStone);
    ct.floor = canvasTex(1024, 1024, drawFloor);
    ct.deck = canvasTex(512, 512, drawDeck);
    ct.iron = canvasTex(512, 512, drawIron);
    ct.wood = canvasTex(512, 512, drawWood);
    ct.glassAmber = canvasTex(512, 1024, (g, w, h) => drawLancet(g, w, h, GLASS_PALETTES.amber, 711));
    ct.glassEmber = canvasTex(512, 1024, (g, w, h) => drawLancet(g, w, h, GLASS_PALETTES.ember, 722));
    ct.glassViolet = canvasTex(512, 1024, (g, w, h) => drawLancet(g, w, h, GLASS_PALETTES.violet, 733));
    ct.glassBlue = canvasTex(512, 1024, (g, w, h) => drawLancet(g, w, h, GLASS_PALETTES.blue, 744));
    ct.roseGold = canvasTex(1024, 1024, (g, w, h) => drawRose(g, w, h, GLASS_PALETTES.rose, 755));
    ct.roseBlue = canvasTex(1024, 1024, (g, w, h) => drawRose(g, w, h, ['#3a7cff', '#62d2ff', '#8f6aff', '#ffc27a', '#1b2f8e', '#47f0ff', '#8a4bca', '#db5a35'], 766));
    ct.rune = canvasTex(1024, 1024, drawRuneCircle);
    ct.banner = canvasTex(512, 1024, drawBanner);
    ct.runeBand = canvasTex(256, 1024, drawRuneBand);
    ct.smoke = canvasTex(256, 256, drawSmoke);
    ct.flame = canvasTex(128, 256, drawFlame);
    ct.portal = canvasTex(512, 512, drawPortal);
    ct.smoke.wrapS = ct.smoke.wrapT = T.ClampToEdgeWrapping;
    ct.rune.wrapS = ct.rune.wrapT = T.ClampToEdgeWrapping;
    ct.banner.wrapS = ct.banner.wrapT = T.ClampToEdgeWrapping;
    ct.runeBand.wrapS = ct.runeBand.wrapT = T.ClampToEdgeWrapping;
    ct.flame.wrapS = ct.flame.wrapT = T.ClampToEdgeWrapping;
    ct.portal.wrapS = ct.portal.wrapT = T.ClampToEdgeWrapping;
    ct.glassAmber.wrapS = ct.glassAmber.wrapT = T.ClampToEdgeWrapping;
    ct.glassEmber.wrapS = ct.glassEmber.wrapT = T.ClampToEdgeWrapping;
    ct.glassViolet.wrapS = ct.glassViolet.wrapT = T.ClampToEdgeWrapping;
    ct.glassBlue.wrapS = ct.glassBlue.wrapT = T.ClampToEdgeWrapping;
    ct.roseGold.wrapS = ct.roseGold.wrapT = T.ClampToEdgeWrapping;
    ct.roseBlue.wrapS = ct.roseBlue.wrapT = T.ClampToEdgeWrapping;
    arena.ct = ct;
  }

  function makeMaterials(arena) {
    const ct = arena.ct;
    const std = (o) => new T.MeshStandardMaterial(o);
    const cm = {};
    cm.stone = std({ name: 'cath-stone', map: ct.stone, color: 0xf0e4d6, roughness: 0.83, metalness: 0.08 });
    cm.stoneDark = std({ name: 'cath-stone-dark', map: ct.stone, color: 0xbeb2a8, roughness: 0.9, metalness: 0.06 });
    cm.stoneWarm = std({ name: 'cath-stone-warm', map: ct.stone, color: 0xffe0c0, roughness: 0.78, metalness: 0.07 });
    cm.floor = std({ name: 'cath-floor', map: ct.floor, color: 0xffeee2, roughness: 0.68, metalness: 0.18 });
    cm.deck = std({ name: 'cath-deck', map: ct.deck, color: 0xffeedd, roughness: 0.58, metalness: 0.28 });
    cm.iron = std({ name: 'cath-iron', map: ct.iron, color: 0xe0d7ce, roughness: 0.5, metalness: 0.68 });
    cm.ironDark = std({ name: 'cath-iron-dark', map: ct.iron, color: 0x9f9892, roughness: 0.55, metalness: 0.72 });
    cm.rust = std({ name: 'cath-rust', map: ct.iron, color: 0xe6a070, roughness: 0.64, metalness: 0.45 });
    cm.wood = std({ name: 'cath-wood', map: ct.wood, color: 0xf0d2b8, roughness: 0.7, metalness: 0.06 });
    cm.woodDark = std({ name: 'cath-wood-dark', map: ct.wood, color: 0xa88b78, roughness: 0.78, metalness: 0.06 });
    cm.brass = std({ name: 'cath-brass', color: 0xb9883f, roughness: 0.34, metalness: 0.86, emissive: 0x2a1504, emissiveIntensity: 0.5 });
    cm.goldGlow = std({ name: 'cath-gold-glow', color: 0xffb85c, roughness: 0.4, metalness: 0.6, emissive: 0xff7a20, emissiveIntensity: 0.85 });
    cm.candle = std({ name: 'cath-candle', color: 0xf3ddb0, roughness: 0.58, metalness: 0.02, emissive: 0x6b3c15, emissiveIntensity: 0.22 });
    cm.coal = std({ name: 'cath-coal', color: 0x1c0d08, roughness: 0.92, metalness: 0.1, emissive: 0xff4d12, emissiveIntensity: 1.0 });
    cm.cauldron = std({ name: 'cath-cauldron', map: ct.iron, color: 0xc79564, roughness: 0.5, metalness: 0.6, emissive: 0x3a1606, emissiveIntensity: 0.75 });
    cm.glowForge = new T.MeshBasicMaterial({ name: 'cath-forge-glow', color: 0xff7a2a, toneMapped: false, fog: false });
    cm.far = std({ name: 'cath-far', map: ct.stone, color: 0xb09584, roughness: 1, metalness: 0, fog: true });
    cm.farWarm = std({ name: 'cath-far-warm', map: ct.stone, color: 0xcaa288, roughness: 1, metalness: 0, fog: true });
    cm.farGlow = new T.MeshBasicMaterial({ name: 'cath-far-glow', color: 0xff7e2e, toneMapped: false, fog: true });
    cm.flesh = std({ name: 'cath-statue', color: 0x6e675f, roughness: 0.92, metalness: 0.04 });
    cm.red = std({ name: 'cath-velvet', color: 0x601517, roughness: 0.9, metalness: 0.02 });
    cm.black = std({ name: 'cath-black', color: 0x060607, roughness: 0.8, metalness: 0.2 });
    cm.basic = {
      amber: new T.MeshBasicMaterial({ color: 0xff932e, toneMapped: false, fog: false }),
      ember: new T.MeshBasicMaterial({ color: 0xff5a1c, toneMapped: false, fog: false }),
      cyan: new T.MeshBasicMaterial({ color: 0x4feaff, toneMapped: false, fog: false }),
      ice: new T.MeshBasicMaterial({ color: 0xb9f7ff, toneMapped: false, fog: false }),
      violet: new T.MeshBasicMaterial({ color: 0x9e7cff, toneMapped: false, fog: false }),
      white: new T.MeshBasicMaterial({ color: 0xfff1cf, toneMapped: false, fog: false }),
      dimAmber: new T.MeshBasicMaterial({ color: 0x7a3a17, toneMapped: false, fog: false }),
      dimCyan: new T.MeshBasicMaterial({ color: 0x1a7188, toneMapped: false, fog: false }),
    };
    cm.glowLine = new T.MeshBasicMaterial({ name: 'cath-glow-line', color: 0xff8b34, toneMapped: false, fog: false });
    cm.flameOuter = new T.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    cm.flameMid = new T.MeshBasicMaterial({ color: 0xffb73c, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    cm.flameCore = new T.MeshBasicMaterial({ color: 0xfff4c4, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    cm.flameOuterSprite = new T.SpriteMaterial({ map: ct.flame, color: 0xffc06a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    cm.flameCoreSprite = new T.SpriteMaterial({ map: ct.flame, color: 0xfff3d2, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const glassMat = (map, name) => new T.MeshBasicMaterial({ name, map, transparent: false, alphaTest: 0.1, side: T.DoubleSide, toneMapped: false, fog: false, depthWrite: true });
    cm.glassAmber = glassMat(ct.glassAmber, 'cath-glass-amber');
    cm.glassEmber = glassMat(ct.glassEmber, 'cath-glass-ember');
    cm.glassViolet = glassMat(ct.glassViolet, 'cath-glass-violet');
    cm.glassBlue = glassMat(ct.glassBlue, 'cath-glass-blue');
    cm.roseGold = glassMat(ct.roseGold, 'cath-rose-gold');
    cm.roseBlue = glassMat(ct.roseBlue, 'cath-rose-blue');
    cm.rune = new T.MeshBasicMaterial({ name: 'cath-rune', map: ct.rune, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide });
    cm.rune.userData.noBatch = true;
    cm.runeSoft = new T.MeshBasicMaterial({ name: 'cath-rune-soft', map: ct.rune, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide });
    cm.runeSoft.userData.noBatch = true;
    cm.banner = new T.MeshStandardMaterial({ name: 'cath-banner', map: ct.banner, transparent: true, alphaTest: 0.08, side: T.DoubleSide, roughness: 0.86, metalness: 0.05, color: 0xffffff });
    cm.banner.userData.noBatch = true;
    cm.runeBand = new T.MeshBasicMaterial({ name: 'cath-rune-band', map: ct.runeBand, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide });
    cm.runeBand.userData.noBatch = true;
    cm.portal = new T.MeshBasicMaterial({ name: 'cath-portal', map: ct.portal, transparent: true, opacity: 0.96, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide });
    cm.portal.userData.noBatch = true;
    cm.smokeTex = ct.smoke;
    arena.cmat = cm;
  }

  // ------------------------------------------------------------------ geometry helpers
  function addMesh(arena, geo, mat, x, y, z, o) {
    const opt = o || {};
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (opt.rx) m.rotation.x = opt.rx;
    if (opt.ry) m.rotation.y = opt.ry;
    if (opt.rz) m.rotation.z = opt.rz;
    if (opt.cast) m.castShadow = true;
    if (opt.receive) m.receiveShadow = true;
    if (opt.noBatch) m.userData.noBatch = true;
    if (opt.opacity !== undefined) m.material.opacity = opt.opacity;
    (opt.parent || arena.static).add(m);
    return m;
  }
  function box(arena, w, h, d, mat, x, y, z, o) {
    const opt = o || {};
    return addMesh(arena, new T.BoxGeometry(w, h, d), mat, x, y, z, Object.assign({ cast: true, receive: true }, opt));
  }
  function cyl(arena, rt, rb, h, seg, mat, x, y, z, o) {
    const opt = o || {};
    return addMesh(arena, new T.CylinderGeometry(rt, rb, h, seg || 12), mat, x, y, z, Object.assign({ cast: true, receive: true }, opt));
  }
  function cone(arena, r, h, seg, mat, x, y, z, o) {
    const opt = o || {};
    return addMesh(arena, new T.ConeGeometry(r, h, seg || 8), mat, x, y, z, Object.assign({ cast: true, receive: true }, opt));
  }
  function sphere(arena, r, mat, x, y, z, o) {
    const opt = o || {};
    return addMesh(arena, new T.SphereGeometry(r, opt.ws || 14, opt.hs || 10), mat, x, y, z, Object.assign({ cast: true, receive: true }, opt));
  }
  function torus(arena, r, tube, mat, x, y, z, o) {
    const opt = o || {};
    const geo = new T.TorusGeometry(r, tube, opt.radial || 8, opt.tubular || 28, opt.arc || Math.PI * 2);
    return addMesh(arena, geo, mat, x, y, z, Object.assign({ cast: true, receive: true }, opt));
  }
  function plane(arena, w, h, mat, x, y, z, o) {
    const opt = o || {};
    const geo = new T.PlaneGeometry(w, h);
    if (opt.uv) setUV(geo, opt.uv[0], opt.uv[1]);
    return addMesh(arena, geo, mat, x, y, z, Object.assign({ receive: true }, opt));
  }
  function floorPlane(arena, w, d, mat, x, y, z, o) {
    const opt = o || {};
    const geo = new T.PlaneGeometry(w, d);
    if (opt.uv) setUV(geo, opt.uv[0], opt.uv[1]);
    return addMesh(arena, geo, mat, x, y, z, Object.assign({ rx: -Math.PI / 2, receive: true }, opt));
  }
  function tube(arena, points, radius, mat, o) {
    const opt = o || {};
    const curve = new T.CatmullRomCurve3(points, false, 'catmullrom', 0.35);
    const geo = new T.TubeGeometry(curve, opt.segments || 28, radius, opt.radial || 7, false);
    return addMesh(arena, geo, mat, 0, 0, 0, Object.assign({ cast: true, receive: true }, opt));
  }
  function pipeRun(arena, pts, radius, mat) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 0.01) continue;
      const g = new T.CylinderGeometry(radius, radius, len, 12, 1, false);
      const m = new T.Mesh(g, mat);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx / len, dy / len, dz / len));
      m.castShadow = true; m.receiveShadow = true;
      arena.static.add(m);
      if (i < pts.length - 2) sphere(arena, radius * 1.16, mat, b[0], b[1], b[2], { ws: 12, hs: 8 });
    }
    for (const e of [pts[0], pts[pts.length - 1]]) {
      sphere(arena, radius * 1.2, mat, e[0], e[1], e[2], { ws: 12, hs: 8 });
    }
  }

  // ------------------------------------------------------------------ sky, far skyline & light
  function buildSky(arena) {
    const skyMat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec3 vDir;',
        'uniform float uTime;',
        'float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }',
        'float vnoise(vec3 p) {',
        '  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  float n = mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),',
        '                mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);',
        '  return n;',
        '}',
        'float fbm(vec3 p) {',
        '  float v = 0.0; float a = 0.52;',
        '  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.07 + vec3(9.2, 4.1, 3.7); a *= 0.5; }',
        '  return v;',
        '}',
        'void main() {',
        '  vec3 d = normalize(vDir);',
        '  float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);',
        '  vec3 col = mix(vec3(0.34, 0.085, 0.032), vec3(0.075, 0.026, 0.026), smoothstep(0.46, 0.7, h));',
        '  col = mix(col, vec3(0.008, 0.008, 0.014), smoothstep(0.66, 0.97, h));',
        '  // rose-gold furnace glow low on the horizon',
        '  float g1 = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(0.0, 0.0, -1.0))), 0.0), 5.0);',
        '  float g2 = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(0.8, 0.0, 0.55))), 0.0), 7.0);',
        '  float low = smoothstep(0.42, 0.53, h) * (1.0 - smoothstep(0.54, 0.74, h));',
        '  col += vec3(1.15, 0.36, 0.09) * g1 * low * 1.25;',
        '  col += vec3(0.95, 0.22, 0.07) * g2 * low * 0.9;',
        '  // rolling smoke lit from below',
        '  vec3 q = d * 2.4 + vec3(1.2, 0.7, 3.1);',
        '  q.x += uTime * 0.006; q.z -= uTime * 0.004;',
        '  float n = fbm(q);',
        '  float n2 = fbm(q * 2.4 + vec3(8.0, 2.0, 1.0) + uTime * 0.008);',
        '  float cloud = smoothstep(0.34, 0.74, n * 0.76 + n2 * 0.24);',
        '  float belly = 1.0 - smoothstep(0.42, 0.78, h);',
        '  vec3 smokeCol = mix(vec3(0.018, 0.014, 0.017), vec3(0.38, 0.12, 0.045), belly * 0.85);',
        '  smokeCol += vec3(0.42, 0.13, 0.04) * smoothstep(0.56, 0.9, n2) * (0.25 + 0.5 * belly);',
        '  col = mix(col, smokeCol, cloud * 0.86);',
        '  // sharp ember-lit rims on a few high clouds',
        '  float rim = smoothstep(0.68, 0.76, n) * (1.0 - smoothstep(0.76, 0.84, n));',
        '  col += vec3(0.72, 0.19, 0.045) * rim * 0.5;',
        '  // ash specks and far embers drifting in the hot air',
        '  vec3 sp = d * 190.0; vec3 cell = floor(sp); float rnd = hash(cell);',
        '  if (rnd > 0.9962) {',
        '    vec3 f = fract(sp) - 0.5;',
        '    float s = smoothstep(0.32, 0.0, length(f));',
        '    float tw = 0.55 + 0.45 * sin(uTime * 1.1 + rnd * 90.0);',
        '    col += vec3(1.0, 0.43, 0.12) * s * tw * (0.5 + 0.5 * smoothstep(0.1, 0.5, h));',
        '  }',
        '  // far-off sheet lightning behind the smoke',
        '  float fl = pow(max(0.0, sin(uTime * 0.33 + 1.7)), 24.0);',
        '  col += vec3(0.55, 0.33, 0.26) * fl * smoothstep(0.42, 0.7, n) * 0.5;',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    const sky = new T.Mesh(new T.SphereGeometry(430, 40, 26), skyMat);
    sky.renderOrder = -100;
    sky.frustumCulled = false;
    arena.root.add(sky);
    arena.sky = sky;
  }

  // A distant, soot-eaten Gothic skyline rising behind the nave walls. It only exists for the
  // silhouette: the towers sit 18–35 m beyond the outer walls and have no collision.
  function buildSkyline(arena) {
    const cm = arena.cmat;
    const addTower = (x, z, w, h, spireH, warm) => {
      const mat = warm ? cm.farWarm : cm.far;
      box(arena, w * 1.34, 3.2, w * 1.34, mat, x, 1.6, z, { cast: false, receive: false });
      box(arena, w, h, w, mat, x, h / 2, z, { cast: false, receive: false });
      for (const yy of [h * 0.3, h * 0.56, h * 0.8]) box(arena, w * 1.12, 0.85, w * 1.12, cm.far, x, yy, z, { cast: false, receive: false });
      // corner buttresses
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(arena, w * 0.23, h * 0.86, w * 0.23, mat, x + sx * w * 0.52, h * 0.43, z + sz * w * 0.52, { cast: false, receive: false });
        cone(arena, w * 0.16, 5.2, 5, cm.farWarm, x + sx * w * 0.52, h * 0.86 + 2.6, z + sz * w * 0.52, { cast: false, receive: false });
      }
      // broach spire
      cone(arena, w * 0.7, spireH, 8, mat, x, h + spireH / 2, z, { cast: false, receive: false });
      cone(arena, w * 0.22, spireH * 0.42, 6, cm.farWarm, x, h + spireH * 0.95, z, { cast: false, receive: false });
      // ember slits, visible through the smoke
      for (const s of [-1, 1]) {
        box(arena, 0.45, h * 0.16, w * 0.12, cm.farGlow, x + s * w * 0.26, h * 0.58, z + w * 0.506, { cast: false, receive: false });
        box(arena, w * 0.12, h * 0.13, 0.45, cm.farGlow, x + w * 0.506, h * 0.55, z + s * w * 0.24, { cast: false, receive: false });
      }
    };
    // North: twin facades and a broken central nave
    addTower(-21, -48, 7.6, 34, 16, false);
    addTower(21, -48, 7.6, 34, 16, false);
    addTower(0, -58, 12.5, 26, 13, true);
    // South: the organ side towers, lower and heavier
    addTower(-23, 49, 8.2, 30, 15, true);
    addTower(23, 49, 8.2, 30, 15, true);
    addTower(0, 58, 14.5, 23, 11, false);
    // East: furnace stacks and a crooked spire
    addTower(49, -23, 7.8, 36, 15, false);
    addTower(54, 3, 10.5, 43, 20, true);
    addTower(51, 27, 8.2, 30, 14, false);
    // West: the old abbey skyline
    addTower(-49, -24, 8.0, 32, 15, false);
    addTower(-54, 1, 10.2, 40, 18, true);
    addTower(-50, 26, 8.0, 34, 16, false);
    // Long, jagged ridge of ruined walls behind the towers so no horizon is empty.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + 0.12;
      const r = 66 + (i % 3) * 5;
      const w = 7 + (i % 4) * 3, h = 12 + ((i * 7) % 17);
      box(arena, w, h, w, cm.far, Math.cos(a) * r, h / 2, Math.sin(a) * r, { cast: false, receive: false, ry: -a });
      cone(arena, w * 0.6, 6 + (i % 5) * 2, 4, cm.far, Math.cos(a) * r, h + 3, Math.sin(a) * r, { cast: false, receive: false, ry: -a + 0.6 });
    }
    // A huge broken rose window glowing on the north facade, above the wall line.
    const farRose = plane(arena, 9.5, 9.5, cm.roseGold, 0, 31.5, -45.0, { ry: 0, cast: false, receive: false });
    farRose.userData.noBatch = true;
    const halo = RA.glowSprite(0xff8a36, 21, 0.25);
    halo.position.set(0, 31.5, -44.2); arena.root.add(halo);
    arena.farHalo = halo;
  }

  function buildLights(arena) {
    const hemi = new T.HemisphereLight(0xc7a490, 0x3a261f, 1.08);
    arena.root.add(hemi);
    const dir = new T.DirectionalLight(0xffd0a8, 2.35);
    dir.position.set(14, 43, 12);
    dir.target.position.set(0, 1.5, 0);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -36; dir.shadow.camera.right = 36;
    dir.shadow.camera.top = 36; dir.shadow.camera.bottom = -36;
    dir.shadow.camera.near = 4; dir.shadow.camera.far = 120;
    dir.shadow.bias = -0.00055;
    dir.shadow.normalBias = 0.05;
    arena.root.add(dir);
    arena.root.add(dir.target);
    arena.sun = dir;
    // A cold fill from the opposite side keeps the stone from sinking into one orange note.
    const fill = new T.DirectionalLight(0x9ba7cf, 0.5);
    fill.position.set(-20, 22, -26);
    fill.target.position.set(0, 3, 0);
    arena.root.add(fill);
    arena.root.add(fill.target);
    arena.fill = fill;
    const point = (color, intensity, dist, x, y, z, decay) => {
      const l = new T.PointLight(color, intensity, dist, decay === undefined ? 1.8 : decay);
      l.position.set(x, y, z);
      arena.root.add(l);
      return l;
    };
    arena.lavaLights = [];
    for (const [x, z, k] of [[-10.2, -10.2, 1.05], [10.2, -10.2, 0.95], [-10.2, 10.2, 0.92], [10.2, 10.2, 1.0]]) {
      const l = point(0xff5a20, 46, 27, x, 0.25, z);
      l.userData.base = l.intensity;
      l.userData.phase = (x + z) * 0.13;
      arena.lavaLights.push(l);
    }
    arena.hubLight = point(0x48dcff, 70, 25, 0, 8.2, 0, 1.9);
    arena.hubLight.userData.base = arena.hubLight.intensity;
    arena.northLight = point(0xffa24e, 52, 29, 0, 12.6, -28.3);
    arena.southLight = point(0x8b7aff, 48, 28, 0, 12.2, 28.2);
    arena.westLight = point(0x7f95ff, 42, 26, -27.0, 8.5, 0.0);
    arena.eastLight = point(0xff7a30, 40, 24, 27.0, 9.0, -19.0);
    arena.accentLights = [arena.northLight, arena.southLight, arena.westLight, arena.eastLight];
  }

  // ------------------------------------------------------------------ fire, smoke, embers
  function addFlame(arena, x, y, z, scale) {
    const s = scale || 1;
    const g = new T.Group();
    g.position.set(x, y, z);
    const outer = new T.Sprite(arena.cmat.flameOuterSprite);
    outer.scale.set(1.42 * s, 2.55 * s, 1); outer.position.y = 0.98 * s;
    g.add(outer);
    arena.root.add(g);
    arena.flames.push({ obj: g, outer, base: s, phase: Math.random() * 6.28, speed: 8.5 + Math.random() * 4.2, halo: 1 });
    return g;
  }

  function addSmoke(arena, x, y, z, size, opacity, color, rise) {
    const mat = new T.SpriteMaterial({
      map: arena.ct.smoke, color: color || 0x5c4036, transparent: true, opacity: opacity === undefined ? 0.14 : opacity,
      depthWrite: false, toneMapped: true, fog: true, rotation: Math.random() * 6.28,
    });
    const sp = new T.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(size, size * 0.75, 1);
    arena.root.add(sp);
    arena.mist.push({ sp, x, y, z, size, base: mat.opacity, phase: Math.random() * 6.28, rise: rise === undefined ? 0.22 : rise, drift: 0.25 + Math.random() * 0.32 });
  }

  function addEmbers(arena) {
    const N = 300;
    const pos = new Float32Array(N * 3);
    const data = [];
    for (let i = 0; i < N; i++) {
      let x, z;
      do { x = rr(Math.random, -15.5, 15.5); z = rr(Math.random, -15.5, 15.5); }
      while (Math.abs(x) < 3.3 || Math.abs(z) < 3.3);
      const y = rr(Math.random, -1.0, 2.2);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      data.push({ x, y, z, vy: 0.35 + Math.random() * 1.1, vx: rr(Math.random, -0.25, 0.25), vz: rr(Math.random, -0.25, 0.25), phase: Math.random() * 6.28, rate: 0.5 + Math.random() * 1.5 });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const mat = new T.PointsMaterial({ map: RA.getTextures().glow, color: 0xff9a44, size: 0.19, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, toneMapped: false, fog: false });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.name = 'lava-embers';
    arena.root.add(pts);
    arena.embers = { pts, data, pos, N };
  }

  // ------------------------------------------------------------------ architecture helpers
  function armPoint(arm, r, lat) {
    const l = lat || 0;
    return { x: arm.dx * r - arm.dz * l, z: arm.dz * r + arm.dx * l };
  }
  function radialBox(arena, arm, r0, r1, lat0, lat1, y0, y1, mat, o) {
    const a = armPoint(arm, r0, lat0), b = armPoint(arm, r1, lat1);
    const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
    const z1 = Math.min(a.z, b.z), z2 = Math.max(a.z, b.z);
    return box(arena, x2 - x1, y1 - y0, z2 - z1, mat, (x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2, o);
  }
  function radialSolid(arena, arm, r0, r1, lat0, lat1, y0, y1) {
    const a = armPoint(arm, r0, lat0), b = armPoint(arm, r1, lat1);
    const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
    const z1 = Math.min(a.z, b.z), z2 = Math.max(a.z, b.z);
    arena._solid(x1, x2, y0, y1, z1, z2);
  }

  // Point on a wall and the rotation that makes a +Z-facing plane/arch look into the room.
  function wallPlacement(wall, along, fromWall) {
    const fw = fromWall || 0;
    if (wall === 'n') return { x: along, z: -WALL + fw, ry: 0 };
    if (wall === 's') return { x: along, z: WALL - fw, ry: Math.PI };
    if (wall === 'e') return { x: WALL - fw, z: along, ry: -Math.PI / 2 };
    return { x: -WALL + fw, z: along, ry: Math.PI / 2 };
  }
  function wallBox(arena, wall, along, fromWall, alongSize, depth, y, h, mat, o) {
    const p = wallPlacement(wall, along, fromWall);
    const ew = wall === 'e' || wall === 'w';
    return box(arena, ew ? depth : alongSize, h, ew ? alongSize : depth, mat, p.x, y, p.z, o);
  }
  function wallSolid(arena, wall, along, fromWall, alongSize, depth, y0, y1) {
    const p = wallPlacement(wall, along, fromWall);
    if (wall === 'n' || wall === 's') {
      arena._solid(p.x - alongSize / 2, p.x + alongSize / 2, y0, y1, p.z - depth / 2, p.z + depth / 2);
    } else {
      arena._solid(p.x - depth / 2, p.x + depth / 2, y0, y1, p.z - alongSize / 2, p.z + alongSize / 2);
    }
  }

  function archPath(path, l, r, bottom, top, springFrac, cusp) {
    const w = r - l;
    const spring = top + (bottom - top) * (springFrac === undefined ? 0.43 : springFrac);
    const c = cusp === undefined ? 0.055 : cusp;
    path.moveTo(l, bottom);
    path.lineTo(l, spring);
    path.quadraticCurveTo(l + w * c, spring - (spring - top) * 0.62, (l + r) / 2, top);
    path.quadraticCurveTo(r - w * c, spring - (spring - top) * 0.62, r, spring);
    path.lineTo(r, bottom);
    path.closePath();
  }

  function archFrameGeo(arena, w, h, jamb, depth) {
    const key = 'af:' + w.toFixed(2) + ':' + h.toFixed(2) + ':' + jamb.toFixed(2) + ':' + depth.toFixed(2);
    if (arena.geoCache[key]) return arena.geoCache[key];
    const j = jamb || 0.36, d = depth || 0.34;
    const outer = new T.Shape();
    archPath(outer, -w / 2 - j, w / 2 + j, -h / 2 - j * 0.7, h / 2 + j * 0.5, 0.43, 0.05);
    const hole = new T.Path();
    archPath(hole, -w / 2, w / 2, -h / 2, h / 2, 0.43, 0.055);
    outer.holes.push(hole);
    const geo = new T.ExtrudeGeometry(outer, { depth: d, bevelEnabled: false, curveSegments: 9, steps: 1 });
    geo.translate(0, 0, -d / 2);
    arena.geoCache[key] = geo;
    return geo;
  }
  function archPanelGeo(arena, w, h) {
    const key = 'ap:' + w.toFixed(2) + ':' + h.toFixed(2);
    if (arena.geoCache[key]) return arena.geoCache[key];
    const shape = new T.Shape();
    archPath(shape, -w / 2, w / 2, -h / 2, h / 2, 0.43, 0.055);
    const geo = new T.ShapeGeometry(shape, 12);
    arena.geoCache[key] = geo;
    return geo;
  }

  // Adds a leaded lancet window and a carved stone surround to a wall.
  function addLancet(arena, wall, along, centerY, w, h, mat, opts) {
    const o = opts || {};
    const cm = arena.cmat;
    const pp = wallPlacement(wall, along, 0.045);
    plane(arena, w, h, mat, pp.x, centerY, pp.z, { ry: pp.ry, cast: false, receive: false });
    const fp = wallPlacement(wall, along, 0.14);
    addMesh(arena, archFrameGeo(arena, w, h, o.jamb === undefined ? 0.3 : o.jamb, 0.34), o.frameMat || cm.stoneWarm, fp.x, centerY, fp.z, { ry: fp.ry, cast: true, receive: true });
    // carved sill with a small brass lip
    wallBox(arena, wall, along, 0.26, w + 0.95, 0.62, centerY - h / 2 - 0.2, 0.24, cm.stoneWarm);
    wallBox(arena, wall, along, 0.5, w + 0.7, 0.12, centerY - h / 2 - 0.075, 0.055, cm.brass);
    // trefoil finial above the apex
    const tp = wallPlacement(wall, along, 0.32);
    sphere(arena, 0.2, o.frameMat || cm.stoneWarm, tp.x, centerY + h / 2 + 0.55, tp.z, { ws: 10, hs: 8 });
    if (o.glow !== false) {
      const gc = o.glowColor === undefined ? 0xff9a46 : o.glowColor;
      const gp = wallPlacement(wall, along, 0.58 + w * 0.12);
      const sp = RA.glowSprite(gc, (o.glowSize || 3.8), 0.12);
      sp.position.set(gp.x, centerY, gp.z);
      sp.material.fog = false;
      arena.root.add(sp);
      arena.anim.signs.push({ sprite: sp, base: 0.12, speed: 1.1 + Math.random() * 0.8, amp: 0.3, phase: Math.random() * 6.28 });
    }
  }

  function addRose(arena, wall, centerY, radius, mat, glowColor, planeSize) {
    const cm = arena.cmat;
    const size = planeSize || radius * 2.02;
    const pp = wallPlacement(wall, 0, 0.08);
    plane(arena, size, size, mat, pp.x, centerY, pp.z, { ry: pp.ry, cast: false, receive: false });
    // two carved stone rings around the rose
    for (const [rr0, tube, mm, fw] of [[radius + 0.1, 0.30, cm.stoneWarm, 0.22], [radius + 0.48, 0.07, cm.brass, 0.32]]) {
      const tp = wallPlacement(wall, 0, fw);
      const ring = torus(arena, rr0, tube, mm, tp.x, centerY, tp.z, { ry: tp.ry, radial: 8, tubular: 48, cast: true, receive: true });
      ring.name = 'rose-ring';
    }
    const gp = wallPlacement(wall, 0, 0.8 + radius * 0.6);
    const sp = RA.glowSprite(glowColor || 0xff9a46, radius * 4.4, 0.22);
    sp.position.set(gp.x, centerY, gp.z);
    sp.material.fog = false;
    arena.root.add(sp);
    arena.anim.signs.push({ sprite: sp, base: 0.22, speed: 0.9, amp: 0.26, phase: Math.random() * 6.28 });
  }

  // A clustered Gothic pier on the inner wall face. Piers are solid; their colliders keep
  // navigation nodes from clipping through them.
  function buildWallPier(arena, wall, along) {
    const cm = arena.cmat;
    const H = 18.4;
    // plinth and base
    wallBox(arena, wall, along, 0.34, 1.7, 1.42, 0.5, 1.0, cm.stoneDark);
    wallBox(arena, wall, along, 0.38, 1.44, 1.28, 1.28, 0.56, cm.stoneWarm);
    wallBox(arena, wall, along, 0.38, 1.56, 1.34, 1.67, 0.22, cm.brass);
    // main shaft
    wallBox(arena, wall, along, 0.34, 1.16, 1.02, 9.2, 14.9, cm.stone);
    // three attached colonnettes facing the room
    for (const lat of [-0.39, 0, 0.39]) {
      const fp = wallPlacement(wall, along + lat, 0.93);
      const ew = wall === 'e' || wall === 'w';
      // A cylinder is built vertically; place by world position on the wall face.
      cyl(arena, 0.135, 0.15, 13.0, 10, cm.stoneWarm, fp.x, 8.95, fp.z, { ws: 10 });
      // colonnette ring bands
      torus(arena, 0.16, 0.045, cm.brass, fp.x, 3.1, fp.z, { rx: Math.PI / 2, radial: 6, tubular: 16 });
      torus(arena, 0.16, 0.045, cm.brass, fp.x, 14.4, fp.z, { rx: Math.PI / 2, radial: 6, tubular: 16 });
    }
    // capital and abacus
    wallBox(arena, wall, along, 0.38, 1.5, 1.36, 16.8, 0.46, cm.stoneWarm);
    wallBox(arena, wall, along, 0.36, 1.82, 1.5, 17.25, 0.34, cm.stoneDark);
    wallBox(arena, wall, along, 0.4, 1.58, 1.38, 17.48, 0.18, cm.brass);
    // a blind pointed niche with a little gilded boss
    const np = wallPlacement(wall, along, 0.86);
    plane(arena, 0.62, 2.4, cm.black, np.x, 7.4, np.z, { ry: np.ry, cast: false, receive: false });
    const bp = wallPlacement(wall, along, 0.9);
    sphere(arena, 0.16, cm.brass, bp.x, 8.85, bp.z, { ws: 10, hs: 8 });
    // collider (the pier only reaches ~0.9 m into the room)
    wallSolid(arena, wall, along, 0.42, 1.62, 1.08, 0, 18.4);
  }

  // ------------------------------------------------------------------ ground, basin & walls
  function buildGround(arena) {
    const cm = arena.cmat;
    // Four ambulatory floor strips around the 35 × 35 m lava basin.
    arena._solid(-WALL, WALL, -1.6, 0, -WALL, -BASIN);
    arena._solid(-WALL, WALL, -1.6, 0, BASIN, WALL);
    arena._solid(-WALL, -BASIN, -1.6, 0, -BASIN, BASIN);
    arena._solid(BASIN, WALL, -1.6, 0, -BASIN, BASIN);
    arena._solid(-BASIN, BASIN, -2.8, LAVA_Y, -BASIN, BASIN); // lava bed (a hazard, not a walkway)
    arena._solid(-WALL - 2, -WALL, 0, 24, -WALL - 2, WALL + 2);
    arena._solid(WALL, WALL + 2, 0, 24, -WALL - 2, WALL + 2);
    arena._solid(-WALL - 2, WALL + 2, 0, 24, -WALL - 2, -WALL);
    arena._solid(-WALL - 2, WALL + 2, 0, 24, WALL, WALL + 2);
    const fs = 5.2;
    floorPlane(arena, 62, 13.5, cm.floor, 0, 0.006, -24.25, { uv: [62 / fs, 13.5 / fs] });
    floorPlane(arena, 62, 13.5, cm.floor, 0, 0.006, 24.25, { uv: [62 / fs, 13.5 / fs] });
    floorPlane(arena, 13.5, 35, cm.floor, -24.25, 0.006, 0, { uv: [13.5 / fs, 35 / fs] });
    floorPlane(arena, 13.5, 35, cm.floor, 24.25, 0.006, 0, { uv: [13.5 / fs, 35 / fs] });
    // basin walls, dropping two metres to the lava so the distance is felt over the railings
    const bw = 2.6, by = -1.3;
    plane(arena, 35.2, bw, cm.stoneDark, 0, by, -BASIN + 0.005, { uv: [8.5, 0.65], cast: false, receive: true });
    plane(arena, 35.2, bw, cm.stoneDark, 0, by, BASIN - 0.005, { ry: Math.PI, uv: [8.5, 0.65], cast: false, receive: true });
    plane(arena, 35.2, bw, cm.stoneDark, -BASIN + 0.005, by, 0, { ry: Math.PI / 2, uv: [8.5, 0.65], cast: false, receive: true });
    plane(arena, 35.2, bw, cm.stoneDark, BASIN - 0.005, by, 0, { ry: -Math.PI / 2, uv: [8.5, 0.65], cast: false, receive: true });
    // glowing riveted rim around the pit; broken at the arm landings
    for (const s of [-1, 1]) {
      for (const seg of [[-17.45, -3.05], [3.05, 17.45]]) {
        const a = seg[0], b = seg[1], len = b - a, mid = (a + b) / 2;
        box(arena, len, 0.34, 0.42, cm.ironDark, mid, -0.04, s * (BASIN - 0.2), { cast: false });
        box(arena, len, 0.06, 0.08, cm.basic.ember, mid, -0.1, s * (BASIN - 0.42), { cast: false, receive: false });
        box(arena, 0.42, 0.34, len, cm.ironDark, s * (BASIN - 0.2), -0.04, mid, { cast: false });
        box(arena, 0.08, 0.06, len, cm.basic.ember, s * (BASIN - 0.42), -0.1, mid, { cast: false, receive: false });
      }
    }
    // red processional runner from the west door to the grand stair
    floorPlane(arena, 4.5, 6.1, cm.red, -27.65, 0.013, 0, { uv: [1, 1] });
    for (const s of [-1, 1]) box(arena, 0.09, 0.022, 6.0, cm.brass, -27.65 + s * 2.16, 0.027, 0, { cast: false });
    for (const s of [-1, 1]) box(arena, 4.32, 0.018, 0.09, cm.brass, -27.65, 0.028, s * 2.96, { cast: false });
  }

  function buildLava(arena) {
    const mat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      fog: false,
      vertexShader: [
        'varying vec2 vUv;',
        'void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv; uniform float uTime;',
        'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p) {',
        '  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);',
        '}',
        'float fbm(vec2 p) {',
        '  float v = 0.0; float a = 0.53;',
        '  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.06 + vec2(7.3, 3.1); a *= 0.5; }',
        '  return v;',
        '}',
        'void main() {',
        '  vec2 q = (vUv - 0.5) * 7.2;',
        '  float t = uTime * 0.05;',
        '  vec2 flow = vec2(sin(q.y * 0.8 + t * 1.1), cos(q.x * 0.72 - t * 0.8));',
        '  float w = fbm(q * 0.82 + flow * 0.42 + vec2(t * 0.42, -t * 0.26));',
        '  float n = fbm(q * 1.52 + w * 1.35 + vec2(-t * 0.58, t * 0.34));',
        '  float ridge = abs(n - 0.5);',
        '  float veins = 1.0 - smoothstep(0.0, 0.05, ridge);',
        '  float n2 = fbm(q * 3.25 + vec2(t * 0.5, -t * 0.28) + n * 2.2);',
        '  float veinMask = veins * smoothstep(0.3, 0.7, n2);',
        '  float pool = smoothstep(0.48, 0.78, w);',
        '  vec3 dark = vec3(0.014, 0.005, 0.003);',
        '  vec3 deep = vec3(0.14, 0.014, 0.005);',
        '  vec3 hot = vec3(0.78, 0.16, 0.014);',
        '  vec3 bright = vec3(2.05, 0.72, 0.09);',
        '  vec3 col = mix(dark, deep, pool * 0.85);',
        '  col += hot * smoothstep(0.34, 0.76, pool) * 0.42;',
        '  col = mix(col, hot, veinMask * 0.95);',
        '  col = mix(col, bright, veinMask * smoothstep(0.56, 0.86, n2) * 0.86);',
        '  col += hot * smoothstep(0.6, 0.9, pool) * smoothstep(0.46, 0.88, n2) * 0.34;',
        '  float crust = smoothstep(0.52, 0.61, fbm(q * 2.2 + vec2(t * 0.3, -t * 0.17) + vec2(13.2, 4.7)));',
        '  col = mix(col, dark * 1.5, crust * smoothstep(0.2, 0.66, 1.0 - pool) * 0.72);',
        '  float edge = smoothstep(0.0, 0.075, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));',
        '  col *= mix(0.28, 1.0, edge);',
        '  // drifting ember sparks on the surface',
        '  vec2 sp = q * 5.0 + vec2(t * 3.0, -t * 2.0);',
        '  vec2 cell = floor(sp); float rnd = hash(cell);',
        '  if (rnd > 0.965) { vec2 f = fract(sp) - 0.5; float s = smoothstep(0.16, 0.0, length(f)); col += vec3(2.6, 1.2, 0.25) * s * (0.4 + 0.6 * sin(uTime * 1.8 + rnd * 40.0) * 0.5 + 0.3); }',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    const lava = new T.Mesh(new T.PlaneGeometry(35.08, 35.08), mat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = LAVA_Y + 0.018;
    lava.name = 'molten-basin';
    arena.root.add(lava);
    arena.lavaMat = mat;
    arena.lava = lava;

    // basalt shelves and half-melted islands breaking up the surface
    const rock = (x, z, r, sc) => {
      const m = addMesh(arena, new T.IcosahedronGeometry(r, 0), arena.cmat.black, x, LAVA_Y + r * 0.22, z, { ry: Math.random() * 6.28, rx: rr(Math.random, -0.25, 0.25), cast: false, receive: true });
      m.scale.set(sc || 1.35, 0.46, 0.92);
      const cap = addMesh(arena, new T.IcosahedronGeometry(r * 0.62, 0), arena.cmat.stoneDark, x + r * 0.35, LAVA_Y + r * 0.38, z - r * 0.15, { ry: Math.random() * 6.28, cast: false, receive: true });
      cap.scale.set(1.2, 0.5, 0.9);
    };
    for (const [x, z, r, sc] of [
      [-13.3, -14.0, 1.15, 1.4], [-14.6, -10.4, 0.7, 1.2], [-10.6, -14.7, 0.8, 1.5],
      [13.2, -14.1, 1.2, 1.5], [14.5, -10.1, 0.7, 1.1], [10.1, -14.9, 0.8, 1.3],
      [-13.6, 13.8, 1.1, 1.5], [-14.1, 10.1, 0.75, 1.2], [-10.0, 14.8, 0.85, 1.4],
      [13.6, 14.2, 1.25, 1.45], [14.7, 10.6, 0.7, 1.1], [10.6, 14.7, 0.75, 1.3],
      [-8.3, -6.4, 0.55, 1.2], [8.9, 6.0, 0.5, 1.3], [7.0, -8.6, 0.48, 1.1], [-6.6, 8.8, 0.52, 1.2],
      [-8.8, 11.6, 1.3, 1.65], [7.9, 12.4, 1.15, 1.7], [-5.7, 12.9, 0.82, 1.45], [6.1, 13.7, 0.82, 1.35],
      [-12.2, 4.8, 1.0, 1.55], [12.6, 6.4, 0.95, 1.45], [-5.9, 6.2, 0.74, 1.35], [6.8, 7.1, 0.82, 1.42],
      [-11.0, 14.3, 0.92, 1.3], [11.4, 14.0, 1.0, 1.5], [-14.8, 2.2, 0.7, 1.2], [14.9, -3.1, 0.72, 1.2],
    ]) rock(x, z, r, sc);
    // a few skull-like white-hot stones near the crucible
    for (const [x, z] of [[-8.9, -12.5], [-13.3, -8.0], [-9.9, -7.6]]) {
      const m = addMesh(arena, new T.IcosahedronGeometry(0.34, 0), arena.cmat.coal, x, LAVA_Y + 0.14, z, { cast: false, receive: true });
      m.scale.set(1.5, 0.55, 1.0);
    }
    addEmbers(arena);
    // smoke columns drifting out of the four pits
    addSmoke(arena, -10.6, 0.7, -10.4, 6.5, 0.13, 0x4b342d, 0.24);
    addSmoke(arena, 10.8, 0.7, -11.0, 7.4, 0.13, 0x4b342d, 0.2);
    addSmoke(arena, -11.2, 0.7, 10.6, 7.0, 0.12, 0x4b342d, 0.22);
    addSmoke(arena, 11.0, 0.7, 10.6, 6.2, 0.14, 0x4b342d, 0.25);
    addSmoke(arena, -10.2, 3.8, -10.5, 8.0, 0.12, 0x372725, 0.3);
    addSmoke(arena, 11.5, 2.6, 10.2, 7.5, 0.1, 0x372725, 0.28);
  }

  function buildWalls(arena) {
    const cm = arena.cmat;
    const uw = 62 / 7.4, vh = 20 / 7.4;
    for (const wall of ['n', 's', 'e', 'w']) {
      const p = wallPlacement(wall, 0, 0.006);
      const pl = wall === 'n' || wall === 's' ? plane(arena, 62, 20, cm.stone, p.x, 10, p.z, { ry: p.ry, uv: [uw, vh], cast: false, receive: true }) : plane(arena, 62, 20, cm.stone, p.x, 10, p.z, { ry: p.ry, uv: [uw, vh], cast: false, receive: true });
      pl.name = 'wall-' + wall;
      // skirting, string courses and the great cornice
      wallBox(arena, wall, 0, 0.18, 62, 0.36, 0.33, 0.66, cm.stoneDark);
      wallBox(arena, wall, 0, 0.2, 62, 0.4, 0.73, 0.14, cm.stoneWarm);
      wallBox(arena, wall, 0, 0.26, 62, 0.42, 6.22, 0.3, cm.stoneDark);
      wallBox(arena, wall, 0, 0.3, 62, 0.46, 17.95, 0.34, cm.stoneDark);
      wallBox(arena, wall, 0, 0.42, 62, 0.72, 18.6, 0.94, cm.stoneWarm);
      wallBox(arena, wall, 0, 0.46, 62, 0.8, 19.15, 0.16, cm.brass);
      wallBox(arena, wall, 0, 0.55, 62, 0.9, 19.55, 0.56, cm.stoneDark);
      // corbels under the cornice, every three metres
      for (let a = -28.5; a <= 28.5; a += 3.0) {
        wallBox(arena, wall, a, 0.58, 0.52, 0.8, 18.05, 0.55, cm.stoneWarm);
        wallBox(arena, wall, a, 0.2, 0.32, 0.34, 18.45, 0.42, cm.stoneDark);
      }
    }
    // clustered piers
    for (const a of [-27.0, -20.1, -13.0, -4.9, 4.9, 13.0, 20.1, 27.0]) {
      buildWallPier(arena, 'n', a);
      buildWallPier(arena, 's', a);
      buildWallPier(arena, 'e', a);
      buildWallPier(arena, 'w', a);
    }
    // leaded windows: north (gold choir), south (violet organ), east (forge embers), west (cold dawn)
    const outer = [-23.5, -16.55, 16.55, 23.5];
    for (const a of outer) {
      addLancet(arena, 'n', a, 10.85, 2.9, 8.1, cm.glassAmber, { glowColor: 0xffa24e, glowSize: 4.0 });
      addLancet(arena, 's', a, 10.85, 2.9, 8.1, cm.glassViolet, { glowColor: 0x8a7aff, glowSize: 3.8 });
      addLancet(arena, 'e', a, 10.85, 2.9, 8.1, cm.glassEmber, { glowColor: 0xff873a, glowSize: 4.0 });
      addLancet(arena, 'w', a, 10.85, 2.9, 8.1, cm.glassBlue, { glowColor: 0x6a8cff, glowSize: 3.8 });
    }
    for (const a of [-8.95, 8.95]) {
      addLancet(arena, 'n', a, 11.55, 2.35, 7.3, cm.glassEmber, { glow: false, jamb: 0.24 });
      addLancet(arena, 's', a, 11.55, 2.35, 7.3, cm.glassBlue, { glow: false, jamb: 0.24 });
      addLancet(arena, 'e', a, 11.55, 2.35, 7.3, cm.glassAmber, { glow: false, jamb: 0.24 });
      addLancet(arena, 'w', a, 11.55, 2.35, 7.3, cm.glassViolet, { glow: false, jamb: 0.24 });
    }
    addRose(arena, 'n', 12.85, 3.55, cm.roseGold, 0xffa050, 7.45);
    addRose(arena, 's', 14.05, 2.8, cm.roseBlue, 0x7f8dff, 5.8);
    // The great west door: dark oak leaves, iron bands, brass ring handles, a gilded tympanum.
    const dp = wallPlacement('w', 0, 0.26);
    addMesh(arena, archFrameGeo(arena, 5.0, 6.5, 0.62, 0.55), cm.stoneWarm, dp.x, 3.55, dp.z, { ry: dp.ry });
    plane(arena, 5.3, 7.0, cm.black, -WALL + 0.09, 3.55, 0, { ry: Math.PI / 2, cast: false, receive: false });
    for (const s of [-1, 1]) {
      const zc = s * 1.19;
      box(arena, 0.16, 5.28, 2.32, cm.woodDark, -WALL + 0.24, 2.82, zc, { cast: false });
      for (const y of [0.95, 2.55, 4.25]) box(arena, 0.07, 0.24, 2.22, cm.ironDark, -WALL + 0.33, y, zc, { cast: false });
      for (const zz of [-0.78, -0.25, 0.25, 0.78]) box(arena, 0.07, 0.1, 0.1, cm.brass, -WALL + 0.345, 2.55, zc + zz, { cast: false });
      const hx = -WALL + 0.36, hz = s * 0.44;
      torus(arena, 0.19, 0.045, cm.brass, hx, 2.76, hz, { ry: Math.PI / 2, radial: 8, tubular: 22, cast: false });
      sphere(arena, 0.075, cm.brass, hx, 2.76, hz + s * 0.17, { ws: 8, hs: 6 });
      // door studs on the leaf faces
      for (let k = 0; k < 5; k++) sphere(arena, 0.055, cm.brass, -WALL + 0.34, 1.35 + k * 0.62, zc - s * 0.95, { ws: 7, hs: 5, cast: false });
    }
    plane(arena, 1.15, 1.15, cm.rune, -WALL + 0.175, 5.95, 0, { ry: Math.PI / 2, cast: false, receive: false });
    const dg = RA.glowSprite(0xffa35a, 8.2, 0.18);
    dg.position.set(-WALL + 1.15, 4.0, 0); dg.material.fog = false; arena.root.add(dg);
    arena.anim.signs.push({ sprite: dg, base: 0.18, phase: 1.7 });
    arena._solid(-WALL, -WALL + 0.38, 0, 7.1, -2.82, 2.82);
    arena.westDoorGlow = dg;

    // East forge mouth under the ember windows: iron grate, molten heart and a crooked flue.
    const fp = wallPlacement('e', -16.55, 0.34);
    addMesh(arena, archFrameGeo(arena, 3.5, 4.1, 0.46, 0.48), cm.stoneDark, fp.x, 2.36, fp.z, { ry: fp.ry });
    plane(arena, 3.2, 4.0, cm.black, WALL - 0.1, 2.36, -16.55, { ry: -Math.PI / 2, cast: false, receive: false });
    const forgeGlow = plane(arena, 2.1, 1.75, cm.glowForge, WALL - 0.3, 1.55, -16.55, { ry: -Math.PI / 2, cast: false, receive: false });
    forgeGlow.name = 'forge-mouth';
    const fgs = RA.glowSprite(0xff6a2c, 7.6, 0.3);
    fgs.position.set(WALL - 0.9, 1.85, -16.55); fgs.material.fog = false; arena.root.add(fgs);
    arena.anim.signs.push({ sprite: fgs, base: 0.3, speed: 2.2, amp: 0.4, phase: 0.3 });
    for (let k = -2; k <= 2; k++) box(arena, 0.16, 2.1, 0.12, cm.ironDark, WALL - 0.42, 1.55, -16.55 + k * 0.44, { cast: false });
    for (const yy of [0.9, 1.75, 2.55]) box(arena, 0.16, 0.11, 2.5, cm.ironDark, WALL - 0.44, yy, -16.55, { cast: false });
    // soot-stained lintel and two fat pipes that carry the furnace exhaust up the east wall
    wallBox(arena, 'e', -16.55, 0.7, 5.2, 0.9, 4.9, 0.7, cm.stoneWarm);
    pipeRun(arena, [[WALL - 0.8, 4.7, -16.1], [WALL - 1.5, 6.6, -16.1], [WALL - 1.6, 11.0, -16.1], [WALL - 2.6, 12.6, -16.1], [26.0, 13.3, -16.1]], 0.25, cm.rust);
    pipeRun(arena, [[WALL - 0.8, 4.2, -17.2], [WALL - 1.2, 8.0, -17.2], [WALL - 1.2, 15.6, -17.2], [26.8, 17.0, -17.2]], 0.17, cm.ironDark);
    addSmoke(arena, WALL - 2.0, 5.6, -16.6, 5.0, 0.13, 0x4a312c, 0.32);
    arena._solid(WALL - 0.62, WALL, 0, 5.3, -18.5, -14.6);

    buildVault(arena);
  }

  function buildVault(arena) {
    const cm = arena.cmat;
    // Pointed transverse ribs spanning the nave at the two head bays.
    for (const z of [-21.2, 21.2]) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, x = -30 + t * 60;
        const a = Math.abs(x) / 30;
        const y = 20.5 - 7.4 * Math.pow(a, 1.72);
        pts.push(new T.Vector3(x, y, z));
      }
      tube(arena, pts, 0.24, cm.stoneDark, { segments: 40, radial: 7, cast: false, receive: true });
      tube(arena, pts.map((p) => new T.Vector3(p.x, p.y - 0.27, p.z)), 0.08, cm.brass, { segments: 36, radial: 5, cast: false, receive: false });
      for (const s of [-1, 1]) {
        sphere(arena, 0.44, cm.stoneWarm, s * 29.5, 13.35, z, { ws: 12, hs: 8, cast: false });
        sphere(arena, 0.54, cm.stoneWarm, 0, 20.45, z, { ws: 12, hs: 8, cast: false });
      }
    }
    // Four diagonal ribs rising into a sky-open star vault above the central sigil.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pts = [
        new T.Vector3(sx * 29.2, 13.8, sz * 29.2), new T.Vector3(sx * 22.5, 16.8, sz * 22.5),
        new T.Vector3(sx * 13.2, 19.8, sz * 13.2), new T.Vector3(sx * 5.4, 21.15, sz * 5.4), new T.Vector3(0, 21.35, 0),
      ];
      tube(arena, pts, 0.22, cm.stoneDark, { segments: 30, radial: 7, cast: false, receive: true });
      sphere(arena, 0.42, cm.stoneWarm, sx * 29.3, 14.1, sz * 29.3, { ws: 10, hs: 7, cast: false });
    }
    torus(arena, 1.75, 0.2, cm.stoneDark, 0, 21.15, 0, { rx: Math.PI / 2, radial: 8, tubular: 40, cast: false });
    torus(arena, 1.95, 0.08, cm.brass, 0, 21.02, 0, { rx: Math.PI / 2, radial: 6, tubular: 40, cast: false });
    sphere(arena, 0.56, cm.brass, 0, 21.12, 0, { ws: 14, hs: 10, cast: false });
    // Iron tie-rods under the vault, with little triangular brackets.
    for (const x of [-17, 17]) {
      box(arena, 0.14, 0.14, 60, cm.ironDark, x, 18.2, 0, { cast: false });
      for (const z of [-22, -11, 11, 22]) box(arena, 0.4, 0.9, 0.16, cm.ironDark, x, 18.65, z, { cast: false });
    }
    // A great iron corona hangs above the crossing; its candles are the only warm points up there.
    torus(arena, 2.55, 0.16, cm.ironDark, 0, 15.8, 0, { rx: Math.PI / 2, radial: 8, tubular: 44, cast: false });
    torus(arena, 2.2, 0.07, cm.brass, 0, 15.64, 0, { rx: Math.PI / 2, radial: 6, tubular: 44, cast: false });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const x = Math.cos(a) * 2.55, z = Math.sin(a) * 2.55;
      cyl(arena, 0.065, 0.075, 0.55, 8, cm.candle, x, 16.08, z, { cast: false });
      // chain to the oculus
      for (let k = 0; k < 5; k++) torus(arena, 0.095, 0.028, cm.ironDark, Math.cos(a) * (2.55 - k * 0.12), 16.65 + k * 0.3, Math.sin(a) * (2.55 - k * 0.12), { rx: Math.PI / 2, radial: 5, tubular: 10, cast: false });
      addFlame(arena, x, 16.36, z, 0.15);
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      box(arena, 0.12, 0.12, 8.4, cm.ironDark, Math.cos(a) * 4.2, 18.2, Math.sin(a) * 4.2, { ry: -a, rz: 0.72, cast: false });
    }
  }

  // ------------------------------------------------------------------ balustrades, hub & bridges
  function railing(arena, ax, az, bx, bz, y, o) {
    const cm = arena.cmat, opt = o || {};
    const h = opt.h || 0.98;
    const alongX = Math.abs(bx - ax) >= Math.abs(bz - az);
    const a0 = alongX ? Math.min(ax, bx) : Math.min(az, bz);
    const a1 = alongX ? Math.max(ax, bx) : Math.max(az, bz);
    const cross = alongX ? az : ax;
    const len = a1 - a0;
    if (len < 0.35) return;
    const at = (s, c) => (alongX ? [s, cross + c] : [cross + c, s]);
    const seg = (longLen, height, across, mat, sMid, crossOff, yMid, oo) => {
      const p = at(sMid, crossOff || 0);
      const ob = Object.assign({ cast: true, receive: true }, oo || {});
      return alongX ? box(arena, longLen, height, across, mat, p[0], yMid, p[1], ob)
        : box(arena, across, height, longLen, mat, p[0], yMid, p[1], ob);
    };
    const mid = (a0 + a1) / 2;
    // low stone curb with brass cap and a thin ember line on both faces
    seg(len, 0.22, 0.28, cm.stoneWarm, mid, 0, y + 0.11);
    seg(len, 0.035, 0.31, cm.brass, mid, 0, y + 0.238);
    seg(len, 0.024, 0.025, cm.glowLine, mid, 0.148, y + 0.16, { cast: false, receive: false });
    seg(len, 0.024, 0.025, cm.glowLine, mid, -0.148, y + 0.16, { cast: false, receive: false });
    // dense iron balusters
    const step = opt.barGap || 0.33;
    for (let s = a0 + 0.36; s < a1 - 0.24; s += step) {
      seg(0.048, h - 0.42, 0.048, cm.ironDark, s, 0, y + 0.24 + (h - 0.42) / 2, { cast: true });
    }
    // oak handrail with a brass inlay, held by stone posts every ~2 m
    seg(len, 0.115, 0.2, cm.woodDark, mid, 0, y + h - 0.06);
    seg(len, 0.036, 0.11, cm.brass, mid, 0, y + h + 0.018);
    const nPosts = Math.max(2, Math.round(len / 2.05) + 1);
    for (let i = 0; i < nPosts; i++) {
      const s = a0 + 0.15 + (len - 0.3) * (i / (nPosts - 1));
      seg(0.275, h - 0.1, 0.31, cm.stoneWarm, s, 0, y + (h - 0.1) / 2);
      seg(0.36, 0.1, 0.38, cm.stoneDark, s, 0, y + h - 0.06);
      seg(0.2, 0.1, 0.22, cm.brass, s, 0, y + h + 0.055);
      const p = at(s, 0);
      cone(arena, 0.115, 0.28, 6, cm.brass, p[0], y + h + 0.22, p[1], { cast: true });
    }
    if (alongX) arena._solid(a0, a1, y, y + h + 0.1, cross - 0.14, cross + 0.14);
    else arena._solid(cross - 0.14, cross + 0.14, y, y + h + 0.1, a0, a1);
  }

  function buildHub(arena) {
    const cm = arena.cmat;
    const H = HUB_HALF;
    arena._solid(-H, H, HUB_Y - 0.45, HUB_Y, -H, H);
    box(arena, H * 2, 0.45, H * 2, cm.stoneDark, 0, HUB_Y - 0.225, 0);
    floorPlane(arena, H * 2, H * 2, cm.deck, 0, HUB_Y + 0.007, 0, { uv: [H * 2 / 3.05, H * 2 / 3.05] });
    // riveted iron fascia and a glowing rune band under the deck
    for (const s of [-1, 1]) {
      box(arena, H * 2 + 0.16, 0.36, 0.17, cm.ironDark, 0, HUB_Y - 0.24, s * (H + 0.01));
      box(arena, 0.17, 0.36, H * 2 + 0.16, cm.ironDark, s * (H + 0.01), HUB_Y - 0.24, 0);
      box(arena, H * 2 - 0.4, 0.055, 0.06, cm.glowLine, 0, HUB_Y - 0.11, s * (H + 0.105), { cast: false, receive: false });
      box(arena, 0.06, 0.055, H * 2 - 0.4, cm.glowLine, s * (H + 0.105), HUB_Y - 0.11, 0, { cast: false, receive: false });
    }
    // central rune circle and concentric brass inlays
    const rune = plane(arena, 9.4, 9.4, cm.runeSoft, 0, HUB_Y + 0.021, 0, { rx: -Math.PI / 2, noBatch: true, cast: false, receive: false });
    rune.name = 'hub-rune';
    for (const [rr0, tube, mm, yy, noGlow] of [[3.15, 0.055, cm.brass, 0.022, false], [3.42, 0.022, cm.glowLine, 0.028, true], [4.1, 0.04, cm.brass, 0.022, false], [4.28, 0.018, cm.brass, 0.024, false]]) {
      const t = torus(arena, rr0, tube, mm, 0, HUB_Y + yy, 0, { rx: Math.PI / 2, radial: 7, tubular: 64, cast: false, receive: false });
      if (noGlow) t.name = 'hub-rune-ring';
    }
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      sphere(arena, 0.12, cm.brass, Math.cos(a) * 4.2, HUB_Y + 0.1, Math.sin(a) * 4.2, { ws: 8, hs: 6, cast: false });
      box(arena, 0.34, 0.03, 0.34, cm.brass, Math.cos(a) * 4.2, HUB_Y + 0.03, Math.sin(a) * 4.2, { ry: a + Math.PI / 4, cast: false });
    }
    // Four corner braziers on carved pedestals.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * 5.36, z = sz * 5.36;
      box(arena, 0.82, 0.82, 0.82, cm.stoneDark, x, HUB_Y + 0.41, z);
      box(arena, 0.98, 0.16, 0.98, cm.stoneWarm, x, HUB_Y + 0.86, z);
      box(arena, 0.64, 0.2, 0.64, cm.brass, x, HUB_Y + 1.03, z);
      cyl(arena, 0.43, 0.27, 0.26, 14, cm.ironDark, x, HUB_Y + 1.24, z);
      sphere(arena, 0.3, cm.coal, x, HUB_Y + 1.34, z, { ws: 12, hs: 7 });
      addFlame(arena, x, HUB_Y + 1.44, z, 0.52);
      arena._solidCenter(x, HUB_Y + 1.0, z, 0.76, 1.9, 0.76);
    }
    // Railings around the four exposed corners of the hub.
    for (const s of [-1, 1]) {
      railing(arena, -H, s * H, -ARM_HALF, s * H, HUB_Y);
      railing(arena, ARM_HALF, s * H, H, s * H, HUB_Y);
      railing(arena, s * H, -H, s * H, -ARM_HALF, HUB_Y);
      railing(arena, s * H, ARM_HALF, s * H, H, HUB_Y);
    }
    // A lantern hangs under the crossing, visible from the ambulatory between the piers.
    cyl(arena, 0.035, 0.035, 1.2, 8, cm.ironDark, 0, 1.95, 0, { cast: false });
    cyl(arena, 0.4, 0.26, 0.26, 12, cm.ironDark, 0, 1.36, 0, { cast: false });
    sphere(arena, 0.21, cm.coal, 0, 1.34, 0, { ws: 10, hs: 6, cast: false });
    addFlame(arena, 0, 1.44, 0, 0.42);
    for (const s of [-1, 1]) {
      box(arena, 7.6, 0.06, 0.06, cm.ironDark, 0, 1.98, s * 2.1, { rx: 0.5 * s, cast: false });
      box(arena, 0.06, 0.06, 7.6, cm.ironDark, s * 2.1, 1.98, 0, { rz: 0.5 * s, cast: false });
    }

    // The floating rift sigil over the central relic: rings, ghost arcs, crystal and glow.
    const sig = new T.Group();
    sig.position.set(0, 8.95, 0);
    sig.name = 'rift-sigil';
    const ring1 = new T.Mesh(new T.TorusGeometry(1.52, 0.055, 8, 72), cm.basic.cyan);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new T.Mesh(new T.TorusGeometry(1.18, 0.036, 7, 56), cm.basic.ice);
    ring2.rotation.x = Math.PI / 2; ring2.rotation.z = 0.36;
    const ring3 = new T.Mesh(new T.TorusGeometry(0.83, 0.03, 6, 48), cm.basic.violet);
    ring3.rotation.x = Math.PI / 2; ring3.rotation.y = 0.9;
    sig.add(ring1); sig.add(ring2); sig.add(ring3);
    const arcs = [];
    for (let i = 0; i < 4; i++) {
      const arc = new T.Mesh(new T.TorusGeometry(1.82 + i * 0.06, 0.026, 6, 30, 1.15), i % 2 ? cm.basic.ice : cm.basic.cyan);
      arc.rotation.set(1.25 + i * 0.25, i * 1.35, 0.3 + i * 0.4);
      sig.add(arc); arcs.push(arc);
    }
    const crystalMat = new T.MeshStandardMaterial({ color: 0x7cefff, emissive: 0x39d6ff, emissiveIntensity: 2.3, roughness: 0.22, metalness: 0.3, transparent: true, opacity: 0.92, toneMapped: true });
    crystalMat.name = 'sigil-crystal';
    arena.cmat.sigilCrystal = crystalMat;
    const crystal = new T.Mesh(new T.OctahedronGeometry(0.42, 0), crystalMat);
    crystal.scale.set(0.82, 1.55, 0.82);
    sig.add(crystal);
    const core = new T.Mesh(new T.OctahedronGeometry(0.2, 0), cm.basic.white);
    core.scale.set(0.8, 1.6, 0.8);
    sig.add(core);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const shard = new T.Mesh(new T.OctahedronGeometry(0.115, 0), i % 2 ? cm.basic.cyan : cm.basic.ice);
      shard.position.set(Math.cos(a) * 2.15, Math.sin(a * 2.0) * 0.32, Math.sin(a) * 2.15);
      shard.scale.set(0.7, 1.6, 0.7);
      sig.add(shard);
    }
    const halo = RA.glowSprite(0x4fe2ff, 9.6, 0.42);
    halo.material.fog = false; sig.add(halo);
    const halo2 = RA.glowSprite(0xaef8ff, 3.8, 0.52);
    halo2.material.fog = false; sig.add(halo2);
    arena.root.add(sig);
    arena.sigil = sig;
    arena.anim.rings.push({ mesh: sig, speed: 0.24, axis: 'y' });
    arena.anim.rings.push({ mesh: ring2, speed: -0.5, axis: 'z' });
    arena.anim.rings.push({ mesh: ring3, speed: 0.72, axis: 'z' });
    arcs.forEach((arc, i) => arena.anim.rings.push({ mesh: arc, speed: (i % 2 ? 1 : -1) * (0.25 + i * 0.09), axis: 'z' }));
    arena.anim.rings.push({ mesh: crystal, speed: 0.55, axis: 'y' });
    arena.anim.signs.push({ sprite: halo, base: 0.42, phase: 0.6, speed: 1.9, amp: 0.22 });
    arena.anim.signs.push({ sprite: halo2, base: 0.52, phase: 2.2, speed: 2.6, amp: 0.28 });
    // hanging chains from the oculus, purely suggestive of how the sigil is tethered
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
      const chain = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 7.2, 5), cm.ironDark);
      chain.position.set(dx * 0.86, 16.2, dz * 0.86);
      chain.rotation.z = -dx * 0.055; chain.rotation.x = dz * 0.055;
      chain.castShadow = false;
      arena.root.add(chain);
    }
  }

  function buildArm(arena, arm) {
    const cm = arena.cmat;
    const isEW = arm.dx !== 0;
    const bridgeLen = BASIN - HUB_HALF;
    const bridgeMid = (HUB_HALF + BASIN) / 2;
    const P = (r, lat) => armPoint(arm, r, lat || 0);
    // ---------------------------------------------------------- bridge deck
    radialBox(arena, arm, HUB_HALF, BASIN, -ARM_HALF, ARM_HALF, HUB_Y - 0.45, HUB_Y, cm.stoneDark);
    radialSolid(arena, arm, HUB_HALF, BASIN, -ARM_HALF, ARM_HALF, HUB_Y - 0.45, HUB_Y);
    const bp = P(bridgeMid, 0);
    if (isEW) floorPlane(arena, bridgeLen, 5.4, cm.deck, bp.x, HUB_Y + 0.007, bp.z, { uv: [bridgeLen / 2.9, 5.4 / 2.9] });
    else floorPlane(arena, 5.4, bridgeLen, cm.deck, bp.x, HUB_Y + 0.007, bp.z, { uv: [5.4 / 2.9, bridgeLen / 2.9] });
    // riveted underside ribs and gold edge fillets make the bridge read from the ambulatory
    for (const r of [7.2, 9.5, 11.8, 14.1, 16.3]) {
      radialBox(arena, arm, r - 0.11, r + 0.11, -ARM_HALF - 0.08, ARM_HALF + 0.08, HUB_Y - 0.78, HUB_Y - 0.45, cm.ironDark, { cast: false });
      radialBox(arena, arm, r - 0.05, r + 0.05, -ARM_HALF - 0.02, ARM_HALF + 0.02, HUB_Y - 0.82, HUB_Y - 0.78, cm.brass, { cast: false });
    }
    for (const lat of [-ARM_HALF, ARM_HALF]) {
      const a = P(HUB_HALF, lat), b = P(BASIN, lat);
      railing(arena, a.x, a.z, b.x, b.z, HUB_Y);
    }
    // ---------------------------------------------------------- landing abutment
    radialBox(arena, arm, BASIN, STAIR_START, -ARM_HALF, ARM_HALF, 0, HUB_Y, cm.stone);
    radialSolid(arena, arm, BASIN, STAIR_START, -ARM_HALF, ARM_HALF, 0, HUB_Y);
    const lp = P((BASIN + STAIR_START) / 2, 0);
    if (isEW) floorPlane(arena, 2.5, 5.4, cm.deck, lp.x, HUB_Y + 0.008, lp.z, { uv: [2.5 / 2.9, 5.4 / 2.9] });
    else floorPlane(arena, 5.4, 2.5, cm.deck, lp.x, HUB_Y + 0.008, lp.z, { uv: [5.4 / 2.9, 2.5 / 2.9] });
    // carved cheeks flanking the landing and continuing down as stepped stair walls
    for (const s of [-1, 1]) {
      const l0 = s > 0 ? ARM_HALF : -ARM_HALF - 0.3;
      const l1 = s > 0 ? ARM_HALF + 0.3 : -ARM_HALF;
      radialBox(arena, arm, BASIN, STAIR_START, l0, l1, 0, HUB_Y + 0.95, cm.stoneWarm);
      radialSolid(arena, arm, BASIN, STAIR_START, l0, l1, 0, HUB_Y + 1.0);
      radialBox(arena, arm, BASIN - 0.04, STAIR_START + 0.04, s > 0 ? 2.62 : -3.06, s > 0 ? 3.06 : -2.62, HUB_Y + 0.95, HUB_Y + 1.07, cm.stoneDark, { cast: false });
      radialBox(arena, arm, BASIN - 0.02, STAIR_START + 0.02, s > 0 ? 2.74 : -2.94, s > 0 ? 2.94 : -2.74, HUB_Y + 1.07, HUB_Y + 1.1, cm.brass, { cast: false });
      // A blind pointed arch, gilded moulding and a vertical rune strip dress the cheek wall.
      // Outward normal of this cheek = perp(arm) * s; derive the yaw from that world direction.
      const outX = -arm.dz * s, outZ = arm.dx * s;
      const faceRy = Math.abs(outX) > 0.5 ? (outX > 0 ? Math.PI / 2 : -Math.PI / 2) : (outZ > 0 ? 0 : Math.PI);
      const base = P(18.75, s * 3.06);
      const pnl = addMesh(arena, archPanelGeo(arena, 0.98, 2.5), cm.black, base.x, 1.78, base.z, { ry: faceRy, cast: false, receive: false });
      pnl.name = 'bridge-arch-panel';
      addMesh(arena, archFrameGeo(arena, 0.98, 2.5, 0.16, 0.13), cm.brass, base.x, 1.78, base.z, { ry: faceRy, cast: false, receive: false });
      const c = P(18.75, s * 3.085);
      const strip = plane(arena, 0.29, 2.02, cm.runeBand, c.x, 1.68, c.z, { ry: faceRy, noBatch: true, cast: false, receive: false });
      strip.name = 'bridge-rune';
      // brass corner block at the landing's room-facing end
      const q = P(19.86, s * 2.86);
      box(arena, 0.56, 0.42, 0.56, cm.stoneDark, q.x, HUB_Y + 1.24, q.z);
      sphere(arena, 0.19, cm.brass, q.x, HUB_Y + 1.56, q.z, { ws: 12, hs: 8 });
    }
    // ---------------------------------------------------------- the eight descending steps
    for (let k = 1; k <= STAIR_STEPS; k++) {
      const r0 = STAIR_START + (k - 1) * STAIR_RUN, r1 = r0 + STAIR_RUN;
      const top = HUB_Y - k * STAIR_RISE;
      radialBox(arena, arm, r0, r1, -ARM_HALF, ARM_HALF, 0, top, cm.stone);
      radialSolid(arena, arm, r0, r1, -ARM_HALF, ARM_HALF, 0, top);
      const sp = P((r0 + r1) / 2, 0);
      if (isEW) floorPlane(arena, STAIR_RUN, 5.4, cm.stoneWarm, sp.x, top + 0.007, sp.z, { uv: [STAIR_RUN / 3.2, 5.4 / 3.2] });
      else floorPlane(arena, 5.4, STAIR_RUN, cm.stoneWarm, sp.x, top + 0.007, sp.z, { uv: [5.4 / 3.2, STAIR_RUN / 3.2] });
      // gilded nosing and a molten glint on the riser
      radialBox(arena, arm, r1 - 0.07, r1 + 0.008, -2.62, 2.62, top - 0.028, top + 0.004, cm.brass, { cast: false });
      radialBox(arena, arm, r1 - 0.005, r1 + 0.016, -2.38, 2.38, top - 0.115, top - 0.07, cm.glowLine, { cast: false, receive: false });
      // stepped stone parapets
      for (const s of [-1, 1]) {
        const l0 = s > 0 ? ARM_HALF : -ARM_HALF - 0.3;
        const l1 = s > 0 ? ARM_HALF + 0.3 : -ARM_HALF;
        radialBox(arena, arm, r0, r1, l0, l1, 0, top + 0.9, cm.stoneWarm);
        radialSolid(arena, arm, r0, r1, l0, l1, 0, top + 1.0);
        radialBox(arena, arm, r0 - 0.015, r1 + 0.015, s > 0 ? 2.62 : -3.06, s > 0 ? 3.06 : -2.62, top + 0.9, top + 1.0, cm.stoneDark, { cast: false });
        radialBox(arena, arm, r0, r1, s > 0 ? 2.74 : -2.94, s > 0 ? 2.94 : -2.74, top + 1.0, top + 1.03, cm.brass, { cast: false });
      }
      // west grand stair: crimson runner with brass edging
      if (arm.id === 'w') {
        floorPlane(arena, STAIR_RUN + 0.012, 2.3, cm.red, sp.x, top + 0.014, sp.z, { uv: [0.6, 1] });
        for (const s of [-1, 1]) radialBox(arena, arm, r0, r1, s > 0 ? 1.17 : -1.21, s > 0 ? 1.21 : -1.17, top + 0.014, top + 0.03, cm.brass, { cast: false });
      }
      // east spiral stair: a curling brass volute on each cheek
      if (arm.id === 'e') {
        for (const s of [-1, 1]) {
          const vp = P(r0 + STAIR_RUN * 0.2, s * 2.86);
          torus(arena, 0.15, 0.035, cm.brass, vp.x, top + 0.93, vp.z, { ry: Math.PI / 2, radial: 6, tubular: 18, arc: Math.PI * 1.65, cast: false });
        }
      }
    }
    // landing runner for the west stair
    if (arm.id === 'w') {
      floorPlane(arena, 2.5, 2.3, cm.red, lp.x, HUB_Y + 0.016, lp.z, { uv: [0.6, 1] });
      for (const s of [-1, 1]) box(arena, 2.48, 0.018, 0.055, cm.brass, lp.x, HUB_Y + 0.026, s * 1.19, { cast: false });
    }
    // ---------------------------------------------------------- foot: carved newels and flame bowls
    for (const s of [-1, 1]) {
      const fp = P(STAIR_FOOT + 0.15, s * 2.86);
      box(arena, 0.6, 1.24, 0.6, cm.stoneDark, fp.x, 0.62, fp.z);
      box(arena, 0.76, 0.16, 0.76, cm.stoneWarm, fp.x, 1.3, fp.z);
      box(arena, 0.54, 0.14, 0.54, cm.brass, fp.x, 1.44, fp.z);
      radialSolid(arena, arm, STAIR_FOOT - 0.2, STAIR_FOOT + 0.5, s * 2.86 - 0.34, s * 2.86 + 0.34, 0, 1.5);
      if (arm.id === 'w' || arm.id === 'e') {
        addFlame(arena, fp.x, 1.53, fp.z, 0.38);
      } else {
        sphere(arena, 0.14, cm.goldGlow, fp.x, 1.56, fp.z, { ws: 10, hs: 8 });
        const gl = RA.glowSprite(0xffb25a, 1.8, 0.34);
        gl.position.set(fp.x, 1.58, fp.z); gl.material.fog = false; arena.root.add(gl);
        arena.anim.signs.push({ sprite: gl, base: 0.34, phase: Math.random() * 6.28, speed: 3.1, amp: 0.2 });
      }
    }
    // floor medallion at the foot, just outside the steps
    const med = P(STAIR_FOOT + 0.72, 0);
    const ring = torus(arena, 0.86, 0.032, cm.brass, med.x, 0.025, med.z, { rx: Math.PI / 2, radial: 6, tubular: 32, cast: false });
    ring.name = 'foot-medallion';
    torus(arena, 0.58, 0.014, cm.glowLine, med.x, 0.027, med.z, { rx: Math.PI / 2, radial: 5, tubular: 28, cast: false, receive: false });
  }

  function buildGothicColumn(arena, x, z, h) {
    const cm = arena.cmat;
    box(arena, 1.02, 0.3, 1.02, cm.stoneDark, x, 0.15, z);
    box(arena, 0.88, 0.24, 0.88, cm.stoneWarm, x, 0.42, z);
    box(arena, 0.98, 0.14, 0.98, cm.brass, x, 0.61, z);
    cyl(arena, 0.25, 0.32, h - 1.5, 14, cm.stoneWarm, x, 0.68 + (h - 1.5) / 2, z);
    for (const yy of [1.1, h - 1.35]) torus(arena, 0.29, 0.055, cm.brass, x, yy, z, { rx: Math.PI / 2, radial: 6, tubular: 20 });
    box(arena, 0.82, 0.3, 0.82, cm.stoneWarm, x, h - 0.46, z);
    box(arena, 1.0, 0.16, 1.0, cm.stoneDark, x, h - 0.2, z);
    box(arena, 0.92, 0.1, 0.92, cm.brass, x, h - 0.08, z);
    // four slim attached shafts make the pier read as a clustered Gothic support
    for (const [dx, dz] of [[0.29, 0.29], [-0.29, 0.29], [0.29, -0.29], [-0.29, -0.29]]) {
      cyl(arena, 0.075, 0.09, h - 1.7, 8, cm.stone, x + dx, 0.7 + (h - 1.7) / 2, z + dz, { cast: true });
    }
    arena._solidCenter(x, h / 2, z, 0.7, h, 0.7);
  }

  function buildGalleryStairs(arena, side, s) {
    const cm = arena.cmat;
    const g = L.gallery;
    const zc = side * g.laneZ;
    const zFront = side * 26.9, zBack = side * 30.7;
    const zMin = Math.min(zFront, zBack), zMax = Math.max(zFront, zBack);
    for (let k = 1; k <= g.steps; k++) {
      const xa = s * (14 + (k - 1) * g.run), xb = s * (14 + k * g.run);
      const xMin = Math.min(xa, xb), xMax = Math.max(xa, xb), xMid = (xa + xb) / 2;
      const top = GAL_Y - k * g.rise;
      box(arena, g.run, top, 3.8, cm.stone, xMid, top / 2, zc);
      arena._solid(xMin, xMax, 0, top, zMin, zMax);
      floorPlane(arena, g.run, 3.8, cm.stoneWarm, xMid, top + 0.007, zc, { uv: [g.run / 3.0, 3.8 / 3.0] });
      const xOut = s * (14 + k * g.run);
      box(arena, 0.075, 0.03, 3.6, cm.brass, xOut - s * 0.04, top - 0.012, zc, { cast: false });
      box(arena, 0.02, 0.045, 3.35, cm.glowLine, xOut + s * 0.008, top - 0.09, zc, { cast: false, receive: false });
      // stepped parapets on both sides of the stair
      for (const inner of [true, false]) {
        const zEdge = inner ? zFront - side * 0.15 : zBack + side * 0.15;
        box(arena, g.run, top + 0.9, 0.3, cm.stoneWarm, xMid, (top + 0.9) / 2, zEdge);
        box(arena, g.run + 0.03, 0.11, 0.38, cm.stoneDark, xMid, top + 0.955, zEdge, { cast: false });
        box(arena, g.run, 0.035, 0.2, cm.brass, xMid, top + 1.03, zEdge, { cast: false });
        const zz0 = Math.min(zEdge - 0.15, zEdge + 0.15), zz1 = Math.max(zEdge - 0.15, zEdge + 0.15);
        arena._solid(xMin, xMax, 0, top + 1.03, zz0, zz1);
      }
    }
    // newel posts at the foot
    for (const dz of [-1.86, 1.86]) {
      const x = s * (g.footX + 0.2), z = zc + dz;
      box(arena, 0.5, 1.2, 0.5, cm.stoneDark, x, 0.6, z);
      box(arena, 0.66, 0.15, 0.66, cm.stoneWarm, x, 1.25, z);
      box(arena, 0.42, 0.13, 0.42, cm.brass, x, 1.39, z);
      sphere(arena, 0.14, cm.goldGlow, x, 1.52, z, { ws: 10, hs: 8 });
      arena._solidCenter(x, 0.76, z, 0.62, 1.52, 0.62);
    }
  }

  function buildGalleries(arena) {
    const cm = arena.cmat, g = L.gallery;
    for (const side of [-1, 1]) {
      const zc = side * g.laneZ;
      const zFront = side * 26.9, zBack = side * 30.7;
      // floor slab and tiled top
      box(arena, 28, 0.45, 3.8, cm.stoneDark, 0, GAL_Y - 0.225, zc);
      floorPlane(arena, 28, 3.8, cm.deck, 0, GAL_Y + 0.007, zc, { uv: [28 / 3.05, 3.8 / 3.05] });
      arena._solid(-14, 14, GAL_Y - 0.45, GAL_Y, Math.min(zFront, zBack), Math.max(zFront, zBack));
      // carved front fascia with gilded rosettes
      const zf = zFront - side * 0.09;
      box(arena, 28.5, 0.4, 0.22, cm.ironDark, 0, GAL_Y - 0.23, zf);
      box(arena, 28.5, 0.055, 0.08, cm.brass, 0, GAL_Y - 0.025, zf - side * 0.1, { cast: false });
      box(arena, 28.5, 0.055, 0.08, cm.glowLine, 0, GAL_Y - 0.37, zf - side * 0.12, { cast: false, receive: false });
      for (let x = -12.6; x <= 12.61; x += 2.1) {
        const disc = cyl(arena, 0.21, 0.21, 0.07, 14, cm.brass, x, GAL_Y - 0.22, zf - side * 0.13, { rx: Math.PI / 2, cast: false });
        disc.name = 'gallery-rosette';
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2;
          box(arena, 0.16, 0.035, 0.035, cm.stoneDark, x + Math.cos(a) * 0.11, GAL_Y - 0.22 + Math.sin(a) * 0.11, zf - side * 0.18, { rz: a, ry: 0, cast: false });
        }
      }
      // front balustrade
      railing(arena, -14, zFront, 14, zFront, GAL_Y);
      // clustered columns holding up the front edge
      for (const x of [-12.8, -5.2, 5.2, 12.8]) buildGothicColumn(arena, x, zFront + side * 0.26, 4.35);
      // stairs down at both ends
      buildGalleryStairs(arena, side, -1);
      buildGalleryStairs(arena, side, 1);
      // consecration circle under the gallery's central relic
      const rune = plane(arena, 3.6, 3.6, cm.runeSoft, 0, GAL_Y + 0.02, zc, { rx: -Math.PI / 2, noBatch: true, cast: false, receive: false });
      rune.name = 'gallery-rune';
      torus(arena, 1.58, 0.042, cm.brass, 0, GAL_Y + 0.032, zc, { rx: Math.PI / 2, radial: 6, tubular: 48, cast: false });
      torus(arena, 1.78, 0.02, cm.glowLine, 0, GAL_Y + 0.036, zc, { rx: Math.PI / 2, radial: 5, tubular: 48, cast: false, receive: false });
    }
  }

  // ------------------------------------------------------------------ molten drama: crucible and falls
  function addLavaStream(arena, x, z, topY, bottomY, rTop, rBottom, speed) {
    const h = topY - bottomY;
    const mat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSpeed: { value: speed || 1.0 } },
      transparent: true, depthWrite: false, blending: T.NormalBlending, side: T.DoubleSide, fog: false,
      vertexShader: [
        'varying vec2 vUv;',
        'void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      ].join('\n'),
      fragmentShader: [
        'precision highp float;',
        'varying vec2 vUv; uniform float uTime; uniform float uSpeed;',
        'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }',
        'float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.1 + vec2(4.3, 2.7); a *= 0.5; } return v; }',
        'void main() {',
        '  float flow = vUv.y * 3.8 - uTime * uSpeed * 1.5;',
        '  float n = fbm(vec2(vUv.x * 5.0, flow * 0.8));',
        '  float n2 = fbm(vec2(vUv.x * 9.0 + 4.0, flow * 1.7));',
        '  float l0 = smoothstep(0.14, 0.72, vUv.x) * smoothstep(1.0, 0.72, vUv.x);',
        '  vec3 col = mix(vec3(0.16, 0.022, 0.006), vec3(0.92, 0.21, 0.022), smoothstep(0.2, 0.8, n));',
        '  col = mix(col, vec3(1.65, 0.66, 0.13), smoothstep(0.58, 0.9, n2) * 0.82);',
        '  col *= 0.7 + 0.3 * smoothstep(0.0, 0.45, l0);',
        '  float pulse = 0.86 + 0.14 * sin(uTime * 6.0 + flow * 2.0);',
        '  float fade = smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y);',
        '  gl_FragColor = vec4(col * pulse, 0.96 * fade);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    const mesh = new T.Mesh(new T.CylinderGeometry(rTop, rBottom, h, 14, 10, true), mat);
    mesh.position.set(x, (topY + bottomY) / 2, z);
    mesh.name = 'lava-stream';
    arena.root.add(mesh);
    arena.streams.push(mat);
    return mesh;
  }

  function buildCrucible(arena) {
    const cm = arena.cmat;
    // The great tilted furnace-pot hanging above the north-west pit.
    const g = new T.Group();
    g.position.set(-15.2, 11.95, -8.8);
    g.rotation.set(0.27, 0.1, -0.42);
    g.name = 'great-crucible';
    arena.static.add(g);
    addMesh(arena, new T.CylinderGeometry(1.28, 0.82, 2.05, 20, 1, true), cm.cauldron, 0, 0, 0, { parent: g });
    const belly = addMesh(arena, new T.SphereGeometry(0.84, 18, 12), cm.cauldron, 0, -1.04, 0, { parent: g });
    belly.scale.set(1, 0.56, 1);
    torus(arena, 1.3, 0.15, cm.ironDark, 0, 1.05, 0, { rx: Math.PI / 2, radial: 10, tubular: 36, parent: g });
    torus(arena, 1.39, 0.07, cm.brass, 0, 0.94, 0, { rx: Math.PI / 2, radial: 6, tubular: 36, parent: g });
    torus(arena, 1.33, 0.045, cm.glowLine, 0, 1.075, 0, { rx: Math.PI / 2, radial: 5, tubular: 36, parent: g, cast: false, receive: false });
    torus(arena, 1.04, 0.075, cm.rust, 0, 0.1, 0, { rx: Math.PI / 2, radial: 7, tubular: 30, parent: g });
    torus(arena, 0.9, 0.075, cm.rust, 0, -0.66, 0, { rx: Math.PI / 2, radial: 7, tubular: 28, parent: g });
    // glowing rune plates riveted around the body
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + 0.4;
      const px = Math.cos(a) * 1.06, pz = Math.sin(a) * 1.06;
      plane(arena, 0.3, 1.15, cm.runeBand, px, 0.25, pz, { ry: Math.PI / 2 - a, parent: g, noBatch: true, cast: false, receive: false });
    }
    // molten surface inside the mouth
    const melt = addMesh(arena, new T.CircleGeometry(1.16, 28), cm.glowForge, 0, 0.96, 0, { parent: g, rx: -Math.PI / 2, cast: false, receive: false });
    melt.name = 'crucible-melt';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283;
      sphere(arena, 0.085, cm.brass, Math.cos(a) * 1.3, 1.08, Math.sin(a) * 1.3, { parent: g, ws: 7, hs: 5, cast: false });
    }
    // heavy lifting lugs and chains to the dark vault
    for (const a of [0.45, 2.55, 4.65]) {
      sphere(arena, 0.18, cm.ironDark, Math.cos(a) * 1.22, 1.24, Math.sin(a) * 1.22, { parent: g, ws: 10, hs: 7 });
    }
    const chainFrom = (from, to, links) => {
      for (let i = 0; i < links; i++) {
        const t = i / (links - 1);
        const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t, z = from[2] + (to[2] - from[2]) * t;
        torus(arena, 0.105, 0.03, cm.ironDark, x, y, z, { rx: i % 2 ? Math.PI / 2 : 0.2, ry: i % 2 ? 0.3 : 1.2, radial: 5, tubular: 12, cast: false });
      }
    };
    chainFrom([-16.3, 12.9, -9.6], [-20.0, 21.2, -14.2], 15);
    chainFrom([-14.5, 12.9, -8.3], [-14.6, 21.2, -14.0], 15);
    chainFrom([-15.8, 12.8, -7.5], [-18.8, 21.2, -7.0], 15);
    // the stream
    addLavaStream(arena, -14.15, -8.15, 11.35, LAVA_Y + 0.02, 0.24, 0.45, 1.05);
    const mouth = RA.glowSprite(0xff8b32, 5.6, 0.36);
    mouth.position.set(-14.85, 11.85, -8.35); mouth.material.fog = false; arena.root.add(mouth);
    arena.anim.signs.push({ sprite: mouth, base: 0.36, phase: 0.2, speed: 4.2, amp: 0.3 });
    const splash = RA.glowSprite(0xff6a2a, 7.6, 0.26);
    splash.position.set(-14.15, LAVA_Y + 0.25, -8.15); splash.material.fog = false; arena.root.add(splash);
    arena.anim.signs.push({ sprite: splash, base: 0.26, phase: 2.4, speed: 3.0, amp: 0.35 });
    const flesh = RA.glowSprite(0xff6e2a, 7.0, 0.16);
    flesh.position.set(-15.2, 11.8, -8.8); flesh.material.fog = false; arena.root.add(flesh);
    arena.anim.signs.push({ sprite: flesh, base: 0.16, phase: 1.4, speed: 2.2, amp: 0.24 });
    addSmoke(arena, -15.6, 14.0, -9.6, 8.8, 0.16, 0x382927, 0.36);
    addSmoke(arena, -14.6, 13.8, -8.3, 7.0, 0.13, 0x382927, 0.28);
    addSmoke(arena, -16.1, 13.0, -8.0, 5.8, 0.11, 0x382927, 0.25);
    const cl = new T.PointLight(0xff7a2e, 56, 25, 1.85);
    cl.position.set(-14.4, 10.9, -8.2);
    cl.userData.base = cl.intensity; cl.userData.phase = 1.2;
    arena.root.add(cl);
    arena.crucibleLight = cl;

    // A second, smaller spill pours from the rusted east flue into the south-east pit.
    pipeRun(arena, [[WALL - 0.25, 12.0, -14.6], [25.0, 12.0, -14.6], [21.4, 12.0, -14.6], [18.4, 11.1, -13.4], [15.95, 10.0, -13.1], [15.8, 9.7, -13.1]], 0.3, cm.rust);
    for (const [xx, zz] of [[28.2, -14.6], [24.2, -14.6], [20.0, -12.5]]) {
      torus(arena, 0.33, 0.06, cm.ironDark, xx, 11.98, zz, { rx: Math.PI / 2, radial: 6, tubular: 20, cast: false });
    }
    pipeRun(arena, [[WALL - 0.3, 13.25, -13.0], [25.0, 13.25, -13.0], [19.2, 12.4, -13.0]], 0.16, cm.ironDark);
    addLavaStream(arena, 15.8, -13.1, 9.75, LAVA_Y + 0.02, 0.18, 0.38, 0.9);
    const eg = RA.glowSprite(0xff7e2f, 4.8, 0.34);
    eg.position.set(15.8, 9.7, -13.1); eg.material.fog = false; arena.root.add(eg);
    arena.anim.signs.push({ sprite: eg, base: 0.34, phase: 3.2, speed: 4.0, amp: 0.3 });
    addSmoke(arena, 15.9, 7.6, -13.4, 6.2, 0.13, 0x3c2b28, 0.27);
  }

  // ------------------------------------------------------------------ stone saints, pews, choir & organ
  function buildSentinel(arena, x, z) {
    const cm = arena.cmat;
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z);
    g.name = 'stone-sentinel';
    arena.static.add(g);
    const B = (w, h, d, mat, lx, ly, lz, o) => box(arena, w, h, d, mat, lx, ly, lz, Object.assign({ parent: g }, o || {}));
    const S = (r, mat, lx, ly, lz, o) => sphere(arena, r, mat, lx, ly, lz, Object.assign({ parent: g, ws: 12, hs: 8 }, o || {}));
    B(1.76, 0.95, 1.76, cm.stoneDark, 0, 0.475, 0);
    B(1.98, 0.18, 1.98, cm.stoneWarm, 0, 1.04, 0);
    B(1.28, 0.48, 1.28, cm.stoneWarm, 0, 1.37, 0);
    B(0.76, 0.25, 0.06, cm.brass, 0, 0.62, 0.9);
    B(0.52, 0.14, 0.04, cm.stoneDark, 0, 0.62, 0.94);
    // robe, torso, hood and bowed head
    const robe = addMesh(arena, new T.CylinderGeometry(0.34, 0.62, 1.66, 12), cm.flesh, 0, 2.42, 0, { parent: g, cast: true, receive: true });
    robe.name = 'sentinel-robe';
    B(0.66, 0.72, 0.44, cm.flesh, 0, 3.36, 0);
    S(0.41, cm.flesh, 0, 3.62, 0, { ws: 14, hs: 9 });
    S(0.27, cm.flesh, 0, 4.02, 0.02, { ws: 14, hs: 10 });
    const hood = addMesh(arena, new T.ConeGeometry(0.4, 0.62, 9), cm.stoneDark, 0, 4.18, -0.09, { parent: g, rx: -0.18, cast: true, receive: true });
    hood.name = 'sentinel-hood';
    // arms and gauntlets folded over the sword
    for (const s of [-1, 1]) {
      B(0.19, 0.66, 0.24, cm.flesh, s * 0.48, 3.3, 0.13, { rz: s * 0.23 });
      S(0.135, cm.stoneWarm, s * 0.27, 2.98, 0.36, { ws: 10, hs: 9 });
    }
    // long sword, point down
    B(0.08, 1.82, 0.045, cm.iron, 0, 2.39, 0.48);
    B(0.56, 0.095, 0.11, cm.brass, 0, 3.33, 0.48);
    B(0.075, 0.42, 0.075, cm.woodDark, 0, 3.58, 0.48);
    S(0.105, cm.brass, 0, 3.83, 0.48, { ws: 9, hs: 7 });
    // layered stone wings, angled up and back
    for (const s of [-1, 1]) {
      B(0.95, 0.92, 0.1, cm.flesh, s * 0.74, 3.87, -0.28, { rz: s * 0.62, ry: s * -0.16 });
      B(0.74, 0.62, 0.09, cm.stoneWarm, s * 0.92, 4.26, -0.34, { rz: s * 0.82, ry: s * -0.12 });
      B(0.46, 0.68, 0.085, cm.flesh, s * 0.56, 3.37, -0.29, { rz: s * 0.42 });
    }
    torus(arena, 0.36, 0.038, cm.brass, 0, 4.06, -0.28, { parent: g, radial: 6, tubular: 22, cast: false });
    arena._solidCenter(x, 1.75, z, 1.56, 3.5, 1.56);
    // low glow ring on the floor around the plinth
    torus(arena, 1.2, 0.026, cm.glowLine, x, 0.028, z, { rx: Math.PI / 2, radial: 5, tubular: 36, cast: false, receive: false });
  }

  function buildPew(arena, x, z, len, ry) {
    const cm = arena.cmat;
    const g = new T.Group();
    g.position.set(x, 0, z); g.rotation.y = ry;
    g.name = 'pew';
    arena.static.add(g);
    const B = (w, h, d, mat, lx, ly, lz, o) => box(arena, w, h, d, mat, lx, ly, lz, Object.assign({ parent: g }, o || {}));
    B(len, 0.16, 0.7, cm.wood, 0, 0.5, 0.08);
    B(len, 0.16, 0.78, cm.woodDark, 0, 1.0, -0.3, { rx: -0.1 });
    B(len, 0.13, 0.22, cm.wood, 0, 1.46, -0.36);
    for (const s of [-1, 1]) {
      B(0.18, 1.2, 0.95, cm.woodDark, s * (len / 2 - 0.08), 0.62, 0.02);
      B(0.28, 0.16, 1.06, cm.wood, s * (len / 2 - 0.08), 1.33, 0.02);
      sphere(arena, 0.135, cm.brass, s * (len / 2 - 0.08), 1.6, -0.36, { parent: g, ws: 10, hs: 7 });
      B(0.18, 0.55, 0.62, cm.woodDark, s * (len / 2 - 0.08), 0.28, 0.28);
    }
    B(len * 0.9, 0.07, 0.12, cm.brass, 0, 1.9, -0.36, { cast: false });
    arena._solid(x - len / 2, x + len / 2, 0, 1.55, z - 0.56, z + 0.56);
  }

  function buildBannerSet(arena) {
    const cm = arena.cmat;
    const addBanner = (wall, along) => {
      const p = wallPlacement(wall, along, 1.11);
      const b = plane(arena, 1.05, 3.95, cm.banner, p.x, 10.55, p.z, { ry: p.ry, noBatch: true, cast: false, receive: false });
      b.name = 'crimson-banner';
      wallBox(arena, wall, along, 1.13, 1.34, 0.07, 12.56, 0.08, cm.ironDark, { cast: false });
      wallBox(arena, wall, along, 1.14, 1.34, 0.07, 8.6, 0.08, cm.ironDark, { cast: false });
      for (const s of [-1, 1]) sphere(arena, 0.085, cm.brass, ...(() => { const q = wallPlacement(wall, along + s * 0.66, 1.16); return [q.x, 12.56, q.z]; })(), { ws: 8, hs: 6, cast: false });
    };
    for (const a of [-27.0, -20.1, 20.1, 27.0]) {
      addBanner('n', a); addBanner('s', a); addBanner('e', a); addBanner('w', a);
    }
    const addBand = (wall, along) => {
      const p = wallPlacement(wall, along, 1.085);
      const r = plane(arena, 0.35, 3.5, cm.runeBand, p.x, 10.4, p.z, { ry: p.ry, noBatch: true, cast: false, receive: false });
      r.name = 'pier-rune-band';
    };
    for (const a of [-13.0, -4.9, 4.9, 13.0]) {
      addBand('n', a); addBand('s', a); addBand('e', a); addBand('w', a);
    }
  }

  function buildChoirAndOrgan(arena) {
    const cm = arena.cmat;
    // ---- north choir altar (on the gallery) ----
    box(arena, 4.7, 0.92, 0.62, cm.stoneDark, 0, 5.26, -30.32);
    box(arena, 4.95, 0.14, 0.76, cm.stoneWarm, 0, 5.78, -30.32);
    box(arena, 4.4, 0.13, 0.52, cm.brass, 0, 5.86, -30.3);
    addMesh(arena, archFrameGeo(arena, 1.95, 3.25, 0.36, 0.38), cm.brass, 0, 7.2, -30.44, { cast: true });
    addMesh(arena, archFrameGeo(arena, 1.1, 2.45, 0.25, 0.3), cm.brass, -1.48, 6.95, -30.44, { cast: true });
    addMesh(arena, archFrameGeo(arena, 1.1, 2.45, 0.25, 0.3), cm.brass, 1.48, 6.95, -30.44, { cast: true });
    plane(arena, 1.86, 3.14, cm.basic.dimCyan, 0, 7.2, -30.55, { cast: false, receive: false });
    plane(arena, 0.95, 2.3, cm.basic.dimCyan, -1.48, 6.95, -30.57, { cast: false, receive: false });
    plane(arena, 0.95, 2.3, cm.basic.dimCyan, 1.48, 6.95, -30.57, { cast: false, receive: false });
    const nr = plane(arena, 2.25, 2.25, cm.runeSoft, 0, 7.5, -30.48, { noBatch: true, cast: false, receive: false });
    nr.name = 'choir-rune';
    for (const s of [-1, 1]) {
      // tall altar candles on brass sticks
      cyl(arena, 0.105, 0.16, 0.2, 12, cm.brass, s * 1.85, 5.99, -30.0, { cast: false });
      cyl(arena, 0.045, 0.055, 0.72, 8, cm.candle, s * 1.85, 6.43, -30.0, { cast: false });
      addFlame(arena, s * 1.85, 6.83, -30.0, 0.26);
    }
    const ng = RA.glowSprite(0x4fe7ff, 6.2, 0.22);
    ng.position.set(0, 7.4, -29.8); ng.material.fog = false; arena.root.add(ng);
    arena.anim.signs.push({ sprite: ng, base: 0.22, phase: 1.2, speed: 1.7, amp: 0.25 });
    arena._solid(-2.45, 2.45, 4.8, 9.1, -30.7, -29.9);

    // ---- south organ ----
    const zc = 30.38;
    box(arena, 16.4, 1.16, 0.82, cm.woodDark, 0, 5.37, zc);
    box(arena, 16.9, 0.16, 0.95, cm.stoneDark, 0, 5.98, zc);
    box(arena, 16.0, 4.9, 0.28, cm.wood, 0, 8.8, 30.64);
    for (const s of [-1, 1]) {
      box(arena, 0.6, 5.7, 0.8, cm.woodDark, s * 8.2, 8.2, 30.42);
      box(arena, 0.82, 0.22, 1.0, cm.stoneWarm, s * 8.2, 11.12, 30.4);
      box(arena, 0.72, 0.13, 0.92, cm.brass, s * 8.2, 11.27, 30.4);
      box(arena, 0.28, 5.4, 0.52, cm.brass, s * 7.48, 8.6, 30.38);
    }
    box(arena, 5.7, 0.66, 0.56, cm.woodDark, 0, 11.65, zc);
    box(arena, 6.0, 0.16, 0.68, cm.brass, 0, 12.04, zc);
    sphere(arena, 0.4, cm.brass, 0, 12.32, zc, { ws: 14, hs: 10 });
    const heights = [3.2, 3.7, 3.0, 4.1, 3.5, 4.5, 3.9, 5.0, 4.3, 5.25, 4.7, 5.1, 4.2, 4.9, 3.8, 4.4, 3.3, 3.9, 3.0, 3.5];
    for (let i = 0; i < heights.length; i++) {
      const x = -7.6 + i * 0.8, h = heights[i], rad = 0.17 + h * 0.022;
      const mat = i === 9 || i === 10 ? cm.brass : (i % 5 === 0 ? cm.rust : (i % 3 === 0 ? cm.iron : cm.brass));
      cyl(arena, rad, rad * 1.14, h, 12, mat, x, 6.04 + h / 2, zc + (i % 2 ? -0.04 : 0.04));
      torus(arena, rad * 1.09, 0.038, cm.brass, x, 6.36, zc + (i % 2 ? -0.04 : 0.04), { rx: Math.PI / 2, radial: 5, tubular: 16, cast: false });
      sphere(arena, rad * 0.92, cm.black, x, 6.04 + h + rad * 0.18, zc + (i % 2 ? -0.04 : 0.04), { ws: 10, hs: 6, cast: false });
    }
    // carved horizontal rails across the organ front
    for (const y of [6.85, 7.75]) {
      box(arena, 15.2, 0.18, 0.2, cm.woodDark, 0, y, 30.78);
      box(arena, 15.2, 0.05, 0.08, cm.brass, 0, y + 0.08, 30.7, { cast: false });
    }
    arena._solid(-8.55, 8.55, 4.8, 12.5, 29.8, 31);
    const og = RA.glowSprite(0x7f89ff, 8.0, 0.18);
    og.position.set(0, 10.8, 29.35); og.material.fog = false; arena.root.add(og);
    arena.anim.signs.push({ sprite: og, base: 0.18, phase: 2.8, speed: 1.3, amp: 0.3 });

    // ---- south altar under the gallery ----
    box(arena, 3.0, 0.9, 1.05, cm.stoneDark, 0, 0.45, 29.42);
    box(arena, 3.24, 0.13, 1.2, cm.stoneWarm, 0, 0.96, 29.42);
    box(arena, 2.55, 0.42, 0.06, cm.brass, 0, 0.5, 28.87);
    box(arena, 2.25, 0.24, 0.045, cm.stoneDark, 0, 0.5, 28.83);
    floorPlane(arena, 2.9, 1.15, cm.red, 0, 1.035, 29.42, { uv: [1, 1] });
    for (const s of [-1, 1]) {
      cyl(arena, 0.12, 0.19, 0.24, 12, cm.brass, s * 1.16, 1.14, 29.32, { cast: false });
      cyl(arena, 0.05, 0.065, 0.68, 8, cm.candle, s * 1.16, 1.58, 29.32, { cast: false });
      addFlame(arena, s * 1.16, 1.98, 29.32, 0.28);
    }
    arena._solid(-1.68, 1.68, 0, 1.1, 28.76, 30.06);
  }

  function buildCandelabrum(arena, x, z) {
    const cm = arena.cmat;
    box(arena, 0.68, 0.22, 0.68, cm.stoneDark, x, 0.11, z);
    box(arena, 0.52, 0.18, 0.52, cm.stoneWarm, x, 0.31, z);
    cyl(arena, 0.07, 0.13, 1.72, 10, cm.ironDark, x, 1.25, z);
    for (const y of [0.56, 1.24, 2.06]) torus(arena, 0.13, 0.035, cm.brass, x, y, z, { rx: Math.PI / 2, radial: 5, tubular: 16 });
    cyl(arena, 0.37, 0.2, 0.24, 14, cm.ironDark, x, 2.15, z);
    sphere(arena, 0.24, cm.coal, x, 2.26, z, { ws: 12, hs: 7 });
    addFlame(arena, x, 2.35, z, 0.48);
    arena._solidCenter(x, 1.2, z, 0.52, 2.3, 0.52);
  }

  function buildFloodRig(arena, z) {
    const cm = arena.cmat;
    pipeRun(arena, [[WALL - 0.1, 16.4, z], [29.3, 16.4, z], [27.4, 16.4, z]], 0.1, cm.ironDark);
    pipeRun(arena, [[29.3, 16.4, z], [29.3, 15.2, z], [27.6, 15.2, z]], 0.075, cm.ironDark);
    box(arena, 0.42, 0.46, 2.5, cm.ironDark, 27.25, 15.1, z, { cast: false });
    for (const dz of [-0.86, -0.3, 0.3, 0.86]) {
      addMesh(arena, new T.BoxGeometry(0.24, 0.34, 0.38), cm.basic.white, 27.0, 15.06, z + dz, { cast: false, receive: false });
      box(arena, 0.07, 0.44, 0.48, cm.ironDark, 27.13, 15.06, z + dz, { cast: false });
    }
    const gl = RA.glowSprite(0xffe1b2, 4.6, 0.22);
    gl.position.set(26.7, 15.0, z); gl.material.fog = false; arena.root.add(gl);
    arena.anim.signs.push({ sprite: gl, base: 0.22, phase: Math.random() * 6.28, speed: 5.0, amp: 0.16 });
    for (const [xx, zz] of [[29.3, z], [27.6, z + 0.8], [27.6, z - 0.8]]) box(arena, 0.12, 1.2, 0.12, cm.ironDark, xx, 15.5, zz, { rz: xx < 28 ? 0.5 : 0, cast: false });
  }

  function buildProps(arena) {
    const cm = arena.cmat;
    // Four stone sentinels guard the inner corners of the ambulatory.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) buildSentinel(arena, sx * 19.8, sz * 19.8);
    // Pews along the north and south walls, tucked beside the gallery stairs.
    for (const sx of [-1, 1]) {
      for (const x of [21.4, 24.0]) {
        buildPew(arena, sx * x, -29.25, 2.3, 0);
        buildPew(arena, sx * x, 29.25, 2.3, Math.PI);
      }
    }
    // Tall fire stands flanking the grand stair and the spiral stair.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) buildCandelabrum(arena, sx * 29.1, sz * 3.6);
    // Floodlight rigs bolted to the east wall and its great exhaust.
    buildFloodRig(arena, -25.2);
    buildFloodRig(arena, 19.0);
    buildBannerSet(arena);
    buildChoirAndOrgan(arena);
    // Long exhaust pipes crawling up the north-east corner.
    pipeRun(arena, [[WALL - 0.26, 15.9, -28.9], [27.4, 15.9, -28.9], [26.4, 15.9, -26.2], [26.4, 17.2, -26.2], [26.4, 19.6, -26.2]], 0.24, cm.rust);
    pipeRun(arena, [[WALL - 0.24, 14.8, -28.9], [28.2, 14.8, -28.9], [28.2, 14.8, -22.0], [25.4, 14.8, -22.0]], 0.16, cm.ironDark);
    for (const z of [-30.0, -25.0, -20.0]) box(arena, 0.18, 1.6, 0.18, cm.ironDark, 29.2, 14.1, z, { cast: false });
    // Chains hanging high against the east wall, clear of the menu orbit.
    for (const [x, z, len] of [[27.4, -6.3, 4.2], [27.4, 7.4, 4.8]]) {
      for (let i = 0; i < 11; i++) torus(arena, 0.085, 0.022, cm.ironDark, x, 18.9 - i * 0.32, z, { rx: i % 2 ? Math.PI / 2 : 0.2, ry: i % 2 ? 0.4 : 1.1, radial: 5, tubular: 11, cast: false });
      torus(arena, 0.3, 0.05, cm.ironDark, x, 18.9 - len, z, { ry: 0.6, radial: 6, tubular: 18, cast: false });
    }
  }

  // ------------------------------------------------------------------ jump pads, portals, pickups & spawns
  function buildJumpPads(arena) {
    const cm = arena.cmat;
    const padMat = new T.MeshBasicMaterial({ map: arena.tex.pad, transparent: true, toneMapped: false, depthWrite: false, fog: false, color: 0xfff3e2 });
    const landMat = new T.MeshBasicMaterial({ map: arena.tex.pad, transparent: true, opacity: 0.6, color: 0xd9f7ff, depthWrite: false, toneMapped: false, fog: false });
    // A slightly longer, loftier arc than the Rift pads: these must clear the gallery
    // balustrades (top at 5,88 m) before dropping onto the landing sigil behind them.
    const T_FLIGHT = 1.15;
    for (const d of L.pads) {
      const isAmber = d.color === 0xffb13a;
      const mat = isAmber ? cm.basic.amber : cm.basic.cyan;
      const altMat = isAmber ? cm.basic.cyan : cm.basic.amber;
      const g = new T.Group();
      g.position.set(d.x, 0, d.z);
      g.name = 'jump-pad-' + d.id;
      // octagonal iron base, carved stone collar and glowing rune surface
      const base = new T.Mesh(new T.CylinderGeometry(1.42, 1.56, 0.13, 16), cm.ironDark);
      base.position.y = 0.065; base.receiveShadow = true; base.castShadow = true; g.add(base);
      const collar = new T.Mesh(new T.TorusGeometry(1.44, 0.11, 8, 36), cm.stoneWarm);
      collar.rotation.x = Math.PI / 2; collar.position.y = 0.09; collar.castShadow = true; collar.receiveShadow = true; g.add(collar);
      const top = new T.Mesh(new T.PlaneGeometry(2.56, 2.56), padMat);
      top.rotation.x = -Math.PI / 2; top.position.y = 0.14; g.add(top);
      const ring = new T.Mesh(new T.TorusGeometry(1.24, 0.052, 8, 40), mat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.168; g.add(ring);
      const inner = new T.Mesh(new T.TorusGeometry(0.58, 0.036, 6, 26), altMat);
      inner.rotation.x = Math.PI / 2; inner.position.y = 0.178; g.add(inner);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + Math.PI / 8;
        const stud = new T.Mesh(new T.BoxGeometry(0.15, 0.05, 0.26), cm.brass);
        stud.position.set(Math.cos(a) * 1.46, 0.14, Math.sin(a) * 1.46); stud.rotation.y = -a; stud.castShadow = true; g.add(stud);
      }
      const beamMat = new T.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
      const beam = new T.Mesh(new T.CylinderGeometry(0.55, 1.16, 2.35, 20, 1, true), beamMat);
      beam.position.y = 1.28; g.add(beam);
      const halo = RA.glowSprite(d.color, 3.2, 0.34);
      halo.position.y = 0.44; halo.material.fog = false; g.add(halo);
      // landing sigil on the gallery
      const land = new T.Mesh(new T.PlaneGeometry(3.0, 3.0), landMat);
      land.rotation.x = -Math.PI / 2; land.position.set(d.tx, d.ty + 0.022, d.tz);
      land.userData.noBatch = true;
      arena.root.add(land);
      torus(arena, 1.02, 0.028, mat, d.tx, d.ty + 0.032, d.tz, { rx: Math.PI / 2, radial: 5, tubular: 28, cast: false, receive: false });
      arena.root.add(g);
      const vx = (d.tx - d.x) / T_FLIGHT;
      const vz = (d.tz - d.z) / T_FLIGHT;
      const vy = (d.ty + 0.5 * RA.PHYS.gravity * T_FLIGHT * T_FLIGHT) / T_FLIGHT;
      arena.pads.push({ id: d.id, x: d.x, z: d.z, tx: d.tx, ty: d.ty, tz: d.tz, vx, vy, vz, color: d.color, group: g, ring, inner, halo, beam, flash: 0, phase: Math.random() * 6, lock: T_FLIGHT });
    }
  }

  function buildPortals(arena) {
    const cm = arena.cmat;
    arena.teleporters = [];
    const worldAt = (p, yaw, lx, lz) => {
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      return { x: p.x + rx * lx + fx * lz, z: p.z + rz * lx + fz * lz };
    };
    for (let pi = 0; pi < L.portals.length; pi++) {
      const p = L.portals[pi];
      const len = Math.hypot(p.x, p.z);
      const yaw = Math.atan2(-p.x, -p.z);
      const g = new T.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = yaw;
      g.name = 'portal-' + p.id;
      arena.static.add(g);
      // pointed stone arch and columns
      const frame = archFrameGeo(arena, 3.0, 4.2, 0.44, 0.52);
      addMesh(arena, frame, cm.stoneWarm, 0, 2.47, 0, { parent: g, cast: true, receive: true });
      addMesh(arena, new T.PlaneGeometry(2.9, 4.0), cm.black, 0, 2.35, -0.28, { parent: g, cast: false, receive: false });
      for (const s of [-1, 1]) {
        box(arena, 0.62, 4.45, 0.8, cm.stoneWarm, s * 1.62, 2.225, 0, { parent: g });
        box(arena, 0.82, 0.55, 0.98, cm.stoneDark, s * 1.62, 0.275, 0, { parent: g });
        box(arena, 0.78, 0.22, 0.92, cm.stoneDark, s * 1.62, 4.46, 0, { parent: g });
        box(arena, 0.69, 0.11, 0.86, cm.brass, s * 1.62, 4.6, 0, { parent: g });
        box(arena, 0.15, 0.3, 0.12, cm.brass, s * 1.32, 3.5, 0.39, { parent: g, cast: false });
        // small carved rune shields on the pillars
        sphere(arena, 0.17, cm.brass, s * 1.62, 3.05, 0.42, { parent: g, ws: 10, hs: 7, cast: false });
        const wp = worldAt(p, yaw, s * 1.62, 0);
        arena._solidCenter(wp.x, 2.3, wp.z, 0.68, 4.6, 0.68);
      }
      // keystone with a cyan gem
      addMesh(arena, new T.OctahedronGeometry(0.36, 0), cm.basic.cyan, 0, 5.12, 0.18, { parent: g, cast: false, receive: false });
      const kg = RA.glowSprite(0x4fe7ff, 3.0, 0.35);
      kg.position.set(0, 5.1, 0.35); kg.material.fog = false; g.add(kg);
      // swirling rift disc
      const disc = new T.Mesh(new T.PlaneGeometry(2.34, 2.34), cm.portal);
      disc.position.set(0, 2.18, 0.12);
      disc.renderOrder = 4;
      disc.userData.noBatch = true;
      disc.name = 'portal-vortex';
      g.add(disc);
      arena.anim.rings.push({ mesh: disc, speed: pi === 0 ? 0.62 : -0.62, axis: 'z' });
      const ph = RA.glowSprite(pi === 0 ? 0x54e8ff : 0x9f83ff, 5.4, 0.27);
      ph.position.set(0, 2.2, 0.5); ph.material.fog = false; g.add(ph);
      arena.anim.signs.push({ sprite: ph, base: 0.27, phase: pi * 2 + 0.7, speed: 2.4, amp: 0.28 });
      // rune ring on the floor
      const fr = plane(arena, 3.6, 3.6, cm.runeSoft, 0, 0.022, 0, { rx: -Math.PI / 2, noBatch: true, parent: g, cast: false, receive: false });
      fr.name = 'portal-floor-rune';
      torus(arena, 1.25, 0.034, cm.brass, 0, 0.034, 0, { parent: g, rx: Math.PI / 2, radial: 6, tubular: 36, cast: false });
      // arrival point 2.8 m inside the arch, facing the crossing
      const ax = p.x * (1 - 2.8 / len), az = p.z * (1 - 2.8 / len);
      arena.teleporters.push({ id: p.id, x: p.x, z: p.z, y: 0, r: 1.08, to: pi === 0 ? 1 : 0, ax, az, ayaw: Math.atan2(ax, az), color: pi === 0 ? 0x4fe7ff : 0x9f83ff });
    }
  }

  function buildItems(arena) {
    const cm = arena.cmat;
    // Re-use the cathedral's iron for the pickups' own pedestals.
    arena.mats.metalDark = cm.ironDark;
    arena.mats.metal = cm.iron;
    arena.mats.black = cm.black;
    for (const key of ['weapons', 'health', 'armor', 'ammo']) {
      for (const it of L.items[key]) arena._addItem(it[0], it[1], it[2], it[3]);
    }
  }

  function buildSpawns(arena) {
    for (const [x, y, z] of L.spawns) {
      if (arena.collidesAt(x, y + 0.03, z, 0.47, 1.7)) continue;
      const fh = arena.floorHeightAt(x, z, y + 0.6, 0.05);
      if (fh < y - 0.12) continue;
      arena.spawnPoints.push({ x, y: y + 0.002, z, yaw: arena.pickSpawnYaw(x, y + 0.002, z), node: -1 });
    }
  }

  // ------------------------------------------------------------------ navigation graph
  function buildNavigation(arena) {
    const nodes = [], adj = [], indexByKey = new Map();
    const addNode = (x, y, z, type, key) => {
      const id = nodes.length;
      nodes.push({ id, x, y, z, type, edges: [] });
      adj.push([]);
      if (key) indexByKey.set(key, id);
      return id;
    };
    const addEdge = (a, b, type, directed, costOverride) => {
      if (a === b || a === undefined || b === undefined || a < 0 || b < 0) return;
      if (adj[a].some((e) => e.to === b)) return;
      const A = nodes[a], B = nodes[b];
      const dist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
      const cost = costOverride !== undefined ? costOverride : (type === 'pad' ? dist * 0.55 : dist);
      adj[a].push({ to: b, type: type || 'walk', cost });
      nodes[a].edges.push(b);
      if (!directed) {
        adj[b].push({ to: a, type: type || 'walk', cost });
        nodes[b].edges.push(a);
      }
    };
    const r3 = (v) => Math.round(v * 100) / 100;
    const gy = 0.003;

    // 1. ground grid on the outer ambulatory
    const coords = [];
    for (let i = 0; i <= 18; i++) coords.push(-27 + i * 3);
    for (const z of coords) {
      for (const x of coords) {
        if (Math.abs(x) < BASIN - 0.7 && Math.abs(z) < BASIN - 0.7) continue;
        if (L.pads.some((p) => Math.hypot(x - p.x, z - p.z) < 1.5)) continue;
        if (arena.teleporters && arena.teleporters.some((p) => Math.hypot(x - p.x, z - p.z) < 2.25)) continue;
        if (arena.collidesAt(x, 0.07, z, 0.34, 1.66)) continue;
        const fh = arena.floorHeightAt(x, z, gy + 0.6, 0.05);
        if (fh < gy - 0.1 || Math.abs(fh) > 0.2) continue;
        addNode(x, gy, z, 'ground', 'g:' + r3(x) + ':' + r3(z));
      }
    }

    // 2. jump pad nodes
    const padNodes = {};
    for (const p of L.pads) {
      padNodes[p.id] = addNode(p.x, gy, p.z, 'pad', 'pad:' + p.id);
    }

    // 3. central hub grid (the portals are deliberately not part of the bots' graph: only the
    // player chooses to step through them, while a blast can still knock a bot into one).
    const hc = [-4.6, -2.3, 0, 2.3, 4.6];
    const hy = HUB_Y + gy;
    for (const z of hc) {
      for (const x of hc) {
        if (arena.collidesAt(x, hy + 0.07, z, 0.31, 1.66)) continue;
        addNode(x, hy, z, 'hub', 'hub:' + r3(x) + ':' + r3(z));
      }
    }

    // 4. four cross arms, landings and their stairways
    const armFoot = {};
    for (const arm of L.arms) {
      const ids = [];
      for (const r of [7.05, 9.25, 11.45, 13.65, 15.75, 18.75]) {
        const p = armPoint(arm, r, 0);
        ids.push(addNode(p.x, hy, p.z, r > 17 ? 'landing' : 'bridge', 'arm:' + arm.id + ':' + r.toFixed(2)));
      }
      for (let i = 0; i < ids.length - 1; i++) addEdge(ids[i], ids[i + 1], 'walk');
      let prev = ids[ids.length - 1];
      for (let k = 1; k <= STAIR_STEPS; k++) {
        const p = armPoint(arm, STAIR_START + (k - 0.5) * STAIR_RUN, 0);
        const y = HUB_Y - k * STAIR_RISE + gy;
        const id = addNode(p.x, y, p.z, 'step', 'armst:' + arm.id + ':' + k);
        addEdge(prev, id, 'stair');
        prev = id;
      }
      const fp = armPoint(arm, STAIR_FOOT + 0.55, 0);
      const fid = addNode(fp.x, gy, fp.z, 'foot', 'armfoot:' + arm.id);
      addEdge(prev, fid, 'stair');
      armFoot[arm.id] = fid;
    }

    // 5. north and south galleries, their end stairs and pad landings
    const g = L.gallery;
    for (const side of [-1, 1]) {
      const gz = side * g.laneZ, gy2 = GAL_Y + gy;
      let prev = -1;
      for (let i = 0; i <= 12; i++) {
        const x = -12.6 + i * 2.1;
        const id = addNode(x, gy2, gz, 'gallery', 'gal:' + side + ':' + x.toFixed(2));
        if (prev >= 0) addEdge(prev, id, 'walk');
        prev = id;
      }
      for (const s of [-1, 1]) {
        let pid = indexByKey.get('gal:' + side + ':' + (s * 12.6).toFixed(2));
        for (let k = 1; k <= g.steps; k++) {
          const x = s * (14 + (k - 0.5) * g.run);
          const y = GAL_Y - k * g.rise + gy;
          const id = addNode(x, y, gz, 'step', 'galst:' + side + ':' + s + ':' + k);
          addEdge(pid, id, 'stair');
          pid = id;
        }
        const fid = addNode(s * (g.footX + 0.68), gy, gz, 'foot', 'galfoot:' + side + ':' + s);
        addEdge(pid, fid, 'stair');
      }
    }
    // 6. jump pads launch to the matching gallery lane nodes
    for (const p of L.pads) {
      const side = p.tz < 0 ? -1 : 1;
      const dest = indexByKey.get('gal:' + side + ':' + p.tx.toFixed(2));
      if (dest !== undefined) addEdge(padNodes[p.id], dest, 'pad', true, 3.4);
    }
    const start = indexByKey.get('g:0:-27') !== undefined ? indexByKey.get('g:0:-27') : undefined;
    RA.finalizeNavigation(arena, {
      nodes, adj, indexByKey, startNode: start,
      extra: { padNodes, armFoot },
    });
  }

  // ------------------------------------------------------------------ per-frame life
  function update(arena, dt, tt) {
    if (arena.sky && arena.sky.material && arena.sky.material.uniforms.uTime) arena.sky.material.uniforms.uTime.value = tt;
    if (arena.lavaMat) arena.lavaMat.uniforms.uTime.value = tt;
    if (arena.streams) for (let i = 0; i < arena.streams.length; i++) arena.streams[i].uniforms.uTime.value = tt;
    if (arena.lavaLights) {
      for (let i = 0; i < arena.lavaLights.length; i++) {
        const l = arena.lavaLights[i];
        l.intensity = l.userData.base * (0.84 + 0.1 * Math.sin(tt * 4.1 + l.userData.phase) + 0.06 * Math.sin(tt * 9.3 + l.userData.phase * 1.7));
      }
    }
    if (arena.hubLight) arena.hubLight.intensity = arena.hubLight.userData.base * (0.9 + 0.1 * Math.sin(tt * 1.8) + 0.035 * Math.sin(tt * 5.2));
    if (arena.crucibleLight) arena.crucibleLight.intensity = arena.crucibleLight.userData.base * (0.84 + 0.11 * Math.sin(tt * 5.3 + 1.2) + 0.06 * Math.sin(tt * 11.7));
    if (arena.eastLight) arena.eastLight.intensity = (arena.eastLight.userData.base || (arena.eastLight.userData.base = arena.eastLight.intensity)) * (0.84 + 0.1 * Math.sin(tt * 7.4) + 0.05 * Math.sin(tt * 13.3));
    if (arena.accentLights) {
      for (let i = 0; i < arena.accentLights.length; i++) {
        const l = arena.accentLights[i];
        if (l.userData.base === undefined) l.userData.base = l.intensity;
        l.intensity = l.userData.base * (0.94 + 0.06 * Math.sin(tt * 0.9 + i * 1.7));
      }
    }
    if (arena.flames) {
      for (let i = 0; i < arena.flames.length; i++) {
        const f = arena.flames[i];
        const w = Math.sin(tt * f.speed + f.phase);
        const w2 = Math.sin(tt * f.speed * 1.63 + f.phase * 1.7);
        f.obj.scale.set(1 + 0.065 * w2, 1 + 0.17 * w + 0.055 * w2, 1 + 0.055 * w);
        f.obj.rotation.y = tt * 0.55 + f.phase;
      }
    }
    if (arena.mist) {
      for (let i = 0; i < arena.mist.length; i++) {
        const m = arena.mist[i];
        const cycle = (tt * m.rise + m.phase * 1.3) % 4.8;
        m.sp.position.set(
          m.x + Math.sin(tt * 0.19 + m.phase) * m.drift * 1.5,
          m.y + cycle,
          m.z + Math.cos(tt * 0.16 + m.phase * 1.6) * m.drift * 1.2
        );
        const s = m.size * (0.74 + cycle * 0.115);
        m.sp.scale.set(s, s * 0.78, 1);
        m.sp.material.opacity = m.base * (0.55 + 0.45 * Math.sin((cycle / 4.8) * Math.PI)) * (0.86 + 0.14 * Math.sin(tt * 0.6 + m.phase));
        m.sp.material.rotation += dt * 0.035;
      }
    }
    if (arena.embers) {
      const e = arena.embers, pos = e.pos, data = e.data;
      for (let i = 0; i < e.N; i++) {
        const d = data[i];
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(tt * d.rate + d.phase) * 0.22) * dt;
        d.z += (d.vz + Math.cos(tt * d.rate * 0.8 + d.phase) * 0.22) * dt;
        if (d.y > 9.4 || Math.abs(d.x) > 20.5 || Math.abs(d.z) > 20.5) {
          d.x = rr(Math.random, -15.0, 15.0); d.z = rr(Math.random, -15.0, 15.0);
          if (Math.abs(d.x) < 3.4 && Math.abs(d.z) < 3.4) d.x += 4.2;
          d.y = rr(Math.random, -0.9, 0.6);
        }
        pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
      }
      e.pts.geometry.attributes.position.needsUpdate = true;
    }
    if (arena.sigil) arena.sigil.position.y = 8.95 + Math.sin(tt * 0.9) * 0.13;
    if (arena.farHalo) arena.farHalo.material.opacity = 0.21 + 0.055 * Math.sin(tt * 0.8 + 1.1);
  }

  // ------------------------------------------------------------------ entry point
  function build(arena) {
    arena.static = new T.Group();
    arena.static.name = 'static';
    arena.root.add(arena.static);
    arena.flames = [];
    arena.mist = [];
    arena.streams = [];
    arena.geoCache = {};
    arena.embers = null;
    arena.teleporters = [];
    arena.menuCam = { r: 25.4, y: 13.8, yAmp: 1.05, lookY: 4.1, lookAmp: 0.42, fov: 64, speed: 0.043 };
    makeTextures(arena);
    makeMaterials(arena);
    if (arena.scene) arena.scene.fog = new T.FogExp2(0x281613, 0.0088);
    buildSky(arena);
    buildSkyline(arena);
    buildLights(arena);
    buildGround(arena);
    buildLava(arena);
    buildWalls(arena);
    buildHub(arena);
    for (const arm of L.arms) buildArm(arena, arm);
    buildGalleries(arena);
    buildCrucible(arena);
    buildProps(arena);
    buildJumpPads(arena);
    buildPortals(arena);
    buildItems(arena);
    buildSpawns(arena);
    // Lava is lethal, not a pit that traps a body forever. Triggered once the body sinks below
    // the rim; the basin bed sits a metre lower as a safety net.
    arena.hazardAt = function (x, y, z) {
      return y < -0.32 && Math.abs(x) < BASIN - 0.04 && Math.abs(z) < BASIN - 0.04;
    };
  }

  RA.CathedralMap = { build, buildNavigation, update, layout: L };
})();
