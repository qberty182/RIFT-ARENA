/* RIFT ARENA – procedural textures, weapon models, pickups and gladiator models */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;

  // ---------------------------------------------------------------- helpers
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function canvasTexture(w, h, draw, repeatX, repeatY) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = Math.min(8, RA.texAniso || 4);
    if (repeatX !== undefined) tex.repeat.set(repeatX, repeatY === undefined ? repeatX : repeatY);
    return tex;
  }

  function cloneRepeat(tex, rx, ry) {
    const t = tex.clone();
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  }

  // ---------------------------------------------------------------- textures
  const textures = {};

  function drawFloor(g, w, h) {
    const rnd = seeded(11);
    g.fillStyle = '#1b212e';
    g.fillRect(0, 0, w, h);
    const cells = 4, cs = w / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const v = rnd();
        g.fillStyle = v > 0.66 ? '#232b3b' : v > 0.33 ? '#1e2533' : '#1a202c';
        g.fillRect(x * cs, y * cs, cs, cs);
        // subtle diagonal sheen
        const grad = g.createLinearGradient(x * cs, y * cs, (x + 1) * cs, (y + 1) * cs);
        grad.addColorStop(0, 'rgba(255,255,255,0.055)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.16)');
        g.fillStyle = grad;
        g.fillRect(x * cs, y * cs, cs, cs);
        // seams
        g.strokeStyle = 'rgba(5,8,13,0.95)';
        g.lineWidth = 5;
        g.strokeRect(x * cs + 2.5, y * cs + 2.5, cs - 5, cs - 5);
        g.strokeStyle = 'rgba(115,135,170,0.22)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x * cs + 6, (y + 1) * cs - 6);
        g.lineTo(x * cs + 6, y * cs + 6);
        g.lineTo((x + 1) * cs - 6, y * cs + 6);
        g.stroke();
        // rivets
        const rv = [[9, 9], [cs - 9, 9], [9, cs - 9], [cs - 9, cs - 9]];
        for (const p of rv) {
          g.fillStyle = 'rgba(0,0,0,0.6)';
          g.beginPath(); g.arc(x * cs + p[0], y * cs + p[1], 2.6, 0, 6.3); g.fill();
          g.fillStyle = 'rgba(160,180,215,0.38)';
          g.beginPath(); g.arc(x * cs + p[0] - 0.8, y * cs + p[1] - 0.8, 1.2, 0, 6.3); g.fill();
        }
        // some cells get drain slots or hazard corner marks
        const kind = Math.floor(rnd() * 5);
        if (kind === 0) {
          g.fillStyle = 'rgba(3,5,9,0.75)';
          for (let i = 0; i < 5; i++) g.fillRect(x * cs + 22, y * cs + 30 + i * 11, cs - 44, 4);
          g.fillStyle = 'rgba(120,140,175,0.16)';
          for (let i = 0; i < 5; i++) g.fillRect(x * cs + 22, y * cs + 30 + i * 11, cs - 44, 1);
        } else if (kind === 1) {
          g.save();
          g.beginPath(); g.rect(x * cs + 8, y * cs + cs - 24, 46, 14); g.clip();
          g.fillStyle = 'rgba(255,106,26,0.55)';
          for (let i = -2; i < 8; i++) {
            g.beginPath();
            g.moveTo(x * cs + 8 + i * 12, y * cs + cs - 8);
            g.lineTo(x * cs + 8 + i * 12 + 7, y * cs + cs - 8);
            g.lineTo(x * cs + 8 + i * 12 + 21, y * cs + cs - 24);
            g.lineTo(x * cs + 8 + i * 12 + 14, y * cs + cs - 24);
            g.closePath(); g.fill();
          }
          g.restore();
        }
      }
    }
    // scratches and grime
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = rnd() * h, len = 8 + rnd() * 70, ang = rnd() * 6.3;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(190,205,230,0.07)' : 'rgba(0,0,0,0.22)';
      g.lineWidth = 0.6 + rnd() * 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
    }
    for (let i = 0; i < 28; i++) {
      const x = rnd() * w, y = rnd() * h, r = 18 + rnd() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,0.22)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }

  function drawWall(g, w, h) {
    const rnd = seeded(23);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#161c28');
    bg.addColorStop(0.5, '#1e2635');
    bg.addColorStop(1, '#141924');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const cols = 4, rows = 3, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw, y = r * rh;
        const v = rnd();
        g.fillStyle = v > 0.5 ? 'rgba(64,78,104,0.22)' : 'rgba(9,12,19,0.25)';
        g.fillRect(x + 7, y + 7, cw - 14, rh - 14);
        g.strokeStyle = 'rgba(4,6,11,0.9)';
        g.lineWidth = 5;
        g.strokeRect(x + 3, y + 3, cw - 6, rh - 6);
        g.strokeStyle = 'rgba(148,170,210,0.16)';
        g.lineWidth = 1.5;
        g.strokeRect(x + 8, y + 8, cw - 16, rh - 16);
        // rivets on vertical ribs
        for (let k = 0; k < 4; k++) {
          g.fillStyle = 'rgba(0,0,0,0.7)';
          g.beginPath(); g.arc(x + 11, y + 22 + k * (rh - 44) / 3, 2.4, 0, 6.3); g.fill();
          g.fillStyle = 'rgba(170,190,225,0.35)';
          g.beginPath(); g.arc(x + 10, y + 21 + k * (rh - 44) / 3, 1, 0, 6.3); g.fill();
        }
        const kind = Math.floor(rnd() * 4);
        if (kind === 0) {
          // vent slots
          for (let i = 0; i < 6; i++) {
            g.fillStyle = 'rgba(2,4,8,0.85)';
            g.fillRect(x + 26, y + 34 + i * 13, cw - 52, 6);
            g.fillStyle = 'rgba(120,142,180,0.2)';
            g.fillRect(x + 26, y + 34 + i * 13, cw - 52, 1.5);
          }
        } else if (kind === 1) {
          // warning chevrons
          g.save();
          g.beginPath(); g.rect(x + cw - 60, y + rh - 40, 46, 22); g.clip();
          g.fillStyle = 'rgba(255,106,26,0.72)';
          for (let i = -2; i < 7; i++) {
            g.beginPath();
            g.moveTo(x + cw - 60 + i * 13, y + rh - 18);
            g.lineTo(x + cw - 60 + i * 13 + 7, y + rh - 18);
            g.lineTo(x + cw - 60 + i * 13 + 22, y + rh - 40);
            g.lineTo(x + cw - 60 + i * 13 + 15, y + rh - 40);
            g.closePath(); g.fill();
          }
          g.restore();
          g.fillStyle = 'rgba(190,210,240,0.4)';
          g.font = 'bold 13px "Share Tech Mono", monospace';
          g.fillText('SEC-' + (10 + Math.floor(rnd() * 89)), x + 22, y + rh - 42);
        } else if (kind === 2) {
          // diagonal strut
          g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 9;
          g.beginPath(); g.moveTo(x + 16, y + rh - 16); g.lineTo(x + cw - 16, y + 16); g.stroke();
          g.strokeStyle = 'rgba(120,140,175,0.22)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x + 16, y + rh - 20); g.lineTo(x + cw - 20, y + 12); g.stroke();
        }
      }
    }
    // strong vertical ribs
    for (let c = 0; c <= cols; c++) {
      const x = c * cw;
      const gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.35, 'rgba(78,95,126,0.85)');
      gr.addColorStop(0.55, 'rgba(42,53,74,0.95)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 9, 0, 18, h);
      g.fillStyle = 'rgba(3,5,9,0.7)'; g.fillRect(x - 11, 0, 3, h);
    }
    // horizontal beams
    for (let r = 0; r <= rows; r++) {
      const y = r * rh;
      g.fillStyle = 'rgba(5,8,13,0.92)'; g.fillRect(0, y - 6, w, 12);
      g.fillStyle = 'rgba(112,134,172,0.35)'; g.fillRect(0, y - 6, w, 2);
    }
    // hazard strip along the base
    g.save();
    g.beginPath(); g.rect(0, h - 34, w, 22); g.clip();
    g.fillStyle = '#10141d'; g.fillRect(0, h - 34, w, 22);
    g.fillStyle = '#d25a1c';
    for (let i = -1; i < 22; i++) {
      g.beginPath();
      g.moveTo(i * 30, h - 12); g.lineTo(i * 30 + 14, h - 12); g.lineTo(i * 30 + 36, h - 34); g.lineTo(i * 30 + 22, h - 34);
      g.closePath(); g.fill();
    }
    g.restore();
    g.fillStyle = '#0a0e16'; g.fillRect(0, h - 12, w, 12);
    // noise
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.1)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }

  function drawDeck(g, w, h) {
    const rnd = seeded(37);
    g.fillStyle = '#232b3a'; g.fillRect(0, 0, w, h);
    const cs = w / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(80,98,130,0.14)' : 'rgba(5,8,13,0.18)';
      g.fillRect(x * cs, y * cs, cs, cs);
      g.strokeStyle = 'rgba(5,8,13,0.9)'; g.lineWidth = 4;
      g.strokeRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4);
      g.strokeStyle = 'rgba(140,162,200,0.16)'; g.lineWidth = 1;
      g.strokeRect(x * cs + 5, y * cs + 5, cs - 10, cs - 10);
    }
    // diamond tread pattern
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const cx = x * 16 + 8 + ((y % 2) * 8), cy = y * 16 + 8;
      const ang = ((x + y) % 2) ? Math.PI / 4 : -Math.PI / 4;
      g.save(); g.translate(cx % w, cy); g.rotate(ang);
      g.fillStyle = 'rgba(150,172,210,0.22)'; g.fillRect(-5, -1.8, 10, 3.2);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(-4, 1.4, 10, 2);
      g.restore();
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.1)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  }

  function drawMetal(g, w, h) {
    const rnd = seeded(51);
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#2a3242'); bg.addColorStop(0.5, '#1f2634'); bg.addColorStop(1, '#262e3e');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = rnd() * h, x = rnd() * w, len = 15 + rnd() * 160;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(190,205,235,0.06)' : 'rgba(0,0,0,0.16)';
      g.lineWidth = 0.6 + rnd();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 3); g.stroke();
    }
    g.strokeStyle = 'rgba(5,8,13,0.85)'; g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w, y = (Math.floor(rnd() * 4) + 0.12) * h / 4;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x, y, 2.6, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(180,200,235,0.35)'; g.beginPath(); g.arc(x - 0.8, y - 0.8, 1, 0, 6.3); g.fill();
    }
  }

  function drawCrate(g, w, h, variant) {
    const rnd = seeded(variant ? 902 : 431);
    const base = variant ? '#3a4d68' : '#8f4b24';
    const hi = variant ? '#637da0' : '#c06a35';
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, hi); bg.addColorStop(0.45, base); bg.addColorStop(1, variant ? '#26354b' : '#5c2f17');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // grime
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // panel inner border
    g.strokeStyle = 'rgba(8,10,15,0.65)'; g.lineWidth = 10;
    g.strokeRect(48, 48, w - 96, h - 96);
    g.strokeStyle = 'rgba(255,225,190,0.2)'; g.lineWidth = 3;
    g.strokeRect(57, 57, w - 114, h - 114);
    // X brace
    g.lineCap = 'butt';
    for (const flip of [false, true]) {
      g.save();
      if (flip) { g.translate(w, 0); g.scale(-1, 1); }
      g.strokeStyle = 'rgba(8,11,17,0.85)'; g.lineWidth = 46;
      g.beginPath(); g.moveTo(44, 44); g.lineTo(w - 44, h - 44); g.stroke();
      g.strokeStyle = variant ? '#2c3b52' : '#3a2a22'; g.lineWidth = 34;
      g.beginPath(); g.moveTo(44, 44); g.lineTo(w - 44, h - 44); g.stroke();
      g.strokeStyle = 'rgba(235,225,205,0.18)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(58, 38); g.lineTo(w - 38, h - 58); g.stroke();
      g.restore();
    }
    // heavy steel frame
    const frame = 34;
    g.fillStyle = '#202733';
    g.fillRect(0, 0, w, frame); g.fillRect(0, h - frame, w, frame);
    g.fillRect(0, 0, frame, h); g.fillRect(w - frame, 0, frame, h);
    g.fillStyle = 'rgba(160,180,215,0.22)';
    g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(0, h - 6, w, 6); g.fillRect(w - 6, 0, 6, h);
    g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 4;
    g.strokeRect(frame, frame, w - frame * 2, h - frame * 2);
    for (const [x, y] of [[17, 17], [w - 17, 17], [17, h - 17], [w - 17, h - 17], [w / 2, 17], [w / 2, h - 17], [17, h / 2], [w - 17, h / 2]]) {
      g.fillStyle = '#0b0e15'; g.beginPath(); g.arc(x, y, 5.5, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(190,205,235,0.5)'; g.beginPath(); g.arc(x - 1.5, y - 1.5, 2, 0, 6.3); g.fill();
    }
    // stencil label plate
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(-0.035);
    g.fillStyle = variant ? 'rgba(12,20,32,0.88)' : 'rgba(22,15,10,0.86)';
    g.fillRect(-128, -56, 256, 112);
    g.strokeStyle = variant ? '#58b7ff' : '#ff8b3d'; g.lineWidth = 4;
    g.strokeRect(-128, -56, 256, 112);
    g.fillStyle = variant ? '#c8e8ff' : '#ffe1bd';
    g.font = '700 68px "Rajdhani", "Arial Narrow", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(variant ? 'SUPPLY' : 'RIFT-07', 0, -8);
    g.font = '20px "Share Tech Mono", monospace';
    g.fillStyle = variant ? '#58b7ff' : '#ff8b3d';
    g.fillText(variant ? '// CLASSIFIED CARGO' : '// DANGER · HEAVY', 0, 33);
    g.restore();
    // hazard strip
    g.save();
    g.beginPath(); g.rect(frame, h - frame - 32, w - frame * 2, 24); g.clip();
    g.fillStyle = '#12151c'; g.fillRect(frame, h - frame - 32, w, 24);
    g.fillStyle = variant ? '#3c8ecf' : '#e56d24';
    for (let i = -1; i < 20; i++) {
      g.beginPath();
      g.moveTo(i * 34, h - frame - 8); g.lineTo(i * 34 + 16, h - frame - 8);
      g.lineTo(i * 34 + 40, h - frame - 32); g.lineTo(i * 34 + 24, h - frame - 32);
      g.closePath(); g.fill();
    }
    g.restore();
    for (let i = 0; i < 500; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }

  function drawGlow(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.42, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.75, 'rgba(255,255,255,0.07)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }

  function drawPad(g, w, h) {
    g.clearRect(0, 0, w, h);
    const c = w / 2;
    g.fillStyle = 'rgba(9,12,19,0.92)';
    g.beginPath(); g.arc(c, c, c * 0.96, 0, 6.3); g.fill();
    const rings = [[0.93, '#ff6a1a', 10], [0.8, '#3a4a63', 7], [0.62, '#25e6ff', 5], [0.44, '#3a4a63', 4], [0.22, '#ffb02e', 5]];
    for (const [r, col, lw] of rings) {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.arc(c, c, c * r, 0, 6.3); g.stroke();
    }
    g.save(); g.translate(c, c);
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.fillStyle = i % 2 ? '#25e6ff' : '#ff6a1a';
      g.beginPath();
      g.moveTo(0, -c * 0.72); g.lineTo(-c * 0.1, -c * 0.56); g.lineTo(c * 0.1, -c * 0.56);
      g.closePath(); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 3;
    g.beginPath(); g.arc(c, c, c * 0.91, 0, 6.3); g.stroke();
  }

  function drawSign(g, w, h, title, sub, color, align) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(7,10,17,0.82)';
    g.fillRect(0, 10, w, h - 20);
    g.fillStyle = color;
    g.fillRect(0, 10, 10, h - 20);
    g.fillRect(w - 10, 10, 10, h - 20);
    g.save();
    g.beginPath();
    const x0 = 34;
    g.moveTo(x0 + 22, 10); g.lineTo(w - 34, 10); g.lineTo(w - 56, h - 10); g.lineTo(x0, h - 10);
    g.closePath(); g.clip();
    // subtle diagonal stripes at edge
    g.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = -2; i < 18; i++) {
      g.beginPath();
      g.moveTo(w - 220 + i * 26, h); g.lineTo(w - 208 + i * 26, h); g.lineTo(w - 178 + i * 26, 0); g.lineTo(w - 190 + i * 26, 0);
      g.closePath(); g.fill();
    }
    g.restore();
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#f3f6ff';
    g.font = '700 78px "Rajdhani", "Arial Narrow", sans-serif';
    g.fillText(title, 46, h * 0.43);
    g.fillStyle = color;
    g.font = '26px "Share Tech Mono", monospace';
    g.fillText(sub, 50, h * 0.8);
  }

  RA.getTextures = function () {
    if (textures.ready) return textures;
    textures.floor = canvasTexture(512, 512, drawFloor);
    textures.wall = canvasTexture(512, 512, drawWall);
    textures.deck = canvasTexture(256, 256, drawDeck);
    textures.metal = canvasTexture(256, 256, drawMetal);
    textures.crateA = canvasTexture(512, 512, (g, w, h) => drawCrate(g, w, h, false));
    textures.crateB = canvasTexture(512, 512, (g, w, h) => drawCrate(g, w, h, true));
    textures.glow = canvasTexture(128, 128, drawGlow);
    textures.glow.wrapS = textures.glow.wrapT = T.ClampToEdgeWrapping;
    textures.pad = canvasTexture(512, 512, drawPad);
    textures.pad.wrapS = textures.pad.wrapT = T.ClampToEdgeWrapping;
    textures.signs = {};
    textures.ready = true;
    return textures;
  };

  RA.cloneRepeat = cloneRepeat;

  RA.makeSignTexture = function (title, sub, color) {
    const tex = canvasTexture(1024, 256, (g, w, h) => drawSign(g, w, h, title, sub, color));
    tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
    return tex;
  };

  RA.makePlanetTexture = function () {
    return canvasTexture(1024, 512, (g, w, h) => {
      const rnd = seeded(77);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#1a123c'); gr.addColorStop(0.3, '#4a2b72'); gr.addColorStop(0.5, '#b45a6e');
      gr.addColorStop(0.62, '#e09056'); gr.addColorStop(0.75, '#5d3b88'); gr.addColorStop(1, '#140f33');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const y = rnd() * h, bh = 3 + rnd() * 20;
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,205,160' : '30,15,60'},${0.05 + rnd() * 0.16})`;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 7 + Math.sin(x * 0.03 + i * 2) * 3);
        g.lineTo(w, y + bh);
        for (let x = w; x >= 0; x -= 32) g.lineTo(x, y + bh + Math.sin(x * 0.012 + i) * 7);
        g.closePath(); g.fill();
      }
      // storm oval
      const rg = g.createRadialGradient(w * 0.64, h * 0.58, 2, w * 0.64, h * 0.58, 90);
      rg.addColorStop(0, 'rgba(255,190,120,0.75)'); rg.addColorStop(0.5, 'rgba(210,100,90,0.4)'); rg.addColorStop(1, 'rgba(120,40,90,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(w * 0.64, h * 0.58, 95, 46, 0, 0, 6.3); g.fill();
      // terminator shading
      const sh = g.createLinearGradient(0, 0, w, 0);
      sh.addColorStop(0, 'rgba(2,3,10,0.82)'); sh.addColorStop(0.35, 'rgba(2,3,10,0)');
      sh.addColorStop(0.8, 'rgba(2,3,10,0.1)'); sh.addColorStop(1, 'rgba(2,3,10,0.86)');
      g.fillStyle = sh; g.fillRect(0, 0, w, h);
    });
  };

  // ---------------------------------------------------------------- materials
  // Immutable prop materials are cached by value. Dozens of pickups/weapons share the same
  // brass, gunmetal and glow recipes, so this both saves material/program churn and lets
  // batchRigid() fold their boxes into one draw call per material. Bots use stdUnique()
  // below because their armour emissive is animated per fighter.
  const _stdCache = new Map();
  function _makeStd(color, metalness, roughness, emissive, intensity) {
    return new T.MeshStandardMaterial({
      color, metalness: metalness === undefined ? 0.6 : metalness,
      roughness: roughness === undefined ? 0.5 : roughness,
      emissive: emissive === undefined ? 0x000000 : emissive,
      emissiveIntensity: intensity === undefined ? 0 : intensity,
      flatShading: true,
    });
  }
  function std(color, metalness, roughness, emissive, intensity) {
    const key = [color, metalness === undefined ? 0.6 : metalness, roughness === undefined ? 0.5 : roughness,
      emissive === undefined ? 0 : emissive, intensity === undefined ? 0 : intensity].join('|');
    let m = _stdCache.get(key);
    if (!m) {
      m = _makeStd(color, metalness, roughness, emissive, intensity);
      m.userData.shared = true; // lives in the cache across arena rebuilds; Arena.dispose leaves it alone
      _stdCache.set(key, m);
    }
    return m;
  }
  function stdUnique(color, metalness, roughness, emissive, intensity) {
    return _makeStd(color, metalness, roughness, emissive, intensity);
  }

  function addBox(g, w, h, d, mat, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }

  function addCyl(g, rt, rb, len, seg, mat, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, len, seg || 12), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.rotation.set(rx === undefined ? Math.PI / 2 : rx, ry || 0, rz || 0);
    g.add(m);
    return m;
  }

  function addSphere(g, r, mat, x, y, z, scale) {
    const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    g.add(m);
    return m;
  }

  function addTorus(g, r, tube, mat, x, y, z, rx, ry, rz, radial, tubular) {
    const m = new T.Mesh(new T.TorusGeometry(r, tube, radial || 6, tubular || 18), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    g.add(m);
    return m;
  }

  function glowSprite(color, size, opacity) {
    const tex = RA.getTextures().glow;
    const mat = new T.SpriteMaterial({
      map: tex, color, transparent: true, opacity: opacity === undefined ? 1 : opacity,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const s = new T.Sprite(mat);
    s.scale.set(size, size, 1);
    return s;
  }
  RA.glowSprite = glowSprite;

  // ---------------------------------------------------------------- weapon models
  RA.buildWeaponMesh = function (id, opts) {
    const o = opts || {};
    const def = RA.WEAPONS[id];
    const color = def.color;
    const g = new T.Group();
    g.name = 'weapon_' + id;
    const M = {
      dark: std(0x0a0d14, 0.7, 0.5),
      body: std(0x1c2332, 0.88, 0.32),
      mid: std(0x343f55, 0.85, 0.34),
      light: std(0x66758f, 0.9, 0.28),
      grip: std(0x111318, 0.15, 0.9),
      accent: std(color, 0.25, 0.35, color, 2.6),
      glow: new T.MeshBasicMaterial({ color, toneMapped: false }),
      brass: std(0xc8923e, 0.9, 0.32),
      wood: std(0x5a3320, 0.25, 0.72),
    };
    let muzzleZ = -0.8, muzzleY = 0.03;

    if (id === 'mg') {
      addBox(g, 0.11, 0.13, 0.5, M.body, 0, 0, -0.08);
      addBox(g, 0.125, 0.055, 0.34, M.mid, 0, 0.07, -0.14);
      addBox(g, 0.07, 0.03, 0.26, M.light, 0, 0.112, -0.2);
      addBox(g, 0.115, 0.12, 0.17, M.mid, 0, 0.01, 0.22);
      addBox(g, 0.09, 0.09, 0.16, M.grip, 0, -0.03, 0.36, 0.16);
      addBox(g, 0.075, 0.21, 0.11, M.grip, 0, -0.15, -0.02, -0.24);
      addBox(g, 0.076, 0.035, 0.12, M.brass, 0, -0.265, -0.035, -0.24);
      addCyl(g, 0.03, 0.032, 0.48, 10, M.body, 0, 0.025, -0.55);
      addCyl(g, 0.046, 0.046, 0.11, 10, M.dark, 0, 0.025, -0.72);
      addCyl(g, 0.022, 0.022, 0.1, 8, M.light, 0, 0.025, -0.8);
      addBox(g, 0.13, 0.035, 0.24, M.grip, 0, 0.01, -0.38, 0, 0, 0);
      addBox(g, 0.02, 0.09, 0.24, M.accent, 0.065, 0.095, -0.05);
      addBox(g, 0.02, 0.09, 0.24, M.accent, -0.065, 0.095, -0.05);
      addBox(g, 0.045, 0.05, 0.09, M.dark, 0, 0.13, 0.02);
      addBox(g, 0.025, 0.025, 0.05, M.glow, 0, 0.135, -0.035);
      muzzleZ = -0.86; muzzleY = 0.025;
    } else if (id === 'shotgun') {
      addBox(g, 0.15, 0.16, 0.36, M.body, 0, 0.01, -0.02);
      addBox(g, 0.13, 0.05, 0.3, M.mid, 0, 0.1, -0.05);
      addBox(g, 0.165, 0.035, 0.22, M.accent, 0, 0.065, -0.11);
      addCyl(g, 0.036, 0.036, 0.6, 10, M.dark, 0.045, 0.045, -0.5);
      addCyl(g, 0.036, 0.036, 0.6, 10, M.dark, -0.045, 0.045, -0.5);
      addCyl(g, 0.028, 0.028, 0.5, 8, M.body, 0, -0.045, -0.44);
      addBox(g, 0.16, 0.075, 0.24, M.wood, 0, -0.055, -0.38);
      addBox(g, 0.162, 0.02, 0.04, M.light, 0, -0.018, -0.49);
      addBox(g, 0.17, 0.025, 0.04, M.light, 0, -0.018, -0.38);
      addBox(g, 0.1, 0.18, 0.18, M.wood, 0, -0.11, 0.22, 0.32);
      addBox(g, 0.12, 0.16, 0.08, M.grip, 0, -0.095, 0.36, 0.34);
      addBox(g, 0.075, 0.19, 0.11, M.grip, 0, -0.13, 0.02, -0.25);
      addBox(g, 0.02, 0.1, 0.11, M.mid, -0.085, -0.02, -0.04);
      for (let i = 0; i < 4; i++) {
        addCyl(g, 0.018, 0.018, 0.075, 8, M.brass, -0.092, 0.035, 0.06 + i * 0.045, 0, 0, 0);
        addCyl(g, 0.018, 0.018, 0.012, 8, std(0xd2482a, 0.3, 0.6), -0.092, 0.075, 0.06 + i * 0.045, 0, 0, 0);
      }
      addBox(g, 0.018, 0.015, 0.6, M.accent, 0, 0.083, -0.5);
      muzzleZ = -0.83; muzzleY = 0.045;
    } else if (id === 'rocket') {
      addCyl(g, 0.085, 0.085, 0.72, 14, M.body, 0, 0.04, -0.28);
      addCyl(g, 0.098, 0.098, 0.11, 14, M.mid, 0, 0.04, -0.63);
      addCyl(g, 0.098, 0.07, 0.12, 14, M.dark, 0, 0.04, 0.12);
      addCyl(g, 0.072, 0.072, 0.04, 14, M.accent, 0, 0.04, -0.69);
      addCyl(g, 0.052, 0.052, 0.06, 12, glowRocketTip(M), 0, 0.04, -0.68);
      addBox(g, 0.175, 0.045, 0.42, M.mid, 0, 0.125, -0.26);
      addBox(g, 0.045, 0.1, 0.18, M.dark, 0.09, 0.045, -0.38);
      addBox(g, 0.045, 0.1, 0.18, M.dark, -0.09, 0.045, -0.38);
      addBox(g, 0.06, 0.19, 0.11, M.grip, 0, -0.11, -0.04, -0.2);
      addBox(g, 0.06, 0.17, 0.1, M.grip, 0, -0.1, 0.18, 0.1);
      addBox(g, 0.1, 0.16, 0.2, M.grip, 0, -0.075, 0.28);
      addBox(g, 0.04, 0.07, 0.14, M.dark, 0, 0.17, -0.05);
      addBox(g, 0.03, 0.03, 0.04, M.glow, 0, 0.2, -0.12);
      addBox(g, 0.022, 0.035, 0.4, M.accent, 0.088, 0.095, -0.28);
      addBox(g, 0.022, 0.035, 0.4, M.accent, -0.088, 0.095, -0.28);
      addTorus(g, 0.088, 0.012, M.light, 0, 0.04, -0.12, 0, 0, 0, 6, 14);
      addTorus(g, 0.088, 0.012, M.light, 0, 0.04, -0.5, 0, 0, 0, 6, 14);
      muzzleZ = -0.74; muzzleY = 0.04;
    } else if (id === 'rail') {
      addBox(g, 0.11, 0.13, 0.48, M.body, 0, 0, 0.0);
      addBox(g, 0.09, 0.055, 0.5, M.mid, 0, 0.095, -0.03);
      addBox(g, 0.05, 0.05, 0.64, M.dark, 0.042, 0.02, -0.55);
      addBox(g, 0.05, 0.05, 0.64, M.dark, -0.042, 0.02, -0.55);
      addBox(g, 0.036, 0.026, 0.72, M.glow, 0, 0.02, -0.56);
      addBox(g, 0.022, 0.085, 0.46, M.light, 0.075, 0.0, -0.08);
      addBox(g, 0.022, 0.085, 0.46, M.light, -0.075, 0.0, -0.08);
      for (let i = 0; i < 4; i++) {
        addTorus(g, 0.07, 0.018, M.mid, 0, 0.02, -0.32 - i * 0.14, 0, 0, 0, 6, 14);
        addTorus(g, 0.045, 0.011, M.accent, 0, 0.02, -0.32 - i * 0.14, 0, 0, 0, 6, 14);
      }
      // scope
      addCyl(g, 0.042, 0.042, 0.36, 12, M.dark, 0, 0.185, -0.08);
      addCyl(g, 0.052, 0.052, 0.04, 12, M.mid, 0, 0.185, -0.26);
      addCyl(g, 0.052, 0.052, 0.04, 12, M.mid, 0, 0.185, 0.1);
      addCyl(g, 0.032, 0.032, 0.014, 12, M.accent, 0, 0.185, -0.282);
      addBox(g, 0.04, 0.07, 0.06, M.dark, 0, 0.15, -0.14);
      addBox(g, 0.04, 0.07, 0.06, M.dark, 0, 0.15, 0.02);
      // stock, grip, capacitor
      addBox(g, 0.1, 0.13, 0.26, M.mid, 0, -0.015, 0.34, 0.1);
      addBox(g, 0.11, 0.16, 0.05, M.dark, 0, -0.035, 0.47, 0.1);
      addBox(g, 0.065, 0.2, 0.11, M.grip, 0, -0.14, 0.04, -0.22);
      addCyl(g, 0.042, 0.042, 0.2, 10, M.mid, -0.1, -0.015, 0.08);
      addCyl(g, 0.022, 0.022, 0.2, 8, M.accent, -0.1, -0.015, 0.08);
      addTorus(g, 0.052, 0.014, M.light, 0, 0.02, -0.88, 0, 0, 0, 6, 14);
      muzzleZ = -0.94; muzzleY = 0.02;
    } else if (id === 'plasma') {
      addBox(g, 0.14, 0.15, 0.46, M.body, 0, 0, -0.02);
      addBox(g, 0.165, 0.07, 0.3, M.mid, 0, 0.095, -0.08);
      addSphere(g, 0.082, M.accent, 0, 0.065, -0.29, [1, 1, 1.35]);
      addSphere(g, 0.09, new T.MeshBasicMaterial({ color: 0xe6d4ff, toneMapped: false }), 0, 0.065, -0.29, [0.55, 0.55, 1.0]);
      addTorus(g, 0.1, 0.022, M.mid, 0, 0.065, -0.26, 0, 0, 0, 6, 14);
      addTorus(g, 0.1, 0.022, M.mid, 0, 0.065, -0.34, 0, 0, 0, 6, 14);
      addBox(g, 0.07, 0.1, 0.3, M.mid, 0.08, 0.01, -0.28);
      addBox(g, 0.07, 0.1, 0.3, M.mid, -0.08, 0.01, -0.28);
      addBox(g, 0.022, 0.06, 0.34, M.glow, 0.088, 0.04, -0.3);
      addBox(g, 0.022, 0.06, 0.34, M.glow, -0.088, 0.04, -0.3);
      addCyl(g, 0.028, 0.04, 0.24, 10, M.dark, 0, 0.02, -0.52);
      addCyl(g, 0.046, 0.03, 0.08, 10, M.accent, 0, 0.02, -0.63);
      addBox(g, 0.065, 0.2, 0.11, M.grip, 0, -0.14, 0.02, -0.22);
      addBox(g, 0.065, 0.18, 0.1, M.grip, 0, -0.12, -0.2, 0.12);
      addBox(g, 0.11, 0.14, 0.2, M.mid, 0, -0.01, 0.3);
      addBox(g, 0.1, 0.16, 0.05, M.dark, 0, -0.03, 0.41);
      addBox(g, 0.025, 0.035, 0.08, M.accent, 0, 0.145, -0.06);
      addCyl(g, 0.035, 0.035, 0.16, 10, M.mid, 0.075, 0.09, 0.02);
      addCyl(g, 0.02, 0.02, 0.16, 8, M.accent, 0.075, 0.09, 0.02);
      muzzleZ = -0.7; muzzleY = 0.02;
    } else if (id === 'lightning') {
      addBox(g, 0.12, 0.14, 0.5, M.body, 0, 0, -0.02);
      addBox(g, 0.15, 0.06, 0.3, M.mid, 0, 0.09, -0.1);
      addCyl(g, 0.038, 0.038, 0.36, 10, M.mid, 0.055, -0.02, -0.2, Math.PI / 2, 0, 0);
      addCyl(g, 0.038, 0.038, 0.36, 10, M.mid, -0.055, -0.02, -0.2, Math.PI / 2, 0, 0);
      addCyl(g, 0.028, 0.028, 0.4, 8, M.accent, 0.055, -0.02, -0.2, Math.PI / 2, 0, 0);
      addCyl(g, 0.028, 0.028, 0.4, 8, M.accent, -0.055, -0.02, -0.2, Math.PI / 2, 0, 0);
      addCyl(g, 0.036, 0.03, 0.52, 10, M.dark, 0, 0.035, -0.52);
      addCyl(g, 0.02, 0.02, 0.46, 8, M.glow, 0, 0.035, -0.54);
      for (let i = 0; i < 4; i++) {
        addTorus(g, 0.06, 0.02, M.light, 0, 0.035, -0.36 - i * 0.12, 0, 0, 0, 6, 14);
        addTorus(g, 0.064, 0.01, M.accent, 0, 0.035, -0.36 - i * 0.12, 0, 0, 0, 6, 14);
      }
      // prongs
      addCyl(g, 0.014, 0.014, 0.24, 6, M.light, 0.065, 0.06, -0.82, Math.PI / 2 - 0.16, 0, 0.05);
      addCyl(g, 0.014, 0.014, 0.24, 6, M.light, -0.065, 0.06, -0.82, Math.PI / 2 - 0.16, 0, -0.05);
      addCyl(g, 0.014, 0.014, 0.22, 6, M.light, 0, -0.01, -0.82, Math.PI / 2 + 0.16, 0, 0);
      addSphere(g, 0.045, M.glow, 0, 0.035, -0.76, [1, 1, 1.7]);
      addBox(g, 0.07, 0.2, 0.11, M.grip, 0, -0.14, 0.02, -0.22);
      addBox(g, 0.065, 0.18, 0.1, M.grip, 0, -0.12, -0.2, 0.12);
      addBox(g, 0.11, 0.14, 0.2, M.mid, 0, -0.01, 0.3);
      addBox(g, 0.1, 0.17, 0.05, M.dark, 0, -0.03, 0.42);
      addCyl(g, 0.04, 0.04, 0.18, 10, M.mid, 0, 0.16, 0.04);
      addCyl(g, 0.022, 0.022, 0.18, 8, M.accent, 0, 0.16, 0.04);
      muzzleZ = -0.95; muzzleY = 0.035;
    }

    const muzzle = new T.Object3D();
    muzzle.name = 'muzzle';
    muzzle.position.set(0, muzzleY, muzzleZ);
    g.add(muzzle);
    g.userData.muzzle = muzzle;

    // Weapons are rigid models: bake the boxes/cylinders per material while keeping the
    // animation anchors (muzzle, flash) as independent children. Do this before the view-model
    // branch sets frustumCulled=false, otherwise those meshes would be rejected by the baker.
    RA.Batch.batchRigid(g);

    if (o.view) {
      const flash = glowSprite(def.color, 0.34, 0.0);
      flash.name = 'flash';
      muzzle.add(flash);
      // point-flash core
      g.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; } });
      flash.frustumCulled = false;
    }
    return g;
  };

  function glowRocketTip(M) {
    const m = new T.MeshStandardMaterial({ color: 0xff7a3a, emissive: 0xff3b10, emissiveIntensity: 2.2, roughness: 0.4, metalness: 0.1, flatShading: true });
    return m;
  }

  // ---------------------------------------------------------------- pickup models
  RA.buildItemMesh = function (type) {
    const def = RA.ITEMS[type];
    const g = new T.Group();
    g.name = 'item_' + type;
    if (def.kind === 'weapon') {
      const w = RA.buildWeaponMesh(def.weapon, {});
      w.position.set(0, 0.04, 0.22);
      g.add(w);
    } else if (def.kind === 'ammo') {
      const col = def.color;
      const cMat = std(col, 0.35, 0.45, col, 0.9);
      const dark = std(0x1a2130, 0.7, 0.4);
      addBox(g, 0.46, 0.28, 0.34, dark, 0, 0, 0);
      addBox(g, 0.48, 0.075, 0.36, cMat, 0, 0, 0);
      addBox(g, 0.48, 0.035, 0.36, cMat, 0, 0.115, 0);
      addBox(g, 0.36, 0.12, 0.03, std(0x0c1018, 0.4, 0.6), 0, 0, 0.18);
      if (def.ammo === 'shells') {
        for (let i = 0; i < 5; i++) {
          addCyl(g, 0.035, 0.035, 0.2, 8, std(0xd44a2a, 0.2, 0.6), -0.16 + i * 0.08, 0.2, 0, 0, 0, 0);
          addCyl(g, 0.036, 0.036, 0.04, 8, std(0xd9a441, 0.9, 0.3), -0.16 + i * 0.08, 0.1, 0, 0, 0, 0);
        }
      } else if (def.ammo === 'rockets') {
        for (let i = 0; i < 3; i++) {
          addCyl(g, 0.05, 0.05, 0.24, 8, std(0x3b465c, 0.8, 0.35), -0.13 + i * 0.13, 0.24, 0, 0, 0, 0);
          const cone = new T.Mesh(new T.ConeGeometry(0.05, 0.12, 8), std(0xff5c2e, 0.3, 0.4, 0xff5c2e, 1.6));
          cone.position.set(-0.13 + i * 0.13, 0.42, 0); g.add(cone);
        }
      } else if (def.ammo === 'slugs') {
        for (let i = 0; i < 3; i++) {
          addCyl(g, 0.04, 0.04, 0.26, 8, std(0x2b364a, 0.85, 0.3), -0.12 + i * 0.12, 0.21, 0, 0, 0, 0);
          addCyl(g, 0.022, 0.022, 0.1, 8, std(0x47eaff, 0.2, 0.3, 0x47eaff, 2.2), -0.12 + i * 0.12, 0.38, 0, 0, 0, 0);
        }
      } else {
        for (let i = 0; i < 3; i++) {
          addSphere(g, 0.07, std(0x9b6bff, 0.2, 0.3, 0x9b6bff, 1.8), -0.12 + i * 0.12, 0.22, 0);
          addCyl(g, 0.03, 0.03, 0.08, 8, std(0x6d7689, 0.8, 0.3), -0.12 + i * 0.12, 0.14, 0, 0, 0, 0);
        }
      }
    } else if (type === 'health_small') {
      const white = std(0xdde6e8, 0.2, 0.5);
      const green = std(0x3bff9a, 0.15, 0.35, 0x3bff9a, 2.0);
      addBox(g, 0.44, 0.28, 0.32, white, 0, 0, 0);
      addBox(g, 0.46, 0.06, 0.34, std(0x243040, 0.7, 0.4), 0, -0.08, 0);
      addBox(g, 0.22, 0.075, 0.02, green, 0, 0.02, 0.17);
      addBox(g, 0.075, 0.22, 0.02, green, 0, 0.02, 0.17);
      addBox(g, 0.22, 0.02, 0.075, green, 0, 0.145, 0.0);
      addBox(g, 0.075, 0.02, 0.22, green, 0, 0.145, 0.0);
      addBox(g, 0.18, 0.18, 0.02, green, 0, 0.0, -0.17);
    } else if (type === 'health_mega') {
      const coreMat = new T.MeshStandardMaterial({ color: 0x8affe0, emissive: 0x28ffc0, emissiveIntensity: 2.8, metalness: 0.2, roughness: 0.18, flatShading: true });
      const core = new T.Mesh(new T.OctahedronGeometry(0.33, 0), coreMat);
      core.scale.set(0.8, 1.25, 0.8); core.position.y = 0.05; g.add(core);
      const ringMat = std(0x7de8ff, 0.6, 0.3, 0x2effee, 2.2);
      addTorus(g, 0.46, 0.028, ringMat, 0, 0.05, 0, Math.PI / 2, 0, 0, 8, 28);
      addTorus(g, 0.54, 0.018, ringMat, 0, 0.05, 0, Math.PI / 2.6, 0, 0.4, 6, 24);
      g.userData.spinRings = true;
    } else if (type === 'armor_shard' || type === 'armor_heavy') {
      const heavy = type === 'armor_heavy';
      const col = heavy ? 0x5f8dff : 0x49b6ff;
      const shieldMat = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: heavy ? 1.3 : 0.95, metalness: 0.75, roughness: 0.22, flatShading: true });
      const frameMat = std(0x1c2638, 0.9, 0.3);
      const s = heavy ? 1.25 : 0.95;
      const shield = new T.Mesh(new T.OctahedronGeometry(0.34, 0), shieldMat);
      shield.scale.set(s * 0.95, s * 1.2, s * 0.36); shield.position.y = 0.06; g.add(shield);
      addTorus(g, 0.42 * s, 0.03, frameMat, 0, 0.06, 0, 0, 0, 0, 6, 20);
      addBox(g, 0.16 * s, 0.06 * s, 0.06, std(0xe8f2ff, 0.4, 0.3, 0x9fd4ff, 1.6), 0, 0.1, 0.15 * s);
      addBox(g, 0.055 * s, 0.17 * s, 0.06, std(0xe8f2ff, 0.4, 0.3, 0x9fd4ff, 1.6), 0, 0.1, 0.15 * s);
      if (heavy) {
        addBox(g, 0.28, 0.07, 0.18, frameMat, 0, -0.26, 0);
        addSphere(g, 0.06, std(0xb9dcff, 0.3, 0.25, 0x6fb7ff, 2.0), 0.25, 0.3, 0);
        addSphere(g, 0.06, std(0xb9dcff, 0.3, 0.25, 0x6fb7ff, 2.0), -0.25, 0.3, 0);
      }
    }
    g.traverse((m) => { if (m.isMesh) { m.castShadow = false; } });
    RA.Batch.batchRigid(g);
    return g;
  };

  RA.itemGlowColor = function (type) {
    const def = RA.ITEMS[type];
    if (def.kind === 'weapon') return RA.WEAPONS[def.weapon].color;
    return def.color || 0xffffff;
  };

  // ---------------------------------------------------------------- gladiator model
  RA.buildBotModel = function (profile) {
    const root = new T.Group();
    const color = profile.color;
    const armor = stdUnique(0x171d29, 0.82, 0.36);
    const armor2 = stdUnique(0x2a3346, 0.85, 0.38);
    const suit = stdUnique(0x0c0f16, 0.25, 0.82);
    const accent = stdUnique(color, 0.35, 0.35, color, 1.25);
    const visor = stdUnique(color, 0.2, 0.25, color, 2.6);
    const flashMats = [armor, armor2, suit];

    // pelvis
    addBox(root, 0.48, 0.2, 0.32, suit, 0, 1.0, 0);
    addBox(root, 0.52, 0.1, 0.35, armor2, 0, 1.08, 0);
    addBox(root, 0.18, 0.13, 0.06, accent, 0, 0.99, -0.18);

    // legs (pivot at hip)
    const makeLeg = (side) => {
      const leg = new T.Group();
      leg.position.set(side * 0.16, 0.98, 0);
      addBox(leg, 0.235, 0.44, 0.27, suit, 0, -0.22, 0);
      addBox(leg, 0.26, 0.22, 0.3, armor, 0, -0.24, -0.025);
      addBox(leg, 0.215, 0.42, 0.24, armor2, 0, -0.65, 0.01);
      addBox(leg, 0.16, 0.3, 0.06, armor, 0, -0.64, -0.125);
      addBox(leg, 0.25, 0.15, 0.38, suit, 0, -0.905, -0.045);
      addBox(leg, 0.26, 0.055, 0.12, accent, 0, -0.87, -0.2);
      addBox(leg, 0.27, 0.07, 0.28, armor, 0, -0.56, 0.0);
      root.add(leg);
      return leg;
    };
    const legL = makeLeg(-1), legR = makeLeg(1);

    // torso pivot
    const torso = new T.Group();
    torso.position.set(0, 1.04, 0);
    root.add(torso);
    addBox(torso, 0.36, 0.24, 0.27, suit, 0, 0.08, 0);
    addBox(torso, 0.62, 0.46, 0.38, armor, 0, 0.4, 0);
    addBox(torso, 0.5, 0.32, 0.42, armor2, 0, 0.44, -0.01);
    addBox(torso, 0.34, 0.26, 0.06, armor, 0, 0.43, -0.225);
    // glowing chest V
    addBox(torso, 0.24, 0.045, 0.03, accent, 0, 0.52, -0.255);
    addBox(torso, 0.11, 0.04, 0.03, accent, -0.13, 0.46, -0.255, 0, 0, -0.55);
    addBox(torso, 0.11, 0.04, 0.03, accent, 0.13, 0.46, -0.255, 0, 0, 0.55);
    addBox(torso, 0.08, 0.08, 0.03, visor, 0, 0.36, -0.262);
    // back reactor
    addBox(torso, 0.4, 0.4, 0.16, armor, 0, 0.4, 0.26);
    addBox(torso, 0.2, 0.05, 0.04, accent, 0, 0.46, 0.35);
    addBox(torso, 0.2, 0.05, 0.04, accent, 0, 0.36, 0.35);
    addCyl(torso, 0.04, 0.04, 0.25, 8, armor2, 0.2, 0.58, 0.22, 0, 0, 0);
    addCyl(torso, 0.04, 0.04, 0.25, 8, armor2, -0.2, 0.58, 0.22, 0, 0, 0);
    // shoulders
    for (const side of [-1, 1]) {
      addBox(torso, 0.26, 0.22, 0.38, armor2, side * 0.43, 0.55, 0, 0, 0, side * -0.22);
      addBox(torso, 0.19, 0.07, 0.3, accent, side * 0.46, 0.65, 0, 0, 0, side * -0.22);
      // arms reaching toward the gun
      addBox(torso, 0.16, 0.46, 0.18, suit, side * 0.4, 0.31, -0.16, -0.9, 0, side * 0.22);
      addBox(torso, 0.17, 0.2, 0.2, armor, side * 0.36, 0.25, -0.3, -0.9, 0, side * 0.22);
      addBox(torso, 0.15, 0.2, 0.16, suit, side * 0.23, 0.18, -0.48, 0, side * -side * 0.45, 0);
    }

    // head
    const head = new T.Group();
    head.position.set(0, 0.72, -0.01);
    torso.add(head);
    addBox(head, 0.18, 0.12, 0.18, suit, 0, 0.0, 0);
    addBox(head, 0.34, 0.3, 0.34, armor, 0, 0.16, 0);
    addBox(head, 0.3, 0.16, 0.36, armor2, 0, 0.24, -0.01);
    addBox(head, 0.27, 0.085, 0.06, visor, 0, 0.17, -0.175);
    addBox(head, 0.075, 0.15, 0.06, visor, 0, 0.2, -0.18);
    addBox(head, 0.12, 0.07, 0.28, accent, 0, 0.335, 0.04);
    addBox(head, 0.06, 0.1, 0.06, armor2, 0.19, 0.17, 0);
    addBox(head, 0.06, 0.1, 0.06, armor2, -0.19, 0.17, 0);

    // gun mount
    const gunMount = new T.Group();
    gunMount.position.set(0.25, 0.32, -0.56);
    torso.add(gunMount);

    root.scale.setScalar(0.94);
    root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    // Merge each rigid part (pelvis, leg, torso, head, gun mount) without flattening the groups
    // that the walk cycle/aim animation rotates. The gun is a pre-baked template clone.
    RA.Batch.batchRigid(root);
    root.userData = { torso, head, legL, legR, gunMount, flashMats, visor, accent, color, flash: 0, baseArmorEmissive: 0x000000 };
    return root;
  };

  RA.std = std;
})();
