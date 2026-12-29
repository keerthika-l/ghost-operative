(() => {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  const titleCard = document.getElementById('title-card');
  const dashboard = document.getElementById('dashboard');
  const replayBtn = document.getElementById('replay-btn');
  const quickSoundBtn = document.getElementById('quick-sound-btn');
  const playBtn = document.getElementById('play-btn');
  const testSoundBtn = document.getElementById('test-sound-btn');
  const resetSettingsBtn = document.getElementById('reset-settings-btn');
  const resetOptionsBtn = document.getElementById('reset-options-btn');
  const deployReadout = document.getElementById('deploy-readout');
  const levelTrackerList = document.getElementById('level-tracker-list');
  const progressCountEl = document.getElementById('progress-count');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const resetProgressBtn = document.getElementById('reset-progress-btn');
  const completeNextLevelBtn = document.getElementById('complete-next-level-btn');
  const gameView = document.getElementById('game-view');
  const gameCanvas = document.getElementById('game-canvas');
  const gameCtx = gameCanvas.getContext('2d');
  const gameLevelLabel = document.getElementById('game-level-label');
  const gameStateLabel = document.getElementById('game-state-label');
  const gameGhostTimer = document.getElementById('game-ghost-timer');
  const gamePrompt = document.getElementById('game-prompt');
  const exitGameBtn = document.getElementById('exit-game-btn');
  const completeDialog = document.getElementById('dialog-complete');
  const completeTitle = document.getElementById('dialog-complete-title');
  const completeBanner = document.getElementById('complete-banner');
  const completeLevelsSummary = document.getElementById('complete-levels-summary');
  const completeNextBtn = document.getElementById('complete-next-btn');
  const completeReplayBtn = document.getElementById('complete-replay-btn');
  const completeRestartBtn = document.getElementById('complete-restart-btn');

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const HOLD_DURATION_MS = 2600;
  const STORAGE_KEY = 'ghost-operative-config-v1';
  const PROGRESS_STORAGE_KEY = 'ghost-operative-progress-v1';

  const LEVELS = [
    { id: 1, code: 'LVL 01', name: 'Training Deck (Easy)' },
    { id: 2, code: 'LVL 02', name: 'Moon Base (Easy)' },
    { id: 3, code: 'LVL 03', name: 'Asteroid Outpost (Medium)' },
    { id: 4, code: 'LVL 04', name: 'Abandoned Ship (Medium)' },
    { id: 5, code: 'LVL 05', name: 'Alien Greenhouse (Hard)' },
    { id: 6, code: 'LVL 06', name: 'Cargo Bay (Hard)' },
    { id: 7, code: 'LVL 07', name: 'Command Station (Super Hard)' },
  ];

  const DEFAULT_CONFIG = {
    graphics: 'high',
    sensitivity: 50,
    hudOpacity: 90,
    screenShake: true,
    invertY: false,
    showTelemetry: true,
    soundEnabled: true,
    musicEnabled: true,
    sfxEnabled: true,
    masterVolume: 80,
    musicVolume: 65,
    sfxVolume: 85,
    commsVolume: 90,
    mode: 'Infiltration',
    difficulty: 'Operative',
    sector: 'Orbital Station',
    loadout: 'Phantom SMG',
    enemyDensity: 'Standard',
    ironman: false,
    friendlyFire: false,
    cloakHints: true,
  };

  let config = loadConfig();
  let completedLevels = loadProgress();
  let stars = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let fadeTimerId = null;
  let sequenceToken = 0;
  let supportsDisplayTransition;
  let audioCtx = null;
  let musicNodes = null;

  function loadConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function loadProgress() {
    try {
      const saved = localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (!saved) return new Set();
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((id) => LEVELS.some((lvl) => lvl.id === id)));
    } catch {
      return new Set();
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify([...completedLevels]));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function createTickIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M3.5 8.5L6.5 11.5L12.5 4.5');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function renderProgressTracker() {
    const doneCount = completedLevels.size;
    const total = LEVELS.length;
    progressCountEl.textContent = `${doneCount} / ${total} Completed`;
    progressBarFill.style.width = `${(doneCount / total) * 100}%`;

    const items = LEVELS.map((level) => {
      const isDone = completedLevels.has(level.id);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isDone ? 'level-card is-completed' : 'level-card';
      btn.setAttribute('aria-pressed', String(isDone));
      btn.setAttribute(
        'aria-label',
        `Level ${level.id}: ${level.name} — ${isDone ? 'Completed' : 'Incomplete'}`,
      );

      const top = document.createElement('div');
      top.className = 'level-card-top';

      const code = document.createElement('span');
      code.className = 'level-code';
      code.textContent = level.code;

      const tick = document.createElement('span');
      tick.className = 'level-tick';
      tick.setAttribute('aria-hidden', 'true');
      if (isDone) {
        tick.appendChild(createTickIcon());
      }

      top.append(code, tick);

      const name = document.createElement('span');
      name.className = 'level-name';
      name.textContent = level.name;

      const status = document.createElement('span');
      status.className = 'level-status';
      status.textContent = isDone ? 'Completed · Replay' : 'Play Level';

      btn.append(top, name, status);
      btn.addEventListener('click', () => {
        syncAmbientMusic();
        playUiTone(620, 0.09);
        startGameSession(level.id);
      });

      li.appendChild(btn);
      return li;
    });

    levelTrackerList.replaceChildren(...items);

    const nextLevel = LEVELS.find((lvl) => !completedLevels.has(lvl.id));
    if (completeNextLevelBtn) {
      completeNextLevelBtn.disabled = !nextLevel;
      completeNextLevelBtn.textContent = nextLevel
        ? `Complete ${nextLevel.code}`
        : 'All 7 Levels Completed';
    }
  }

  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      supportsDisplayTransition = false;
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  async function hideElement(el) {
    if (canTransitionDisplay()) {
      el.hidden = true;
    } else {
      el.setAttribute('data-closing', '');
    }

    const animations = el.getAnimations();
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    }

    if (el.hasAttribute('data-closing')) {
      el.removeAttribute('data-closing');
      el.hidden = true;
    }
  }

  function showElement(el) {
    el.removeAttribute('data-closing');
    el.hidden = false;
  }

  if (window.GhostAudio) {
    window.GhostAudio.setConfigGetter(() => config);
  }

  function syncAmbientMusic() {
    window.GhostAudio?.syncAmbientMusic();
  }

  function playUiTone(freq = 540, duration = 0.08) {
    window.GhostAudio?.playUiTone(freq, duration);
  }

  function syncUiFromConfig() {
    document.querySelectorAll('[data-setting]').forEach((control) => {
      const key = control.dataset.setting;
      if (!(key in config)) return;
      if (control.type === 'checkbox') {
        control.checked = Boolean(config[key]);
      } else {
        control.value = String(config[key]);
      }
    });

    document.getElementById('out-sensitivity').textContent = config.sensitivity;
    document.getElementById('out-hud-opacity').textContent = config.hudOpacity;
    document.getElementById('out-master-vol').textContent = config.masterVolume;
    document.getElementById('out-music-vol').textContent = config.musicVolume;
    document.getElementById('out-sfx-vol').textContent = config.sfxVolume;
    document.getElementById('out-comms-vol').textContent = config.commsVolume;

    document.getElementById('summary-mode').textContent = config.mode;
    document.getElementById('summary-difficulty').textContent = config.difficulty;
    document.getElementById('summary-sector').textContent = config.sector;
    document.getElementById('summary-loadout').textContent = config.loadout;

    quickSoundBtn.textContent = config.soundEnabled ? 'Sound: On' : 'Sound: Off';
    quickSoundBtn.setAttribute('aria-pressed', String(config.soundEnabled));
  }

  function bindSettingsControls() {
    document.querySelectorAll('[data-setting]').forEach((control) => {
      control.addEventListener('input', () => {
        const key = control.dataset.setting;
        if (control.type === 'checkbox') {
          config[key] = control.checked;
        } else if (control.type === 'range') {
          config[key] = Number(control.value);
        } else {
          config[key] = control.value;
        }
        saveConfig();
        syncUiFromConfig();
        syncAmbientMusic();
      });
    });

    quickSoundBtn.addEventListener('click', () => {
      config.soundEnabled = !config.soundEnabled;
      saveConfig();
      syncUiFromConfig();
      syncAmbientMusic();
      if (config.soundEnabled) playUiTone(620, 0.09);
    });

    testSoundBtn.addEventListener('click', () => {
      syncAmbientMusic();
      playUiTone(680, 0.14);
    });

    resetSettingsBtn.addEventListener('click', () => {
      const settingsKeys = ['graphics', 'sensitivity', 'hudOpacity', 'screenShake', 'invertY', 'showTelemetry'];
      for (const key of settingsKeys) {
        config[key] = DEFAULT_CONFIG[key];
      }
      saveConfig();
      syncUiFromConfig();
      playUiTone(480, 0.09);
    });

    resetOptionsBtn.addEventListener('click', () => {
      const optionKeys = ['mode', 'difficulty', 'sector', 'loadout', 'enemyDensity', 'ironman', 'friendlyFire', 'cloakHints'];
      for (const key of optionKeys) {
        config[key] = DEFAULT_CONFIG[key];
      }
      saveConfig();
      syncUiFromConfig();
      playUiTone(480, 0.09);
    });

    resetProgressBtn.addEventListener('click', () => {
      completedLevels.clear();
      saveProgress();
      renderProgressTracker();
      playUiTone(400, 0.08);
    });

    completeNextLevelBtn.addEventListener('click', () => {
      const nextLevel = LEVELS.find((lvl) => !completedLevels.has(lvl.id));
      if (!nextLevel) return;
      completedLevels.add(nextLevel.id);
      saveProgress();
      renderProgressTracker();
      playUiTone(820, 0.12);
    });
  }

  function setupDialogs() {
    // Light-dismiss fallback for browsers without <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = outside(e, dialog);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e, dialog)) dialog.close();
        });
      }
    }

    document.querySelectorAll('[data-dialog]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const target = document.getElementById(trigger.dataset.dialog);
        if (target && !target.open) {
          syncAmbientMusic();
          playUiTone(560, 0.07);
          target.showModal();
        }
      });
    });

    playBtn.addEventListener('click', () => {
      syncAmbientMusic();
      playUiTone(720, 0.12);
      startGameSession();
    });
  }

  /* Playable Mission Stage (A/D or Arrows, R Run, Space Jump, S Crouch, G Ghost, E Interact) */
  const keysDown = new Set();
  const GHOST_DURATION_SEC = 5.0;
  const GHOST_WARNING_SEC = 1.5;
  let gameRafId = null;
  let gameActive = false;
  let activeLevel = LEVELS[0];
  let gameState = null;

  function initGameState(levelId = null) {
    const chosen = levelId
      ? LEVELS.find((lvl) => lvl.id === levelId)
      : LEVELS.find((lvl) => !completedLevels.has(lvl.id)) || LEVELS[0];
    activeLevel = chosen || LEVELS[0];
    gameLevelLabel.textContent = `${activeLevel.code} // ${activeLevel.name.toUpperCase()}`;
    gameGhostTimer.hidden = true;
    gameGhostTimer.classList.remove('is-warning');

    const isTraining = activeLevel.id === 1;
    const isMoonBase = activeLevel.id === 2;
    const isAsteroidOutpost = activeLevel.id === 3;
    const isAbandonedShip = activeLevel.id === 4;
    const isAlienGreenhouse = activeLevel.id === 5;
    const isCargoBay = activeLevel.id === 6;
    const isCommandStation = activeLevel.id === 7;

    return {
      width: 900,
      height: 360,
      floorY: 304,
      isTraining,
      isMoonBase,
      isAsteroidOutpost,
      isAbandonedShip,
      isAlienGreenhouse,
      isCargoBay,
      isCommandStation,
      elapsed: 0,
      alertTimer: 0,
      terminalHacked: false,
      terminal2Hacked: false,
      itemCollected: false,
      extracted: false,
      player: {
        x: 42,
        y: 304,
        vx: 0,
        vy: 0,
        width: 28,
        standHeight: 54,
        crouchHeight: 30,
        facing: 1,
        onGround: true,
        crouching: false,
        running: false,
        ghostMode: false,
        ghostTimer: 0,
        ghostWarned: false,
        animTime: 0,
        crouchBlend: 0,
        leanBlend: 0,
        squash: 1,
        wasOnGround: true,
        lastStepHalf: 0,
      },
      platforms: isTraining
        ? [
            { x: 380, y: 244, w: 150, h: 12 },
            { x: 560, y: 204, w: 150, h: 12 },
          ]
        : [
            { x: 220, y: 236, w: 140, h: 12 },
            { x: 440, y: 186, w: 150, h: 12 },
            { x: 640, y: 236, w: 120, h: 12 },
          ],
      terminal: isTraining
        ? { x: 620, y: 204, w: 26, h: 36 }
        : isAsteroidOutpost
          ? null
          : isAlienGreenhouse
            ? { x: 255, y: 236, w: 26, h: 36 }
            : { x: 500, y: 186, w: 26, h: 36 },
      terminal2: isAlienGreenhouse || isCommandStation
        ? { x: 685, y: 236, w: 26, h: 36 }
        : null,
      item: isTraining
        ? { x: 455, y: 226, r: 10 }
        : isAsteroidOutpost
          ? { x: 495, y: 168, r: 11, isKeycard: true }
          : isAbandonedShip
            ? { x: 280, y: 218, r: 11, isPowerCell: true }
            : { x: 280, y: 218, r: 10 },
      door: { x: 755, y: 304, w: 18, h: 84, openProgress: 0 },
      door2: isCommandStation ? { x: 430, y: 304, w: 18, h: 84, openProgress: 0 } : null,
      airlock: { x: 820, y: 304, w: 46, h: 72 },
      cameras: isTraining
        ? [{ x: 430, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.36, speed: 0.55, offset: 0, range: 170, fov: 0.32, alerted: false }]
        : isMoonBase || isAlienGreenhouse
          ? []
          : isAsteroidOutpost
            ? [
                { x: 285, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.48, speed: 0.9, offset: 0, range: 185, fov: 0.34, alerted: false },
                { x: 585, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.34, speed: 1.75, offset: 1.9, range: 175, fov: 0.3, alerted: false },
              ]
            : [{ x: 360, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.42, speed: 1.35, offset: 0, range: 175, fov: 0.36, alerted: false }],
      guards: isTraining || isMoonBase || isAsteroidOutpost || isAlienGreenhouse
        ? []
        : [{ x: 390, y: 304, minX: 340, maxX: 540, speed: 78, dir: 1, range: 115, alerted: false }],
      drones: isTraining || isMoonBase || isAsteroidOutpost
        ? []
        : isAlienGreenhouse
          ? [
              { x: 300, y: 120, minX: 220, maxX: 460, speed: 108, dir: 1, baseY: 120, bobPhase: 0, alerted: false },
              { x: 640, y: 135, minX: 480, maxX: 730, speed: 122, dir: -1, baseY: 135, bobPhase: 1.8, alerted: false },
            ]
          : [{ x: 620, y: 120, minX: 560, maxX: 720, speed: 92, dir: 1, baseY: 120, bobPhase: 0, alerted: false }],
      lasers: isTraining || isAsteroidOutpost || isAlienGreenhouse
        ? []
        : isMoonBase
          ? [{ x: 430, y1: 120, y2: 304, cycle: 4.8, offset: 0, state: 'off' }]
          : [{ x: 185, y1: 120, y2: 304, cycle: 3.4, offset: 0.2, state: 'off' }],
      plantHazards: isAlienGreenhouse
        ? [
            { x: 340, y: 304, r: 22 },
            { x: 560, y: 304, r: 22 },
          ]
        : [],
      hazardAirlocks: isCargoBay
        ? [
            { x: 310, y: 304, w: 68, cycle: 3.8, offset: 0, state: 'sealed' },
            { x: 550, y: 304, w: 68, cycle: 3.8, offset: 1.9, state: 'sealed' },
          ]
        : [],
      safeSpot: isMoonBase ? { x: 255, y: 236, w: 110 } : null,
      debris: isAbandonedShip
        ? [
            { x: 140, y: 95, w: 16, h: 6, rot: 0.3, speed: 12 },
            { x: 320, y: 145, w: 12, h: 10, rot: 1.1, speed: -9 },
            { x: 520, y: 80, w: 20, h: 5, rot: 2.2, speed: 14 },
            { x: 690, y: 165, w: 14, h: 8, rot: 0.7, speed: -11 },
          ]
        : [],
      hints: isTraining
        ? [
            { x: 115, y: 170, title: 'SAFE ZONE · MOVE', keys: 'A / D or ← / → · R' },
            { x: 300, y: 170, title: 'CAMERA AHEAD', keys: 'Press G (Ghost Mode)' },
            { x: 520, y: 125, title: 'PASS & COLLECT', keys: 'Space · E (Visible)' },
            { x: 680, y: 105, title: 'OPEN EXIT', keys: 'Visible + E at Switch' },
          ]
        : [],
    };
  }

  function resizeGameCanvas() {
    if (!gameState) return;
    const rect = gameCanvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width));
    const cssH = Math.max(240, Math.floor(rect.height));
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    gameCanvas.width = Math.floor(cssW * ratio);
    gameCanvas.height = Math.floor(cssH * ratio);
    gameCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    gameState.width = cssW;
    gameState.height = cssH;
    gameState.floorY = cssH - 48;

    if (gameState.isTraining) {
      gameState.platforms = [
        { x: cssW * 0.42, y: gameState.floorY - 60, w: cssW * 0.16, h: 12 },
        { x: cssW * 0.61, y: gameState.floorY - 102, w: cssW * 0.16, h: 12 },
      ];
      gameState.item = { x: cssW * 0.5, y: gameState.floorY - 78, r: 10 };
      gameState.terminal = { x: cssW * 0.68, y: gameState.floorY - 102, w: 26, h: 36 };
      if (gameState.cameras[0]) {
        gameState.cameras[0].x = cssW * 0.36;
        gameState.cameras[0].range = Math.min(185, gameState.floorY - 40);
      }
      gameState.hints = [
        { x: cssW * 0.12, y: gameState.floorY - 125, title: 'SAFE ZONE · MOVE', keys: 'A / D or ← / → · R' },
        { x: cssW * 0.28, y: gameState.floorY - 165, title: 'CAMERA AHEAD', keys: 'Press G (Ghost Mode)' },
        { x: cssW * 0.5, y: gameState.floorY - 145, title: 'PASS & COLLECT', keys: 'Space · E (Visible)' },
        { x: cssW * 0.69, y: gameState.floorY - 180, title: 'OPEN EXIT', keys: 'Visible + E at Switch' },
      ];
    } else if (gameState.isMoonBase) {
      gameState.platforms = [
        { x: cssW * 0.22, y: gameState.floorY - 68, w: cssW * 0.16, h: 12 },
        { x: cssW * 0.54, y: gameState.floorY - 108, w: cssW * 0.17, h: 12 },
      ];
      gameState.safeSpot = { x: cssW * 0.23, y: gameState.floorY - 68, w: cssW * 0.14 };
      gameState.item = { x: cssW * 0.3, y: gameState.floorY - 86, r: 10 };
      gameState.terminal = { x: cssW * 0.62, y: gameState.floorY - 108, w: 26, h: 36 };
      if (gameState.lasers[0]) {
        gameState.lasers[0].x = cssW * 0.45;
        gameState.lasers[0].y1 = Math.max(40, gameState.floorY - 170);
        gameState.lasers[0].y2 = gameState.floorY;
      }
    } else if (gameState.isAsteroidOutpost) {
      gameState.platforms = [
        { x: cssW * 0.22, y: gameState.floorY - 64, w: cssW * 0.16, h: 12 },
        { x: cssW * 0.45, y: gameState.floorY - 114, w: cssW * 0.18, h: 12 },
        { x: cssW * 0.68, y: gameState.floorY - 64, w: cssW * 0.13, h: 12 },
      ];
      gameState.item = { x: cssW * 0.54, y: gameState.floorY - 134, r: 11, isKeycard: true };
      gameState.terminal = null;
      if (gameState.cameras[0]) {
        gameState.cameras[0].x = cssW * 0.31;
        gameState.cameras[0].range = Math.min(190, gameState.floorY - 35);
      }
      if (gameState.cameras[1]) {
        gameState.cameras[1].x = cssW * 0.65;
        gameState.cameras[1].range = Math.min(185, gameState.floorY - 35);
      }
    } else {
      gameState.platforms = [
        { x: cssW * 0.24, y: gameState.floorY - 68, w: cssW * 0.16, h: 12 },
        { x: cssW * 0.47, y: gameState.floorY - 122, w: cssW * 0.17, h: 12 },
        { x: cssW * 0.68, y: gameState.floorY - 68, w: cssW * 0.13, h: 12 },
      ];
      gameState.terminal = gameState.isAlienGreenhouse
        ? { x: cssW * 0.28, y: gameState.floorY - 68, w: 26, h: 36 }
        : { x: cssW * 0.54, y: gameState.floorY - 122, w: 26, h: 36 };
      if (gameState.terminal2) {
        gameState.terminal2 = { x: cssW * 0.72, y: gameState.floorY - 68, w: 26, h: 36 };
      }
      if (gameState.plantHazards.length > 0) {
        gameState.plantHazards[0].x = cssW * 0.38;
        gameState.plantHazards[0].y = gameState.floorY;
        gameState.plantHazards[1].x = cssW * 0.62;
        gameState.plantHazards[1].y = gameState.floorY;
      }
      gameState.item = {
        x: cssW * 0.32,
        y: gameState.floorY - 86,
        r: 11,
        isPowerCell: gameState.isAbandonedShip,
      };
      if (gameState.cameras[0]) {
        gameState.cameras[0].x = cssW * 0.41;
      }
      if (gameState.guards[0]) {
        gameState.guards[0].minX = cssW * 0.36;
        gameState.guards[0].maxX = cssW * 0.61;
        gameState.guards[0].y = gameState.floorY;
        if (gameState.guards[0].x < gameState.guards[0].minX || gameState.guards[0].x > gameState.guards[0].maxX) {
          gameState.guards[0].x = gameState.guards[0].minX + 20;
        }
      }
      if (gameState.drones[0]) {
        gameState.drones[0].minX = gameState.isAlienGreenhouse ? cssW * 0.22 : cssW * 0.62;
        gameState.drones[0].maxX = gameState.isAlienGreenhouse ? cssW * 0.5 : cssW - 155;
        gameState.drones[0].baseY = Math.max(76, gameState.floorY - 190);
        if (gameState.drones[0].x < gameState.drones[0].minX || gameState.drones[0].x > gameState.drones[0].maxX) {
          gameState.drones[0].x = gameState.drones[0].minX + 10;
        }
      }
      if (gameState.drones[1]) {
        gameState.drones[1].minX = cssW * 0.52;
        gameState.drones[1].maxX = cssW - 155;
        gameState.drones[1].baseY = Math.max(88, gameState.floorY - 175);
        if (gameState.drones[1].x < gameState.drones[1].minX || gameState.drones[1].x > gameState.drones[1].maxX) {
          gameState.drones[1].x = gameState.drones[1].minX + 10;
        }
      }
      if (gameState.lasers[0]) {
        gameState.lasers[0].x = cssW * 0.2;
        gameState.lasers[0].y1 = Math.max(40, gameState.floorY - 165);
        gameState.lasers[0].y2 = gameState.floorY;
      }
      if (gameState.isCargoBay) {
        gameState.platforms = [
          // Stacked crate tower 1
          { x: cssW * 0.18, y: gameState.floorY - 44, w: 54, h: 44, isCrate: true },
          { x: cssW * 0.2, y: gameState.floorY - 88, w: 46, h: 44, isCrate: true, tint: '#b45309' },
          // Moving cargo lift 1
          { x: cssW * 0.34, y: gameState.floorY - 104, w: 96, h: 12, moving: { minX: cssW * 0.3, maxX: cssW * 0.44, speed: 75, dir: 1 }, dx: 0 },
          // Stacked crate tower 2
          { x: cssW * 0.49, y: gameState.floorY - 50, w: 58, h: 50, isCrate: true },
          { x: cssW * 0.51, y: gameState.floorY - 100, w: 48, h: 50, isCrate: true, tint: '#b45309' },
          // Moving cargo lift 2
          { x: cssW * 0.63, y: gameState.floorY - 110, w: 96, h: 12, moving: { minX: cssW * 0.6, maxX: cssW * 0.72, speed: 88, dir: -1 }, dx: 0 },
        ];
        gameState.item = { x: cssW * 0.225, y: gameState.floorY - 106, r: 10 };
        gameState.terminal = { x: cssW * 0.525, y: gameState.floorY - 100, w: 26, h: 36 };
        if (gameState.hazardAirlocks[0]) {
          gameState.hazardAirlocks[0].x = cssW * 0.34;
          gameState.hazardAirlocks[0].y = gameState.floorY;
        }
        if (gameState.hazardAirlocks[1]) {
          gameState.hazardAirlocks[1].x = cssW * 0.64;
          gameState.hazardAirlocks[1].y = gameState.floorY;
        }
        gameState.cameras = [
          { x: cssW * 0.45, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.46, speed: 1.25, offset: 0.5, range: Math.min(210, gameState.floorY - 30), fov: 0.34, alerted: false },
        ];
        gameState.guards = [];
        gameState.drones = [];
        gameState.lasers = [];
      } else if (gameState.isCommandStation) {
        gameState.platforms = [
          { x: cssW * 0.19, y: gameState.floorY - 68, w: cssW * 0.16, h: 12 },
          { x: cssW * 0.44, y: gameState.floorY - 118, w: cssW * 0.16, h: 12 },
          { x: cssW * 0.65, y: gameState.floorY - 70, w: cssW * 0.15, h: 12 },
        ];
        gameState.item = { x: cssW * 0.52, y: gameState.floorY - 136, r: 10 };
        gameState.terminal = { x: cssW * 0.27, y: gameState.floorY - 68, w: 26, h: 36 };
        gameState.terminal2 = { x: cssW * 0.72, y: gameState.floorY - 70, w: 26, h: 36 };
        gameState.door2 = { x: cssW * 0.46, y: gameState.floorY, w: 18, h: 84, openProgress: gameState.door2?.openProgress || 0 };
        gameState.cameras = [
          { x: cssW * 0.28, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.44, speed: 1.4, offset: 0, range: Math.min(185, gameState.floorY - 35), fov: 0.34, alerted: false },
          { x: cssW * 0.68, y: 26, baseAngle: Math.PI * 0.5, sweep: 0.4, speed: 1.95, offset: 1.4, range: Math.min(185, gameState.floorY - 35), fov: 0.32, alerted: false },
        ];
        gameState.guards = [
          { x: cssW * 0.24, y: gameState.floorY, minX: cssW * 0.16, maxX: cssW * 0.41, speed: 92, dir: 1, range: 110, alerted: false },
          { x: cssW * 0.56, y: gameState.floorY, minX: cssW * 0.5, maxX: cssW * 0.78, speed: 105, dir: -1, range: 115, alerted: false },
        ];
        gameState.drones = [
          { x: cssW * 0.32, y: 110, minX: cssW * 0.2, maxX: cssW * 0.44, speed: 118, dir: 1, baseY: Math.max(76, gameState.floorY - 190), bobPhase: 0, alerted: false },
          { x: cssW * 0.66, y: 125, minX: cssW * 0.52, maxX: cssW - 155, speed: 130, dir: -1, baseY: Math.max(88, gameState.floorY - 175), bobPhase: 1.6, alerted: false },
        ];
        gameState.lasers = [
          { x: cssW * 0.15, y1: Math.max(40, gameState.floorY - 165), y2: gameState.floorY, cycle: 2.7, offset: 0, state: 'off' },
          { x: cssW * 0.58, y1: Math.max(40, gameState.floorY - 165), y2: gameState.floorY, cycle: 3.1, offset: 1.3, state: 'off' },
        ];
      }
    }

    gameState.door.x = cssW - 128;
    gameState.door.y = gameState.floorY;
    gameState.airlock = { x: cssW - 76, y: gameState.floorY, w: 46, h: 72 };
    if (gameState.player.y > gameState.floorY) {
      gameState.player.y = gameState.floorY;
    }
  }

  function startGameSession(levelId = null) {
    dashboard.hidden = true;
    gameView.hidden = false;
    gameActive = true;
    keysDown.clear();
    gameState = initGameState(levelId);
    window.GhostVFX?.clear();
    resizeGameCanvas();
    gamePrompt.textContent = gameState.isTraining
      ? 'Camera Practice: Use Ghost Mode (G) to pass the slow CCTV camera, then become visible to activate the Switch (E) and exit!'
      : gameState.isMoonBase
        ? 'Moon Base (Easy): Wait at the Safe Spot, cross the slow laser when clear, and press E at the Switch to open the exit!'
        : gameState.isAsteroidOutpost
          ? 'Asteroid Outpost (Medium): Avoid the two patrolling cameras, collect the Keycard (E while visible), and unlock the exit!'
          : gameState.isAbandonedShip
            ? 'Abandoned Ship (Medium): Find the Power Cell (E while visible), restore ship power at the Switch, and activate the Airlock!'
            : gameState.isAlienGreenhouse
              ? 'Alien Greenhouse (Hard): Avoid toxic plants and scanning drones, then activate BOTH Switches (E) to unlock the door!'
              : gameState.isCargoBay
                ? 'Cargo Bay — Timed Crossing: Plan Ghost Mode (G) across the moving lifts & camera, avoid venting airlocks, then press E at the Switch!'
                : gameState.isCommandStation
                  ? 'Command Station (Super Hard): Bypass guards, cameras, drones & lasers, and activate BOTH switches (E) to unlock all doors!'
                  : 'Move with A/D or Arrows, R to Run, Space to Jump, S to Crouch. Activate the Switch (E).';

    if (gameRafId !== null) window.cancelAnimationFrame(gameRafId);
    let lastTime = performance.now();
    const tick = (now) => {
      if (!gameActive) return;
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;
      updateGame(dt);
      drawGame();
      gameRafId = window.requestAnimationFrame(tick);
    };
    gameRafId = window.requestAnimationFrame(tick);
  }

  function stopGameSession() {
    gameActive = false;
    keysDown.clear();
    if (gameRafId !== null) {
      window.cancelAnimationFrame(gameRafId);
      gameRafId = null;
    }
    gameView.hidden = true;
    showElement(dashboard);
  }

  function updateGame(dt) {
    const p = gameState.player;
    const moveLeft = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
    const moveRight = keysDown.has('KeyD') || keysDown.has('ArrowRight');
    const wantRun = keysDown.has('KeyR');
    const wantCrouch = keysDown.has('KeyS');

    p.crouching = wantCrouch && p.onGround;
    p.running = wantRun && !p.crouching && (moveLeft || moveRight);

    const speed = p.crouching ? 120 : p.running ? 360 : 220;
    let dir = 0;
    if (moveLeft) dir -= 1;
    if (moveRight) dir += 1;
    if (dir !== 0) p.facing = dir;

    p.vx = dir * speed;
    p.x += p.vx * dt;
    p.x = Math.max(16, Math.min(gameState.width - p.width - 16, p.x));
    p.animTime += dt * (p.running ? 13 : dir !== 0 ? 7.5 : 2.2);

    // Locked blast door collision
    const door = gameState.door;
    if (isDoorUnlocked()) {
      door.openProgress = Math.min(1, door.openProgress + dt * 2.5);
    } else {
      door.openProgress = Math.max(0, door.openProgress - dt * 2.5);
    }
    if (door.openProgress < 0.75 && p.y > door.y - door.h + 6) {
      if (p.x + p.width > door.x && p.x < door.x + door.w) {
        p.x = door.x - p.width;
      }
    }

    if (gameState.door2) {
      const d2 = gameState.door2;
      if (gameState.terminalHacked) {
        d2.openProgress = Math.min(1, d2.openProgress + dt * 2.5);
      } else {
        d2.openProgress = Math.max(0, d2.openProgress - dt * 2.5);
      }
      if (d2.openProgress < 0.75 && p.y > d2.y - d2.h + 6) {
        if (p.x + p.width > d2.x && p.x < d2.x + d2.w) {
          p.x = d2.x - p.width;
        }
      }
    }

    // Move any moving platforms before landing checks
    for (const plat of gameState.platforms) {
      if (plat.moving) {
        const oldX = plat.x;
        plat.x += plat.moving.dir * plat.moving.speed * dt;
        if (plat.x >= plat.moving.maxX) {
          plat.x = plat.moving.maxX;
          plat.moving.dir = -1;
        } else if (plat.x <= plat.moving.minX) {
          plat.x = plat.moving.minX;
          plat.moving.dir = 1;
        }
        plat.dx = plat.x - oldX;
      }
    }

    const prevY = p.y;
    const prevVy = p.vy;
    const prevOnGround = p.onGround;
    p.vy += 1250 * dt;
    p.y += p.vy * dt;
    p.onGround = false;

    for (const plat of gameState.platforms) {
      const withinX = p.x + p.width > plat.x && p.x < plat.x + plat.w;
      if (withinX && p.vy >= 0 && prevY <= plat.y && p.y >= plat.y) {
        p.y = plat.y;
        p.vy = 0;
        p.onGround = true;
        if (plat.moving && plat.dx) {
          p.x = Math.max(16, Math.min(gameState.width - p.width - 16, p.x + plat.dx));
        }
      }
    }

    if (p.y >= gameState.floorY) {
      p.y = gameState.floorY;
      p.vy = 0;
      p.onGround = true;
    }

    // Smooth animation blending & squash-and-stretch
    const targetCrouch = p.crouching ? 1 : 0;
    p.crouchBlend += (targetCrouch - p.crouchBlend) * Math.min(1, dt * 14);
    const targetLean = p.running ? 0.24 : p.crouching ? 0.22 : dir !== 0 ? 0.06 : 0;
    p.leanBlend += (targetLean - p.leanBlend) * Math.min(1, dt * 11);
    p.squash += (1 - p.squash) * Math.min(1, dt * 12);

    // Landing impact VFX & SFX
    if (p.onGround && !prevOnGround && prevVy > 120) {
      const intensity = Math.min(1, prevVy / 580);
      p.squash = 1 - 0.16 * intensity;
      window.GhostAudio?.playLand(intensity);
      window.GhostVFX?.spawnDust(p.x + p.width / 2, p.y, Math.round(4 + intensity * 5), 55 * intensity);
    }

    // Footstep foley & dust puffs
    if (p.onGround && dir !== 0) {
      const stepHalf = Math.floor(p.animTime / Math.PI);
      if (stepHalf !== p.lastStepHalf) {
        p.lastStepHalf = stepHalf;
        const mode = p.running ? 'run' : p.crouching ? 'crouch' : 'walk';
        window.GhostAudio?.playFootstep(mode);
        if (p.running) {
          window.GhostVFX?.spawnDust(p.x + p.width / 2 - p.facing * 8, p.y, 3, 42);
        }
      }
    }

    // Thruster exhaust particles while jumping upward
    if (!p.onGround && p.vy < -20) {
      window.GhostVFX?.spawnThrusterExhaust(p.x + p.width / 2 - p.facing * 8, p.y - 24, p.ghostMode);
    }

    updateHazards(dt);
    window.GhostVFX?.update(dt, gameState);

    if (p.ghostMode) {
      p.ghostTimer = Math.max(0, p.ghostTimer - dt);
      const isWarning = p.ghostTimer <= GHOST_WARNING_SEC && p.ghostTimer > 0;

      if (Math.random() < 0.45) {
        window.GhostVFX?.spawnGhostWisps(p.x + p.width / 2, p.y, p.crouching ? p.crouchHeight : p.standHeight, isWarning);
      }

      if (isWarning && !p.ghostWarned) {
        p.ghostWarned = true;
        window.GhostAudio?.playWarningBeep();
      }

      gameGhostTimer.hidden = false;
      gameGhostTimer.classList.toggle('is-warning', isWarning);
      gameGhostTimer.textContent = isWarning
        ? `Warning: Cloak Ending ${p.ghostTimer.toFixed(1)}s`
        : `Invisible: ${p.ghostTimer.toFixed(1)}s`;

      if (p.ghostTimer <= 0) {
        p.ghostMode = false;
        p.ghostWarned = false;
        gameGhostTimer.hidden = true;
        gameGhostTimer.classList.remove('is-warning');
        window.GhostAudio?.playGhostToggle(false);
        window.GhostVFX?.spawnBurst(p.x + p.width / 2, p.y - 26, '#38bdf8', 12, 95);
      }
    } else if (!gameGhostTimer.hidden) {
      gameGhostTimer.hidden = true;
      gameGhostTimer.classList.remove('is-warning');
    }

    const states = [];
    if (p.ghostMode) states.push('Ghost Mode');
    if (!p.onGround) states.push('Jumping');
    else if (p.crouching) states.push('Crouching');
    else if (p.running) states.push('Running');
    else if (dir !== 0) states.push('Moving');
    else states.push('Ready');
    gameStateLabel.textContent = states.join(' · ');
  }

  function isDoorUnlocked() {
    return gameState.terminalHacked && (!gameState.terminal2 || gameState.terminal2Hacked);
  }

  function handleInteract() {
    if (!gameActive || !gameState) return;
    const p = gameState.player;
    if (p.ghostMode) {
      window.GhostAudio?.playBlocked();
      gamePrompt.textContent = 'Ghost Mode active — cannot use switches or collect items while invisible. Press G to become visible.';
      return;
    }

    const px = p.x + p.width / 2;
    const py = p.y;

    const item = gameState.item;
    const nearItem = Math.abs(px - item.x) < 46 && Math.abs(py - item.y) < 52;
    if (!gameState.itemCollected && nearItem) {
      gameState.itemCollected = true;
      window.GhostAudio?.playPickup();
      window.GhostVFX?.spawnBurst(item.x, item.y, item.isPowerCell ? '#22c55e' : '#38bdf8', 18, 130);
      if (item.isKeycard) {
        gameState.terminalHacked = true;
        gamePrompt.textContent = 'Keycard collected! Exit unlocked — head to the Extraction Airlock and press E.';
      } else if (item.isPowerCell) {
        gamePrompt.textContent = 'Power Cell collected! Bring it to the Power Relay Switch (E while visible) to restore ship power.';
      } else {
        gamePrompt.textContent = gameState.terminalHacked
          ? 'Data Core collected! Head to the Extraction Airlock and press E.'
          : 'Data Core collected! Now activate the Security Switch (E) on the upper platform.';
      }
      return;
    }

    const term = gameState.terminal;
    const nearTerm = term && Math.abs(px - (term.x + term.w / 2)) < 54 && Math.abs(py - term.y) < 48;
    if (term && !gameState.terminalHacked && nearTerm) {
      if (gameState.isAbandonedShip && !gameState.itemCollected) {
        window.GhostAudio?.playBlocked();
        gamePrompt.textContent = 'Power Cell required! Find and collect the Power Cell first (E while visible).';
        return;
      }
      gameState.terminalHacked = true;
      window.GhostAudio?.playSwitch();
      window.GhostVFX?.spawnBurst(term.x + term.w / 2, term.y - term.h / 2, '#22c55e', 16, 110);
      if (gameState.terminal2 && !gameState.terminal2Hacked) {
        gamePrompt.textContent = 'Switch 1/2 activated! Activate the second Switch (E) to unlock the door.';
      } else {
        gamePrompt.textContent = gameState.isAbandonedShip
          ? 'Ship power restored! Activate the Extraction Airlock (E while visible)!'
          : 'Door unlocked! Head to the Extraction Airlock on the right and press E.';
      }
      return;
    }

    const term2 = gameState.terminal2;
    const nearTerm2 = term2 && Math.abs(px - (term2.x + term2.w / 2)) < 54 && Math.abs(py - term2.y) < 48;
    if (term2 && !gameState.terminal2Hacked && nearTerm2) {
      gameState.terminal2Hacked = true;
      window.GhostAudio?.playSwitch();
      window.GhostVFX?.spawnBurst(term2.x + term2.w / 2, term2.y - term2.h / 2, '#22c55e', 16, 110);
      gamePrompt.textContent = gameState.terminalHacked
        ? gameState.isCommandStation
          ? 'Both switches activated! Reach the Extraction Pod and press E to escape the station!'
          : 'Both switches activated! Door unlocked — head to the Airlock and press E.'
        : 'Switch 2/2 activated! Activate Switch 1 (E) to unlock the door.';
      return;
    }

    const lock = gameState.airlock;
    const nearLock = Math.abs(px - (lock.x + lock.w / 2)) < 58 && Math.abs(py - lock.y) < 56;
    if (nearLock) {
      if (!isDoorUnlocked()) {
        window.GhostAudio?.playBlocked();
        gamePrompt.textContent = gameState.isAsteroidOutpost
          ? 'Exit locked. Collect the Keycard first (E while visible).'
          : gameState.terminal2
            ? 'Door locked. Activate both switches first (E while visible).'
            : 'Airlock sealed. Activate the Security Switch first (E).';
        return;
      }
      if (!gameState.extracted) {
        gameState.extracted = true;
        const finishedLevel = activeLevel;
        completedLevels.add(finishedLevel.id);
        saveProgress();
        renderProgressTracker();
        window.GhostAudio?.playComplete();
        window.GhostVFX?.spawnBurst(lock.x + lock.w / 2, lock.y - lock.h / 2, '#22c55e', 24, 160);
        gamePrompt.textContent = gameState.isCommandStation
          ? 'MISSION ACCOMPLISHED — Escaped the Command Station!'
          : `${finishedLevel.code} Completed!`;
        window.setTimeout(() => {
          if (gameActive) stopGameSession();
          showCompletionScreen(finishedLevel);
        }, 700);
      }
    }
  }

  function showCompletionScreen(finishedLevel) {
    const allDone = completedLevels.size === LEVELS.length;
    const nextLevel = LEVELS.find((lvl) => lvl.id > finishedLevel.id)
      || LEVELS.find((lvl) => !completedLevels.has(lvl.id));

    completeTitle.textContent = allDone ? 'Campaign Complete' : 'Mission Complete';
    completeBanner.textContent = allDone
      ? `All 7 levels cleared! You escaped ${finishedLevel.name} and completed Ghost Operative.`
      : `${finishedLevel.code} — ${finishedLevel.name} completed! (${completedLevels.size} / ${LEVELS.length})`;

    const rows = LEVELS.map((lvl) => {
      const done = completedLevels.has(lvl.id);
      const li = document.createElement('li');
      li.className = done ? 'complete-summary-item is-completed' : 'complete-summary-item';

      const label = document.createElement('span');
      label.textContent = `${lvl.code}: ${lvl.name}`;

      const mark = document.createElement('span');
      mark.className = done ? 'complete-tick' : '';
      mark.textContent = done ? '✓ Completed' : 'Pending';

      li.append(label, mark);
      return li;
    });
    completeLevelsSummary.replaceChildren(...rows);

    completeNextBtn.hidden = !nextLevel;
    completeNextBtn.onclick = () => {
      completeDialog.close();
      if (nextLevel) startGameSession(nextLevel.id);
    };

    completeReplayBtn.onclick = () => {
      completeDialog.close();
      startGameSession(finishedLevel.id);
    };

    completeRestartBtn.onclick = () => {
      completedLevels.clear();
      saveProgress();
      renderProgressTracker();
      completeDialog.close();
      startGameSession(1);
    };

    if (!completeDialog.open) {
      completeDialog.showModal();
    }
  }

  function triggerAlert(source) {
    if (gameState.alertTimer > 0) return;
    gameState.alertTimer = 1.25;
    const p = gameState.player;
    window.GhostVFX?.spawnBurst(p.x + p.width / 2, p.y - 26, '#ef4444', 18, 150);
    p.x = 42;
    p.y = gameState.floorY;
    p.vx = 0;
    p.vy = 0;
    window.GhostAudio?.playAlert();
    gamePrompt.textContent = `ALERT! Detected by ${source} — use Ghost Mode (G) or time your movement!`;
  }

  function updateHazards(dt) {
    gameState.elapsed += dt;
    if (gameState.alertTimer > 0) {
      gameState.alertTimer = Math.max(0, gameState.alertTimer - dt);
    }

    const p = gameState.player;
    const ph = p.crouching ? p.crouchHeight : p.standHeight;
    const px = p.x + p.width / 2;
    const py = p.y - ph / 2;
    const canDetect = !p.ghostMode && gameState.alertTimer <= 0;

    // CCTV Cameras
    for (const cam of gameState.cameras) {
      const angle = cam.baseAngle + Math.sin((gameState.elapsed + (cam.offset || 0)) * cam.speed) * cam.sweep;
      cam.currentAngle = angle;
      cam.alerted = false;
      if (canDetect) {
        const dx = px - cam.x;
        const dy = py - cam.y;
        const dist = Math.hypot(dx, dy);
        const targetAngle = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle)));
        if (dist < cam.range && diff < cam.fov) {
          cam.alerted = true;
          triggerAlert('CCTV Camera');
        }
      }
    }

    // Patrol Guards
    for (const guard of gameState.guards) {
      guard.x += guard.dir * guard.speed * dt;
      if (guard.x >= guard.maxX) {
        guard.x = guard.maxX;
        guard.dir = -1;
      } else if (guard.x <= guard.minX) {
        guard.x = guard.minX;
        guard.dir = 1;
      }
      guard.alerted = false;
      if (canDetect) {
        const dx = px - guard.x;
        const inFront = guard.dir > 0 ? dx > 0 && dx < guard.range : dx < 0 && -dx < guard.range;
        const sameLevel = Math.abs(p.y - guard.y) < 38;
        if (inFront && sameLevel) {
          guard.alerted = true;
          triggerAlert('Patrol Guard');
        }
      }
    }

    // Security Drones
    for (const drone of gameState.drones) {
      drone.x += drone.dir * drone.speed * dt;
      if (drone.x >= drone.maxX) {
        drone.x = drone.maxX;
        drone.dir = -1;
      } else if (drone.x <= drone.minX) {
        drone.x = drone.minX;
        drone.dir = 1;
      }
      drone.bobPhase += dt * 3.2;
      drone.y = drone.baseY + Math.sin(drone.bobPhase) * 8;
      drone.alerted = false;
      if (canDetect) {
        const inBeamX = Math.abs(px - drone.x) < 26;
        const belowDrone = py > drone.y && py < drone.y + 135;
        if (inBeamX && belowDrone) {
          drone.alerted = true;
          triggerAlert('Security Drone');
        }
      }
    }

    // Toxic Plant Hazards (Level 5)
    for (const plant of gameState.plantHazards) {
      if (canDetect) {
        const hitX = Math.abs(px - plant.x) < plant.r + 6;
        const hitY = p.y > plant.y - 34 && p.y - ph < plant.y;
        if (hitX && hitY) {
          triggerAlert('Toxic Alien Plant');
        }
      }
    }

    // Pulsing Lasers (off -> warning -> active)
    for (const laser of gameState.lasers) {
      const t = (gameState.elapsed + laser.offset) % laser.cycle;
      const offDur = laser.cycle >= 4.5 ? 2.0 : 1.2;
      const warnDur = laser.cycle >= 4.5 ? 1.2 : 0.85;
      if (t < offDur) {
        laser.state = 'off';
      } else if (t < offDur + warnDur) {
        laser.state = 'warning';
      } else {
        laser.state = 'on';
        if (Math.random() < 0.35) {
          window.GhostVFX?.spawnSpark(laser.x, laser.y2 - 2, '#fca5a5');
        }
      }
      if (canDetect && laser.state === 'on') {
        const hitX = p.x + p.width > laser.x - 4 && p.x < laser.x + 4;
        const hitY = p.y > laser.y1 && p.y - ph < laser.y2;
        if (hitX && hitY) {
          triggerAlert('Laser Barrier');
        }
      }
    }

    // Venting Floor Airlocks (Level 6)
    for (const ha of gameState.hazardAirlocks) {
      const t = (gameState.elapsed + ha.offset) % ha.cycle;
      if (t < 1.5) {
        ha.state = 'sealed';
      } else if (t < 2.4) {
        ha.state = 'warning';
      } else {
        ha.state = 'venting';
        if (Math.random() < 0.45) {
          window.GhostVFX?.spawnDust(ha.x + Math.random() * ha.w, ha.y - 4, 1, 70, 'rgba(186, 230, 253, 0.55)');
        }
      }
      if (canDetect && ha.state === 'venting') {
        const overAirlock = p.x + p.width > ha.x + 4 && p.x < ha.x + ha.w - 4;
        const nearFloor = p.y > ha.y - 78;
        if (overAirlock && nearFloor) {
          triggerAlert('Venting Airlock');
        }
      }
    }
  }

  function drawMoonBaseBackdrop(ctx, w, h, floorY) {
    ctx.save();

    // Facility bulkhead wall
    ctx.fillStyle = 'rgba(14, 22, 38, 0.72)';
    ctx.fillRect(0, 0, w, floorY);

    // Observation windows looking out at the lunar surface
    const winCount = 3;
    const marginX = 48;
    const gap = 24;
    const winW = (w - marginX * 2 - gap * (winCount - 1)) / winCount;
    const winY = 34;
    const winH = Math.max(96, floorY - 145);

    for (let i = 0; i < winCount; i++) {
      const wx = marginX + i * (winW + gap);

      // Space & lunar view inside window
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, winY, winW, winH, 8);
      ctx.clip();

      ctx.fillStyle = '#040814';
      ctx.fillRect(wx, winY, winW, winH);

      // Distant Earth in the middle window
      if (i === 1) {
        const ex = wx + winW * 0.72;
        const ey = winY + winH * 0.3;
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(ex, ey, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(ex - 4, ey - 3, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lunar surface horizon & craters
      const horizonY = winY + winH * 0.68;
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(wx, winY + winH);
      ctx.lineTo(wx, horizonY);
      ctx.quadraticCurveTo(wx + winW * 0.5, horizonY - 14, wx + winW, horizonY + 4);
      ctx.lineTo(wx + winW, winY + winH);
      ctx.closePath();
      ctx.fill();

      // Lunar craters
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(wx + winW * 0.28, horizonY + 12, 16, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(wx + winW * 0.68, horizonY + 18, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glass reflection
      ctx.fillStyle = 'rgba(186, 230, 253, 0.06)';
      ctx.beginPath();
      ctx.moveTo(wx, winY);
      ctx.lineTo(wx + winW * 0.45, winY);
      ctx.lineTo(wx + winW * 0.2, winY + winH);
      ctx.lineTo(wx, winY + winH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Window metallic frame
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(wx, winY, winW, winH, 8);
      ctx.stroke();
    }

    // Moon Base badge
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 214, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MOON BASE // LUNAR OBSERVATORY', 28, 21);

    ctx.restore();
  }

  function drawAsteroidBackdrop(ctx, w, h, floorY, elapsed) {
    ctx.save();

    // Deep cavern background
    ctx.fillStyle = 'rgba(20, 16, 18, 0.84)';
    ctx.fillRect(0, 0, w, floorY);

    // Jagged asteroid rock ceiling & side walls
    ctx.fillStyle = '#292226';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, 56);
    ctx.lineTo(w * 0.84, 34);
    ctx.lineTo(w * 0.68, 50);
    ctx.lineTo(w * 0.52, 26);
    ctx.lineTo(w * 0.34, 48);
    ctx.lineTo(w * 0.16, 30);
    ctx.lineTo(0, 52);
    ctx.closePath();
    ctx.fill();

    // Side rock buttresses
    ctx.fillStyle = '#332a2f';
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(26, 95);
    ctx.lineTo(14, 180);
    ctx.lineTo(28, floorY);
    ctx.lineTo(0, floorY);
    ctx.closePath();
    ctx.fill();

    // Steel mining support I-beams
    ctx.fillStyle = '#475569';
    for (const bx of [w * 0.22, w * 0.5, w * 0.78]) {
      ctx.fillRect(bx - 5, 34, 10, floorY - 34);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx - 7, floorY - 24, 14, 5);
      ctx.fillStyle = '#475569';
    }

    // Mining Machinery: rotating ore crusher gear on the left-center
    const gearX = w * 0.15;
    const gearY = floorY - 72;
    ctx.save();
    ctx.translate(gearX, gearY);
    ctx.rotate(elapsed * 0.8);
    ctx.fillStyle = '#52525b';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#71717a';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-4, -27, 8, 8);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mining Machinery: overhead drill rig on the right-center
    const drillX = w * 0.71;
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(drillX - 18, 42, 36, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(drillX - 14, 50, 28, 6);
    ctx.fillStyle = '#a1a1aa';
    ctx.beginPath();
    ctx.moveTo(drillX - 10, 68);
    ctx.lineTo(drillX + 10, 68);
    ctx.lineTo(drillX, 102);
    ctx.closePath();
    ctx.fill();

    // Asteroid Outpost badge
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 232, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ASTEROID OUTPOST // MINING SECTOR', 28, 21);

    ctx.restore();
  }

  function drawAbandonedShipBackdrop(ctx, w, h, floorY, elapsed, debris) {
    ctx.save();

    // Dim derelict hull interior
    ctx.fillStyle = 'rgba(6, 9, 18, 0.9)';
    ctx.fillRect(0, 0, w, floorY);

    // Hull ribs
    ctx.fillStyle = 'rgba(20, 28, 46, 0.85)';
    for (let rx = 70; rx < w; rx += 140) {
      ctx.fillRect(rx - 8, 0, 16, floorY);
    }

    // Overhead & vertical industrial pipes with bolted joints and valves
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 38, w, 10);
    ctx.fillRect(0, 56, w, 7);
    for (const px of [w * 0.18, w * 0.48, w * 0.76]) {
      ctx.fillRect(px - 5, 38, 10, floorY - 38);
      ctx.fillStyle = '#475569';
      ctx.fillRect(px - 9, 44, 18, 8);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px, 96, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
    }

    // Slow-pulsing danger lights along the ceiling
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 2.2));
    for (const lx of [w * 0.28, w * 0.58, w * 0.84]) {
      const grad = ctx.createRadialGradient(lx, 24, 2, lx, 64, 110);
      grad.addColorStop(0, `rgba(239, 68, 68, ${(0.28 * pulse).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, 64, 110, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(248, 113, 113, ${(0.55 + 0.45 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lx, 22, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting zero-G debris
    ctx.fillStyle = '#64748b';
    for (const d of debris) {
      const dx = ((d.x + elapsed * d.speed) % w + w) % w;
      const dy = d.y + Math.sin(elapsed * 1.4 + d.rot) * 10;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(d.rot + elapsed * 0.35);
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.restore();
    }

    // Abandoned Ship badge
    ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 232, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABANDONED SHIP // DERELICT HULL', 28, 21);

    ctx.restore();
  }

  function drawGreenhouseBackdrop(ctx, w, h, floorY, elapsed) {
    ctx.save();

    // Translucent glass dome tint
    ctx.fillStyle = 'rgba(6, 28, 28, 0.58)';
    ctx.fillRect(0, 0, w, floorY);

    // Glass dome structural ribs & panes
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.28)';
    ctx.lineWidth = 3;
    for (let gx = 90; gx < w; gx += 150) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.quadraticCurveTo(gx + 22, floorY * 0.45, gx, floorY);
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(w, 48);
    ctx.stroke();

    // Unusual bioluminescent alien plants along the habitat floor
    const plants = [
      { x: w * 0.14, h: 64, color: '#2dd4bf', bulb: '#a7f3d0' },
      { x: w * 0.38, h: 78, color: '#c084fc', bulb: '#f0abfc' },
      { x: w * 0.62, h: 56, color: '#34d399', bulb: '#6ee7b7' },
      { x: w * 0.82, h: 70, color: '#38bdf8', bulb: '#bae6fd' },
    ];
    for (const pl of plants) {
      const sway = Math.sin(elapsed * 1.4 + pl.x * 0.02) * 6;
      ctx.strokeStyle = pl.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pl.x, floorY);
      ctx.quadraticCurveTo(pl.x + sway, floorY - pl.h * 0.5, pl.x + sway * 1.3, floorY - pl.h);
      ctx.stroke();

      // Glowing spore bulb
      ctx.fillStyle = pl.bulb;
      ctx.beginPath();
      ctx.arc(pl.x + sway * 1.3, floorY - pl.h, 8, 0, Math.PI * 2);
      ctx.fill();

      // Side fronds
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pl.x + sway * 0.4, floorY - pl.h * 0.35);
      ctx.quadraticCurveTo(pl.x - 16, floorY - pl.h * 0.48, pl.x - 22, floorY - pl.h * 0.38);
      ctx.moveTo(pl.x + sway * 0.6, floorY - pl.h * 0.55);
      ctx.quadraticCurveTo(pl.x + 18, floorY - pl.h * 0.68, pl.x + 24, floorY - pl.h * 0.58);
      ctx.stroke();
    }

    // Humid drifting mist layers
    for (let m = 0; m < 3; m++) {
      const mx = ((elapsed * (18 + m * 7) + m * 260) % (w + 240)) - 120;
      const my = floorY - 22 - m * 36;
      const grad = ctx.createRadialGradient(mx, my, 10, mx, my, 150);
      grad.addColorStop(0, 'rgba(110, 231, 183, 0.16)');
      grad.addColorStop(1, 'rgba(110, 231, 183, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(mx, my, 150, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Alien Greenhouse badge
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 224, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ALIEN GREENHOUSE // BIO-DOME 05', 28, 21);

    ctx.restore();
  }

  function drawCargoBayBackdrop(ctx, w, h, floorY) {
    ctx.save();
    ctx.fillStyle = 'rgba(14, 18, 28, 0.85)';
    ctx.fillRect(0, 0, w, floorY);

    // Overhead gantry crane rail
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 26, w, 10);
    ctx.fillStyle = '#f59e0b';
    for (let x = 20; x < w; x += 64) {
      ctx.fillRect(x, 26, 24, 4);
    }

    // Cargo Bay badge
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 212, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CARGO BAY // FREIGHT DECK 06', 28, 21);
    ctx.restore();
  }

  function drawCommandStationBackdrop(ctx, w, h, floorY, elapsed) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 28, 0.88)';
    ctx.fillRect(0, 0, w, floorY);

    // Armored command pillars
    ctx.fillStyle = '#1e293b';
    for (const px of [w * 0.14, w * 0.46, w * 0.78]) {
      ctx.fillRect(px - 10, 0, 20, floorY);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(px - 2, 18, 4, 22);
      ctx.fillStyle = '#1e293b';
    }

    // Holographic tactical bridge displays
    for (const hx of [w * 0.28, w * 0.62]) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(hx - 48, 48, 96, 46, 6);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.beginPath();
      ctx.arc(hx, 71, 14 + Math.sin(elapsed * 2) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Command Station badge
    ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 10, 246, 22, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('COMMAND STATION // FINAL SECTOR 07', 28, 21);
    ctx.restore();
  }

  function drawGame() {
    const { width: w, height: h, floorY, platforms, terminal, door, airlock, player: p } = gameState;
    gameCtx.clearRect(0, 0, w, h);

    if (gameState.isMoonBase) {
      drawMoonBaseBackdrop(gameCtx, w, h, floorY);
    } else if (gameState.isAsteroidOutpost) {
      drawAsteroidBackdrop(gameCtx, w, h, floorY, gameState.elapsed);
    } else if (gameState.isAbandonedShip) {
      drawAbandonedShipBackdrop(gameCtx, w, h, floorY, gameState.elapsed, gameState.debris);
    } else if (gameState.isAlienGreenhouse) {
      drawGreenhouseBackdrop(gameCtx, w, h, floorY, gameState.elapsed);
    } else if (gameState.isCargoBay) {
      drawCargoBayBackdrop(gameCtx, w, h, floorY);
    } else if (gameState.isCommandStation) {
      drawCommandStationBackdrop(gameCtx, w, h, floorY, gameState.elapsed);
    }

    // Deck floor with procedural grating / rock texture
    const patterns = window.GhostVFX?.ensurePatterns(gameCtx);
    gameCtx.fillStyle = patterns
      ? gameState.isAsteroidOutpost
        ? patterns.rock
        : patterns.grate
      : gameState.isMoonBase
        ? 'rgba(30, 41, 59, 0.95)'
        : 'rgba(18, 34, 66, 0.92)';
    gameCtx.fillRect(0, floorY, w, h - floorY);
    if (patterns?.hazard && (gameState.isCargoBay || gameState.isCommandStation)) {
      gameCtx.fillStyle = patterns.hazard;
      gameCtx.fillRect(0, floorY, w, 6);
    }
    gameCtx.strokeStyle = gameState.isMoonBase ? 'rgba(186, 230, 253, 0.55)' : 'rgba(94, 194, 255, 0.55)';
    gameCtx.lineWidth = 2;
    gameCtx.beginPath();
    gameCtx.moveTo(0, floorY);
    gameCtx.lineTo(w, floorY);
    gameCtx.stroke();

    // Volumetric overhead lighting shafts
    const shaftColor = gameState.isAlienGreenhouse
      ? 'rgba(52, 211, 153, 0.08)'
      : gameState.isAbandonedShip
        ? gameState.terminalHacked
          ? 'rgba(56, 189, 248, 0.09)'
          : 'rgba(239, 68, 68, 0.07)'
        : gameState.isAsteroidOutpost
          ? 'rgba(251, 191, 36, 0.07)'
          : 'rgba(125, 211, 252, 0.065)';
    window.GhostVFX?.drawVolumetricLights(gameCtx, w, floorY, shaftColor, 3);

    // Training room safe-zone banner & control hints
    if (gameState.isTraining) {
      drawTrainingHints(gameCtx, gameState.hints);
    }

    // Platforms / Metal Walkways / Stacked Crates / Moving Lifts
    for (const plat of platforms) {
      if (plat.isCrate) {
        gameCtx.fillStyle = plat.tint || '#475569';
        gameCtx.fillRect(plat.x, plat.y, plat.w, plat.h);
        gameCtx.strokeStyle = '#94a3b8';
        gameCtx.lineWidth = 1.5;
        gameCtx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        gameCtx.beginPath();
        gameCtx.moveTo(plat.x + 4, plat.y + 4);
        gameCtx.lineTo(plat.x + plat.w - 4, plat.y + plat.h - 4);
        gameCtx.moveTo(plat.x + plat.w - 4, plat.y + 4);
        gameCtx.lineTo(plat.x + 4, plat.y + plat.h - 4);
        gameCtx.stroke();
        continue;
      }

      if (gameState.isMoonBase) {
        // Metal walkway handrails & struts
        gameCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        gameCtx.lineWidth = 1.5;
        gameCtx.beginPath();
        gameCtx.moveTo(plat.x + 6, plat.y - 16);
        gameCtx.lineTo(plat.x + plat.w - 6, plat.y - 16);
        for (let rx = plat.x + 6; rx <= plat.x + plat.w - 6; rx += 28) {
          gameCtx.moveTo(rx, plat.y);
          gameCtx.lineTo(rx, plat.y - 16);
        }
        gameCtx.stroke();
      }

      gameCtx.fillStyle = plat.moving ? '#0284c7' : gameState.isMoonBase ? 'rgba(51, 65, 85, 0.96)' : 'rgba(28, 52, 96, 0.95)';
      gameCtx.beginPath();
      gameCtx.roundRect(plat.x, plat.y, plat.w, plat.h, 3);
      gameCtx.fill();
      gameCtx.fillStyle = plat.moving ? '#bae6fd' : gameState.isMoonBase ? 'rgba(203, 213, 225, 0.5)' : 'rgba(125, 211, 252, 0.45)';
      gameCtx.fillRect(plat.x + 3, plat.y, plat.w - 6, 3);
      gameCtx.strokeStyle = gameState.isMoonBase ? 'rgba(148, 163, 184, 0.65)' : 'rgba(142, 214, 255, 0.55)';
      gameCtx.lineWidth = 1;
      gameCtx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    }

    // Venting Floor Airlocks (Level 6)
    for (const ha of gameState.hazardAirlocks) {
      gameCtx.save();
      const color = ha.state === 'venting' ? '#ef4444' : ha.state === 'warning' ? '#fbbf24' : '#475569';
      gameCtx.fillStyle = color;
      gameCtx.fillRect(ha.x, ha.y - 5, ha.w, 7);
      if (ha.state === 'warning') {
        gameCtx.fillStyle = 'rgba(251, 191, 36, 0.2)';
        gameCtx.fillRect(ha.x + 4, ha.y - 76, ha.w - 8, 71);
        gameCtx.fillStyle = '#fde68a';
        gameCtx.font = '700 9px sans-serif';
        gameCtx.textAlign = 'center';
        gameCtx.fillText('AIRLOCK!', ha.x + ha.w / 2, ha.y - 14);
      } else if (ha.state === 'venting') {
        gameCtx.fillStyle = 'rgba(239, 68, 68, 0.24)';
        gameCtx.fillRect(ha.x + 4, ha.y - 78, ha.w - 8, 73);
        gameCtx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
        gameCtx.lineWidth = 1.5;
        for (let sx = ha.x + 12; sx < ha.x + ha.w - 8; sx += 14) {
          gameCtx.beginPath();
          gameCtx.moveTo(sx, ha.y - 6);
          gameCtx.lineTo(sx, ha.y - 72);
          gameCtx.stroke();
        }
      }
      gameCtx.restore();
    }

    // Safe Spot marker (Level 2)
    if (gameState.safeSpot) {
      const s = gameState.safeSpot;
      gameCtx.save();
      gameCtx.fillStyle = 'rgba(34, 197, 94, 0.2)';
      gameCtx.fillRect(s.x, s.y - 6, s.w, 6);
      gameCtx.fillStyle = '#86efac';
      gameCtx.font = '700 10px sans-serif';
      gameCtx.textAlign = 'center';
      gameCtx.fillText('SAFE SPOT', s.x + s.w / 2, s.y - 12);
      gameCtx.restore();
    }

    // Toxic Plant Hazards (Level 5)
    for (const plant of gameState.plantHazards) {
      gameCtx.save();
      gameCtx.fillStyle = 'rgba(217, 70, 239, 0.22)';
      gameCtx.strokeStyle = '#e879f9';
      gameCtx.lineWidth = 1.5;
      gameCtx.beginPath();
      gameCtx.arc(plant.x, plant.y - 16, plant.r, 0, Math.PI * 2);
      gameCtx.fill();
      gameCtx.stroke();
      gameCtx.fillStyle = '#f0abfc';
      gameCtx.beginPath();
      gameCtx.arc(plant.x, plant.y - 16, 7, 0, Math.PI * 2);
      gameCtx.fill();
      gameCtx.restore();
    }

    // Lasers (emitter caps + warning dashed line or active red beam)
    for (const laser of gameState.lasers) {
      drawLaser(gameCtx, laser);
    }

    // CCTV Cameras
    for (const cam of gameState.cameras) {
      drawCamera(gameCtx, cam);
    }

    // Patrol Guards
    for (const guard of gameState.guards) {
      drawGuard(gameCtx, guard);
    }

    // Security Drones
    for (const drone of gameState.drones) {
      drawDrone(gameCtx, drone);
    }

    // Collectible Item (Data Core, Keycard, or Power Cell)
    if (!gameState.itemCollected) {
      const { x: ix, y: iy, r: ir, isKeycard, isPowerCell } = gameState.item;
      gameCtx.save();
      if (isKeycard) {
        gameCtx.fillStyle = '#38bdf8';
        gameCtx.shadowColor = '#0ea5e9';
        gameCtx.shadowBlur = 10;
        gameCtx.beginPath();
        gameCtx.roundRect(ix - 13, iy - 9, 26, 18, 3);
        gameCtx.fill();
        gameCtx.fillStyle = '#071022';
        gameCtx.fillRect(ix - 10, iy - 4, 20, 4);
        gameCtx.fillStyle = '#fde68a';
        gameCtx.fillRect(ix - 10, iy + 2, 7, 4);
        gameCtx.shadowBlur = 0;
        gameCtx.fillStyle = '#bae6fd';
        gameCtx.font = '700 9px sans-serif';
        gameCtx.textAlign = 'center';
        gameCtx.fillText('KEYCARD', ix, iy - 13);
      } else if (isPowerCell) {
        gameCtx.fillStyle = '#22c55e';
        gameCtx.shadowColor = '#10b981';
        gameCtx.shadowBlur = 12;
        gameCtx.beginPath();
        gameCtx.roundRect(ix - 9, iy - 12, 18, 24, 4);
        gameCtx.fill();
        gameCtx.fillStyle = '#bbf7d0';
        gameCtx.fillRect(ix - 4, iy - 15, 8, 4);
        gameCtx.fillStyle = '#052e16';
        gameCtx.fillRect(ix - 5, iy - 5, 10, 10);
        gameCtx.shadowBlur = 0;
        gameCtx.fillStyle = '#86efac';
        gameCtx.font = '700 9px sans-serif';
        gameCtx.textAlign = 'center';
        gameCtx.fillText('POWER CELL', ix, iy - 18);
      } else {
        gameCtx.fillStyle = '#fbbf24';
        gameCtx.shadowColor = '#f59e0b';
        gameCtx.shadowBlur = 10;
        gameCtx.beginPath();
        gameCtx.moveTo(ix, iy - ir);
        gameCtx.lineTo(ix + ir, iy);
        gameCtx.lineTo(ix, iy + ir);
        gameCtx.lineTo(ix - ir, iy);
        gameCtx.closePath();
        gameCtx.fill();
      }
      gameCtx.restore();
    }

    // Security Switch / Terminal(s)
    const drawSwitch = (sw, active) => {
      gameCtx.fillStyle = active ? '#22c55e' : '#38bdf8';
      gameCtx.beginPath();
      gameCtx.roundRect(sw.x, sw.y - sw.h, sw.w, sw.h, 3);
      gameCtx.fill();
      gameCtx.fillStyle = '#071022';
      gameCtx.fillRect(sw.x + 4, sw.y - sw.h + 5, sw.w - 8, 12);
      gameCtx.fillStyle = active ? '#86efac' : '#bae6fd';
      gameCtx.fillRect(sw.x + 6, sw.y - sw.h + 22, sw.w - 12, 4);
    };

    if (terminal) drawSwitch(terminal, gameState.terminalHacked);
    if (gameState.terminal2) drawSwitch(gameState.terminal2, gameState.terminal2Hacked);

    // Blast Door(s)
    if (gameState.door2) {
      drawDoor(gameCtx, gameState.door2, gameState.terminalHacked);
    }
    const unlocked = isDoorUnlocked();
    drawDoor(gameCtx, door, unlocked);

    // Extraction Airlock
    drawAirlock(gameCtx, airlock, unlocked);

    // Detailed side-view human astronaut
    drawAstronaut(gameCtx, p);

    // Dynamic particles, electrical lightning arcs & cinematic vignette
    window.GhostVFX?.drawParticles(gameCtx);
    window.GhostVFX?.drawLightning(gameCtx, w, h);
    window.GhostVFX?.drawVignette(gameCtx, w, h);

    // Red alert vignette flash
    if (gameState.alertTimer > 0) {
      gameCtx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.28, gameState.alertTimer * 0.22)})`;
      gameCtx.fillRect(0, 0, w, h);
    }
  }

  function drawTrainingHints(ctx, hints) {
    ctx.save();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, 14, 224, 24, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#86efac';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRAINING DECK // 1 SLOW CAMERA', 28, 26);

    for (const hint of hints) {
      const boxW = 148;
      const boxH = 42;
      const bx = Math.max(12, Math.min(gameState.width - boxW - 12, hint.x - boxW / 2));
      const by = hint.y;
      ctx.fillStyle = 'rgba(9, 16, 33, 0.78)';
      ctx.strokeStyle = 'rgba(94, 194, 255, 0.35)';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#5ec2ff';
      ctx.font = '700 10px sans-serif';
      ctx.fillText(hint.title, bx + boxW / 2, by + 14);
      ctx.fillStyle = '#eef6ff';
      ctx.font = '600 11px sans-serif';
      ctx.fillText(hint.keys, bx + boxW / 2, by + 29);
    }
    ctx.restore();
  }

  function drawAlertBadge(ctx, x, y, text = '!') {
    ctx.save();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawCamera(ctx, cam) {
    const angle = cam.currentAngle ?? cam.baseAngle;
    ctx.save();

    // Vision cone
    ctx.fillStyle = cam.alerted ? 'rgba(239, 68, 68, 0.28)' : 'rgba(245, 158, 11, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cam.x, cam.y);
    ctx.arc(cam.x, cam.y, cam.range, angle - cam.fov, angle + cam.fov);
    ctx.closePath();
    ctx.fill();

    // Ceiling mount & rotating camera body
    ctx.fillStyle = '#475569';
    ctx.fillRect(cam.x - 6, 0, 12, cam.y - 4);
    ctx.translate(cam.x, cam.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(-8, -6, 20, 12, 3);
    ctx.fill();
    ctx.fillStyle = cam.alerted ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(10, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (cam.alerted) {
      drawAlertBadge(ctx, cam.x, cam.y + 22);
    }
  }

  function drawGuard(ctx, guard) {
    ctx.save();
    ctx.translate(guard.x, guard.y);
    ctx.scale(guard.dir, 1);

    // Forward sightline cone
    ctx.fillStyle = guard.alerted ? 'rgba(239, 68, 68, 0.26)' : 'rgba(248, 113, 113, 0.13)';
    ctx.beginPath();
    ctx.moveTo(6, -38);
    ctx.lineTo(guard.range, -54);
    ctx.lineTo(guard.range, -14);
    ctx.closePath();
    ctx.fill();

    // Armored guard silhouette
    ctx.fillStyle = '#334155';
    ctx.fillRect(-7, -20, 6, 20);
    ctx.fillRect(1, -20, 6, 20);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-9, -42, 18, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, -49, 7.5, 0, Math.PI * 2);
    ctx.fill();
    // Red visor
    ctx.fillStyle = guard.alerted ? '#ff4d4d' : '#ef4444';
    ctx.fillRect(2, -51, 6, 4);
    ctx.restore();

    if (guard.alerted) {
      drawAlertBadge(ctx, guard.x, guard.y - 66);
    }
  }

  function drawDrone(ctx, drone) {
    ctx.save();
    // Downward scanner beam
    ctx.fillStyle = drone.alerted ? 'rgba(239, 68, 68, 0.26)' : 'rgba(245, 158, 11, 0.14)';
    ctx.beginPath();
    ctx.moveTo(drone.x - 6, drone.y + 8);
    ctx.lineTo(drone.x + 6, drone.y + 8);
    ctx.lineTo(drone.x + 28, drone.y + 135);
    ctx.lineTo(drone.x - 28, drone.y + 135);
    ctx.closePath();
    ctx.fill();

    // Drone hull & thruster pods
    ctx.fillStyle = '#334155';
    ctx.fillRect(drone.x - 18, drone.y - 4, 36, 8);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(drone.x, drone.y, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = drone.alerted ? '#ff4d4d' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(drone.x, drone.y + 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (drone.alerted) {
      drawAlertBadge(ctx, drone.x, drone.y - 20);
    }
  }

  function drawLaser(ctx, laser) {
    ctx.save();
    // Emitter nodes
    const emitterColor = laser.state === 'on' ? '#ef4444' : laser.state === 'warning' ? '#fbbf24' : '#475569';
    ctx.fillStyle = '#334155';
    ctx.fillRect(laser.x - 8, laser.y1 - 8, 16, 8);
    ctx.fillRect(laser.x - 8, laser.y2 - 4, 16, 4);
    ctx.fillStyle = emitterColor;
    ctx.beginPath();
    ctx.arc(laser.x, laser.y1, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (laser.state === 'warning') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(laser.x, laser.y1);
      ctx.lineTo(laser.x, laser.y2);
      ctx.stroke();
    } else if (laser.state === 'on') {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(laser.x, laser.y1);
      ctx.lineTo(laser.x, laser.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDoor(ctx, door, unlocked) {
    ctx.save();
    const slideOffset = door.openProgress * (door.h - 10);
    const currentH = door.h - slideOffset;
    ctx.fillStyle = unlocked ? '#1e3a2f' : '#334155';
    ctx.fillRect(door.x, door.y - door.h, door.w, currentH);
    ctx.strokeStyle = unlocked ? '#22c55e' : '#ef4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(door.x, door.y - door.h, door.w, currentH);

    // Lock status light
    ctx.fillStyle = unlocked ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.arc(door.x + door.w / 2, door.y - door.h - 8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAirlock(ctx, airlock, unlocked) {
    ctx.save();
    if (gameState.isCommandStation) {
      // Extraction Pod capsule
      const cx = airlock.x + airlock.w / 2;
      const topY = airlock.y - airlock.h;
      ctx.fillStyle = unlocked ? 'rgba(34, 197, 94, 0.24)' : 'rgba(15, 25, 48, 0.85)';
      ctx.strokeStyle = unlocked ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(airlock.x + 4, topY + 12, airlock.w - 8, airlock.h - 12, [18, 18, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Side thruster fins
      ctx.fillStyle = '#475569';
      ctx.fillRect(airlock.x, airlock.y - 18, 6, 18);
      ctx.fillRect(airlock.x + airlock.w - 6, airlock.y - 18, 6, 18);

      // Pod canopy window
      ctx.fillStyle = unlocked ? '#86efac' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, topY + 34, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = unlocked ? '#22c55e' : '#f59e0b';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'POD GO' : 'POD', cx, topY + 7);
      ctx.restore();
      return;
    }

    ctx.strokeStyle = unlocked ? '#22c55e' : '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = unlocked ? 'rgba(34, 197, 94, 0.2)' : 'rgba(15, 25, 48, 0.78)';
    ctx.fillRect(airlock.x, airlock.y - airlock.h, airlock.w, airlock.h);
    ctx.strokeRect(airlock.x, airlock.y - airlock.h, airlock.w, airlock.h);

    // Inner airlock seam
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(airlock.x + airlock.w / 2, airlock.y - airlock.h + 14);
    ctx.lineTo(airlock.x + airlock.w / 2, airlock.y);
    ctx.stroke();

    // Status beacon
    ctx.fillStyle = unlocked ? '#22c55e' : '#f59e0b';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unlocked ? 'EXIT' : 'LOCK', airlock.x + airlock.w / 2, airlock.y - airlock.h + 11);
    ctx.restore();
  }

  function drawLimb(ctx, x1, y1, len1, angle1, len2, angle2, width, color, bootColor) {
    const x2 = x1 + Math.sin(angle1) * len1;
    const y2 = y1 + Math.cos(angle1) * len1;
    const x3 = x2 + Math.sin(angle2) * len2;
    const y3 = y2 + Math.cos(angle2) * len2;

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();

    if (bootColor) {
      ctx.fillStyle = bootColor;
      ctx.beginPath();
      ctx.roundRect(x3 - 3, y3 - 2, 9, 5, 2);
      ctx.fill();
    }
  }

  function drawAstronaut(ctx, p) {
    const isMoving = Math.abs(p.vx) > 5;
    const isWarning = p.ghostMode && p.ghostTimer <= GHOST_WARNING_SEC;
    const phase = p.animTime;

    const palette = p.ghostMode
      ? isWarning
        ? {
            suit: '#fde68a',
            suitShade: '#f59e0b',
            pack: '#d97706',
            visor: '#fef08a',
            accent: '#fbbf24',
            boot: '#b45309',
          }
        : {
            suit: '#7dd3fc',
            suitShade: '#38bdf8',
            pack: '#0284c7',
            visor: '#bae6fd',
            accent: '#22d3ee',
            boot: '#0369a1',
          }
      : {
          suit: '#f8fafc',
          suitShade: '#cbd5e1',
          pack: '#94a3b8',
          visor: '#38bdf8',
          accent: '#0ea5e9',
          boot: '#475569',
        };

    ctx.save();
    // Dynamic soft contact shadow on the deck below the astronaut
    const heightAboveFloor = Math.max(0, (gameState?.floorY ?? p.y) - p.y);
    const shadowScale = Math.max(0.35, 1 - heightAboveFloor / 220);
    ctx.fillStyle = `rgba(2, 6, 16, ${(0.42 * shadowScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x + p.width / 2, p.y + 1, 16 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.x + p.width / 2, p.y);
    const squashY = p.squash ?? 1;
    const stretchX = 1 / squashY;
    ctx.scale(p.facing * stretchX, squashY);

    if (p.ghostMode) {
      const shimmer = 0.36 + 0.08 * Math.sin((gameState?.elapsed || 0) * 10);
      ctx.globalAlpha = isWarning ? 0.6 : shimmer;
      ctx.shadowColor = isWarning ? '#fbbf24' : '#38bdf8';
      ctx.shadowBlur = 18;
    }

    // Smooth blended pose parameters
    const cb = p.crouchBlend ?? (p.crouching ? 1 : 0);
    let hipY = -21 + cb * 9;
    let torsoLean = p.leanBlend ?? 0;
    let bob = 0;
    let legSwing = 0;
    let kneeBend = 0.15 + cb * 1.15;
    let armSwing = 0;

    if (!p.onGround) {
      // Jumping pose
      hipY = -23;
      torsoLean = 0.12;
      legSwing = 0.55;
      kneeBend = 0.85;
      armSwing = -0.65;
    } else if (cb > 0.5) {
      // Crouching pose
      legSwing = isMoving ? Math.sin(phase) * 0.28 : 0.42;
      armSwing = isMoving ? Math.sin(phase) * 0.2 : 0.35;
    } else if (p.running) {
      // Running pose
      bob = Math.abs(Math.sin(phase)) * -3.5;
      legSwing = Math.sin(phase) * 0.85;
      kneeBend = 0.55;
      armSwing = Math.sin(phase) * 0.85;
    } else if (isMoving) {
      // Walking pose
      bob = Math.abs(Math.sin(phase)) * -1.8;
      legSwing = Math.sin(phase) * 0.48;
      kneeBend = 0.25;
      armSwing = Math.sin(phase) * 0.45;
    } else {
      // Idle breathing
      bob = Math.sin(phase) * 0.9;
      armSwing = 0.08;
    }

    const hipX = 0;
    const baseHipY = hipY + bob;

    // Far leg & arm (shaded)
    const farLegA = -legSwing;
    const farLegK = farLegA - (farLegA < 0 ? kneeBend : kneeBend * 0.4);
    drawLimb(ctx, hipX - 1, baseHipY, 11, farLegA, 10, farLegK, 5.5, palette.suitShade, palette.boot);

    ctx.save();
    ctx.translate(hipX, baseHipY);
    ctx.rotate(torsoLean);

    // Far arm
    drawLimb(ctx, 2, -18, 9, armSwing, 8, armSwing + 0.45, 4.5, palette.suitShade, null);

    // Life-support backpack
    ctx.fillStyle = palette.pack;
    ctx.beginPath();
    ctx.roundRect(-12, -21, 8, 17, 3);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-10, -18, 3, 3);

    // Thruster flame while jumping up
    if (!p.onGround && p.vy < 0) {
      ctx.fillStyle = p.ghostMode ? '#7dd3fc' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-6, -4);
      ctx.lineTo(-8, 6 + Math.random() * 4);
      ctx.closePath();
      ctx.fill();
    }

    // Spacesuit torso
    ctx.fillStyle = palette.suit;
    ctx.beginPath();
    ctx.roundRect(-5, -22, 13, 22, 4);
    ctx.fill();

    // Chest control pack & belt
    ctx.fillStyle = palette.suitShade;
    ctx.fillRect(2, -18, 5, 7);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(4, -16, 2, 2);
    ctx.fillStyle = palette.boot;
    ctx.fillRect(-5, -4, 13, 3);

    // Helmet & reflective visor
    ctx.fillStyle = palette.suit;
    ctx.beginPath();
    ctx.arc(2, -29, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Helmet antenna
    ctx.strokeStyle = palette.suitShade;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3, -36);
    ctx.lineTo(-4, -41);
    ctx.stroke();

    // Curved visor
    ctx.fillStyle = palette.visor;
    ctx.beginPath();
    ctx.ellipse(5.5, -29, 4.5, 4, 0, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    // Near arm
    drawLimb(ctx, 1, -18, 9, -armSwing, 8, -armSwing + 0.5, 4.8, palette.suit, null);
    ctx.restore();

    // Near leg
    const nearLegA = legSwing;
    const nearLegK = nearLegA - (nearLegA < 0 ? kneeBend : kneeBend * 0.4);
    drawLimb(ctx, hipX + 1, baseHipY, 11, nearLegA, 10, nearLegK, 5.8, palette.suit, palette.boot);

    ctx.restore();
  }

  window.addEventListener('keydown', (e) => {
    if (!gameActive) return;
    if (['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keysDown.add(e.code);

    if (e.code === 'Space' && gameState?.player.onGround) {
      const p = gameState.player;
      p.vy = -540;
      p.onGround = false;
      p.squash = 1.16;
      window.GhostAudio?.playJump();
      window.GhostVFX?.spawnDust(p.x + p.width / 2, p.y, 6, 65);
    } else if (e.code === 'KeyG' && !e.repeat && gameState) {
      const p = gameState.player;
      p.ghostMode = !p.ghostMode;
      if (p.ghostMode) {
        p.ghostTimer = GHOST_DURATION_SEC;
        p.ghostWarned = false;
        window.GhostAudio?.playGhostToggle(true);
        window.GhostVFX?.spawnBurst(p.x + p.width / 2, p.y - 26, '#38bdf8', 16, 110);
      } else {
        p.ghostTimer = 0;
        p.ghostWarned = false;
        window.GhostAudio?.playGhostToggle(false);
        window.GhostVFX?.spawnBurst(p.x + p.width / 2, p.y - 26, '#bae6fd', 12, 85);
      }
    } else if (e.code === 'KeyE' && !e.repeat) {
      handleInteract();
    } else if (e.code === 'Escape') {
      stopGameSession();
    }
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
  });

  window.addEventListener('resize', resizeGameCanvas);
  exitGameBtn.addEventListener('click', stopGameSession);

  function createReadoutLine(label, value) {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    const strong = document.createElement('strong');
    strong.textContent = label;
    const span = document.createElement('span');
    span.textContent = value;
    row.append(strong, span);
    return row;
  }

  function createStars() {
    const area = width * height;
    const count = Math.min(360, Math.max(140, Math.floor(area / 4500)));
    stars = Array.from({ length: count }, () => {
      const layer = Math.random();
      const isWarm = Math.random() > 0.85;
      const isCool = !isWarm && Math.random() > 0.55;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.4 + layer * 1.45,
        baseAlpha: 0.25 + layer * 0.72,
        twinkleSpeed: 0.0006 + Math.random() * 0.0014,
        twinklePhase: Math.random() * Math.PI * 2,
        driftX: (0.015 + layer * 0.045) * (Math.random() > 0.5 ? 1 : -0.35),
        driftY: -(0.01 + layer * 0.03),
        tint: isWarm ? '255, 232, 206' : isCool ? '186, 224, 255' : '240, 246, 255',
      };
    });
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    createStars();
    if (motionQuery.matches) {
      drawFrame(0, false);
    }
  }

  function drawFrame(time, animate) {
    ctx.clearRect(0, 0, width, height);

    for (const star of stars) {
      if (animate) {
        star.x += star.driftX;
        star.y += star.driftY;

        if (star.x < -2) star.x = width + 2;
        if (star.x > width + 2) star.x = -2;
        if (star.y < -2) star.y = height + 2;
        if (star.y > height + 2) star.y = -2;
      }

      const twinkle = animate
        ? 0.78 + 0.22 * Math.sin(time * star.twinkleSpeed + star.twinklePhase)
        : 1;
      const alpha = star.baseAlpha * twinkle;

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${star.tint}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  function renderLoop(time) {
    drawFrame(time, true);
    rafId = window.requestAnimationFrame(renderLoop);
  }

  function startStarfield() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (motionQuery.matches) {
      drawFrame(0, false);
      return;
    }
    rafId = window.requestAnimationFrame(renderLoop);
  }

  async function runTitleSequence() {
    const token = ++sequenceToken;
    window.clearTimeout(fadeTimerId);

    dashboard.hidden = true;
    showElement(titleCard);

    fadeTimerId = window.setTimeout(async () => {
      if (token !== sequenceToken) return;
      await hideElement(titleCard);
      if (token !== sequenceToken) return;
      showElement(dashboard);
    }, HOLD_DURATION_MS);
  }

  replayBtn.addEventListener('click', () => {
    playUiTone(500, 0.08);
    runTitleSequence();
  });

  window.addEventListener('resize', resizeCanvas);
  motionQuery.addEventListener('change', startStarfield);

  syncUiFromConfig();
  renderProgressTracker();
  bindSettingsControls();
  setupDialogs();
  resizeCanvas();
  startStarfield();
  runTitleSequence();
})();
