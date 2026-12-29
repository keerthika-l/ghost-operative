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

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const HOLD_DURATION_MS = 2600;
  const STORAGE_KEY = 'ghost-operative-config-v1';
  const PROGRESS_STORAGE_KEY = 'ghost-operative-progress-v1';

  const LEVELS = [
    { id: 1, code: 'LVL 01', name: 'Orbital Breach' },
    { id: 2, code: 'LVL 02', name: 'Cryo Relay' },
    { id: 3, code: 'LVL 03', name: 'Nebula Drift' },
    { id: 4, code: 'LVL 04', name: 'Silent Reactor' },
    { id: 5, code: 'LVL 05', name: 'Aegis Spire' },
    { id: 6, code: 'LVL 06', name: 'Void Dreadnought' },
    { id: 7, code: 'LVL 07', name: 'Omega Extraction' },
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
      status.textContent = isDone ? 'Completed' : 'Locked / Pending';

      btn.append(top, name, status);
      btn.addEventListener('click', () => {
        if (completedLevels.has(level.id)) {
          completedLevels.delete(level.id);
          playUiTone(420, 0.07);
        } else {
          completedLevels.add(level.id);
          playUiTone(760, 0.1);
        }
        saveProgress();
        renderProgressTracker();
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

  function ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function syncAmbientMusic() {
    const shouldPlay = config.soundEnabled && config.musicEnabled && config.masterVolume > 0 && config.musicVolume > 0;
    if (!shouldPlay) {
      if (musicNodes && audioCtx) {
        const now = audioCtx.currentTime;
        musicNodes.gain.gain.setTargetAtTime(0.0001, now, 0.15);
        const nodesToStop = musicNodes;
        musicNodes = null;
        window.setTimeout(() => {
          nodesToStop.osc1.stop();
          nodesToStop.osc2.stop();
        }, 450);
      }
      return;
    }

    const ctxAudio = ensureAudioContext();
    if (!ctxAudio) return;

    const targetGain = (config.masterVolume / 100) * (config.musicVolume / 100) * 0.045;
    if (!musicNodes) {
      const osc1 = ctxAudio.createOscillator();
      const osc2 = ctxAudio.createOscillator();
      const filter = ctxAudio.createBiquadFilter();
      const gain = ctxAudio.createGain();

      osc1.type = 'sine';
      osc1.frequency.value = 110;
      osc2.type = 'triangle';
      osc2.frequency.value = 164.81;

      filter.type = 'lowpass';
      filter.frequency.value = 420;

      gain.gain.setValueAtTime(0.0001, ctxAudio.currentTime);
      gain.gain.setTargetAtTime(targetGain, ctxAudio.currentTime, 0.4);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctxAudio.destination);

      osc1.start();
      osc2.start();
      musicNodes = { osc1, osc2, gain };
    } else {
      musicNodes.gain.gain.setTargetAtTime(targetGain, ctxAudio.currentTime, 0.12);
    }
  }

  function playUiTone(freq = 540, duration = 0.08) {
    if (!config.soundEnabled || !config.sfxEnabled || config.masterVolume === 0 || config.sfxVolume === 0) return;
    const ctxAudio = ensureAudioContext();
    if (!ctxAudio) return;

    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    const level = (config.masterVolume / 100) * (config.sfxVolume / 100) * 0.14;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + duration);

    gain.gain.setValueAtTime(Math.max(0.001, level), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + duration);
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

  function initGameState() {
    const nextIncomplete = LEVELS.find((lvl) => !completedLevels.has(lvl.id)) || LEVELS[0];
    activeLevel = nextIncomplete;
    gameLevelLabel.textContent = `${activeLevel.code} // ${activeLevel.name.toUpperCase()}`;
    gameGhostTimer.hidden = true;
    gameGhostTimer.classList.remove('is-warning');

    return {
      width: 900,
      height: 360,
      floorY: 304,
      terminalHacked: false,
      itemCollected: false,
      extracted: false,
      player: {
        x: 78,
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
      },
      platforms: [
        { x: 240, y: 236, w: 140, h: 12 },
        { x: 460, y: 186, w: 150, h: 12 },
        { x: 670, y: 236, w: 130, h: 12 },
      ],
      terminal: { x: 520, y: 186, w: 28, h: 38 },
      item: { x: 300, y: 236, r: 10 },
      airlock: { x: 820, y: 304, w: 42, h: 68 },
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
    gameState.platforms = [
      { x: cssW * 0.25, y: gameState.floorY - 68, w: cssW * 0.16, h: 12 },
      { x: cssW * 0.49, y: gameState.floorY - 122, w: cssW * 0.17, h: 12 },
      { x: cssW * 0.72, y: gameState.floorY - 68, w: cssW * 0.14, h: 12 },
    ];
    gameState.terminal = { x: cssW * 0.56, y: gameState.floorY - 122, w: 26, h: 36 };
    gameState.item = { x: cssW * 0.33, y: gameState.floorY - 86, r: 10 };
    gameState.airlock = { x: cssW - 76, y: gameState.floorY, w: 42, h: 68 };
    if (gameState.player.y > gameState.floorY) {
      gameState.player.y = gameState.floorY;
    }
  }

  function startGameSession() {
    dashboard.hidden = true;
    gameView.hidden = false;
    gameActive = true;
    keysDown.clear();
    gameState = initGameState();
    resizeGameCanvas();
    gamePrompt.textContent = 'Move with A/D or Arrows, R to Run, Space to Jump, S to Crouch. Hack the Terminal (E).';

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

    const prevY = p.y;
    p.vy += 1250 * dt;
    p.y += p.vy * dt;
    p.onGround = false;

    for (const plat of gameState.platforms) {
      const withinX = p.x + p.width > plat.x && p.x < plat.x + plat.w;
      if (withinX && p.vy >= 0 && prevY <= plat.y && p.y >= plat.y) {
        p.y = plat.y;
        p.vy = 0;
        p.onGround = true;
      }
    }

    if (p.y >= gameState.floorY) {
      p.y = gameState.floorY;
      p.vy = 0;
      p.onGround = true;
    }

    if (p.ghostMode) {
      p.ghostTimer = Math.max(0, p.ghostTimer - dt);
      const isWarning = p.ghostTimer <= GHOST_WARNING_SEC && p.ghostTimer > 0;

      if (isWarning && !p.ghostWarned) {
        p.ghostWarned = true;
        playUiTone(880, 0.1);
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
        playUiTone(360, 0.12);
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

  function handleInteract() {
    if (!gameActive || !gameState) return;
    const p = gameState.player;
    if (p.ghostMode) {
      playUiTone(220, 0.1);
      gamePrompt.textContent = 'Ghost Mode active — cannot use switches or collect items while invisible. Press G to become visible.';
      return;
    }

    const px = p.x + p.width / 2;
    const py = p.y;

    const item = gameState.item;
    const nearItem = Math.abs(px - item.x) < 46 && Math.abs(py - item.y) < 52;
    if (!gameState.itemCollected && nearItem) {
      gameState.itemCollected = true;
      playUiTone(880, 0.1);
      gamePrompt.textContent = gameState.terminalHacked
        ? 'Data Core collected! Head to the Extraction Airlock and press E.'
        : 'Data Core collected! Now activate the Security Switch (E) on the upper platform.';
      return;
    }

    const term = gameState.terminal;
    const nearTerm = Math.abs(px - (term.x + term.w / 2)) < 54 && Math.abs(py - term.y) < 48;
    if (!gameState.terminalHacked && nearTerm) {
      gameState.terminalHacked = true;
      playUiTone(820, 0.12);
      gamePrompt.textContent = 'Switch activated! Head to the Extraction Airlock on the right and press E.';
      return;
    }

    const lock = gameState.airlock;
    const nearLock = Math.abs(px - (lock.x + lock.w / 2)) < 58 && Math.abs(py - lock.y) < 56;
    if (nearLock) {
      if (!gameState.terminalHacked) {
        playUiTone(320, 0.1);
        gamePrompt.textContent = 'Airlock sealed. Activate the Security Switch first (E).';
        return;
      }
      if (!gameState.extracted) {
        gameState.extracted = true;
        completedLevels.add(activeLevel.id);
        saveProgress();
        renderProgressTracker();
        playUiTone(920, 0.16);
        gamePrompt.textContent = `${activeLevel.code} Completed! Returning to Dashboard...`;
        window.setTimeout(() => {
          if (gameActive) stopGameSession();
        }, 900);
      }
    }
  }

  function drawGame() {
    const { width: w, height: h, floorY, platforms, terminal, airlock, player: p } = gameState;
    gameCtx.clearRect(0, 0, w, h);

    // Deck floor
    gameCtx.fillStyle = 'rgba(18, 34, 66, 0.9)';
    gameCtx.fillRect(0, floorY, w, h - floorY);
    gameCtx.strokeStyle = 'rgba(94, 194, 255, 0.45)';
    gameCtx.lineWidth = 2;
    gameCtx.beginPath();
    gameCtx.moveTo(0, floorY);
    gameCtx.lineTo(w, floorY);
    gameCtx.stroke();

    // Platforms
    for (const plat of platforms) {
      gameCtx.fillStyle = 'rgba(30, 56, 102, 0.9)';
      gameCtx.fillRect(plat.x, plat.y, plat.w, plat.h);
      gameCtx.strokeStyle = 'rgba(142, 214, 255, 0.5)';
      gameCtx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    }

    // Collectible Item (Data Core)
    if (!gameState.itemCollected) {
      const { x: ix, y: iy, r: ir } = gameState.item;
      gameCtx.fillStyle = '#fbbf24';
      gameCtx.beginPath();
      gameCtx.moveTo(ix, iy - ir);
      gameCtx.lineTo(ix + ir, iy);
      gameCtx.lineTo(ix, iy + ir);
      gameCtx.lineTo(ix - ir, iy);
      gameCtx.closePath();
      gameCtx.fill();
    }

    // Security Switch / Terminal
    gameCtx.fillStyle = gameState.terminalHacked ? '#22c55e' : '#38bdf8';
    gameCtx.fillRect(terminal.x, terminal.y - terminal.h, terminal.w, terminal.h);
    gameCtx.fillStyle = '#071022';
    gameCtx.fillRect(terminal.x + 4, terminal.y - terminal.h + 5, terminal.w - 8, 12);

    // Extraction Airlock
    gameCtx.strokeStyle = gameState.terminalHacked ? '#22c55e' : 'rgba(158, 182, 212, 0.5)';
    gameCtx.lineWidth = 2;
    gameCtx.fillStyle = gameState.terminalHacked ? 'rgba(34, 197, 94, 0.18)' : 'rgba(15, 25, 48, 0.7)';
    gameCtx.fillRect(airlock.x, airlock.y - airlock.h, airlock.w, airlock.h);
    gameCtx.strokeRect(airlock.x, airlock.y - airlock.h, airlock.w, airlock.h);

    // Detailed side-view human astronaut
    drawAstronaut(gameCtx, p);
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
    ctx.translate(p.x + p.width / 2, p.y);
    ctx.scale(p.facing, 1);

    if (p.ghostMode) {
      ctx.globalAlpha = isWarning ? 0.58 : 0.42;
      ctx.shadowColor = isWarning ? '#fbbf24' : '#38bdf8';
      ctx.shadowBlur = 16;
    }

    // Compute pose parameters
    let hipY = -21;
    let torsoLean = 0;
    let bob = 0;
    let legSwing = 0;
    let kneeBend = 0.15;
    let armSwing = 0;

    if (!p.onGround) {
      // Jumping pose
      hipY = -23;
      torsoLean = 0.12;
      legSwing = 0.55;
      kneeBend = 0.85;
      armSwing = -0.65;
    } else if (p.crouching) {
      // Crouching pose
      hipY = -12;
      torsoLean = 0.28;
      legSwing = isMoving ? Math.sin(phase) * 0.28 : 0.42;
      kneeBend = 1.35;
      armSwing = isMoving ? Math.sin(phase) * 0.2 : 0.35;
    } else if (p.running) {
      // Running pose
      bob = Math.abs(Math.sin(phase)) * -3.5;
      torsoLean = 0.24;
      legSwing = Math.sin(phase) * 0.85;
      kneeBend = 0.55;
      armSwing = Math.sin(phase) * 0.85;
    } else if (isMoving) {
      // Walking pose
      bob = Math.abs(Math.sin(phase)) * -1.8;
      torsoLean = 0.06;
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
      gameState.player.vy = -540;
      gameState.player.onGround = false;
      playUiTone(520, 0.08);
    } else if (e.code === 'KeyG' && !e.repeat && gameState) {
      const p = gameState.player;
      p.ghostMode = !p.ghostMode;
      if (p.ghostMode) {
        p.ghostTimer = GHOST_DURATION_SEC;
        p.ghostWarned = false;
        playUiTone(680, 0.09);
      } else {
        p.ghostTimer = 0;
        p.ghostWarned = false;
        playUiTone(440, 0.09);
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
