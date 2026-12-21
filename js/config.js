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
      zoomFov: 62,
      desc: 'Automatiskt, oändlig ammunition. Pålitlig på alla avstånd.',
    },
    shotgun: {
      id: 'shotgun', slot: 2, name: 'Hagelbössa', short: 'SG', kind: 'hitscan',
      damage: 7, pellets: 11, interval: 0.82, spread: 0.072, range: 55, ammo: 'shells',
      color: 0xff9a3c, tracer: 0xffd9a0, kick: 0.055, shake: 0.22,
      zoomFov: 72,
      desc: 'Elva hagel per skott. Förödande på nära håll.',
    },
    rocket: {
      id: 'rocket', slot: 3, name: 'Raketgevär', short: 'RL', kind: 'projectile',
      damage: 100, directSplash: 0.5, splash: 90, splashMin: 22, radius: 4.7, speed: 34, interval: 0.8,
      projectileRadius: 0.16, ammo: 'rockets', color: 0xff5c2e, kick: 0.07, shake: 0.25,
      selfScale: 0.45, desc: 'Direktträff + splashexplosion. Rakt nedåt = rocket jump.',
      zoomFov: 68,
    },
    rail: {
      id: 'rail', slot: 4, name: 'Railgun', short: 'RG', kind: 'hitscan',
      damage: 86, interval: 1.45, spread: 0.0, range: 160, ammo: 'slugs',
      color: 0x37f2ff, tracer: 0x7df6ff, kick: 0.09, shake: 0.3, pierce: 4,
      zoomFov: 38, desc: 'Hög skada, genomborrar flera mål. Höger mus = starkt sikte.',
    },
    plasma: {
      id: 'plasma', slot: 5, name: 'Plasmagevär', short: 'PG', kind: 'projectile',
      damage: 14, speed: 44, interval: 0.082, spread: 0.011, radius: 0.12,
      projectileRadius: 0.16, ammo: 'cells', color: 0x9b6bff, kick: 0.018, shake: 0.05,
      zoomFov: 58,
      desc: 'Snabba plasmabolter. Stort magasin, högt tryck.',
    },
    lightning: {
      id: 'lightning', slot: 6, name: 'Blixtgevär', short: 'LG', kind: 'beam',
      damage: 9, interval: 0.055, range: 17.5, ammo: 'cells',
      color: 0x8ff6ff, tracer: 0xbfefff, kick: 0.015, shake: 0.045,
      zoomFov: 64,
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

  // fovDeg = total horizontal field of view (degrees) the bot actually notices targets in.
  // hearing = radius (m) for gunfire/nearby footsteps; memory = seconds a lost target is remembered.
  RA.DIFFICULTIES = {
    easy: {
      label: 'Lätt', reaction: 0.72, aimError: 0.10, turnSpeed: 5.2, moveSpeed: 6.7,
      fireGap: 1.35, damage: 0.72, strafe: 0.55, rocketChance: 0.08, jumpChance: 0.12,
      viewRange: 38, lead: 0.25, fovDeg: 100, hearing: 11, memory: 1.5,
    },
    normal: {
      label: 'Normal', reaction: 0.46, aimError: 0.06, turnSpeed: 7.4, moveSpeed: 8.2,
      fireGap: 1.08, damage: 0.9, strafe: 0.75, rocketChance: 0.16, jumpChance: 0.22,
      viewRange: 48, lead: 0.5, fovDeg: 118, hearing: 15, memory: 2.2,
    },
    hard: {
      label: 'Svår', reaction: 0.30, aimError: 0.034, turnSpeed: 10, moveSpeed: 9.3,
      fireGap: 0.9, damage: 1.0, strafe: 0.92, rocketChance: 0.24, jumpChance: 0.34,
      viewRange: 60, lead: 0.75, fovDeg: 128, hearing: 19, memory: 2.8,
    },
    nightmare: {
      label: 'Mardröm', reaction: 0.19, aimError: 0.019, turnSpeed: 13, moveSpeed: 10.1,
      fireGap: 0.76, damage: 1.12, strafe: 1.0, rocketChance: 0.3, jumpChance: 0.45,
      viewRange: 75, lead: 0.95, fovDeg: 138, hearing: 23, memory: 3.4,
    },
  };

  // The seven gladiators are not clones: each profile carries its own play style.
  // traits are multipliers on the difficulty values (except weaponBias, which is added
  // to the weapon-choice score for listed weapons):
  //   aggro    – how eagerly the bot picks fights and prefers close targets
  //   aim      – multiplier on aimError (>1 = less accurate)
  //   reaction – multiplier on reaction time (>1 = slower to react)
  //   strafe / jump / speed / range – movement and preferred combat distance
  //   caution  – seeks health earlier (>1) or later (<1)
  //   loot     – how much time it spends chasing pickups
  //   focus    – how sticky it is on its current target and weapon (>1 = stays)
  RA.BOT_PROFILES = [
    {
      name: 'Vex', color: 0xff5438, css: '#ff5438', title: 'Röd', role: 'RUSHER',
      blurb: 'Aggressiv rusher – raketgevär och hagelbössa på nära håll.',
      traits: {
        aggro: 1.4, aim: 1.12, reaction: 0.88, strafe: 1.0, jump: 1.2, range: 0.78,
        speed: 1.06, caution: 0.85, loot: 0.8, focus: 0.85,
        weaponBias: { rocket: 1.9, shotgun: 1.3 },
      },
    },
    {
      name: 'Rook', color: 0xffb02e, css: '#ffb02e', title: 'Bärnsten', role: 'TANK',
      blurb: 'Samlare – prioriterar rustning och Mega Health framför allt annat.',
      traits: {
        aggro: 1.0, aim: 1.08, reaction: 1.1, strafe: 0.82, jump: 0.6, range: 1.0,
        speed: 0.95, caution: 1.02, loot: 1.5, focus: 1.2,
        weaponBias: { rocket: 0.6, mg: 0.4 },
      },
    },
    {
      name: 'Nyx', color: 0xb56bff, css: '#b56bff', title: 'Violett', role: 'PRICKSKYTT',
      blurb: 'Prickskytt – håller långa siktlinjer med railgun och väntar på rätt skott.',
      traits: {
        aggro: 0.9, aim: 0.84, reaction: 1.05, strafe: 0.85, jump: 0.45, range: 1.4,
        speed: 0.95, caution: 1.05, loot: 0.95, focus: 1.3,
        weaponBias: { rail: 2.4 },
      },
    },
    {
      name: 'Havoc', color: 0x4be58b, css: '#4be58b', title: 'Grön', role: 'FLANKARE',
      blurb: 'Flankare – snabb och närgången med hagelbössa och blixtgevär.',
      traits: {
        aggro: 1.15, aim: 1.05, reaction: 0.95, strafe: 1.25, jump: 1.05, range: 0.8,
        speed: 1.12, caution: 0.92, loot: 0.95, focus: 0.95,
        weaponBias: { shotgun: 2.2, lightning: 1.0 },
      },
    },
    {
      name: 'Kilo', color: 0x3aa8ff, css: '#3aa8ff', title: 'Blå', role: 'DUELLANT',
      blurb: 'Duellant – metodisk plasmastrateg som dansar på medeldistans.',
      traits: {
        aggro: 1.0, aim: 0.96, reaction: 1.0, strafe: 1.15, jump: 0.85, range: 0.95,
        speed: 1.0, caution: 1.0, loot: 1.0, focus: 1.0,
        weaponBias: { plasma: 2.2, mg: 0.4 },
      },
    },
    {
      name: 'Mako', color: 0xff5fb2, css: '#ff5fb2', title: 'Rosa', role: 'BAKHÅLL',
      blurb: 'Bakhåll – lurar i skuggorna och slår till med blixtgevär eller railgun.',
      traits: {
        aggro: 0.95, aim: 1.0, reaction: 0.92, strafe: 1.1, jump: 0.8, range: 0.9,
        speed: 0.98, caution: 1.12, loot: 1.1, focus: 1.15,
        weaponBias: { lightning: 2.0, rail: 0.9 },
      },
    },
    {
      name: 'Zed', color: 0xe8e36a, css: '#e8e36a', title: 'Gul', role: 'HOPPARE',
      blurb: 'Hoppare – oförutsägbar och rastlös, hoppar konstant och byter vapen ofta.',
      traits: {
        aggro: 1.1, aim: 1.16, reaction: 0.9, strafe: 1.05, jump: 1.8, range: 0.9,
        speed: 1.06, caution: 0.82, loot: 0.85, focus: 0.7,
        weaponBias: { rocket: 1.3, plasma: 0.9, shotgun: 0.5 },
      },
    },
  ];

  RA.PLAYER_PROFILE = { name: 'DU', color: 0x25e6ff, css: '#25e6ff' };

  RA.MAPS = {
    rift: {
      id: 'rift', name: 'Rift Arena', label: 'RIFT ARENA',
      sector: 'SECTOR 09',
      blurb: 'Klassisk arena i tre dimensioner. Sex vapen, jump pads, rocket jumps och sju gladiatorer som bara vill se dig falla.',
    },
    jungle: {
      id: 'jungle', name: 'Djungeltempel', label: 'DJUNGTEMPEL',
      sector: 'SECTOR 12',
      blurb: 'Övervuxna tempelruiner djupt inne i djungeln. Klättra upp på tempelpyramiden, ta stentrapporna upp till terrasserna och låt dig slungas av runplattorna upp på tempelbroarna bland trädkronorna.',
    },
    cathedral: {
      id: 'cathedral', name: 'Smältkatedralen', label: 'SMÄLTKATEDRALEN',
      sector: 'SECTOR 06 // DM-6',
      blurb: 'En brinnande gotisk katedral över fyra lavafält. Ta mittkorset, slåss på broarna, ta läktarna med jump pads och undvik den glödande bassängen under fötterna.',
    },
  };

  // ---------------------------------------------------------------- game modes
  // teams: 0 = free-for-all, 2 = player + allied bots (BLÅ) vs enemy bots (RÖD).
  // goalScale: the selected goal limit (15/20/30) is multiplied by this – Domination uses
  // 150/200/300 score instead of frags.
  RA.MODES = {
    dm: {
      id: 'dm', name: 'DEATHMATCH', eyebrow: 'FREE FOR ALL',
      desc: 'Klassisk free-for-all: först till frag-gränsen vinner.',
      teams: 0, goalLabel: 'FRAG-GRÄNS', goalScale: 1,
      foot: 'MATCHTID 10:00 · FÖRST TILL FRAG-GRÄNSEN VINNER',
    },
    tdm: {
      id: 'tdm', name: 'LAG-DEATHMATCH', eyebrow: 'LAG-DEATHMATCH',
      desc: 'Blått lag (du + allierade botar) mot rött lag. Lagens frags räknas ihop.',
      teams: 2, goalLabel: 'MÅL', goalScale: 1,
      foot: 'MATCHTID 10:00 · LAGENS FRAGS RÄKNAS IHOP – FÖRST TILL MÅLET VINNER',
    },
    dom: {
      id: 'dom', name: 'DOMINATION', eyebrow: 'DOMINATION',
      desc: 'Tre zoner på kartan. Håll dem för att tjäna poäng – först till poänggränsen vinner.',
      teams: 2, goalLabel: 'POÄNGGRÄNS', goalScale: 10, captureTime: 3.1, pointsPerSecond: 1,
      foot: 'MATCHTID 10:00 · 1 POÄNG/S PER ZON · FÖRST TILL POÄNGGRÄNSEN VINNER',
    },
  };
  RA.MODE_ORDER = ['dm', 'tdm', 'dom'];

  RA.TEAMS = [
    { id: 0, name: 'BLÅ', label: 'LAG BLÅ', css: '#36e2ff', color: 0x36e2ff },
    { id: 1, name: 'RÖD', label: 'LAG RÖD', css: '#ff5a3c', color: 0xff5a3c },
  ];

  // ---------------------------------------------------------------- weapon layouts
  // Which weapons exist in the match, what everybody starts with, and (for the arcade
  // layouts) which ammo types are infinite and how hard a weapon hits.
  RA.LAYOUTS = {
    classic: {
      id: 'classic', name: 'KLASSISK',
      blurb: 'Alla sex vapen och full plockuppsättning.',
      weapons: ['mg', 'shotgun', 'rocket', 'rail', 'plasma', 'lightning'],
      startWeapons: ['mg'], startAmmo: {}, infinite: [], damageMult: {},
    },
    rocket: {
      id: 'rocket', name: 'RAKETARENA',
      blurb: 'Alla börjar med raketgevär och oändligt med raketer – rocket jumps för hela slanten.',
      weapons: ['rocket'], startWeapons: ['rocket'], startAmmo: { rockets: 30 }, infinite: ['rockets'], damageMult: {},
    },
    instagib: {
      id: 'instagib', name: 'INSTAGIB',
      blurb: 'Alla börjar med railgun och oändligt med slugs. Ett skott räcker för att döda.',
      weapons: ['rail'], startWeapons: ['rail'], startAmmo: { slugs: 30 }, infinite: ['slugs'], damageMult: { rail: 10 },
    },
    energy: {
      id: 'energy', name: 'ENERGI',
      blurb: 'Railgun, plasmagevär och blixtgevär – inga kulvapen. Börja med plasmageväret.',
      weapons: ['rail', 'plasma', 'lightning'], startWeapons: ['plasma'], startAmmo: { cells: 60 }, infinite: [], damageMult: {},
    },
  };
  RA.LAYOUT_ORDER = ['classic', 'rocket', 'instagib', 'energy'];

  // ---------------------------------------------------------------- soundtrack choices
  // 'auto' = menu track in menus, the map's own track in a match. Any other id plays that
  // track everywhere. The actual audio keys live in RA.MUSIC_DATA (js/music-data.js).
  RA.MUSIC_CHOICES = [
    { id: 'auto', label: 'AUTOMATISK (EFTER KARTA)' },
    { id: 'menu', label: 'FIGHT FOR BETTER FUTURE' },
    { id: 'rift', label: 'BOSS BATTLE #9 [METAL]' },
    { id: 'jungle', label: 'BOSS BATTLE #2 [SYMPHONIC METAL]' },
    { id: 'battle7', label: 'BOSS BATTLE #7 (METAL)' },
    { id: 'battle8', label: 'BOSS BATTLE #8 METAL' },
  ];

  // ---------------------------------------------------------------- kill streak awards
  // Consecutive kills without dying ("streaks") and quick multi-kills (within a few seconds)
  // trigger both a centre announcement and the arena announcer voice (js/announcer.js).
  RA.STREAKS = [
    { kills: 3, main: 'KILLING SPREE', sub: '3 FRAGS I RAD', voice: 'killingSpree', tier: 1 },
    { kills: 5, main: 'RAMPAGE', sub: '5 FRAGS I RAD', voice: 'rampage', tier: 2 },
    { kills: 7, main: 'UNSTOPPABLE', sub: '7 FRAGS I RAD', voice: 'unstoppable', tier: 3 },
    { kills: 10, main: 'GODLIKE', sub: '10 FRAGS I RAD', voice: 'godlike', tier: 4 },
    { kills: 15, main: 'LEGENDARY', sub: '15 FRAGS I RAD', voice: 'legendary', tier: 5 },
  ];
  RA.MULTIKILLS = [
    { kills: 2, main: 'DOUBLE KILL', sub: 'TVÅ DRAB I HÖGT TEMPO', voice: 'doubleKill' },
    { kills: 3, main: 'TRIPLE KILL', sub: 'TRE DRAB I HÖGT TEMPO', voice: 'tripleKill' },
    { kills: 4, main: 'MULTI KILL', sub: 'FYRA DRAB I HÖGT TEMPO', voice: 'multiKill' },
    { kills: 5, main: 'MEGA KILL', sub: 'FEM DRAB I HÖGT TEMPO', voice: 'megaKill' },
  ];
  RA.MULTIKILL_WINDOW = 3.2;

  RA.DEFAULT_SETTINGS = {
    sensitivity: 1.0,
    fov: 100,
    volume: 0.7,
    musicVolume: 0.55,
    musicChoice: 'auto',
    quality: 'high',
    difficulty: 'normal',
    bots: 5,
    fragLimit: 20,
    showFps: false,
    map: 'cathedral',
    mode: 'dm',
    loadout: 'classic',
  };

  RA.MATCH_TIME = 600; // 10 minutes
  RA.ARENA_HALF = 28; // inner wall face
  RA.WALKWAY_Y = 4.4;
  RA.PLATFORM_Y = 1.8;
  RA.JUNGLE_TEMPLE_Y = 2.7;
  RA.CATHEDRAL_HUB_Y = 2.5;
  RA.CATHEDRAL_GAL_Y = 4.8;
  RA.CATHEDRAL_LAVA_Y = -1.16;

  // Domination zones per map: x/y/z is the floor point of the zone, r the capture radius.
  // (Rift: the central platform plus the two open ground pockets west/east.
  //  Jungle: the temple summit plus the two quiet ruin clearings west/east.)
  RA.ZONES = {
    rift: [
      { id: 'A', name: 'MITTEN', x: 0, y: RA.PLATFORM_Y, z: 0, r: 4.2 },
      { id: 'B', name: 'VÄSTER', x: -22, y: 0, z: 0, r: 4.2 },
      { id: 'C', name: 'ÖSTER', x: 22, y: 0, z: 0, r: 4.2 },
    ],
    jungle: [
      { id: 'A', name: 'TEMPELTOPPEN', x: 0, y: RA.JUNGLE_TEMPLE_Y, z: 0, r: 3.3 },
      { id: 'B', name: 'RUIN VÄST', x: -16, y: 0, z: 12, r: 4.2 },
      { id: 'C', name: 'RUIN ÖST', x: 16, y: 0, z: -12, r: 4.2 },
    ],
    cathedral: [
      { id: 'A', name: 'MITTKORSET', x: 0, y: RA.CATHEDRAL_HUB_Y, z: 0, r: 4.0 },
      { id: 'B', name: 'VÄSTERKAPELLET', x: -24.6, y: 0, z: 13.4, r: 4.0 },
      { id: 'C', name: 'ÖSTERKAPELLET', x: 24.6, y: 0, z: 13.4, r: 4.0 },
    ],
  };
  RA.ZONE_VY = 1.35; // how far above/below the zone floor a player still counts
  RA.ZONE_PROGRESS_DECAY = 0.7;

  RA.formatTime = function (seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  };
})();
