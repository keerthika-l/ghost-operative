// 7 Progressive 2D Side-Scrolling Space Stealth Levels for Ghost Operative
// Canvas coordinate system: 960 x 540
window.GHOST_LEVELS = [
  {
    id: 1,
    code: "LEVEL 01",
    difficulty: "Easy",
    diffClass: "diff-easy",
    title: "Training Deck",
    environment: "Safe open bay — practice Ghost Mode at your own pace",
    desc: "A safe, open room with one slow camera. Practice moving and turning Ghost Mode on and off with no time pressure.",
    theme: {
      bgTop: "#060b14",
      bgBottom: "#101b2e",
      plat: "#233044",
      platTop: "#7ce8ff",
      accent: "#38bdf8",
      horizon: "training",
      label: "TRAINING DECK"
    },
    playerStart: { x: 80, y: 430 },
    airlock: { x: 874, y: 410, w: 46, h: 68 },
    drainRate: 6,
    rechargeRate: 45,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 340, y: 372, w: 220, h: 20 }
    ],
    movingPlatforms: [],
    ladders: [
      { x: 365, y: 372, h: 106 }
    ],
    switches: [],
    items: [],
    lasers: [],
    drones: [],
    alienPlants: [],
    timedGates: [],
    cameras: [
      { x: 580, y: 210, range: 190, angle: Math.PI / 2, sweep: 0.38, speed: 0.35, mount: "ceiling" }
    ],
    guards: []
  },
  {
    id: 2,
    code: "LEVEL 02",
    difficulty: "Easy",
    diffClass: "diff-easy",
    title: "Moon Base",
    environment: "Lunar outpost — slow laser & safe stopping spots",
    desc: "Cross one simple slow laser, then become visible to press a switch and open the exit. Plenty of safe room to learn.",
    theme: {
      bgTop: "#05070d",
      bgBottom: "#141a26",
      plat: "#2a3342",
      platTop: "#94a3b8",
      accent: "#34d399",
      horizon: "moon",
      label: "MOON BASE ALPHA"
    },
    playerStart: { x: 76, y: 430 },
    airlock: { x: 874, y: 298, w: 46, h: 68 },
    drainRate: 10,
    rechargeRate: 34,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 640, y: 366, w: 320, h: 20 }
    ],
    movingPlatforms: [],
    ladders: [
      { x: 675, y: 366, h: 112 }
    ],
    switches: [
      { id: "s1", x: 560, y: 454, label: "EXIT SWITCH" }
    ],
    items: [],
    lasers: [
      { x: 370, y: 320, h: 158, range: 0, speed: 0.85, onRatio: 0.48, phase: 0, vertical: true }
    ],
    drones: [],
    alienPlants: [],
    timedGates: [],
    cameras: [],
    guards: []
  },
  {
    id: 3,
    code: "LEVEL 03",
    difficulty: "Medium",
    diffClass: "diff-medium",
    title: "Asteroid Outpost",
    environment: "Rocky mining rim — twin cameras & keycard",
    desc: "Avoid two cameras with different patrol patterns and collect one keycard to unlock the airlock.",
    theme: {
      bgTop: "#100b07",
      bgBottom: "#241710",
      plat: "#3b2a1e",
      platTop: "#f59e0b",
      accent: "#f59e0b",
      horizon: "asteroid",
      label: "ASTEROID OUTPOST"
    },
    playerStart: { x: 70, y: 430 },
    airlock: { x: 878, y: 170, w: 46, h: 68 },
    drainRate: 14,
    rechargeRate: 26,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 200, y: 368, w: 220, h: 20 },
      { x: 470, y: 300, w: 200, h: 20 },
      { x: 700, y: 238, w: 260, h: 20 }
    ],
    movingPlatforms: [],
    ladders: [
      { x: 225, y: 368, h: 110 },
      { x: 525, y: 300, h: 178 },
      { x: 735, y: 238, h: 240 }
    ],
    switches: [],
    items: [
      { id: "i1", x: 585, y: 270, label: "KEYCARD" }
    ],
    lasers: [],
    drones: [],
    alienPlants: [],
    timedGates: [],
    cameras: [
      { x: 310, y: 210, range: 175, angle: 1.57, sweep: 0.52, speed: 0.85, mount: "ceiling" },
      { x: 790, y: 478, range: 175, angle: -2.05, sweep: 0.6, speed: 1.35, mount: "floor" }
    ],
    guards: []
  },
  {
    id: 4,
    code: "LEVEL 04",
    difficulty: "Medium",
    diffClass: "diff-medium",
    title: "Abandoned Ship",
    environment: "Cold derelict cruiser — restore ship power",
    desc: "Restore power by finding a power cell, then become visible to flip the switch and open the airlock.",
    theme: {
      bgTop: "#060c18",
      bgBottom: "#102038",
      plat: "#1d2e47",
      platTop: "#60a5fa",
      accent: "#60a5fa",
      horizon: "ship",
      label: "ABANDONED SHIP"
    },
    playerStart: { x: 66, y: 430 },
    airlock: { x: 878, y: 150, w: 46, h: 68 },
    drainRate: 15,
    rechargeRate: 24,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 140, y: 358, w: 280, h: 20 },
      { x: 470, y: 298, w: 240, h: 20 },
      { x: 720, y: 218, w: 240, h: 20 }
    ],
    movingPlatforms: [],
    ladders: [
      { x: 175, y: 358, h: 120 },
      { x: 660, y: 298, h: 180 },
      { x: 755, y: 218, h: 260 }
    ],
    switches: [
      { id: "s1", x: 600, y: 274, label: "POWER SWITCH" }
    ],
    items: [
      { id: "i1", x: 350, y: 328, label: "POWER CELL" }
    ],
    lasers: [
      { x: 445, y: 318, h: 160, range: 0, speed: 1.5, onRatio: 0.55, phase: 0.3, vertical: true }
    ],
    drones: [
      { x: 430, y: 190, x1: 250, x2: 610, speed: 92, vision: 98 }
    ],
    alienPlants: [],
    timedGates: [],
    cameras: [
      { x: 820, y: 238, range: 150, angle: 1.9, sweep: 0.5, speed: 1.05, mount: "ceiling" }
    ],
    guards: []
  },
  {
    id: 5,
    code: "LEVEL 05",
    difficulty: "Hard",
    diffClass: "diff-hard",
    title: "Alien Greenhouse",
    environment: "Bioluminescent dome — moving alien plants & drones",
    desc: "Avoid moving alien plants, scanning drones, and camera coverage while activating two switches.",
    theme: {
      bgTop: "#05120d",
      bgBottom: "#0e2920",
      plat: "#16382b",
      platTop: "#34d399",
      accent: "#34d399",
      horizon: "greenhouse",
      label: "ALIEN BIO-DOME"
    },
    playerStart: { x: 64, y: 430 },
    airlock: { x: 878, y: 150, w: 46, h: 68 },
    drainRate: 18,
    rechargeRate: 21,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 150, y: 368, w: 190, h: 20 },
      { x: 390, y: 292, w: 200, h: 20 },
      { x: 630, y: 368, w: 170, h: 20 },
      { x: 700, y: 218, w: 260, h: 20 },
      { x: 120, y: 208, w: 210, h: 20 }
    ],
    movingPlatforms: [],
    ladders: [
      { x: 295, y: 208, h: 160 },
      { x: 750, y: 218, h: 150 },
      { x: 775, y: 368, h: 110 }
    ],
    switches: [
      { id: "s1", x: 180, y: 184, label: "VALVE A" },
      { id: "s2", x: 685, y: 344, label: "VALVE B" }
    ],
    items: [],
    lasers: [],
    drones: [
      { x: 460, y: 155, x1: 280, x2: 670, speed: 116, vision: 108 }
    ],
    alienPlants: [
      { x: 280, y: 478, h: 92, swaySpeed: 2.1, swayAmp: 46, phase: 0 },
      { x: 520, y: 478, h: 104, swaySpeed: 2.4, swayAmp: 54, phase: 1.5 },
      { x: 490, y: 292, h: 72, swaySpeed: 2.6, swayAmp: 38, phase: 2.8 }
    ],
    timedGates: [],
    cameras: [
      { x: 860, y: 238, range: 148, angle: 2.0, sweep: 0.48, speed: 1.2, mount: "ceiling" }
    ],
    guards: []
  },
  {
    id: 6,
    code: "LEVEL 06",
    difficulty: "Hard",
    diffClass: "diff-hard",
    title: "Cargo Bay",
    environment: "Moving platforms, timed airlocks & tighter cloak",
    desc: "Cross moving platforms and timed airlocks while carefully managing your Ghost Mode timer.",
    theme: {
      bgTop: "#0c0d12",
      bgBottom: "#1b1f29",
      plat: "#2c313d",
      platTop: "#fb923c",
      accent: "#fb923c",
      horizon: "cargo",
      label: "CARGO BAY 12"
    },
    playerStart: { x: 60, y: 430 },
    airlock: { x: 880, y: 120, w: 46, h: 68 },
    drainRate: 22,
    rechargeRate: 18,
    platforms: [
      { x: 0, y: 478, w: 280, h: 62 },
      { x: 430, y: 478, w: 220, h: 62 },
      { x: 760, y: 478, w: 200, h: 62 },
      { x: 140, y: 318, w: 190, h: 20 },
      { x: 660, y: 188, w: 300, h: 20 }
    ],
    movingPlatforms: [
      { x: 285, y: 400, w: 130, h: 18, x1: 270, x2: 430, speed: 78, dir: 1 },
      { x: 470, y: 270, w: 140, h: 18, x1: 350, x2: 525, speed: 94, dir: -1 }
    ],
    ladders: [
      { x: 175, y: 318, h: 160 },
      { x: 780, y: 188, h: 290 }
    ],
    switches: [
      { id: "s1", x: 255, y: 294, label: "CRANE LOCK" }
    ],
    items: [
      { id: "i1", x: 860, y: 448, label: "MANIFEST" }
    ],
    lasers: [
      { x: 540, y: 320, h: 158, range: 0, speed: 1.9, onRatio: 0.62, phase: 0.4, vertical: true }
    ],
    drones: [
      { x: 460, y: 140, x1: 250, x2: 640, speed: 112, vision: 102 }
    ],
    alienPlants: [],
    timedGates: [
      { x: 720, y: 368, w: 18, h: 110, period: 4.4, openRatio: 0.48, phase: 0 },
      { x: 730, y: 88, w: 18, h: 100, period: 4.0, openRatio: 0.5, phase: 1.7 }
    ],
    cameras: [
      { x: 890, y: 208, range: 148, angle: 2.05, sweep: 0.45, speed: 1.3, mount: "ceiling" }
    ],
    guards: [
      { x: 500, y: 478, x1: 445, x2: 635, speed: 92, vision: 110 }
    ]
  },
  {
    id: 7,
    code: "LEVEL 07",
    difficulty: "Super Hard",
    diffClass: "diff-super",
    title: "Command Station",
    environment: "Final escape — all hazards & tight Ghost Mode",
    desc: "Combine guards, cameras, lasers, moving platforms, multiple switches, and a limited Ghost Mode timer to escape.",
    theme: {
      bgTop: "#13070b",
      bgBottom: "#290e18",
      plat: "#381824",
      platTop: "#f87171",
      accent: "#f87171",
      horizon: "command",
      label: "COMMAND CITADEL"
    },
    playerStart: { x: 56, y: 430 },
    airlock: { x: 884, y: 98, w: 46, h: 68 },
    drainRate: 25,
    rechargeRate: 17,
    platforms: [
      { x: 0, y: 478, w: 960, h: 62 },
      { x: 110, y: 358, w: 180, h: 20 },
      { x: 670, y: 358, w: 190, h: 20 },
      { x: 140, y: 188, w: 200, h: 20 },
      { x: 680, y: 166, w: 280, h: 20 }
    ],
    movingPlatforms: [
      { x: 380, y: 278, w: 160, h: 18, x1: 310, x2: 505, speed: 108, dir: 1 }
    ],
    ladders: [
      { x: 155, y: 188, h: 170 },
      { x: 715, y: 166, h: 192 },
      { x: 810, y: 358, h: 120 }
    ],
    switches: [
      { id: "s1", x: 245, y: 164, label: "REACTOR A" },
      { id: "s2", x: 470, y: 454, label: "REACTOR B" },
      { id: "s3", x: 760, y: 334, label: "OVERRIDE" }
    ],
    items: [
      { id: "i1", x: 470, y: 238, label: "ESCAPE KEY" }
    ],
    lasers: [
      { x: 345, y: 208, h: 270, range: 0, speed: 2.25, onRatio: 0.64, phase: 0, vertical: true },
      { x: 620, y: 208, h: 270, range: 40, speed: 1.85, onRatio: 1, phase: 1.1, vertical: true }
    ],
    drones: [
      { x: 460, y: 125, x1: 260, x2: 660, speed: 130, vision: 108 }
    ],
    alienPlants: [],
    timedGates: [
      { x: 830, y: 66, w: 18, h: 100, period: 3.8, openRatio: 0.45, phase: 0.5 }
    ],
    cameras: [
      { x: 820, y: 186, range: 152, angle: 1.9, sweep: 0.55, speed: 1.4, mount: "ceiling" }
    ],
    guards: [
      { x: 290, y: 478, x1: 150, x2: 530, speed: 118, vision: 128 },
      { x: 730, y: 478, x1: 590, x2: 880, speed: 122, vision: 128 }
    ]
  }
];
