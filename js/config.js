/* RIFT ARENA – shared configuration and small math helpers */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const angleDelta = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  RA.util = { clamp, lerp, damp, rand, randInt, choice, angleDelta };

  RA.COLORS = {
    orange: 0xff6a1a,
    amber: 0xffb02e,
    cyan: 0x25e6ff,
    teal: 0x1de0b5,
    red: 0xff3b3b,
    blue: 0x4a8dff,
    violet: 0xb56bff,
    green: 0x4dff9a,
    white: 0xf2f5ff,
  };

  // World units are metres. The arena is 56 x 56 m with 4.4 m high walkways.
  RA.PHYS = {
    gravity: 24,
    playerRadius: 0.38,
    playerHeight: 1.8,
    eyeHeight: 1.64,
    stepHeight: 0.56,
    runSpeed: 10.2,
    groundAccel: 11.5,
    airAccel: 3.4,
    friction: 6.4,
    jumpSpeed: 8.5,
    maxSpeed: 15.5,
    airWishCap: 1.15,
    maxHealth: 100,
    maxMegaHealth: 200,
    maxArmor: 150,
    armorAbsorb: 0.65,
    botRespawnTime: 2.0,
    playerRespawnTime: 2.2,
    spawnProtection: 1.6,
    botSpawnProtection: 1.0,
  };

  RA.WEAPON_ORDER = ['mg', 'shotgun', 'rocket', 'rail', 'plasma', 'lightning'];

  RA.WEAPONS = {
    mg: {
      id: 'mg', slot: 1, name: 'Maskingevär', short: 'MG', kind: 'hitscan',
      damage: 8, interval: 0.095, spread: 0.016, range: 140, ammo: null,
      color: 0xffc35a, tracer: 0xffd48a, kick: 0.012, shake: 0.05,
      desc: 'Automatiskt, oändlig ammunition. Pålitlig på alla avstånd.',
    },
    shotgun: {
      id: 'shotgun', slot: 2, name: 'Hagelbössa', short: 'SG', kind: 'hitscan',
      damage: 7, pellets: 11, interval: 0.82, spread: 0.072, range: 55, ammo: 'shells',
      color: 0xff9a3c, tracer: 0xffd9a0, kick: 0.055, shake: 0.22,
      desc: 'Elva hagel per skott. Förödande på nära håll.',
    },
    rocket: {
      id: 'rocket', slot: 3, name: 'Raketgevär', short: 'RL', kind: 'projectile',
      damage: 100, directSplash: 0.5, splash: 90, splashMin: 22, radius: 4.7, speed: 34, interval: 0.8,
      projectileRadius: 0.16, ammo: 'rockets', color: 0xff5c2e, kick: 0.07, shake: 0.25,
      selfScale: 0.45, desc: 'Direktträff + splashexplosion. Rakt nedåt = rocket jump.',
    },
    rail: {
      id: 'rail', slot: 4, name: 'Railgun', short: 'RG', kind: 'hitscan',
      damage: 86, interval: 1.45, spread: 0.0, range: 160, ammo: 'slugs',
      color: 0x37f2ff, tracer: 0x7df6ff, kick: 0.09, shake: 0.3, pierce: 4,
      zoomFov: 38, desc: 'Hög skada, genomborrar flera mål. Höger mus = sikte.',
    },
    plasma: {
      id: 'plasma', slot: 5, name: 'Plasmagevär', short: 'PG', kind: 'projectile',
      damage: 14, speed: 44, interval: 0.082, spread: 0.011, radius: 0.12,
      projectileRadius: 0.16, ammo: 'cells', color: 0x9b6bff, kick: 0.018, shake: 0.05,
      desc: 'Snabba plasmabolter. Stort magasin, högt tryck.',
    },
    lightning: {
      id: 'lightning', slot: 6, name: 'Blixtgevär', short: 'LG', kind: 'beam',
      damage: 9, interval: 0.055, range: 17.5, ammo: 'cells',
      color: 0x8ff6ff, tracer: 0xbfefff, kick: 0.015, shake: 0.045,
      desc: 'Oavbruten ljusbåge. Dödar snabbt inom räckvidd.',
    },
  };

  RA.AMMO = {
    shells: { name: 'Hagel', pickup: 10, max: 50, color: 0xffc857 },
    rockets: { name: 'Raketer', pickup: 5, max: 30, color: 0xff7b3a },
    slugs: { name: 'Slugs', pickup: 5, max: 30, color: 0x47eaff },
    cells: { name: 'Celler', pickup: 45, max: 180, color: 0xb07bff },
  };

  // Every pickup definition. `weapon` pickups grant the weapon and ammo.
  RA.ITEMS = {
    weapon_shotgun: { kind: 'weapon', weapon: 'shotgun', name: 'Hagelbössa', respawn: 16, pickupLine: 'HAGELBÖSSA' },
    weapon_rocket: { kind: 'weapon', weapon: 'rocket', name: 'Raketgevär', respawn: 18, pickupLine: 'RAKETGEVÄR' },
    weapon_rail: { kind: 'weapon', weapon: 'rail', name: 'Railgun', respawn: 20, pickupLine: 'RAILGUN' },
    weapon_plasma: { kind: 'weapon', weapon: 'plasma', name: 'Plasmagevär', respawn: 18, pickupLine: 'PLASMAGEVÄR' },
    weapon_lightning: { kind: 'weapon', weapon: 'lightning', name: 'Blixtgevär', respawn: 18, pickupLine: 'BLIXTGEVÄR' },
    ammo_shells: { kind: 'ammo', ammo: 'shells', name: 'Hagel', respawn: 18, pickupLine: '+10 HAGEL', color: 0xffc857 },
    ammo_rockets: { kind: 'ammo', ammo: 'rockets', name: 'Raketer', respawn: 18, pickupLine: '+5 RAKETER', color: 0xff7b3a },
    ammo_slugs: { kind: 'ammo', ammo: 'slugs', name: 'Slugs', respawn: 18, pickupLine: '+5 SLUGS', color: 0x47eaff },
    ammo_cells: { kind: 'ammo', ammo: 'cells', name: 'Celler', respawn: 16, pickupLine: '+45 CELLER', color: 0xb07bff },
    health_small: { kind: 'health', amount: 25, name: 'Medkit', respawn: 20, pickupLine: '+25 HÄLSA', color: 0x59ffa8 },
    health_mega: { kind: 'health', amount: 100, mega: true, name: 'Mega Health', respawn: 32, pickupLine: 'MEGA HEALTH', color: 0x66ffcf },
    armor_shard: { kind: 'armor', amount: 50, name: 'Sköld', respawn: 22, pickupLine: '+50 SKÖLD', color: 0x49b6ff },
    armor_heavy: { kind: 'armor', amount: 100, name: 'Tung rustning', respawn: 30, pickupLine: '+100 RUSTNING', color: 0x5f8dff },
  };

  RA.DIFFICULTIES = {
    easy: {
      label: 'Lätt', reaction: 0.72, aimError: 0.10, turnSpeed: 5.2, moveSpeed: 6.7,
      fireGap: 1.35, damage: 0.72, strafe: 0.55, rocketChance: 0.08, jumpChance: 0.12,
      viewRange: 38, lead: 0.25,
    },
    normal: {
      label: 'Normal', reaction: 0.46, aimError: 0.06, turnSpeed: 7.4, moveSpeed: 8.2,
      fireGap: 1.08, damage: 0.9, strafe: 0.75, rocketChance: 0.16, jumpChance: 0.22,
      viewRange: 48, lead: 0.5,
    },
    hard: {
      label: 'Svår', reaction: 0.30, aimError: 0.034, turnSpeed: 10, moveSpeed: 9.3,
      fireGap: 0.9, damage: 1.0, strafe: 0.92, rocketChance: 0.24, jumpChance: 0.34,
      viewRange: 60, lead: 0.75,
    },
    nightmare: {
      label: 'Mardröm', reaction: 0.19, aimError: 0.019, turnSpeed: 13, moveSpeed: 10.1,
      fireGap: 0.76, damage: 1.12, strafe: 1.0, rocketChance: 0.3, jumpChance: 0.45,
      viewRange: 75, lead: 0.95,
    },
  };

  RA.BOT_PROFILES = [
    { name: 'Vex', color: 0xff5438, css: '#ff5438', title: 'Röd' },
    { name: 'Rook', color: 0xffb02e, css: '#ffb02e', title: 'Bärnsten' },
    { name: 'Nyx', color: 0xb56bff, css: '#b56bff', title: 'Violett' },
    { name: 'Havoc', color: 0x4be58b, css: '#4be58b', title: 'Grön' },
    { name: 'Kilo', color: 0x3aa8ff, css: '#3aa8ff', title: 'Blå' },
    { name: 'Mako', color: 0xff5fb2, css: '#ff5fb2', title: 'Rosa' },
    { name: 'Zed', color: 0xe8e36a, css: '#e8e36a', title: 'Gul' },
  ];

  RA.PLAYER_PROFILE = { name: 'DU', color: 0x25e6ff, css: '#25e6ff' };

  RA.MAPS = {
    rift: {
      id: 'rift', name: 'Rift Arena', label: 'RIFT ARENA',
      eyebrow: 'SECTOR 09 // FREE FOR ALL',
      blurb: 'Klassisk arena-dödsmatch i tre dimensioner. Sex vapen, jump pads, rocket jumps och sju gladiatorer som bara vill se dig falla.',
    },
    jungle: {
      id: 'jungle', name: 'Djungeltempel', label: 'DJUNGTEMPEL',
      eyebrow: 'SECTOR 12 // TEMPELRUINER',
      blurb: 'Övervuxna tempelruiner djupt inne i djungeln. Klättra upp på tempelpyramiden, ta stentrapporna upp till terrasserna och låt dig slungas av runplattorna upp på tempelbroarna bland trädkronorna.',
    },
  };

  RA.DEFAULT_SETTINGS = {
    sensitivity: 1.0,
    fov: 100,
    volume: 0.7,
    quality: 'high',
    difficulty: 'normal',
    bots: 5,
    fragLimit: 20,
    showFps: false,
    map: 'rift',
  };

  RA.MATCH_TIME = 600; // 10 minutes
  RA.ARENA_HALF = 28; // inner wall face
  RA.WALKWAY_Y = 4.4;
  RA.PLATFORM_Y = 1.8;
  RA.JUNGLE_TEMPLE_Y = 2.7;

  RA.formatTime = function (seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  };
})();
