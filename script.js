(() => {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  const titleCard = document.getElementById('title-card');
  const dashboard = document.getElementById('dashboard');
  const replayBtn = document.getElementById('replay-btn');
  const quickSoundBtn = document.getElementById('quick-sound-btn');
  const playBtn = document.getElementById('play-btn');
  const testSoundBtn = document.getElementById('test-sound-btn');
  const resetOptionsBtn = document.getElementById('reset-options-btn');
  const deployReadout = document.getElementById('deploy-readout');
  const levelTrackerList = document.getElementById('level-tracker-list');
  const progressCountEl = document.getElementById('progress-count');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const resetProgressBtn = document.getElementById('reset-progress-btn');
  const completeNextLevelBtn = document.getElementById('complete-next-level-btn');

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

  function playUiTone(freq = 540, duration = 0.08) {
    if (!config.soundEnabled || config.masterVolume === 0) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const level = (config.masterVolume / 100) * (config.sfxVolume / 100) * 0.14;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + duration);

    gain.gain.setValueAtTime(Math.max(0.001, level), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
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
      });
    });

    quickSoundBtn.addEventListener('click', () => {
      config.soundEnabled = !config.soundEnabled;
      saveConfig();
      syncUiFromConfig();
      if (config.soundEnabled) playUiTone(620, 0.09);
    });

    testSoundBtn.addEventListener('click', () => {
      playUiTone(680, 0.14);
    });

    resetOptionsBtn.addEventListener('click', () => {
      config = { ...DEFAULT_CONFIG };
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
          playUiTone(560, 0.07);
          target.showModal();
        }
      });
    });

    playBtn.addEventListener('click', () => {
      playUiTone(720, 0.12);
      deployReadout.replaceChildren(
        createReadoutLine('Mission Mode', config.mode),
        createReadoutLine('Difficulty', config.difficulty),
        createReadoutLine('Sector', config.sector),
        createReadoutLine('Loadout', config.loadout),
        createReadoutLine('Enemy Density', config.enemyDensity),
        createReadoutLine('Ironman', config.ironman ? 'Enabled' : 'Disabled'),
        createReadoutLine('Friendly Fire', config.friendlyFire ? 'Enabled' : 'Disabled'),
        createReadoutLine('Audio', config.soundEnabled ? `On (${config.masterVolume}%)` : 'Muted'),
      );
      document.getElementById('dialog-play').showModal();
    });
  }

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
