(() => {
  const STORAGE_KEY = "ghost_operative_v3";
  const LEVELS = window.GHOST_LEVELS || [];
  const CW = 960;
  const CH = 540;
  const GRAVITY = 1280;

  const ALL_GAMES = [
    { name: "Ghost Operative", desc: "2D side-scrolling space stealth across 7 worlds", tag: "PLAYING" },
    { name: "Cipher Breaker", desc: "Timed pattern & signal decryption", tag: "SOON" },
    { name: "Orbital Drift", desc: "Zero-gravity precision navigation", tag: "SOON" }
  ];

  const DEFAULT_STATE = {
    sfxOn: true,
    musicOn: true,
    reducedMotion: false,
    difficulty: "Normal",
    completedLevels: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      const legacySound = typeof parsed.soundOn === "boolean" ? parsed.soundOn : true;
      return {
        sfxOn: typeof parsed.sfxOn === "boolean" ? parsed.sfxOn : legacySound,
        musicOn: typeof parsed.musicOn === "boolean" ? parsed.musicOn : legacySound,
        reducedMotion: Boolean(parsed.reducedMotion),
        difficulty: parsed.difficulty || "Normal",
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : []
      };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }

  let state = loadState();
  let introTimers = [];
  let inIntro = true;
  let inGame = false;
  let audioCtx = null;

  // DOM refs
  const body = document.body;
  const introScreen = document.getElementById("introScreen");
  const introTitle = document.getElementById("introTitle");
  const introLine = document.getElementById("introLine");
  const introSub = document.getElementById("introSub");
  const skipIntroBtn = document.getElementById("skipIntro");
  const replayIntroBtn = document.getElementById("replayIntro");
  const completeRestartBtn = document.getElementById("completeRestartBtn");

  const dashboard = document.getElementById("dashboard");
  const completedCountEl = document.getElementById("completedCount");
  const totalCountEl = document.getElementById("totalCount");
  const progressPercentEl = document.getElementById("progressPercent");
  const progressTrackEl = document.getElementById("progressTrack");
  const progressFillEl = document.getElementById("progressFill");
  const progressHintEl = document.getElementById("progressHint");
  const levelsGridEl = document.getElementById("levelsGrid");

  const playBtn = document.getElementById("playBtn");
  const howToPlayBtn = document.getElementById("howToPlayBtn");
  const settingsBtn = document.getElementById("settingsBtn");
  const sfxToggleBtn = document.getElementById("sfxToggle");
  const sfxBtnText = document.getElementById("sfxBtnText");
  const musicToggleBtn = document.getElementById("musicToggle");
  const musicBtnText = document.getElementById("musicBtnText");
  const allGamesBtn = document.getElementById("allGamesBtn");

  const gameView = document.getElementById("gameView");
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const backToDashBtn = document.getElementById("backToDashBtn");
  const hudLevelMeta = document.getElementById("hudLevelMeta");
  const hudLevelName = document.getElementById("hudLevelName");
  const objSwitches = document.getElementById("objSwitches");
  const objItems = document.getElementById("objItems");
  const objExit = document.getElementById("objExit");
  const cloakStatePill = document.getElementById("cloakStatePill");
  const cloakStateText = document.getElementById("cloakStateText");
  const energyMeter = document.querySelector(".energy-meter");
  const energyFill = document.getElementById("energyFill");
  const energyValue = document.getElementById("energyValue");
  const gameSfxBtn = document.getElementById("gameSfxBtn");
  const gameMusicBtn = document.getElementById("gameMusicBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartLevelBtn = document.getElementById("restartLevelBtn");
  const pauseBanner = document.getElementById("pauseBanner");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseDashBtn = document.getElementById("pauseDashBtn");
  const gameFeedback = document.getElementById("gameFeedback");
  const toggleCloakBtn = document.getElementById("toggleCloakBtn");
  const interactBtn = document.getElementById("interactBtn");

  const caughtBanner = document.getElementById("caughtBanner");
  const caughtReason = document.getElementById("caughtReason");
  const caughtDashBtn = document.getElementById("caughtDashBtn");
  const caughtRetryBtn = document.getElementById("caughtRetryBtn");

  const completeBanner = document.getElementById("completeBanner");
  const completeTitle = document.getElementById("completeTitle");
  const completeText = document.getElementById("completeText");
  const completeDashBtn = document.getElementById("completeDashBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");

  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalClose = document.getElementById("modalClose");

  // Audio (separate SFX and ambient sci-fi music)
  let musicTimer = null;
  let musicStep = 0;
  const AMBIENT_CHORDS = [
    [130.81, 196.0, 246.94],
    [110.0, 164.81, 220.0],
    [146.83, 220.0, 261.63],
    [123.47, 185.0, 246.94]
  ];

  function getAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playMusicChord() {
    if (!state.musicOn) return;
    const ac = getAudio();
    if (!ac || ac.state !== "running") return;
    try {
      const now = ac.currentTime;
      const chord = AMBIENT_CHORDS[musicStep % AMBIENT_CHORDS.length];
      musicStep += 1;
      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.022, now + 1.2);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(480, now);
      filter.connect(master);
      master.connect(ac.destination);
      chord.forEach((f) => {
        const osc = ac.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + 4.5);
      });
    } catch {
      // ignore
    }
  }

  function syncMusicLoop() {
    if (state.musicOn && !musicTimer) {
      playMusicChord();
      musicTimer = setInterval(playMusicChord, 4200);
    } else if (!state.musicOn && musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function playTone(freq, endFreq, dur, type = "sine", vol = 0.05) {
    if (!state.sfxOn) return;
    const ac = getAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore
    }
  }

  function playIntroSound() {
    if (!state.sfxOn) return;
    const ac = getAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.11, now + 0.55);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1180, now + 0.9);
      filter.frequency.exponentialRampToValueAtTime(340, now + 2.5);
      filter.connect(master);
      master.connect(ac.destination);
      [196, 293.66, 392].forEach((f, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(i === 0 ? 0.5 : 0.2, now);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 2.7);
      });
    } catch {
      // ignore
    }
  }

  // Title Card
  function clearIntroTimers() {
    introTimers.forEach(clearTimeout);
    introTimers = [];
  }

  function enterDashboard() {
    if (!inIntro) return;
    inIntro = false;
    clearIntroTimers();
    introTitle.classList.add("is-fading-out");
    introLine.classList.add("is-fading-out");
    introSub.classList.add("is-fading-out");
    introScreen.classList.add("is-hidden");
    body.classList.remove("phase-intro");
    dashboard.setAttribute("aria-hidden", "false");
    dashboard.classList.add("is-active");
  }

  function runIntroSequence() {
    clearIntroTimers();
    exitGame();
    closeModal();
    inIntro = true;
    body.classList.add("phase-intro");
    dashboard.classList.remove("is-active");
    dashboard.setAttribute("aria-hidden", "true");
    introScreen.classList.remove("is-hidden");
    introTitle.classList.remove("is-visible", "is-fading-out");
    introLine.classList.remove("is-visible", "is-fading-out");
    introSub.classList.remove("is-visible", "is-fading-out");

    introTimers.push(setTimeout(() => {
      introTitle.classList.add("is-visible");
      introLine.classList.add("is-visible");
      introSub.classList.add("is-visible");
      playIntroSound();
    }, 260));
    introTimers.push(setTimeout(() => {
      introTitle.classList.add("is-fading-out");
      introLine.classList.add("is-fading-out");
      introSub.classList.add("is-fading-out");
    }, 2900));
    introTimers.push(setTimeout(enterDashboard, 3700));
  }

  // Dashboard
  function updateSoundUI() {
    sfxToggleBtn.setAttribute("aria-pressed", String(state.sfxOn));
    sfxBtnText.textContent = state.sfxOn ? "SFX: On" : "SFX: Off";
    musicToggleBtn.setAttribute("aria-pressed", String(state.musicOn));
    musicBtnText.textContent = state.musicOn ? "Music: On" : "Music: Off";

    gameSfxBtn.textContent = state.sfxOn ? "SFX ON" : "SFX OFF";
    gameSfxBtn.classList.toggle("is-off", !state.sfxOn);
    gameMusicBtn.textContent = state.musicOn ? "MUS ON" : "MUS OFF";
    gameMusicBtn.classList.toggle("is-off", !state.musicOn);

    syncMusicLoop();
  }

  function applyMotionPref() {
    body.classList.toggle("reduced-motion", state.reducedMotion);
  }

  function tickSVG() {
    return `<span class="tick-badge" title="Completed" aria-label="Completed"><svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="3.5 8.5 6.8 11.8 12.8 4.8"></polyline></svg></span>`;
  }

  function renderProgress() {
    const total = LEVELS.length;
    const completed = LEVELS.filter((l) => state.completedLevels.includes(l.id)).length;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    completedCountEl.textContent = String(completed);
    totalCountEl.textContent = String(total);
    progressPercentEl.textContent = `${pct}%`;
    progressTrackEl.setAttribute("aria-valuenow", String(pct));
    progressFillEl.style.width = `${pct}%`;
    const next = LEVELS.find((l) => !state.completedLevels.includes(l.id));
    progressHintEl.textContent = next
      ? `Next mission: ${next.code} — ${next.title} (${next.difficulty})`
      : "All 7 space missions completed!";
  }

  function renderLevels() {
    levelsGridEl.innerHTML = "";
    LEVELS.forEach((lvl) => {
      const done = state.completedLevels.includes(lvl.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card" + (done ? " is-completed" : "");
      card.innerHTML = `
        <div class="level-card-top">
          <div class="level-num-wrap">
            <span class="level-num">${lvl.code}</span>
            <span class="diff-pill ${lvl.diffClass}">${lvl.difficulty}</span>
          </div>
          ${done ? tickSVG() : '<span class="pending-dot" aria-hidden="true"></span>'}
        </div>
        <div class="level-title">${lvl.title}</div>
        <p class="level-desc">${lvl.desc}</p>
        <div class="level-footer">
          <span class="level-status">${done ? "COMPLETED" : "READY"}</span>
          <span class="level-theme-dot" style="background:${lvl.theme.accent}" title="${lvl.environment}"></span>
        </div>
      `;
      card.addEventListener("click", () => {
        playTone(540, 620, 0.08);
        startLevel(lvl.id);
      });
      levelsGridEl.appendChild(card);
    });
  }

  function renderDashboard() {
    updateSoundUI();
    applyMotionPref();
    renderProgress();
    renderLevels();
  }

  // Modals
  function openModal(title, content) {
    modalTitle.textContent = title;
    if (typeof content === "string") modalBody.innerHTML = content;
    else {
      modalBody.innerHTML = "";
      modalBody.appendChild(content);
    }
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBody.innerHTML = "";
  }

  function openHowToPlay() {
    playTone(520, 580, 0.07);
    openModal(
      "How to Play",
      `
      <ul class="howto-list">
        <li>
          <span class="howto-step">01</span>
          <div class="howto-content">
            <strong>Walk, Run, Jump, Crouch &amp; Climb</strong>
            <div class="howto-keys">
              <kbd class="keycap">A</kbd><kbd class="keycap">D</kbd> Walk ·
              <kbd class="keycap">Shift</kbd> Run ·
              <kbd class="keycap">Space</kbd> Jump ·
              <kbd class="keycap">S</kbd> Crouch ·
              <kbd class="keycap">W</kbd>/<kbd class="keycap">S</kbd> Climb ladders
            </div>
          </div>
        </li>
        <li>
          <span class="howto-step">02</span>
          <div class="howto-content">
            <strong>Become Transparent Blue (Invisible)</strong>
            <span>Turn Ghost Mode ON to slip past moving lasers, floating drones, cameras, and guards.</span>
            <div class="howto-keys">
              <kbd class="keycap">G</kbd><span>or</span><kbd class="keycap">F</kbd><span>— Toggle Ghost Mode</span>
            </div>
          </div>
        </li>
        <li>
          <span class="howto-step">03</span>
          <div class="howto-content">
            <strong>Become Visible to Interact</strong>
            <span>While invisible you <strong>cannot interact</strong>. Turn Ghost Mode OFF, then press <kbd class="keycap">E</kbd> to flip switches, collect items, and open the airlock.</span>
          </div>
        </li>
      </ul>
      <div class="howto-tip">
        <strong>Tip:</strong> Crouch (<kbd class="keycap">S</kbd>) for a lower profile, or cloak (<kbd class="keycap">G</kbd>) to pass right through laser beams and drone scanners.
      </div>
      <div class="modal-actions">
        <button type="button" class="action-btn action-btn--primary" id="howtoGotIt">Got It</button>
      </div>
      `
    );
    document.getElementById("howtoGotIt").addEventListener("click", closeModal);
  }

  function openSettings() {
    playTone(500, 540, 0.07);
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-direction:column;gap:12px;";
    wrap.innerHTML = `
      <label class="setting-row">
        <span>Sound Effects (SFX)</span>
        <input type="checkbox" id="setSfx" ${state.sfxOn ? "checked" : ""} />
      </label>
      <label class="setting-row">
        <span>Background Music</span>
        <input type="checkbox" id="setMusic" ${state.musicOn ? "checked" : ""} />
      </label>
      <label class="setting-row">
        <span>Hazard Speed</span>
        <select id="setDiff" class="setting-select">
          <option value="Relaxed" ${state.difficulty === "Relaxed" ? "selected" : ""}>Relaxed (0.8×)</option>
          <option value="Normal" ${state.difficulty === "Normal" ? "selected" : ""}>Normal (1.0×)</option>
          <option value="Hardcore" ${state.difficulty === "Hardcore" ? "selected" : ""}>Hardcore (1.2×)</option>
        </select>
      </label>
      <label class="setting-row">
        <span>Reduced Motion</span>
        <input type="checkbox" id="setMotion" ${state.reducedMotion ? "checked" : ""} />
      </label>
      <div class="setting-row">
        <span>Complete Restart (Clear All Progress)</span>
        <button type="button" class="danger-btn" id="setRestart">Restart</button>
      </div>
    `;
    wrap.querySelector("#setSfx").addEventListener("change", (e) => {
      state.sfxOn = e.target.checked;
      saveState();
      updateSoundUI();
      if (state.sfxOn) playTone(560, 680, 0.08);
    });
    wrap.querySelector("#setMusic").addEventListener("change", (e) => {
      state.musicOn = e.target.checked;
      saveState();
      updateSoundUI();
    });
    wrap.querySelector("#setDiff").addEventListener("change", (e) => {
      state.difficulty = e.target.value;
      saveState();
    });
    wrap.querySelector("#setMotion").addEventListener("change", (e) => {
      state.reducedMotion = e.target.checked;
      saveState();
      applyMotionPref();
    });
    wrap.querySelector("#setRestart").addEventListener("click", () => {
      closeModal();
      openCompleteRestartConfirm();
    });
    openModal("Settings", wrap);
  }

  function openAllGames() {
    playTone(520, 600, 0.07);
    const html = ALL_GAMES.map(
      (g) => `
      <div class="game-item">
        <div><strong>${g.name}</strong><span>${g.desc}</span></div>
        <span class="game-tag">${g.tag}</span>
      </div>`
    ).join("");
    openModal("All Games", `<div class="games-list">${html}</div>`);
  }

  function openCompleteRestartConfirm() {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-direction:column;gap:14px;";
    wrap.innerHTML = `
      <p>This will clear all <strong>${state.completedLevels.length} completed level(s)</strong> and restart Ghost Operative from the title card.</p>
      <div class="modal-actions">
        <button type="button" class="ghost-btn" id="cancelRestart">Cancel</button>
        <button type="button" class="danger-btn" id="confirmRestart">Complete Restart</button>
      </div>
    `;
    wrap.querySelector("#cancelRestart").addEventListener("click", closeModal);
    wrap.querySelector("#confirmRestart").addEventListener("click", () => {
      state.completedLevels = [];
      saveState();
      closeModal();
      renderDashboard();
      runIntroSequence();
    });
    openModal("Complete Restart", wrap);
  }

  // ==============================
  // SIDE-SCROLLING STEALTH ENGINE
  // ==============================
  const keys = new Set();
  let rafId = null;
  let lastTs = 0;
  let levelDef = null;
  let sim = null;

  function speedScale() {
    if (state.difficulty === "Relaxed") return 0.8;
    if (state.difficulty === "Hardcore") return 1.2;
    return 1.0;
  }

  function startLevel(levelId) {
    levelDef = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    closeModal();
    inGame = true;
    keys.clear();

    sim = {
      time: 0,
      status: "playing",
      player: {
        x: levelDef.playerStart.x,
        y: levelDef.playerStart.y,
        w: 24,
        h: 48,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: false,
        crouching: false,
        climbing: false,
        running: false,
        walkPhase: 0
      },
      ghostMode: false,
      ghostBlend: 0,
      energy: 100,
      warnedLowCloak: false,
      trail: [],
      switches: levelDef.switches.map((s) => ({ ...s, active: false })),
      items: levelDef.items.map((it) => ({ ...it, collected: false })),
      lasers: levelDef.lasers.map((ls) => ({ ...ls, curX: ls.x, active: true })),
      drones: levelDef.drones.map((d) => ({ ...d, dir: 1 })),
      cameras: levelDef.cameras.map((c) => ({ ...c, curAngle: c.angle })),
      guards: levelDef.guards.map((g) => ({ ...g, dir: 1, walkPhase: 0 })),
      movingPlatforms: (levelDef.movingPlatforms || []).map((mp) => ({ ...mp, prevX: mp.x })),
      alienPlants: (levelDef.alienPlants || []).map((ap) => ({ ...ap, tipX: ap.x, tipY: ap.y - ap.h })),
      timedGates: (levelDef.timedGates || []).map((tg) => ({ ...tg, isOpen: true })),
      training: {
        walked: false,
        cloakOn: false,
        cloakOff: false,
        cameraWarn: 0,
        crossedLaser: false
      },
      stars: Array.from({ length: 54 }, (_, i) => ({
        x: (i * 197) % CW,
        y: (i * 89) % 340,
        r: i % 3 === 0 ? 1.8 : 1.1
      }))
    };

    hudLevelMeta.textContent = `${levelDef.code} · ${levelDef.difficulty.toUpperCase()}`;
    hudLevelName.textContent = levelDef.title;
    caughtBanner.hidden = true;
    completeBanner.hidden = true;
    pauseBanner.hidden = true;
    gameFeedback.textContent = levelDef.id === 1
      ? "Safe room: Walk with A/D, press G for Ghost Mode, then walk to the green Exit."
      : `${levelDef.environment} — A/D Walk · Shift Run · Space Jump · S Crouch · G Ghost Mode · E Use`;
    gameView.hidden = false;
    updateGameHUD();

    lastTs = 0;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function togglePause() {
    if (!inGame || !sim) return;
    if (sim.status === "playing") {
      sim.status = "paused";
      clearHeldKeys();
      pauseBanner.hidden = false;
      playTone(360, 280, 0.08, "sine", 0.04);
    } else if (sim.status === "paused") {
      sim.status = "playing";
      pauseBanner.hidden = true;
      lastTs = 0;
      playTone(300, 440, 0.08, "sine", 0.04);
    }
  }

  function exitGame() {
    inGame = false;
    clearHeldKeys();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    gameView.hidden = true;
    renderDashboard();
  }

  function isAirlockUnlocked() {
    return sim.switches.every((s) => s.active) && sim.items.every((i) => i.collected);
  }

  function updateGameHUD() {
    if (!sim) return;
    const swDone = sim.switches.filter((s) => s.active).length;
    const itDone = sim.items.filter((i) => i.collected).length;
    const open = isAirlockUnlocked();

    objSwitches.textContent = `Switches: ${swDone}/${sim.switches.length}`;
    objSwitches.classList.toggle("is-done", swDone === sim.switches.length);
    objItems.textContent = `Items: ${itDone}/${sim.items.length}`;
    objItems.classList.toggle("is-done", itDone === sim.items.length);
    objExit.textContent = open ? "Airlock: OPEN" : "Airlock: LOCKED";
    objExit.classList.toggle("is-open", open);

    cloakStatePill.classList.toggle("is-ghost", sim.ghostMode);
    cloakStateText.textContent = sim.ghostMode ? "INVISIBLE" : "VISIBLE";
    toggleCloakBtn.textContent = sim.ghostMode ? "Ghost Mode: ON (G)" : "Ghost Mode: OFF (G)";

    const pct = Math.round(sim.energy);
    const secLeft = Math.max(0, sim.energy / levelDef.drainRate);
    const isLow = sim.ghostMode && secLeft <= 2.5;
    energyFill.style.width = `${pct}%`;
    energyValue.textContent = `${secLeft.toFixed(1)}s`;
    if (energyMeter) energyMeter.classList.toggle("is-low", isLow);
  }

  function toggleGhost() {
    if (!inGame || !sim || sim.status !== "playing") return;
    if (!sim.ghostMode) {
      if (sim.energy < 12) {
        gameFeedback.textContent = "Cloak energy low — become visible to recharge.";
        playTone(220, 180, 0.08, "sawtooth", 0.03);
        return;
      }
      sim.ghostMode = true;
      sim.warnedLowCloak = false;
      if (sim.training) sim.training.cloakOn = true;
      gameFeedback.textContent = "Invisible (transparent blue glow)! Avoid hazards, turn OFF to interact.";
      playTone(540, 260, 0.18, "sine", 0.05);
    } else {
      sim.ghostMode = false;
      if (sim.training && sim.training.cloakOn) sim.training.cloakOff = true;
      gameFeedback.textContent = "Visible again — press E to use switches, collect items, or open the airlock.";
      playTone(260, 560, 0.18, "sine", 0.05);
    }
    updateGameHUD();
  }

  function tryInteract() {
    if (!inGame || !sim || sim.status !== "playing") return;
    if (sim.ghostMode) {
      gameFeedback.textContent = "Cannot interact while invisible! Turn Ghost Mode OFF first (G/F).";
      playTone(210, 160, 0.12, "square", 0.035);
      return;
    }
    const p = sim.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    for (const sw of sim.switches) {
      if (!sw.active && Math.hypot(px - sw.x, py - sw.y) < 52) {
        sw.active = true;
        playTone(440, 740, 0.12, "triangle", 0.06);
        gameFeedback.textContent = `${sw.label} activated!`;
        updateGameHUD();
        return;
      }
    }
    for (const it of sim.items) {
      if (!it.collected && Math.hypot(px - it.x, py - it.y) < 52) {
        it.collected = true;
        playTone(580, 920, 0.14, "sine", 0.06);
        gameFeedback.textContent = levelDef.id === 4
          ? "Power restored! Now become visible & activate the Airlock Switch (E)."
          : `Collected ${it.label}!`;
        updateGameHUD();
        return;
      }
    }
    const al = levelDef.airlock;
    if (Math.hypot(px - (al.x + al.w / 2), py - (al.y + al.h / 2)) < 68) {
      if (isAirlockUnlocked()) completeLevel();
      else gameFeedback.textContent = "Airlock locked — flip all switches & collect all items first.";
      return;
    }
    gameFeedback.textContent = "Move closer to a switch, item, or the airlock.";
  }

  function triggerCaught(reason) {
    if (sim.status !== "playing") return;
    sim.status = "caught";
    playTone(240, 95, 0.35, "sawtooth", 0.07);
    caughtReason.textContent = reason;
    caughtBanner.hidden = false;
  }

  function completeLevel() {
    if (sim.status !== "playing") return;
    sim.status = "complete";
    playTone(523, 784, 0.22, "triangle", 0.07);
    setTimeout(() => playTone(659, 1046, 0.28, "sine", 0.06), 120);

    if (!state.completedLevels.includes(levelDef.id)) {
      state.completedLevels = [...state.completedLevels, levelDef.id];
      saveState();
      renderDashboard();
    }

    const nextIdx = LEVELS.findIndex((l) => l.id === levelDef.id) + 1;
    const next = LEVELS[nextIdx];
    completeTitle.textContent = `${levelDef.title} Complete!`;
    completeText.textContent = next
      ? `Green tick earned on a white circle! Next: ${next.title}.`
      : "You cleared every mission including the Bonus Mysterious Wreck!";
    nextLevelBtn.textContent = next ? "Next Level" : "Back to Dashboard";
    completeBanner.hidden = false;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function findLadder(p) {
    const px = p.x + p.w / 2;
    return levelDef.ladders.find(
      (lad) => px >= lad.x - 14 && px <= lad.x + 28 && p.y + p.h >= lad.y - 6 && p.y <= lad.y + lad.h
    );
  }

  function hasHeadroom(p, allPlats) {
    const standTop = p.y - 18;
    const standH = 48;
    return !allPlats.some((plat) => rectsOverlap(p.x + 2, standTop, p.w - 4, standH, plat.x, plat.y, plat.w, plat.h));
  }

  function update(dt) {
    if (!sim || sim.status !== "playing") return;
    sim.time += dt;
    const mul = speedScale();
    const p = sim.player;

    // Update moving platforms first so collision uses current frame positions
    for (const mp of sim.movingPlatforms) {
      mp.prevX = mp.x;
      mp.x += mp.dir * mp.speed * mul * dt;
      if (mp.x <= mp.x1) { mp.x = mp.x1; mp.dir = 1; }
      if (mp.x >= mp.x2) { mp.x = mp.x2; mp.dir = -1; }
    }

    // Update timed airlock gates
    for (const tg of sim.timedGates) {
      const cycle = ((sim.time + tg.phase) % tg.period) / tg.period;
      tg.isOpen = cycle < tg.openRatio;
    }

    const allPlats = [...levelDef.platforms, ...sim.movingPlatforms];
    const left = keys.has("a") || keys.has("arrowleft");
    const right = keys.has("d") || keys.has("arrowright");
    const up = keys.has("w") || keys.has("arrowup");
    const down = keys.has("s") || keys.has("arrowdown");
    const running = shiftHeld || keys.has("shift");
    const ladder = findLadder(p);

    // Climbing logic (properly restore standing height when grabbing a ladder)
    if (ladder && (up || down)) {
      if (!p.climbing) {
        if (p.crouching) {
          p.y -= 18;
          p.h = 48;
          p.crouching = false;
        }
        p.climbing = true;
        p.vy = 0;
      }
    } else if (!ladder) {
      p.climbing = false;
    }

    // Crouch logic (only on ground, not climbing, and only stand up when headroom is clear)
    const wantCrouch = !p.climbing && p.onGround && down;
    if (wantCrouch && !p.crouching) {
      p.crouching = true;
      p.y += 18;
      p.h = 30;
    } else if (!wantCrouch && p.crouching && hasHeadroom(p, allPlats)) {
      p.crouching = false;
      p.y -= 18;
      p.h = 48;
    }

    // Horizontal movement + solid blocking against shelves/platforms and closed timed gates
    p.running = running && !p.crouching && (left || right);
    const moveSpeed = p.crouching ? 105 : p.running ? 265 : 175;
    if (left && !right) {
      p.vx = -moveSpeed;
      p.facing = -1;
    } else if (right && !left) {
      p.vx = moveSpeed;
      p.facing = 1;
    } else {
      p.vx = 0;
    }

    p.x = Math.max(8, Math.min(CW - p.w - 8, p.x + p.vx * dt));

    if (!p.climbing) {
      // Block horizontal entry into solid platforms (ignore tiny lip so feet can slide onto floor cleanly)
      for (const plat of allPlats) {
        if (rectsOverlap(p.x, p.y + 4, p.w, p.h - 8, plat.x, plat.y, plat.w, plat.h)) {
          if (p.vx > 0) p.x = plat.x - p.w;
          else if (p.vx < 0) p.x = plat.x + plat.w;
        }
      }
    }

    // Block player horizontally on closed timed gates
    for (const tg of sim.timedGates) {
      if (!tg.isOpen && rectsOverlap(p.x, p.y, p.w, p.h, tg.x, tg.y, tg.w, tg.h)) {
        if (p.x + p.w / 2 < tg.x + tg.w / 2) p.x = tg.x - p.w;
        else p.x = tg.x + tg.w;
      }
    }

    if (Math.abs(p.vx) > 10 && sim.training) {
      sim.training.walked = true;
    }
    if (levelDef.id === 2 && sim.training && p.x > 395) {
      sim.training.crossedLaser = true;
    }
    if (sim.training && sim.training.cameraWarn > 0) {
      sim.training.cameraWarn = Math.max(0, sim.training.cameraWarn - dt);
    }
    if (Math.abs(p.vx) > 10 && (p.onGround || p.climbing)) {
      p.walkPhase += dt * (p.running ? 14 : 9);
    }

    // Vertical movement + reliable landing / underside blocking
    if (p.climbing && ladder) {
      if (up) p.y -= 145 * dt;
      else if (down) p.y += 145 * dt;
      // Stop cleanly at bottom of ladder / floor
      const maxLadderBottom = ladder.y + ladder.h;
      if (p.y + p.h >= maxLadderBottom && down) {
        p.y = maxLadderBottom - p.h;
        p.climbing = false;
        p.onGround = true;
      } else {
        p.onGround = false;
      }
    } else {
      p.vy += GRAVITY * dt;
      const prevTop = p.y;
      const prevBottom = p.y + p.h;
      p.y += p.vy * dt;
      p.onGround = false;

      for (const plat of allPlats) {
        const xOverlap = p.x + p.w > plat.x + 1 && p.x < plat.x + plat.w - 1;
        if (!xOverlap) continue;

        // Landing cleanly on top of platform / moving platform
        if (p.vy >= 0 && prevBottom <= plat.y + 10 && p.y + p.h >= plat.y) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.onGround = true;
          if (typeof plat.prevX === "number") {
            const carry = plat.x - plat.prevX;
            p.x = Math.max(8, Math.min(CW - p.w - 8, p.x + carry));
          }
        } else if (p.vy < 0 && !ladder && prevTop >= plat.y + plat.h - 10 && p.y <= plat.y + plat.h) {
          // Blocked cleanly under shelves/platforms when jumping upward (unless on a ladder)
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }
    }

    // Final world bounds clamp (preserve exact bottom floor resting height)
    if (p.y < 20) {
      p.y = 20;
      if (p.vy < 0) p.vy = 0;
    }
    if (p.y + p.h > 478 && levelDef.platforms.some((pl) => pl.y === 478 && p.x + p.w > pl.x && p.x < pl.x + pl.w)) {
      p.y = 478 - p.h;
      p.vy = 0;
      p.onGround = true;
    }
    p.y = Math.max(20, Math.min(CH - p.h, p.y));

    // Smooth Ghost Mode transition blend & subtle motion trail
    const targetBlend = sim.ghostMode ? 1 : 0;
    sim.ghostBlend += (targetBlend - sim.ghostBlend) * Math.min(1, dt * 10);
    if ((sim.ghostMode || p.running) && Math.abs(p.vx) > 40 && Math.floor(sim.time * 30) !== Math.floor((sim.time - dt) * 30)) {
      sim.trail.push({ x: p.x + p.w / 2, y: p.y + p.h, h: p.h, f: p.facing, life: 0.24, maxLife: 0.24, ghost: sim.ghostMode });
      if (sim.trail.length > 8) sim.trail.shift();
    }
    for (let i = sim.trail.length - 1; i >= 0; i--) {
      sim.trail[i].life -= dt;
      if (sim.trail[i].life <= 0) sim.trail.splice(i, 1);
    }

    // Energy drain / recharge + low-cloak warning before expiration
    if (sim.ghostMode) {
      sim.energy = Math.max(0, sim.energy - levelDef.drainRate * dt);
      const secLeft = sim.energy / levelDef.drainRate;
      if (secLeft <= 2.5 && !sim.warnedLowCloak) {
        sim.warnedLowCloak = true;
        gameFeedback.textContent = `Cloak running low (${secLeft.toFixed(1)}s left) — find cover or become visible!`;
        playTone(620, 440, 0.14, "triangle", 0.05);
      }
      if (sim.energy <= 0) {
        sim.ghostMode = false;
        sim.warnedLowCloak = false;
        playTone(260, 440, 0.14, "sine", 0.04);
        gameFeedback.textContent = "Cloak energy depleted — you are visible again!";
      }
    } else {
      sim.energy = Math.min(100, sim.energy + levelDef.rechargeRate * dt);
      if (sim.energy > 35) sim.warnedLowCloak = false;
    }

    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    // Auto-enter open airlock when visible
    const al = levelDef.airlock;
    if (!sim.ghostMode && isAirlockUnlocked() && rectsOverlap(p.x, p.y, p.w, p.h, al.x, al.y, al.w, al.h)) {
      completeLevel();
      return;
    }

    // Lasers
    for (const ls of sim.lasers) {
      ls.curX = ls.x + Math.sin(sim.time * ls.speed * mul + ls.phase) * ls.range;
      ls.active = ls.onRatio >= 1 ? true : ((sim.time * ls.speed * mul + ls.phase) % (Math.PI * 2)) / (Math.PI * 2) < ls.onRatio;
      if (!sim.ghostMode && ls.active && rectsOverlap(p.x + 4, p.y + 2, p.w - 8, p.h - 4, ls.curX - 3, ls.y, 6, ls.h)) {
        triggerCaught("Hit a moving security laser beam.");
        return;
      }
    }

    // Floating Drones
    for (const d of sim.drones) {
      d.x += d.dir * d.speed * mul * dt;
      if (d.x <= d.x1) { d.x = d.x1; d.dir = 1; }
      if (d.x >= d.x2) { d.x = d.x2; d.dir = -1; }
      if (!sim.ghostMode) {
        if (Math.hypot(px - d.x, py - d.y) < 26) {
          triggerCaught("Collided with a patrol drone.");
          return;
        }
        // Downward scanner beam
        if (Math.abs(px - d.x) < 30 && py > d.y && py < d.y + d.vision) {
          triggerCaught("Detected by a floating drone scanner.");
          return;
        }
      }
    }

    // Guards
    for (const g of sim.guards) {
      g.x += g.dir * g.speed * mul * dt;
      if (g.x <= g.x1) { g.x = g.x1; g.dir = 1; }
      if (g.x >= g.x2) { g.x = g.x2; g.dir = -1; }
      g.walkPhase += dt * 8;
      if (!sim.ghostMode) {
        if (rectsOverlap(p.x, p.y, p.w, p.h, g.x - 12, g.y - 46, 24, 46)) {
          triggerCaught("Caught by a patrolling guard.");
          return;
        }
        const inFront = g.dir === 1 ? px > g.x && px < g.x + g.vision : px < g.x && px > g.x - g.vision;
        if (inFront && Math.abs(py - (g.y - 26)) < 32) {
          triggerCaught("Spotted by a space guard.");
          return;
        }
      }
    }

    // Cameras
    for (const c of sim.cameras) {
      c.curAngle = c.angle + Math.sin(sim.time * c.speed * mul) * c.sweep;
      if (!sim.ghostMode) {
        const dx = px - c.x;
        const dy = py - c.y;
        const dist = Math.hypot(dx, dy);
        let diff = Math.atan2(dy, dx) - c.curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (dist < c.range && Math.abs(diff) < 0.28) {
          if (levelDef.id === 1) {
            // Safe training room: soft warning instead of instant fail
            if (sim.training && sim.training.cameraWarn <= 0) {
              sim.training.cameraWarn = 1.6;
              gameFeedback.textContent = "Camera spotted you! Try pressing G to slip past invisibly (no penalty here).";
              playTone(320, 260, 0.12, "sine", 0.04);
            }
          } else {
            triggerCaught("Caught in a security camera beam.");
            return;
          }
        }
      }
    }

    // Moving alien plants (swaying bio-hazard vines)
    for (const ap of sim.alienPlants) {
      ap.tipX = ap.x + Math.sin(sim.time * ap.swaySpeed * mul + ap.phase) * ap.swayAmp;
      ap.tipY = ap.y - ap.h + Math.abs(Math.sin(sim.time * ap.swaySpeed * mul + ap.phase)) * 16;
      if (!sim.ghostMode && Math.hypot(px - ap.tipX, py - ap.tipY) < 26) {
        triggerCaught("Struck by a moving alien plant — cloak to slip past!");
        return;
      }
    }

    updateGameHUD();
  }

  function drawBackground(t) {
    const px = sim.player ? (sim.player.x / CW - 0.5) : 0; // gentle parallax offset (-0.5..0.5)
    const time = sim.time;

    // Deep atmospheric sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, CH);
    grad.addColorStop(0, t.bgTop);
    grad.addColorStop(0.68, t.bgBottom);
    grad.addColorStop(1, "#05070b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CW, CH);

    // Distant nebula / atmospheric haze glow tailored per level
    const hazeColorMap = {
      training: "rgba(56, 189, 248, 0.13)",
      moon: "rgba(148, 163, 184, 0.11)",
      asteroid: "rgba(245, 158, 11, 0.13)",
      ship: "rgba(59, 130, 246, 0.12)",
      greenhouse: "rgba(16, 185, 129, 0.15)",
      cargo: "rgba(251, 146, 60, 0.12)",
      command: "rgba(239, 68, 68, 0.15)",
      wreck: "rgba(168, 85, 247, 0.15)"
    };
    const haze = ctx.createRadialGradient(CW * 0.52 - px * 30, CH * 0.34, 40, CW * 0.52 - px * 30, CH * 0.34, 540);
    haze.addColorStop(0, hazeColorMap[t.horizon] || "rgba(56, 189, 248, 0.11)");
    haze.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, CW, CH);

    // Twinkling stars (far parallax)
    for (let i = 0; i < sim.stars.length; i++) {
      const s = sim.stars[i];
      const sx = (s.x - px * (10 + (i % 3) * 6) + CW) % CW;
      const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * (1.2 + (i % 4) * 0.3) + i));
      ctx.fillStyle = `rgba(226, 238, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    // Mid-parallax environment layer
    const mx = -px * 24;
    if (t.horizon === "greenhouse") {
      // Curved glass dome with steel rib arches
      ctx.translate(mx, 0);
      const domeCX = CW / 2;
      const domeCY = 478;
      const domeR = 470;

      // Subtle glass sheen gradient inside dome
      const glassGrad = ctx.createLinearGradient(0, 20, 0, domeCY);
      glassGrad.addColorStop(0, "rgba(52, 211, 153, 0.08)");
      glassGrad.addColorStop(0.5, "rgba(15, 42, 36, 0.18)");
      glassGrad.addColorStop(1, "rgba(6, 22, 18, 0.38)");
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.arc(domeCX, domeCY, domeR, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // Structural steel ribs
      ctx.strokeStyle = "rgba(100, 145, 132, 0.26)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(domeCX, domeCY, domeR, Math.PI, 0);
      ctx.stroke();

      ctx.lineWidth = 2.5;
      for (const frac of [0.22, 0.4, 0.6, 0.78]) {
        const ang = Math.PI + Math.PI * frac;
        ctx.beginPath();
        ctx.moveTo(domeCX, domeCY);
        ctx.lineTo(domeCX + Math.cos(ang) * domeR, domeCY + Math.sin(ang) * domeR);
        ctx.stroke();
      }
      // Horizontal purlin rings
      ctx.lineWidth = 1.8;
      for (const r of [350, 225]) {
        ctx.beginPath();
        ctx.arc(domeCX, domeCY, r, Math.PI * 1.06, -Math.PI * 0.06);
        ctx.stroke();
      }

      // Far-wall industrial coolant pipes
      ctx.strokeStyle = "rgba(71, 108, 99, 0.38)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 412); ctx.lineTo(CW + 80, 412);
      ctx.moveTo(0, 428); ctx.lineTo(CW + 80, 428);
      ctx.stroke();
      ctx.fillStyle = "rgba(110, 160, 146, 0.32)";
      for (let x = 60; x < CW + 40; x += 140) {
        ctx.fillRect(x, 405, 8, 30);
      }

      // Distant glowing control panels & small LEDs
      for (const cpx of [110, 465, 815]) {
        ctx.fillStyle = "rgba(12, 28, 26, 0.72)";
        ctx.strokeStyle = "rgba(52, 211, 153, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.fillRect(cpx, 418, 48, 38);
        ctx.strokeRect(cpx, 418, 48, 38);
        ctx.fillStyle = "rgba(52, 211, 153, 0.5)";
        ctx.fillRect(cpx + 6, 425, 22, 10);
        const blink = Math.sin(time * 3 + cpx) > 0;
        ctx.fillStyle = blink ? "rgba(52, 211, 153, 0.85)" : "rgba(245, 158, 11, 0.65)";
        ctx.beginPath();
        ctx.arc(cpx + 37, 430, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Alien plants (soft silhouetted fronds + bioluminescent tips)
      const plants = [
        { x: 90, h: 95, s: 1 },
        { x: 240, h: 120, s: 0.9 },
        { x: 390, h: 88, s: 0.8 },
        { x: 585, h: 130, s: 1.05 },
        { x: 745, h: 96, s: 0.9 },
        { x: 900, h: 112, s: 0.95 }
      ];
      for (const pl of plants) {
        const sway = Math.sin(time * 1.4 + pl.x * 0.02) * 5;
        ctx.strokeStyle = "rgba(20, 92, 68, 0.58)";
        ctx.lineWidth = 3.5 * pl.s;
        ctx.lineCap = "round";
        for (const dir of [-1, 0, 1]) {
          ctx.beginPath();
          ctx.moveTo(pl.x, 478);
          ctx.quadraticCurveTo(pl.x + dir * 24 + sway * 0.6, 478 - pl.h * 0.55, pl.x + dir * 40 + sway, 478 - pl.h * (dir === 0 ? 1 : 0.78));
          ctx.stroke();
          // Bioluminescent bud
          ctx.fillStyle = dir === 0 ? "rgba(52, 211, 153, 0.52)" : "rgba(124, 232, 255, 0.36)";
          ctx.beginPath();
          ctx.arc(pl.x + dir * 40 + sway, 478 - pl.h * (dir === 0 ? 1 : 0.78), 3.6 * pl.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (t.horizon === "moon") {
      ctx.translate(mx * 0.6, 0);
      // Distant ringed planet
      ctx.fillStyle = "rgba(148, 178, 218, 0.14)";
      ctx.beginPath();
      ctx.arc(760, 118, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(186, 214, 250, 0.18)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(760, 118, 92, 16, -0.22, 0, Math.PI * 2);
      ctx.stroke();

      // Cratered lunar hills
      ctx.fillStyle = "rgba(30, 41, 59, 0.52)";
      ctx.beginPath();
      ctx.moveTo(-40, 478);
      ctx.quadraticCurveTo(180, 350, 420, 430);
      ctx.quadraticCurveTo(680, 330, 1020, 478);
      ctx.closePath();
      ctx.fill();

      // Distant base antenna tower
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(155, 388); ctx.lineTo(155, 290);
      ctx.moveTo(142, 315); ctx.lineTo(168, 315);
      ctx.stroke();
      ctx.fillStyle = Math.sin(time * 3) > 0 ? "rgba(248, 113, 113, 0.8)" : "rgba(248, 113, 113, 0.2)";
      ctx.beginPath();
      ctx.arc(155, 288, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (t.horizon === "training") {
      ctx.translate(mx * 0.45, 0);
      // Curved observation window framing a sunlit planet horizon below
      ctx.fillStyle = "rgba(14, 116, 144, 0.14)";
      ctx.beginPath();
      ctx.arc(CW * 0.55, 680, 420, Math.PI * 1.12, Math.PI * 1.88);
      ctx.fill();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CW * 0.55, 680, 420, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      // Holographic simulator grid rings
      ctx.strokeStyle = "rgba(56, 189, 248, 0.1)";
      ctx.lineWidth = 1.5;
      for (const r of [110, 175, 240]) {
        ctx.beginPath();
        ctx.arc(CW * 0.5, 250, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Soft overhead simulator spotlights
      for (const lx of [220, 500, 780]) {
        const spot = ctx.createLinearGradient(lx, 0, lx, 220);
        spot.addColorStop(0, "rgba(125, 211, 252, 0.16)");
        spot.addColorStop(1, "rgba(125, 211, 252, 0)");
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.moveTo(lx - 26, 0); ctx.lineTo(lx + 26, 0);
        ctx.lineTo(lx + 90, 220); ctx.lineTo(lx - 90, 220);
        ctx.closePath(); ctx.fill();
      }
    } else if (t.horizon === "cargo") {
      ctx.translate(mx * 0.55, 0);
      // Stacked silhouetted industrial freight crates
      ctx.fillStyle = "rgba(30, 34, 46, 0.65)";
      ctx.strokeStyle = "rgba(251, 146, 60, 0.18)";
      ctx.lineWidth = 1.5;
      for (const [cx, cy, cw, ch] of [[60, 360, 110, 118], [80, 290, 74, 70], [430, 390, 120, 88], [760, 340, 140, 138], [790, 265, 92, 75]]) {
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeRect(cx, cy, cw, ch);
      }
      // Overhead gantry rail + gently swaying crane hook
      ctx.fillStyle = "rgba(71, 85, 105, 0.38)";
      ctx.fillRect(-40, 56, CW + 120, 10);
      const craneX = 350 + Math.sin(time * 0.45) * 90;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(craneX, 66); ctx.lineTo(craneX, 145);
      ctx.stroke();
      ctx.fillStyle = "rgba(251, 146, 60, 0.55)";
      ctx.fillRect(craneX - 10, 145, 20, 8);
      // Warm sodium bay light cones
      for (const lx of [160, 620]) {
        const cone = ctx.createLinearGradient(lx, 56, lx, 280);
        cone.addColorStop(0, "rgba(251, 146, 60, 0.16)");
        cone.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx - 18, 56); ctx.lineTo(lx + 18, 56);
        ctx.lineTo(lx + 96, 280); ctx.lineTo(lx - 96, 280);
        ctx.closePath(); ctx.fill();
      }
    } else if (t.horizon === "command") {
      ctx.translate(mx * 0.45, 0);
      // Monumental pulsing crimson reactor core column behind citadel arches
      const pulse = 0.24 + Math.sin(time * 2.6) * 0.08;
      const coreGrad = ctx.createLinearGradient(440, 0, 520, 0);
      coreGrad.addColorStop(0, "rgba(239, 68, 68, 0)");
      coreGrad.addColorStop(0.5, `rgba(248, 113, 113, ${pulse.toFixed(2)})`);
      coreGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = coreGrad;
      ctx.fillRect(420, 0, 120, 478);

      // Eclipse halo
      ctx.strokeStyle = "rgba(248, 113, 113, 0.28)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(480, 185, 76, 0, Math.PI * 2);
      ctx.stroke();

      // Diagonal citadel support trusses
      ctx.strokeStyle = "rgba(127, 29, 29, 0.45)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(60, 478); ctx.lineTo(240, 0);
      ctx.moveTo(900, 478); ctx.lineTo(720, 0);
      ctx.stroke();
      // Subtle red alert strobe wash
      const strobe = (0.04 + Math.max(0, Math.sin(time * 1.8)) * 0.05).toFixed(2);
      ctx.fillStyle = `rgba(239, 68, 68, ${strobe})`;
      ctx.fillRect(-40, 0, CW + 120, 478);
    } else if (t.horizon === "ship") {
      ctx.translate(mx * 0.5, 0);

      // Slow-drifting distant starship visible outside the viewports
      const shipX = ((time * 16) % (CW + 260)) - 130;
      const shipY = 92;
      ctx.save();
      ctx.translate(shipX, shipY);
      // Ion engine glow plume
      const eng = ctx.createLinearGradient(-46, 0, -16, 0);
      eng.addColorStop(0, "rgba(56, 189, 248, 0)");
      eng.addColorStop(1, "rgba(125, 211, 252, 0.72)");
      ctx.fillStyle = eng;
      ctx.beginPath();
      ctx.moveTo(-18, -5); ctx.lineTo(-48, 0); ctx.lineTo(-18, 5); ctx.closePath(); ctx.fill();
      // Hull body & panel shading
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-20, -8); ctx.lineTo(20, -7); ctx.lineTo(34, 1); ctx.lineTo(18, 9); ctx.lineTo(-20, 8); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fin & comms antenna
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.moveTo(-14, -8); ctx.lineTo(-22, -16); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
      ctx.beginPath(); ctx.moveTo(8, -7); ctx.lineTo(12, -16); ctx.stroke();
      ctx.fillStyle = Math.sin(time * 5) > 0 ? "#ef4444" : "#7f1d1d";
      ctx.beginPath(); ctx.arc(12, -16, 1.8, 0, Math.PI * 2); ctx.fill();
      // Lit cockpit & hull windows
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(14, -3, 7, 3);
      ctx.fillStyle = "rgba(253, 230, 138, 0.85)";
      ctx.fillRect(-10, -2, 3, 2);
      ctx.fillRect(-4, -2, 3, 2);
      ctx.fillRect(2, -2, 3, 2);
      ctx.restore();

      // Detailed metallic bulkhead panels, rivets, overhead lights & viewports
      for (let x = 20; x < CW + 80; x += 180) {
        // Vertical steel rib column with drop shadow
        ctx.fillStyle = "rgba(4, 8, 16, 0.55)";
        ctx.fillRect(x + 24, 0, 10, 478);
        const ribGrad = ctx.createLinearGradient(x, 0, x + 26, 0);
        ribGrad.addColorStop(0, "#1e293b");
        ribGrad.addColorStop(0.5, "#334155");
        ribGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = ribGrad;
        ctx.fillRect(x, 0, 26, 478);
        // Panel seam lines & rivets
        ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
        for (let ry = 28; ry < 460; ry += 64) {
          ctx.fillRect(x + 5, ry, 2, 2);
          ctx.fillRect(x + 19, ry, 2, 2);
        }

        // Recessed armored viewport with diagonal glass sheen
        ctx.fillStyle = "rgba(96, 165, 250, 0.05)";
        ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x + 48, 62, 108, 64, 6);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(186, 230, 253, 0.14)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x + 62, 118); ctx.lineTo(x + 92, 70);
        ctx.stroke();

        // Overhead hull light strip + soft downward cone
        ctx.fillStyle = "#334155";
        ctx.fillRect(x + 76, 14, 52, 6);
        ctx.fillStyle = "rgba(125, 211, 252, 0.65)";
        ctx.fillRect(x + 82, 18, 40, 2.5);
        const lCone = ctx.createLinearGradient(x + 102, 20, x + 102, 150);
        lCone.addColorStop(0, "rgba(125, 211, 252, 0.1)");
        lCone.addColorStop(1, "rgba(125, 211, 252, 0)");
        ctx.fillStyle = lCone;
        ctx.beginPath();
        ctx.moveTo(x + 80, 20); ctx.lineTo(x + 124, 20);
        ctx.lineTo(x + 150, 150); ctx.lineTo(x + 54, 150);
        ctx.closePath(); ctx.fill();
      }
      // Horizontal cable conduit pipes & antenna node
      ctx.strokeStyle = "rgba(71, 85, 105, 0.55)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 412); ctx.lineTo(CW + 80, 412);
      ctx.moveTo(0, 424); ctx.lineTo(CW + 80, 424);
      ctx.stroke();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(642, 412); ctx.lineTo(642, 378); ctx.stroke();
      ctx.fillStyle = Math.sin(time * 4) > 0 ? "#38bdf8" : "#0c4a6e";
      ctx.beginPath(); ctx.arc(642, 376, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (t.horizon === "asteroid") {
      ctx.translate(mx * 0.6, 0);
      // Jagged rock silhouettes & glowing amber ore veins
      ctx.fillStyle = "rgba(42, 26, 16, 0.58)";
      ctx.beginPath();
      ctx.moveTo(-40, 478);
      ctx.lineTo(90, 250);
      ctx.lineTo(230, 320);
      ctx.lineTo(390, 210);
      ctx.lineTo(600, 330);
      ctx.lineTo(810, 230);
      ctx.lineTo(1040, 478);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.24)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(110, 360); ctx.lineTo(145, 315); ctx.lineTo(175, 330);
      ctx.moveTo(640, 380); ctx.lineTo(685, 320); ctx.lineTo(720, 345);
      ctx.stroke();
    } else if (t.horizon === "wreck") {
      ctx.translate(mx * 0.5, 0);
      // Tilted derelict hull beams & purple rift
      const rift = ctx.createRadialGradient(480, 170, 10, 480, 170, 140);
      rift.addColorStop(0, "rgba(192, 132, 252, 0.22)");
      rift.addColorStop(1, "rgba(192, 132, 252, 0)");
      ctx.fillStyle = rift;
      ctx.beginPath();
      ctx.arc(480, 170, 140, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(168, 85, 247, 0.22)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(80, 20); ctx.lineTo(290, 478);
      ctx.moveTo(860, 40); ctx.lineTo(660, 478);
      ctx.stroke();
    }
    ctx.restore();

    // Gentle drifting atmospheric dust / bio-spores
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const dx = ((i * 73 + time * (8 + (i % 5) * 3)) % (CW + 40)) - 20;
      const dy = ((i * 59 + Math.sin(time * 0.8 + i) * 18) % 440) + 20;
      ctx.fillStyle = t.horizon === "greenhouse"
        ? "rgba(110, 231, 183, 0.28)"
        : "rgba(226, 232, 240, 0.16)";
      ctx.beginPath();
      ctx.arc(dx, dy, 1.3 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle sector stencil
    ctx.save();
    ctx.font = "600 11px 'JetBrains Mono', monospace";
    ctx.fillStyle = t.platTop;
    ctx.globalAlpha = 0.42;
    ctx.textAlign = "right";
    ctx.fillText(t.label, CW - 20, 26);
    ctx.restore();
  }

  function drawAstronaut(p, isGhost) {
    const blend = sim.ghostBlend !== undefined ? sim.ghostBlend : (isGhost ? 1 : 0);
    const cx = p.x + p.w / 2;
    const baseY = p.y + p.h;
    const f = p.facing;
    const crouch = p.crouching;
    const airborne = !p.onGround && !p.climbing;
    const rising = airborne && p.vy < -40;
    const falling = airborne && p.vy > 40;
    const moving = Math.abs(p.vx) > 8 && p.onGround && !p.climbing;
    const phase = p.walkPhase;
    const speedFactor = p.running ? 1.4 : 1;

    // 1. Subtle Ghost Mode / sprint afterimages
    if (sim.trail && sim.trail.length > 0) {
      for (const tr of sim.trail) {
        const a = (tr.life / tr.maxLife) * (tr.ghost ? 0.24 : 0.12);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = tr.ghost ? "#38bdf8" : "#cbd5e1";
        ctx.beginPath();
        ctx.roundRect(tr.x - 8, tr.y - tr.h + 10, 16, tr.h - 14, 6);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(tr.x, tr.y - tr.h + 9, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Ground contact shadow (shrinks softly with height above ground)
    const groundY = 478;
    const heightAbove = Math.max(0, groundY - baseY);
    if (p.onGround) {
      ctx.save();
      ctx.fillStyle = blend > 0.3 ? "rgba(56, 189, 248, 0.2)" : "rgba(0, 0, 0, 0.44)";
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 1, crouch ? 16 : 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (heightAbove < 140) {
      const sScale = Math.max(0.25, 1 - heightAbove / 150);
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 * sScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 1, 13 * sScale, 3.5 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();

    // Smooth holographic blue glow blend for Ghost Mode
    const alpha = 1 - blend * 0.46 + (blend > 0.2 ? Math.sin(sim.time * 7) * 0.05 * blend : 0);
    ctx.globalAlpha = Math.max(0.38, Math.min(1, alpha));
    if (blend > 0.05) {
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 18 * blend;
    }

    const suitLight = blend > 0.45 ? "#93c5fd" : "#f8fafc";
    const suitMid = blend > 0.45 ? "#60a5fa" : "#cbd5e1";
    const suitDark = blend > 0.45 ? "#2563eb" : "#64748b";
    const accent = blend > 0.45 ? "#e0f2fe" : "#38bdf8";

    // Pose parameters for Walk / Run / Jump / Crouch / Climb
    const legSwing = moving ? Math.sin(phase) * (p.running ? 11.5 : 7) : 0;
    const armSwing = moving ? -Math.sin(phase) * (p.running ? 9 : 5.5) : 0;
    const bob = moving
      ? Math.abs(Math.cos(phase)) * (p.running ? 2.8 : 1.5)
      : airborne ? 0 : Math.sin(sim.time * 2.2) * 0.7;
    const lean = moving
      ? f * (p.running ? 0.17 : 0.06)
      : crouch ? f * 0.16
      : rising ? f * 0.08
      : falling ? -f * 0.04
      : 0;

    ctx.translate(cx, baseY - bob);
    ctx.rotate(lean);

    const torsoTop = crouch ? -24 : -35;
    const torsoH = crouch ? 13 : 18;
    const hipY = torsoTop + torsoH;
    const headY = torsoTop - 7;

    // Thruster puff when jumping upward
    if (rising) {
      const puff = 7 + Math.sin(sim.time * 32) * 3;
      ctx.save();
      ctx.fillStyle = blend > 0.4 ? "rgba(125, 211, 252, 0.7)" : "rgba(56, 189, 248, 0.8)";
      ctx.beginPath();
      ctx.moveTo(f === 1 ? -11 : 7, torsoTop + 15);
      ctx.lineTo(f === 1 ? -8 : 9, torsoTop + 15 + puff);
      ctx.lineTo(f === 1 ? -5 : 12, torsoTop + 15);
      ctx.fill();
      ctx.restore();
    }

    // Back arm (for natural two-arm walk/run/jump depth)
    const backArmEndX = rising ? -f * 8 : falling ? -f * 10 : crouch ? f * 3 : -f * 2 - armSwing * 0.75;
    const backArmEndY = rising ? torsoTop - 3 : falling ? torsoTop + 2 : crouch ? torsoTop + 13 : torsoTop + 13;
    ctx.strokeStyle = suitMid;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-f * 2, torsoTop + 4);
    ctx.lineTo(backArmEndX, backArmEndY);
    ctx.stroke();

    // Back leg
    const backKneeX = rising ? f * 4 : falling ? -f * 3 : crouch ? f * 5 : -f * 1 - legSwing * 0.65;
    const backKneeY = rising ? hipY + 4 : crouch ? hipY + 3 : hipY + 8;
    const backFootX = rising ? -f * 5 : falling ? -f * 4 : crouch ? -f * 4 : -f * 1 - legSwing;
    const backFootY = rising ? -9 : falling ? -2 : crouch ? -2 : -3;

    ctx.strokeStyle = suitMid;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-f * 1, hipY);
    ctx.lineTo(backKneeX, backKneeY);
    ctx.lineTo(backFootX, backFootY);
    ctx.stroke();
    ctx.fillStyle = suitDark;
    ctx.beginPath();
    ctx.roundRect(backFootX - (f === 1 ? 3 : 6), backFootY - 2, 9, 5, 2);
    ctx.fill();

    // Life-support backpack (PLSS)
    ctx.fillStyle = suitMid;
    ctx.strokeStyle = suitDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(f === 1 ? -13 : 4, torsoTop + 1, 9, crouch ? 11 : 15, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = blend > 0.4 ? "#7dd3fc" : (Math.sin(sim.time * 4) > 0 ? "#34d399" : "#0ea5e9");
    ctx.fillRect(f === 1 ? -11 : 8, torsoTop + 4, 2.5, 2.5);

    // Front leg
    const frontKneeX = rising ? f * 8 : falling ? f * 5 : crouch ? f * 7 : f * 2 + legSwing * 0.7;
    const frontKneeY = rising ? hipY + 2 : crouch ? hipY + 2 : hipY + 8;
    const frontFootX = rising ? f * 2 : falling ? f * 5 : crouch ? f * 4 : f * 1 + legSwing;
    const frontFootY = rising ? -11 : falling ? -1 : crouch ? -2 : -3;

    ctx.strokeStyle = suitLight;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(f * 1, hipY);
    ctx.lineTo(frontKneeX, frontKneeY);
    ctx.lineTo(frontFootX, frontFootY);
    ctx.stroke();
    // Knee pad
    ctx.fillStyle = suitDark;
    ctx.beginPath();
    ctx.arc(frontKneeX, frontKneeY, 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Boot
    ctx.fillStyle = suitDark;
    ctx.beginPath();
    ctx.roundRect(frontFootX - (f === 1 ? 3 : 6), frontFootY - 2, 9.5, 5, 2);
    ctx.fill();

    // Torso
    ctx.fillStyle = suitLight;
    ctx.strokeStyle = suitMid;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-7.5, torsoTop, 15, torsoH, 4.5);
    ctx.fill();
    ctx.stroke();
    // Chest harness & stripe
    ctx.fillStyle = suitDark;
    ctx.fillRect(-5, torsoTop + 3, 10, 2.2);
    ctx.fillStyle = accent;
    ctx.fillRect(f === 1 ? 1.5 : -4.5, torsoTop + 7, 3, 4);

    // Front arm
    const frontHandX = p.climbing
      ? f * 6
      : rising ? f * 10
      : falling ? f * 11
      : crouch ? f * 8
      : f * 6 + armSwing * speedFactor * 0.55;
    const frontHandY = p.climbing
      ? torsoTop - 6 + Math.sin(sim.time * 10) * 4
      : rising ? torsoTop - 5
      : falling ? torsoTop + 1
      : crouch ? torsoTop + 11
      : torsoTop + 13;

    ctx.strokeStyle = suitLight;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(f * 1, torsoTop + 4);
    ctx.lineTo(f * 4 + (moving ? armSwing * 0.35 : 0), torsoTop + 8);
    ctx.lineTo(frontHandX, frontHandY);
    ctx.stroke();
    ctx.fillStyle = suitDark;
    ctx.beginPath();
    ctx.arc(frontHandX, frontHandY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Neck ring
    ctx.fillStyle = suitDark;
    ctx.fillRect(-5.5, torsoTop - 2, 11, 3);

    // Helmet
    ctx.fillStyle = suitLight;
    ctx.strokeStyle = suitMid;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, headY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Reflective helmet visor
    const vx = f === 1 ? -1 : -8.5;
    const visorGrad = ctx.createLinearGradient(vx, headY - 4, vx + 9, headY + 4);
    visorGrad.addColorStop(0, blend > 0.4 ? "#bae6fd" : "#0ea5e9");
    visorGrad.addColorStop(0.55, blend > 0.4 ? "#38bdf8" : "#0c4a6e");
    visorGrad.addColorStop(1, "#082f49");
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.roundRect(vx, headY - 4.2, 9.5, 7.6, 3.2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.ellipse(vx + (f === 1 ? 6 : 3.2), headY - 1.8, 2.2, 1.1, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Animated Ghost Mode holographic scanline, outer ring & low-time warning
    if (blend > 0.08) {
      const secLeft = Math.max(0, sim.energy / levelDef.drainRate);
      const lowWarn = sim.ghostMode && secLeft <= 2.5;
      const scanY = -p.h + ((sim.time * 48) % p.h);
      ctx.strokeStyle = lowWarn
        ? `rgba(251, 191, 36, ${(0.8 * blend).toFixed(2)})`
        : `rgba(186, 230, 253, ${(0.65 * blend).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, scanY);
      ctx.lineTo(13, scanY);
      ctx.stroke();

      ctx.strokeStyle = lowWarn
        ? `rgba(248, 113, 113, ${(0.75 * blend).toFixed(2)})`
        : `rgba(125, 211, 252, ${(0.55 * blend).toFixed(2)})`;
      ctx.lineWidth = lowWarn ? 2.0 : 1.3;
      ctx.beginPath();
      ctx.arc(0, -p.h / 2, Math.max(21, p.h / 2 + 5) + Math.sin(sim.time * (lowWarn ? 14 : 5)) * 1.6, 0, Math.PI * 2);
      ctx.stroke();

      if (sim.ghostMode) {
        ctx.globalAlpha = 0.95;
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = lowWarn ? "#fbbf24" : "#7dd3fc";
        ctx.fillText(lowWarn ? `CLOAK ${secLeft.toFixed(1)}s!` : `${secLeft.toFixed(1)}s`, 0, -p.h - 12);
      }
    }

    ctx.restore();
  }

  function render() {
    if (!levelDef || !sim) return;
    const t = levelDef.theme;
    drawBackground(t);

    // Ladders (dual steel rails + rungs + mounting brackets)
    for (const lad of levelDef.ladders) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(lad.x - 3, lad.y, 4, lad.h);
      ctx.fillRect(lad.x + 23, lad.y, 4, lad.h);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(lad.x - 2, lad.y, 2, lad.h);
      ctx.fillRect(lad.x + 24, lad.y, 2, lad.h);
      for (let ry = lad.y + 12; ry < lad.y + lad.h; ry += 18) {
        ctx.fillStyle = "#475569";
        ctx.fillRect(lad.x, ry, 24, 3);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(lad.x, ry, 24, 1);
      }
    }

    // Solid metal walkway platforms with texture, edge lighting, and rivets
    for (const plat of levelDef.platforms) {
      // Soft underside drop shadow
      if (plat.y < 470) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(plat.x + 4, plat.y + plat.h, plat.w - 8, 8);
      }
      // Body metallic gradient
      const pGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      pGrad.addColorStop(0, t.plat);
      pGrad.addColorStop(1, "#0b0f17");
      ctx.fillStyle = pGrad;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      // Panel seams & diagonal grating texture
      ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1;
      for (let px = plat.x + 32; px < plat.x + plat.w; px += 48) {
        ctx.beginPath();
        ctx.moveTo(px, plat.y + 3);
        ctx.lineTo(px, plat.y + plat.h);
        ctx.stroke();
      }
      // Rivets along top deck rim
      ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      for (let rx = plat.x + 12; rx < plat.x + plat.w - 8; rx += 32) {
        ctx.fillRect(rx, plat.y + 7, 2, 2);
      }
      // Crisp top walkway edge light
      ctx.fillStyle = t.platTop;
      ctx.fillRect(plat.x, plat.y, plat.w, 3);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(plat.x, plat.y, plat.w, 1);
    }

    // Moving metal platforms
    for (const mp of sim.movingPlatforms) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(mp.x, mp.y, mp.w, 3);
      ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
      ctx.fillRect(mp.x + 12, mp.y + mp.h, 18, 4);
      ctx.fillRect(mp.x + mp.w - 30, mp.y + mp.h, 18, 4);
    }

    // Timed airlock gates
    for (const tg of sim.timedGates) {
      ctx.save();
      if (!tg.isOpen) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.fillRect(tg.x, tg.y, tg.w, tg.h);
        ctx.strokeRect(tg.x, tg.y, tg.w, tg.h);
        // Hazard chevrons
        ctx.fillStyle = "rgba(245, 158, 11, 0.65)";
        for (let gy = tg.y + 8; gy < tg.y + tg.h - 6; gy += 16) {
          ctx.fillRect(tg.x + 3, gy, tg.w - 6, 5);
        }
      } else {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(tg.x + 2, tg.y, tg.w - 4, tg.h);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Moving alien plants (bioluminescent hazard vines)
    for (const ap of sim.alienPlants) {
      ctx.save();
      const midX = (ap.x + ap.tipX) / 2;
      const midY = (ap.y + ap.tipY) / 2;
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ap.x, ap.y);
      ctx.quadraticCurveTo(midX, midY + 12, ap.tipX, ap.tipY);
      ctx.stroke();

      ctx.fillStyle = "#a855f7";
      ctx.shadowColor = "#c084fc";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(ap.tipX, ap.tipY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.arc(ap.tipX, ap.tipY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Detailed Airlock Door
    const al = levelDef.airlock;
    const open = isAirlockUnlocked();
    ctx.save();
    // Outer heavy frame
    ctx.fillStyle = "#18212e";
    ctx.strokeStyle = open ? "#34d399" : "#64748b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(al.x - 4, al.y - 6, al.w + 8, al.h + 6, 7);
    ctx.fill();
    ctx.stroke();
    // Inner sliding bulkhead panels
    ctx.fillStyle = open ? "#0b2e22" : "#0f172a";
    ctx.fillRect(al.x + 2, al.y + 2, al.w - 4, al.h - 4);
    if (!open) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(al.x + al.w / 2, al.y + 4);
      ctx.lineTo(al.x + al.w / 2, al.y + al.h - 4);
      ctx.stroke();
      // Hazard stripe bottom
      ctx.fillStyle = "rgba(245, 158, 11, 0.55)";
      ctx.fillRect(al.x + 4, al.y + al.h - 9, al.w - 8, 4);
    } else {
      const glow = ctx.createRadialGradient(al.x + al.w / 2, al.y + al.h / 2, 4, al.x + al.w / 2, al.y + al.h / 2, 34);
      glow.addColorStop(0, "rgba(52, 211, 153, 0.45)");
      glow.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(al.x + 2, al.y + 2, al.w - 4, al.h - 4);
    }
    // Status header light
    ctx.fillStyle = open ? "#34d399" : "#f59e0b";
    ctx.shadowColor = open ? "#34d399" : "#f59e0b";
    ctx.shadowBlur = 8;
    ctx.fillRect(al.x + 8, al.y - 3, al.w - 16, 3.5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = open ? "#34d399" : "#cbd5e1";
    ctx.font = "600 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(open ? "OPEN" : "LOCK", al.x + al.w / 2, al.y + al.h / 2 + 3);
    ctx.restore();

    // Detailed Switches
    for (const sw of sim.switches) {
      ctx.save();
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = sw.active ? "#34d399" : "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sw.x - 11, sw.y - 14, 22, 28, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sw.active ? "#34d399" : "#f59e0b";
      ctx.shadowColor = sw.active ? "#34d399" : "#f59e0b";
      ctx.shadowBlur = 8;
      ctx.fillRect(sw.x - 5, sw.active ? sw.y - 9 : sw.y + 2, 10, 6);
      ctx.shadowBlur = 0;
      if (!sw.active && Math.hypot(sim.player.x + 12 - sw.x, sim.player.y + 24 - sw.y) < 52) {
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = sim.ghostMode ? "#f87171" : "#fff";
        ctx.fillText(sim.ghostMode ? "UNCLOAK" : "[E] USE", sw.x, sw.y - 20);
      }
      ctx.restore();
    }

    // Collectible Sci-Fi Energy Canisters / Relics
    for (const it of sim.items) {
      if (it.collected) continue;
      const bob = Math.sin(sim.time * 3.2) * 4;
      ctx.save();
      ctx.translate(it.x, it.y + bob);
      ctx.strokeStyle = "rgba(124, 232, 255, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + Math.sin(sim.time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#0ea5e9";
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.6;
      ctx.shadowColor = "#7ce8ff";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(-6, -8, 12, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(-3, -4, 6, 4);
      ctx.restore();
    }

    // Detailed Realistic 2D CCTV Cameras with bracket, metal body, glass lens, warning LED & soft scanning beam
    for (const c of sim.cameras) {
      ctx.save();
      // Multi-stop soft scanning beam
      const bGrad = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.range);
      bGrad.addColorStop(0, "rgba(248, 113, 113, 0.36)");
      bGrad.addColorStop(0.65, "rgba(248, 113, 113, 0.15)");
      bGrad.addColorStop(1, "rgba(248, 113, 113, 0)");
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.arc(c.x, c.y, c.range, c.curAngle - 0.28, c.curAngle + 0.28);
      ctx.closePath();
      ctx.fillStyle = bGrad;
      ctx.fill();

      // Subtle dashed scan edge lines for clear hazard readability
      ctx.strokeStyle = "rgba(248, 113, 113, 0.36)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + Math.cos(c.curAngle - 0.28) * c.range, c.y + Math.sin(c.curAngle - 0.28) * c.range);
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + Math.cos(c.curAngle + 0.28) * c.range, c.y + Math.sin(c.curAngle + 0.28) * c.range);
      ctx.stroke();
      ctx.setLineDash([]);

      // Mounting plate & pivot arm (fixed against wall/ceiling/floor)
      const isFloor = c.mount === "floor";
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(c.x - 9, isFloor ? c.y - 2 : c.y - 12, 18, 6, 1.5);
      ctx.fill();
      ctx.stroke();
      // Pivot neck bolt
      ctx.fillStyle = "#475569";
      ctx.fillRect(c.x - 2.5, isFloor ? c.y - 6 : c.y - 6, 5, 8);

      // Angled CCTV cylindrical housing
      ctx.translate(c.x, c.y);
      ctx.rotate(c.curAngle);
      // Soft drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.beginPath();
      ctx.roundRect(-8, -4.5, 21, 13, 3);
      ctx.fill();
      // Shaded metallic housing
      const camGrad = ctx.createLinearGradient(0, -7, 0, 7);
      camGrad.addColorStop(0, "#cbd5e1");
      camGrad.addColorStop(0.45, "#475569");
      camGrad.addColorStop(1, "#1e293b");
      ctx.fillStyle = camGrad;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-9, -6.5, 19, 13, 2.5);
      ctx.fill();
      ctx.stroke();
      // Protective top sun/glare hood
      ctx.fillStyle = "#334155";
      ctx.fillRect(6, -7.5, 7, 3);
      // Panel seam & side vents
      ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
      ctx.fillRect(-5, -4, 1.5, 8);
      ctx.fillRect(-2, -4, 1.5, 8);

      // Multi-ring glass lens barrel
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(10.5, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Active red recording sensor core + tiny glass highlight
      const ledOn = Math.sin(sim.time * 5.5) > -0.2;
      ctx.fillStyle = ledOn ? "#ef4444" : "#7f1d1d";
      ctx.shadowColor = ledOn ? "#ef4444" : "transparent";
      ctx.shadowBlur = ledOn ? 8 : 0;
      ctx.beginPath();
      ctx.arc(10.5, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      ctx.beginPath();
      ctx.arc(9.5, -1.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
      // Body status LED
      ctx.fillStyle = ledOn ? "#f87171" : "#450a0a";
      ctx.beginPath();
      ctx.arc(3, -3.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Detailed Laser Emitters + multi-layered beam
    for (const ls of sim.lasers) {
      if (ls.active) {
        ctx.save();
        ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(ls.curX, ls.y);
        ctx.lineTo(ls.curX, ls.y + ls.h);
        ctx.stroke();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ls.curX, ls.y);
        ctx.lineTo(ls.curX, ls.y + ls.h);
        ctx.stroke();
        ctx.strokeStyle = "#fee2e2";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ls.curX, ls.y);
        ctx.lineTo(ls.curX, ls.y + ls.h);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.2)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(ls.curX, ls.y);
        ctx.lineTo(ls.curX, ls.y + ls.h);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Bolted emitter housings
      for (const ey of [ls.y - 6, ls.y + ls.h - 4]) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(ls.curX - 10, ey, 20, 10, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ls.active ? "#ef4444" : "#475569";
        ctx.fillRect(ls.curX - 4, ey + 3, 8, 3);
      }
    }

    // Armored Guards
    for (const g of sim.guards) {
      ctx.save();
      const vGrad = ctx.createLinearGradient(g.x, g.y - 30, g.x + g.dir * g.vision, g.y - 30);
      vGrad.addColorStop(0, "rgba(251, 191, 36, 0.26)");
      vGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 36);
      ctx.lineTo(g.x + g.dir * g.vision, g.y - 54);
      ctx.lineTo(g.x + g.dir * g.vision, g.y - 6);
      ctx.closePath();
      ctx.fill();

      const swing = Math.sin(g.walkPhase) * 5;
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 1, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(g.x - 2, g.y - 17); ctx.lineTo(g.x - 2 + swing, g.y - 3);
      ctx.moveTo(g.x + 2, g.y - 17); ctx.lineTo(g.x + 2 - swing, g.y - 3);
      ctx.stroke();
      // Armor torso
      ctx.fillStyle = "#b45309";
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(g.x - 8.5, g.y - 33, 17, 17, 4);
      ctx.fill();
      ctx.stroke();
      // Helmet + red visor
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(g.x, g.y - 40, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(g.dir === 1 ? g.x : g.x - 7, g.y - 43, 7, 4.5);
      ctx.restore();
    }

    // Realistic 2D Sci-Fi Patrol Drones with metal bodies, spinning rotors, sensors, lights & shadows
    for (const d of sim.drones) {
      const hover = Math.sin(sim.time * 4 + d.x * 0.03) * 4;
      const dy = d.y + hover;
      const tilt = d.dir * 0.07;
      const spin = Math.sin(sim.time * 38 + d.x);

      ctx.save();
      // Soft shadow cast on main deck below drone
      const heightBelow = Math.max(0, 478 - dy);
      if (heightBelow < 360) {
        const sScale = Math.max(0.32, 1 - heightBelow / 420);
        ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 * sScale).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(d.x, 479, 26 * sScale, 4.5 * sScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft downward scanning cone with subtle dashed edge rays
      const dGrad = ctx.createLinearGradient(d.x, dy + 10, d.x, dy + d.vision);
      dGrad.addColorStop(0, "rgba(248, 113, 113, 0.34)");
      dGrad.addColorStop(0.7, "rgba(248, 113, 113, 0.12)");
      dGrad.addColorStop(1, "rgba(248, 113, 113, 0)");
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(d.x, dy + 10);
      ctx.lineTo(d.x - 32, dy + d.vision);
      ctx.lineTo(d.x + 32, dy + d.vision);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(248, 113, 113, 0.32)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(d.x, dy + 10); ctx.lineTo(d.x - 32, dy + d.vision);
      ctx.moveTo(d.x, dy + 10); ctx.lineTo(d.x + 32, dy + d.vision);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(d.x, dy);
      ctx.rotate(tilt);

      // Dual angled rotor outrigger arms
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, -1); ctx.lineTo(-28, -6);
      ctx.moveTo(14, -1); ctx.lineTo(28, -6);
      ctx.stroke();

      // Rotor motor pods
      for (const rx of [-28, 28]) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(rx - 4, -9, 8, 6, 1.5);
        ctx.fill();
        ctx.stroke();

        // Visible spinning rotor blur disc + blades
        ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
        ctx.beginPath();
        ctx.ellipse(rx, -10.5, 13, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.72)";
        ctx.lineWidth = 1.6;
        const bw = 5 + Math.abs(spin) * 8;
        ctx.beginPath();
        ctx.moveTo(rx - bw, -10.5);
        ctx.lineTo(rx + bw, -10.5);
        ctx.stroke();

        // Tiny navigation strobe under each rotor pod
        const navOn = Math.sin(sim.time * 6) > 0;
        ctx.fillStyle = rx < 0
          ? (navOn ? "#ef4444" : "#7f1d1d")
          : (navOn ? "#22c55e" : "#14532d");
        ctx.beginPath();
        ctx.arc(rx, -2.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft flickering hover thruster jets under main hull
      const flame = 5 + Math.sin(sim.time * 26) * 2.2;
      ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
      ctx.beginPath();
      ctx.moveTo(-12, 8); ctx.lineTo(-9, 8 + flame); ctx.lineTo(-6, 8);
      ctx.moveTo(6, 8); ctx.lineTo(9, 8 + flame); ctx.lineTo(12, 8);
      ctx.fill();

      // Drop shadow under hull belly
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 21, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Armored layered metallic hull body
      const hullGrad = ctx.createLinearGradient(0, -11, 0, 10);
      hullGrad.addColorStop(0, "#cbd5e1");
      hullGrad.addColorStop(0.45, "#475569");
      hullGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Panel seam & tiny metal rivets
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-16, 1); ctx.lineTo(16, 1);
      ctx.stroke();
      ctx.fillStyle = "rgba(226, 232, 240, 0.45)";
      ctx.fillRect(-10, -4, 1.5, 1.5);
      ctx.fillRect(0, -4, 1.5, 1.5);
      ctx.fillRect(10, -4, 1.5, 1.5);

      // Dorsal stabilizer fin + tiny comms antenna with warning LED
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-7, -14, 14, 5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.75)";
      ctx.beginPath();
      ctx.moveTo(-3 * d.dir, -14); ctx.lineTo(-5 * d.dir, -21);
      ctx.stroke();
      ctx.fillStyle = Math.sin(sim.time * 5.5) > 0 ? "#f87171" : "#7f1d1d";
      ctx.beginPath();
      ctx.arc(-5 * d.dir, -21, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Underside scanner gimbal dome
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 8, 4.2, 0, Math.PI);
      ctx.fill();
      ctx.stroke();

      // Forward-facing multi-ring optical sensor eye + glass glint
      const ex = d.dir * 10;
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ex, 0.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ef4444";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(ex, 0.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
      ctx.beginPath();
      ctx.arc(ex - 1, -0.8, 1.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Player Astronaut
    drawAstronaut(sim.player, sim.ghostMode);

    // Level 4 Abandoned Ship: dark power-out veil until Power Cell is collected + checklist
    if (levelDef.id === 4) {
      const hasCell = sim.items.length > 0 && sim.items[0].collected;
      const switchOn = sim.switches.length > 0 && sim.switches[0].active;

      if (!hasCell) {
        // Subtle emergency darkness with soft suit light around the astronaut
        ctx.save();
        const px = sim.player.x + sim.player.w / 2;
        const py = sim.player.y + sim.player.h / 2;
        const dark = ctx.createRadialGradient(px, py, 55, px, py, 340);
        dark.addColorStop(0, "rgba(2, 6, 16, 0.0)");
        dark.addColorStop(0.55, "rgba(2, 6, 16, 0.34)");
        dark.addColorStop(1, "rgba(2, 6, 16, 0.62)");
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, CW, CH);
        ctx.restore();
      }

      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = hasCell ? "rgba(52, 211, 153, 0.85)" : "rgba(124, 232, 255, 0.9)";
      ctx.fillText(hasCell ? "POWER RESTORED" : "POWER CELL [E]", 350, 308);
      ctx.fillStyle = switchOn ? "rgba(52, 211, 153, 0.85)" : hasCell ? "rgba(245, 158, 11, 0.9)" : "rgba(148, 163, 184, 0.6)";
      ctx.fillText(switchOn ? "SWITCH ON" : "AIRLOCK SWITCH [E]", 600, 250);
      ctx.fillStyle = switchOn ? "rgba(52, 211, 153, 0.9)" : "rgba(96, 165, 250, 0.7)";
      ctx.fillText(switchOn ? "ESCAPE →" : "LOCKED", 825, 200);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Find Power Cell (visible + E)", done: hasCell },
        { label: "Activate Airlock Switch (E)", done: switchOn },
        { label: "Escape through Airlock", done: false }
      ];
      ctx.fillStyle = "rgba(6, 12, 24, 0.82)";
      ctx.strokeStyle = hasCell ? "rgba(52, 211, 153, 0.42)" : "rgba(96, 165, 250, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 248, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = hasCell ? "#34d399" : "#60a5fa";
      ctx.fillText(hasCell ? "ABANDONED SHIP — POWER ON" : "ABANDONED SHIP — POWER OFF", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.82)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }

    // Level 5 Alien Greenhouse objective card & valve signposts
    if (levelDef.id === 5) {
      const s1 = sim.switches[0] && sim.switches[0].active;
      const s2 = sim.switches[1] && sim.switches[1].active;
      const both = s1 && s2;
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = s1 ? "rgba(52, 211, 153, 0.9)" : "rgba(245, 158, 11, 0.88)";
      ctx.fillText(s1 ? "VALVE A ✓" : "VALVE A [E]", 180, 160);
      ctx.fillStyle = s2 ? "rgba(52, 211, 153, 0.9)" : "rgba(245, 158, 11, 0.88)";
      ctx.fillText(s2 ? "VALVE B ✓" : "VALVE B [E]", 685, 320);
      ctx.fillStyle = both ? "rgba(52, 211, 153, 0.9)" : "rgba(148, 163, 184, 0.65)";
      ctx.fillText(both ? "EXIT OPEN →" : "2 SWITCHES", 825, 200);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Activate Valve A (visible + E)", done: s1 },
        { label: "Activate Valve B (visible + E)", done: s2 },
        { label: "Exit through unlocked Airlock", done: false }
      ];
      ctx.fillStyle = "rgba(5, 18, 13, 0.82)";
      ctx.strokeStyle = "rgba(52, 211, 153, 0.38)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 248, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#34d399";
      ctx.fillText("ALIEN GREENHOUSE — HARD", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.82)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }

    // Level 6 Cargo Bay objective card & signposts
    if (levelDef.id === 6) {
      const s1 = sim.switches[0] && sim.switches[0].active;
      const i1 = sim.items[0] && sim.items[0].collected;
      const ready = s1 && i1;
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = s1 ? "rgba(52, 211, 153, 0.9)" : "rgba(251, 146, 60, 0.9)";
      ctx.fillText(s1 ? "CRANE LOCK ✓" : "CRANE LOCK [E]", 255, 270);
      ctx.fillStyle = i1 ? "rgba(52, 211, 153, 0.9)" : "rgba(124, 232, 255, 0.9)";
      ctx.fillText(i1 ? "MANIFEST ✓" : "MANIFEST [E]", 860, 424);
      ctx.fillStyle = "rgba(245, 158, 11, 0.78)";
      ctx.fillText("TIMED GATE", 728, 360);
      ctx.fillText("TIMED GATE", 738, 80);
      ctx.fillStyle = ready ? "rgba(52, 211, 153, 0.9)" : "rgba(251, 146, 60, 0.78)";
      ctx.fillText(ready ? "EXIT OPEN →" : "LOCKED", 830, 174);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Activate Crane Lock (E)", done: s1 },
        { label: "Collect Manifest (E)", done: i1 },
        { label: "Time airlocks & escape", done: false }
      ];
      ctx.fillStyle = "rgba(12, 13, 18, 0.84)";
      ctx.strokeStyle = "rgba(251, 146, 60, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 238, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#fb923c";
      ctx.fillText("CARGO BAY — TIGHT CLOAK", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.82)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }

    // Level 7 Command Station final escape objective card & signposts
    if (levelDef.id === 7) {
      const s1 = sim.switches[0] && sim.switches[0].active;
      const s2 = sim.switches[1] && sim.switches[1].active;
      const s3 = sim.switches[2] && sim.switches[2].active;
      const swCount = [s1, s2, s3].filter(Boolean).length;
      const allSw = swCount === 3;
      const hasKey = sim.items[0] && sim.items[0].collected;
      const ready = allSw && hasKey;

      ctx.save();
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = s1 ? "rgba(52, 211, 153, 0.9)" : "rgba(248, 113, 113, 0.88)";
      ctx.fillText(s1 ? "REACTOR A ✓" : "REACTOR A [E]", 245, 140);
      ctx.fillStyle = s2 ? "rgba(52, 211, 153, 0.9)" : "rgba(248, 113, 113, 0.88)";
      ctx.fillText(s2 ? "REACTOR B ✓" : "REACTOR B [E]", 470, 499);
      ctx.fillStyle = s3 ? "rgba(52, 211, 153, 0.9)" : "rgba(248, 113, 113, 0.88)";
      ctx.fillText(s3 ? "OVERRIDE ✓" : "OVERRIDE [E]", 786, 310);
      ctx.fillStyle = hasKey ? "rgba(52, 211, 153, 0.9)" : "rgba(124, 232, 255, 0.9)";
      ctx.fillText(hasKey ? "KEY ✓" : "ESCAPE KEY [E]", 470, 216);
      ctx.fillStyle = "rgba(245, 158, 11, 0.78)";
      ctx.fillText("TIMED GATE", 839, 58);
      ctx.fillStyle = ready ? "rgba(52, 211, 153, 0.95)" : "rgba(248, 113, 113, 0.82)";
      ctx.fillText(ready ? "ESCAPE POD →" : "POD LOCKED", 906, 86);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: `Activate switches (${swCount}/3)`, done: allSw },
        { label: "Collect Escape Key (E)", done: hasKey },
        { label: "Reach Extraction Pod", done: false }
      ];
      ctx.fillStyle = "rgba(19, 7, 11, 0.84)";
      ctx.strokeStyle = "rgba(248, 113, 113, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 248, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#f87171";
      ctx.fillText("COMMAND STATION — FINAL ESCAPE", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.84)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }

    // Level 1 Training Deck subtle floor guides & compact practice checklist
    if (levelDef.id === 1 && sim.training) {
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(52, 211, 153, 0.55)";
      ctx.fillText("SAFE ZONE", 140, 466);
      ctx.fillStyle = "rgba(248, 113, 113, 0.55)";
      ctx.fillText("CAMERA ZONE", 580, 466);
      ctx.fillStyle = "rgba(52, 211, 153, 0.72)";
      ctx.fillText("EXIT →", 830, 466);

      // Compact training checklist in top-left of canvas
      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Walk around (A / D)", done: sim.training.walked },
        { label: "Turn Ghost Mode ON (G)", done: sim.training.cloakOn },
        { label: "Turn Ghost Mode OFF (G)", done: sim.training.cloakOff }
      ];
      ctx.fillStyle = "rgba(6, 12, 22, 0.78)";
      ctx.strokeStyle = "rgba(124, 232, 255, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 216, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(124, 232, 255, 0.85)";
      ctx.fillText("TRAINING DECK — NO PRESSURE", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.78)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });

      if (sim.training.cameraWarn > 0) {
        ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("DETECTED — PRESS G FOR GHOST MODE", CW / 2, 40);
      }
      ctx.restore();
    }

    // Level 2 Moon Base clear floor signposts & compact objective card
    if (levelDef.id === 2 && sim.training) {
      const switchDone = sim.switches.length > 0 && sim.switches[0].active;
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
      ctx.fillText("START", 96, 499);
      ctx.fillStyle = "rgba(248, 113, 113, 0.78)";
      ctx.fillText("SLOW LASER", 370, 499);
      ctx.fillStyle = "rgba(52, 211, 153, 0.8)";
      ctx.fillText("SAFE SPOT", 468, 499);
      ctx.fillStyle = switchDone ? "rgba(52, 211, 153, 0.8)" : "rgba(245, 158, 11, 0.8)";
      ctx.fillText(switchDone ? "SWITCH ON" : "SWITCH [E]", 560, 428);
      ctx.fillStyle = "rgba(52, 211, 153, 0.75)";
      ctx.fillText("EXIT →", 825, 355);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Cross slow laser (G or wait)", done: sim.training.crossedLaser },
        { label: "Become visible & press E", done: switchDone },
        { label: "Enter the open airlock", done: false }
      ];
      ctx.fillStyle = "rgba(6, 12, 22, 0.78)";
      ctx.strokeStyle = "rgba(52, 211, 153, 0.3)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 232, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(52, 211, 153, 0.9)";
      ctx.fillText("MOON BASE — TAKE YOUR TIME", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.78)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }

    // Level 3 Asteroid Outpost clear signposts & objective card
    if (levelDef.id === 3) {
      const hasKeycard = sim.items.length > 0 && sim.items[0].collected;
      ctx.save();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(248, 113, 113, 0.75)";
      ctx.fillText("CAM A (SLOW)", 310, 189);
      ctx.fillText("CAM B (FAST)", 790, 499);
      ctx.fillStyle = hasKeycard ? "rgba(52, 211, 153, 0.85)" : "rgba(124, 232, 255, 0.85)";
      ctx.fillText(hasKeycard ? "KEYCARD ✓" : "KEYCARD [E]", 585, 248);
      ctx.fillStyle = hasKeycard ? "rgba(52, 211, 153, 0.85)" : "rgba(245, 158, 11, 0.75)";
      ctx.fillText(hasKeycard ? "EXIT OPEN →" : "NEEDS KEYCARD", 805, 256);

      const boxX = 18;
      const boxY = 18;
      const steps = [
        { label: "Avoid 2 cameras (G to cloak)", done: hasKeycard },
        { label: "Collect Keycard (visible + E)", done: hasKeycard },
        { label: "Open Exit Airlock", done: false }
      ];
      ctx.fillStyle = "rgba(16, 11, 7, 0.8)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.38)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 240, 86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(245, 158, 11, 0.92)";
      ctx.fillText("ASTEROID OUTPOST — MEDIUM", boxX + 12, boxY + 18);

      ctx.font = "500 11.5px 'Inter', system-ui, sans-serif";
      steps.forEach((st, idx) => {
        const sy = boxY + 38 + idx * 19;
        ctx.fillStyle = st.done ? "#34d399" : "rgba(241, 245, 249, 0.78)";
        ctx.fillText((st.done ? "✓  " : "○  ") + st.label, boxX + 12, sy);
      });
      ctx.restore();
    }
  }

  function loop(ts) {
    if (!inGame) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  // Events
  playBtn.addEventListener("click", () => {
    const next = LEVELS.find((l) => !state.completedLevels.includes(l.id)) || LEVELS[0];
    startLevel(next.id);
  });
  howToPlayBtn.addEventListener("click", openHowToPlay);
  settingsBtn.addEventListener("click", openSettings);
  allGamesBtn.addEventListener("click", openAllGames);
  completeRestartBtn.addEventListener("click", openCompleteRestartConfirm);

  function toggleSfx() {
    state.sfxOn = !state.sfxOn;
    saveState();
    updateSoundUI();
    if (state.sfxOn) playTone(560, 680, 0.08);
  }
  function toggleMusic() {
    state.musicOn = !state.musicOn;
    saveState();
    updateSoundUI();
    if (state.musicOn) getAudio();
  }
  sfxToggleBtn.addEventListener("click", toggleSfx);
  gameSfxBtn.addEventListener("click", toggleSfx);
  musicToggleBtn.addEventListener("click", toggleMusic);
  gameMusicBtn.addEventListener("click", toggleMusic);

  skipIntroBtn.addEventListener("click", enterDashboard);
  replayIntroBtn.addEventListener("click", () => {
    if (state.sfxOn || state.musicOn) getAudio();
    runIntroSequence();
  });

  backToDashBtn.addEventListener("click", exitGame);
  caughtDashBtn.addEventListener("click", exitGame);
  completeDashBtn.addEventListener("click", exitGame);
  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", togglePause);
  pauseRestartBtn.addEventListener("click", () => startLevel(levelDef.id));
  pauseDashBtn.addEventListener("click", exitGame);
  restartLevelBtn.addEventListener("click", () => startLevel(levelDef.id));
  caughtRetryBtn.addEventListener("click", () => startLevel(levelDef.id));
  nextLevelBtn.addEventListener("click", () => {
    const nextIdx = LEVELS.findIndex((l) => l.id === levelDef.id) + 1;
    if (nextIdx < LEVELS.length) startLevel(LEVELS[nextIdx].id);
    else exitGame();
  });
  toggleCloakBtn.addEventListener("click", toggleGhost);
  interactBtn.addEventListener("click", tryInteract);

  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  let shiftHeld = false;

  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    shiftHeld = Boolean(e.shiftKey);
    if (inGame) {
      if (!e.repeat && (e.key === "Escape" || k === "p")) { togglePause(); return; }
      if (sim && sim.status === "paused") return;
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat && (k === "g" || k === "f")) { toggleGhost(); return; }
      if (!e.repeat && k === "e") { tryInteract(); return; }
      if (!e.repeat && k === "r") { startLevel(levelDef.id); return; }
      if (!e.repeat && (e.key === " " || k === "w" || e.key === "ArrowUp") && sim && sim.player.onGround && !sim.player.climbing) {
        sim.player.vy = -560;
        sim.player.onGround = false;
        playTone(260, 420, 0.1, "sine", 0.04);
      }
      keys.add(k);
      if (e.shiftKey) keys.add("shift");
      return;
    }
    if (e.key === "Escape") {
      if (!modalBackdrop.hidden) closeModal();
      else if (inIntro) enterDashboard();
    } else if (inIntro && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      enterDashboard();
    }
  });

  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    shiftHeld = Boolean(e.shiftKey);
    keys.delete(k);
    if (!e.shiftKey) keys.delete("shift");
  });

  function clearHeldKeys() {
    keys.clear();
    shiftHeld = false;
  }

  window.addEventListener("blur", clearHeldKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearHeldKeys();
  });

  document.addEventListener("pointerdown", () => {
    if (state.sfxOn || state.musicOn) {
      getAudio();
      if (state.musicOn) syncMusicLoop();
    }
  }, { once: true });

  renderDashboard();
  runIntroSequence();
})();
