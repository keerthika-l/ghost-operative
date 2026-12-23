(() => {
  const STORAGE_KEY = "ghost_operative_state_v1";

  const LEVELS = [
    {
      id: 1,
      code: "LEVEL 01",
      title: "Silent Entry",
      desc: "Slip past the perimeter sensor grid without tripping an alert."
    },
    {
      id: 2,
      code: "LEVEL 02",
      title: "Blind Spot",
      desc: "Time your movement between overlapping camera sweeps."
    },
    {
      id: 3,
      code: "LEVEL 03",
      title: "Relay Breach",
      desc: "Intercept the coastal relay node and extract the cipher key."
    },
    {
      id: 4,
      code: "LEVEL 04",
      title: "Glass Corridor",
      desc: "Cross the atrium undetected during the guard rotation window."
    },
    {
      id: 5,
      code: "LEVEL 05",
      title: "Night Extraction",
      desc: "Disable the rooftop beacon and reach the extraction point."
    },
    {
      id: 6,
      code: "LEVEL 06",
      title: "Zero Trace",
      desc: "Purge the server logs and vanish before lockdown completes."
    }
  ];

  const ALL_GAMES = [
    { name: "Ghost Operative", desc: "Stealth infiltration & tactical missions", tag: "CURRENT" },
    { name: "Cipher Breaker", desc: "Timed pattern & code decryption", tag: "SOON" },
    { name: "Signal Zero", desc: "Covert radio routing puzzle", tag: "SOON" }
  ];

  const DEFAULT_STATE = {
    soundOn: true,
    difficulty: "Normal",
    reducedMotion: false,
    // Pre-mark first two levels so completed green ticks are immediately visible
    completedLevels: [1, 2]
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      return {
        soundOn: typeof parsed.soundOn === "boolean" ? parsed.soundOn : true,
        difficulty: parsed.difficulty || "Normal",
        reducedMotion: Boolean(parsed.reducedMotion),
        completedLevels: Array.isArray(parsed.completedLevels)
          ? parsed.completedLevels
          : [...DEFAULT_STATE.completedLevels]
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
  let audioCtx = null;

  // Elements
  const body = document.body;
  const introScreen = document.getElementById("introScreen");
  const introTitle = document.getElementById("introTitle");
  const introLine = document.getElementById("introLine");
  const skipIntroBtn = document.getElementById("skipIntro");
  const replayIntroBtn = document.getElementById("replayIntro");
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
  const soundToggleBtn = document.getElementById("soundToggle");
  const soundBtnText = document.getElementById("soundBtnText");
  const allGamesBtn = document.getElementById("allGamesBtn");

  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalClose = document.getElementById("modalClose");

  // Level 1 Safe Room elements
  const gameView = document.getElementById("gameView");
  const gameCanvas = document.getElementById("gameCanvas");
  const gameCtx = gameCanvas.getContext("2d");
  const backToDashBtn = document.getElementById("backToDashBtn");
  const returnDashBtn = document.getElementById("returnDashBtn");
  const replayLevelBtn = document.getElementById("replayLevelBtn");
  const cloakStatePill = document.getElementById("cloakStatePill");
  const cloakStateText = document.getElementById("cloakStateText");
  const energyFill = document.getElementById("energyFill");
  const energyValue = document.getElementById("energyValue");
  const taskCloakOn = document.getElementById("taskCloakOn");
  const taskCloakOff = document.getElementById("taskCloakOff");
  const taskUseDoor = document.getElementById("taskUseDoor");
  const gameFeedback = document.getElementById("gameFeedback");
  const levelCompleteBanner = document.getElementById("levelCompleteBanner");
  const toggleCloakBtn = document.getElementById("toggleCloakBtn");
  const interactBtn = document.getElementById("interactBtn");

  // Safe Room game state
  let inGame = false;
  let rafId = null;
  let lastFrameTime = 0;
  const keysPressed = new Set();
  const roomBounds = { left: 44, top: 44, right: 796, bottom: 416 };
  const exitTerminal = { x: 716, y: 230, r: 34 };
  let safeRoom = createSafeRoomState();

  function createSafeRoomState() {
    return {
      x: 340,
      y: 236,
      r: 17,
      speed: 225,
      ghostMode: false,
      energy: 100,
      didCloakOn: false,
      didCloakOff: false,
      didUseDoor: false,
      pulse: 0
    };
  }

  function playGhostSound(turningOn) {
    if (!state.soundOn) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(turningOn ? 520 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(turningOn ? 260 : 540, now + 0.18);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } catch {
      // ignore audio errors
    }
  }

  function updateSafeRoomHUD() {
    cloakStatePill.classList.toggle("is-ghost", safeRoom.ghostMode);
    cloakStateText.textContent = safeRoom.ghostMode ? "GHOST MODE" : "VISIBLE";
    toggleCloakBtn.textContent = safeRoom.ghostMode
      ? "Turn Ghost Mode OFF"
      : "Turn Ghost Mode ON";

    const pct = Math.round(safeRoom.energy);
    energyFill.style.width = `${pct}%`;
    energyValue.textContent = `${pct}%`;

    taskCloakOn.classList.toggle("is-done", safeRoom.didCloakOn);
    taskCloakOff.classList.toggle("is-done", safeRoom.didCloakOff);
    taskUseDoor.classList.toggle("is-done", safeRoom.didUseDoor);
  }

  function setGameFeedback(msg) {
    gameFeedback.textContent = msg;
  }

  function toggleGhostMode() {
    if (!inGame || !levelCompleteBanner.hidden) return;
    if (!safeRoom.ghostMode) {
      if (safeRoom.energy < 10) {
        setGameFeedback("Cloak energy low — wait a moment to recharge.");
        return;
      }
      safeRoom.ghostMode = true;
      safeRoom.didCloakOn = true;
      playGhostSound(true);
      setGameFeedback("Ghost Mode ON — you are now invisible. Press Space to turn it off.");
    } else {
      safeRoom.ghostMode = false;
      if (safeRoom.didCloakOn) safeRoom.didCloakOff = true;
      playGhostSound(false);
      setGameFeedback("Ghost Mode OFF — visible again! Move to the Exit Terminal and press E.");
    }
    updateSafeRoomHUD();
  }

  function tryInteract() {
    if (!inGame || !levelCompleteBanner.hidden) return;
    const dist = Math.hypot(safeRoom.x - exitTerminal.x, safeRoom.y - exitTerminal.y);
    if (dist > 82) {
      setGameFeedback("Move closer to the glowing Exit Terminal on the right.");
      return;
    }
    if (safeRoom.ghostMode) {
      setGameFeedback("You are invisible! Turn Ghost Mode OFF before using objects.");
      playClickBlip(240);
      return;
    }
    safeRoom.didUseDoor = true;
    playClickBlip(780);
    if (!state.completedLevels.includes(1)) {
      state.completedLevels = [...state.completedLevels, 1];
      saveState();
      renderDashboard();
    }
    updateSafeRoomHUD();
    levelCompleteBanner.hidden = false;
  }

  function drawSafeRoom(dt) {
    safeRoom.pulse += dt * 3;
    const ctx = gameCtx;
    const w = gameCanvas.width;
    const h = gameCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Background floor
    ctx.fillStyle = "#080c12";
    ctx.fillRect(0, 0, w, h);

    // Safe room interior grid
    ctx.strokeStyle = "rgba(124, 232, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let x = roomBounds.left; x <= roomBounds.right; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, roomBounds.top);
      ctx.lineTo(x, roomBounds.bottom);
      ctx.stroke();
    }
    for (let y = roomBounds.top; y <= roomBounds.bottom; y += 44) {
      ctx.beginPath();
      ctx.moveTo(roomBounds.left, y);
      ctx.lineTo(roomBounds.right, y);
      ctx.stroke();
    }

    // Subtle safe zone floor emblem
    ctx.save();
    ctx.font = "600 13px 'JetBrains Mono', monospace";
    ctx.fillStyle = "rgba(52, 211, 153, 0.24)";
    ctx.textAlign = "center";
    ctx.fillText("SAFE ROOM — NO ENEMIES", w / 2, roomBounds.top + 32);
    ctx.restore();

    // Walls
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 3;
    ctx.strokeRect(
      roomBounds.left,
      roomBounds.top,
      roomBounds.right - roomBounds.left,
      roomBounds.bottom - roomBounds.top
    );

    // Corner green safe markers
    ctx.fillStyle = "#34d399";
    [
      [roomBounds.left, roomBounds.top],
      [roomBounds.right, roomBounds.top],
      [roomBounds.left, roomBounds.bottom],
      [roomBounds.right, roomBounds.bottom]
    ].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Exit Terminal object on the right side
    const dist = Math.hypot(safeRoom.x - exitTerminal.x, safeRoom.y - exitTerminal.y);
    const inRange = dist <= 82;
    const ringRadius = exitTerminal.r + Math.sin(safeRoom.pulse) * 4;

    ctx.save();
    ctx.beginPath();
    ctx.arc(exitTerminal.x, exitTerminal.y, ringRadius + 10, 0, Math.PI * 2);
    ctx.strokeStyle = inRange
      ? safeRoom.ghostMode
        ? "rgba(248, 113, 113, 0.65)"
        : "rgba(52, 211, 153, 0.8)"
      : "rgba(52, 211, 153, 0.3)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0e1d1a";
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(exitTerminal.x - 24, exitTerminal.y - 24, 48, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#34d399";
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", exitTerminal.x, exitTerminal.y + 4);

    if (inRange) {
      ctx.fillStyle = safeRoom.ghostMode ? "#f87171" : "#34d399";
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText(
        safeRoom.ghostMode ? "BECOME VISIBLE FIRST" : "[E] USE TERMINAL",
        exitTerminal.x,
        exitTerminal.y + 52
      );
    }
    ctx.restore();

    // Player Operative
    ctx.save();
    if (safeRoom.ghostMode) {
      ctx.globalAlpha = 0.28 + Math.sin(safeRoom.pulse * 1.4) * 0.08;
      ctx.shadowColor = "#7ce8ff";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#7ce8ff";
      ctx.strokeStyle = "#c9f6ff";
    } else {
      ctx.globalAlpha = 1;
      ctx.shadowColor = "rgba(255, 255, 255, 0.25)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#7ce8ff";
    }

    // Outer operative aura
    ctx.beginPath();
    ctx.arc(safeRoom.x, safeRoom.y, safeRoom.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = safeRoom.ghostMode ? 2.5 : 1.5;
    ctx.stroke();

    // Visor dot
    ctx.shadowBlur = 0;
    ctx.fillStyle = safeRoom.ghostMode ? "#03131b" : "#0b0f17";
    ctx.beginPath();
    ctx.arc(safeRoom.x + 6, safeRoom.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Status label beneath player
    ctx.globalAlpha = 0.9;
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = safeRoom.ghostMode ? "#7ce8ff" : "rgba(255,255,255,0.75)";
    ctx.fillText(safeRoom.ghostMode ? "GHOST" : "VISIBLE", safeRoom.x, safeRoom.y + 32);
    ctx.restore();
  }

  function gameLoop(timestamp) {
    if (!inGame) return;
    if (!lastFrameTime) lastFrameTime = timestamp;
    const dt = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;

    if (levelCompleteBanner.hidden) {
      let dx = 0;
      let dy = 0;
      if (keysPressed.has("w") || keysPressed.has("arrowup")) dy -= 1;
      if (keysPressed.has("s") || keysPressed.has("arrowdown")) dy += 1;
      if (keysPressed.has("a") || keysPressed.has("arrowleft")) dx -= 1;
      if (keysPressed.has("d") || keysPressed.has("arrowright")) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        safeRoom.x += (dx / len) * safeRoom.speed * dt;
        safeRoom.y += (dy / len) * safeRoom.speed * dt;
        safeRoom.x = Math.max(roomBounds.left + safeRoom.r + 4, Math.min(roomBounds.right - safeRoom.r - 4, safeRoom.x));
        safeRoom.y = Math.max(roomBounds.top + safeRoom.r + 4, Math.min(roomBounds.bottom - safeRoom.r - 4, safeRoom.y));
      }

      if (safeRoom.ghostMode) {
        safeRoom.energy = Math.max(0, safeRoom.energy - 14 * dt);
        if (safeRoom.energy <= 0) {
          safeRoom.ghostMode = false;
          if (safeRoom.didCloakOn) safeRoom.didCloakOff = true;
          playGhostSound(false);
          setGameFeedback("Cloak energy depleted — you became visible again.");
        }
      } else {
        safeRoom.energy = Math.min(100, safeRoom.energy + 28 * dt);
      }
      updateSafeRoomHUD();
    }

    drawSafeRoom(dt);
    rafId = requestAnimationFrame(gameLoop);
  }

  function startLevel1SafeRoom() {
    closeModal();
    inGame = true;
    keysPressed.clear();
    safeRoom = createSafeRoomState();
    levelCompleteBanner.hidden = true;
    setGameFeedback("Safe room active. Press Space or Shift to turn Ghost Mode ON.");
    updateSafeRoomHUD();
    gameView.hidden = false;
    lastFrameTime = 0;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(gameLoop);
  }

  function exitSafeRoom() {
    inGame = false;
    keysPressed.clear();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    gameView.hidden = true;
    renderDashboard();
  }

  // Audio helpers
  function getAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playIntroSound() {
    if (!state.soundOn) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.exponentialRampToValueAtTime(0.11, now + 0.55);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1150, now + 0.9);
      filter.frequency.exponentialRampToValueAtTime(340, now + 2.7);
      filter.Q.setValueAtTime(2.2, now);

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      [196, 293.66, 392].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        oscGain.gain.setValueAtTime(idx === 0 ? 0.55 : 0.22, now);
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start(now);
        osc.stop(now + 2.9);
      });
    } catch {
      // ignore audio errors
    }
  }

  function playClickBlip(freq = 520) {
    if (!state.soundOn) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // ignore audio errors
    }
  }

  // Phase 1 Intro Sequence
  function clearIntroTimers() {
    introTimers.forEach((id) => clearTimeout(id));
    introTimers = [];
  }

  function enterDashboard() {
    if (!inIntro) return;
    inIntro = false;
    clearIntroTimers();

    introTitle.classList.add("is-fading-out");
    introLine.classList.add("is-fading-out");
    introScreen.classList.add("is-hidden");

    body.classList.remove("phase-intro");
    dashboard.setAttribute("aria-hidden", "false");
    dashboard.classList.add("is-active");
  }

  function runIntroSequence() {
    clearIntroTimers();
    inIntro = true;
    closeModal();

    body.classList.add("phase-intro");
    dashboard.classList.remove("is-active");
    dashboard.setAttribute("aria-hidden", "true");
    introScreen.classList.remove("is-hidden");
    introTitle.classList.remove("is-visible", "is-fading-out");
    introLine.classList.remove("is-visible", "is-fading-out");

    introTimers.push(
      setTimeout(() => {
        introTitle.classList.add("is-visible");
        introLine.classList.add("is-visible");
        playIntroSound();
      }, 320)
    );

    introTimers.push(
      setTimeout(() => {
        introTitle.classList.add("is-fading-out");
        introLine.classList.add("is-fading-out");
      }, 3200)
    );

    introTimers.push(
      setTimeout(() => {
        enterDashboard();
      }, 4150)
    );
  }

  // Dashboard Rendering
  function updateSoundUI() {
    soundToggleBtn.setAttribute("aria-pressed", String(state.soundOn));
    soundBtnText.textContent = state.soundOn ? "Sound: On" : "Sound: Off";
  }

  function applyMotionPref() {
    body.classList.toggle("reduced-motion", state.reducedMotion);
  }

  function renderProgress() {
    const total = LEVELS.length;
    const completed = LEVELS.filter((lvl) => state.completedLevels.includes(lvl.id)).length;
    const percent = Math.round((completed / total) * 100);

    completedCountEl.textContent = String(completed);
    totalCountEl.textContent = String(total);
    progressPercentEl.textContent = `${percent}%`;
    progressTrackEl.setAttribute("aria-valuenow", String(percent));
    progressFillEl.style.width = `${percent}%`;

    const next = LEVELS.find((lvl) => !state.completedLevels.includes(lvl.id));
    if (next) {
      progressHintEl.textContent = `Next mission: ${next.code} — ${next.title}`;
    } else {
      progressHintEl.textContent = "All missions completed. Operative status: Elite.";
    }
  }

  function createTickSVG() {
    return `
      <span class="tick-badge" title="Completed" aria-label="Completed">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <polyline points="3.5 8.5 6.8 11.8 12.8 4.8"></polyline>
        </svg>
      </span>
    `;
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
          <span class="level-num">${lvl.code}</span>
          ${done ? createTickSVG() : '<span class="pending-dot" aria-hidden="true"></span>'}
        </div>
        <div class="level-title">${lvl.title}</div>
        <p class="level-desc">${lvl.desc}</p>
        <div class="level-status">${done ? "COMPLETED" : "READY"}</div>
      `;
      card.addEventListener("click", () => {
        playClickBlip(560);
        openLevelModal(lvl);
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
  function openModal(title, contentElOrHtml) {
    modalTitle.textContent = title;
    if (typeof contentElOrHtml === "string") {
      modalBody.innerHTML = contentElOrHtml;
    } else {
      modalBody.innerHTML = "";
      modalBody.appendChild(contentElOrHtml);
    }
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBody.innerHTML = "";
  }

  function openLevelModal(lvl) {
    const isDone = state.completedLevels.includes(lvl.id);
    const wrap = document.createElement("div");
    wrap.style.display = "flex";
    wrap.style.flexDirection = "column";
    wrap.style.gap = "14px";

    if (lvl.id === 1) {
      wrap.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-label">${lvl.code} · SAFE ROOM</span>
          ${isDone ? createTickSVG() : ""}
        </div>
        <p>${lvl.desc} Start inside a safe room and practice turning Ghost Mode on and off.</p>
        <div class="modal-actions">
          <button type="button" class="ghost-btn" id="modalDismiss">Close</button>
          <button type="button" class="action-btn action-btn--primary" id="enterSafeRoomBtn">Enter Safe Room</button>
        </div>
      `;
      wrap.querySelector("#modalDismiss").addEventListener("click", closeModal);
      wrap.querySelector("#enterSafeRoomBtn").addEventListener("click", () => {
        playClickBlip(640);
        startLevel1SafeRoom();
      });
      openModal(lvl.title, wrap);
      return;
    }

    wrap.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <span class="section-label">${lvl.code} · ${state.difficulty.toUpperCase()}</span>
        ${isDone ? createTickSVG() : ""}
      </div>
      <p>${lvl.desc}</p>
      <div class="modal-actions">
        <button type="button" class="ghost-btn" id="modalDismiss">Close</button>
        <button type="button" class="action-btn action-btn--primary" id="modalToggleDone">
          ${isDone ? "Mark Incomplete" : "Complete Level"}
        </button>
      </div>
    `;

    wrap.querySelector("#modalDismiss").addEventListener("click", closeModal);
    wrap.querySelector("#modalToggleDone").addEventListener("click", () => {
      if (state.completedLevels.includes(lvl.id)) {
        state.completedLevels = state.completedLevels.filter((id) => id !== lvl.id);
      } else {
        state.completedLevels = [...state.completedLevels, lvl.id];
        playClickBlip(720);
      }
      saveState();
      renderDashboard();
      closeModal();
    });

    openModal(lvl.title, wrap);
  }

  function openHowToPlay() {
    playClickBlip();
    openModal(
      "How to Play",
      `
      <ul class="howto-list">
        <li>
          <span class="howto-step">01</span>
          <div class="howto-content">
            <strong>Move</strong>
            <span>Navigate quietly through each area and stay out of guard and camera sightlines.</span>
            <div class="howto-keys">
              <kbd class="keycap">W</kbd>
              <kbd class="keycap">A</kbd>
              <kbd class="keycap">S</kbd>
              <kbd class="keycap">D</kbd>
              <span>or</span>
              <kbd class="keycap">↑</kbd>
              <kbd class="keycap">↓</kbd>
              <kbd class="keycap">←</kbd>
              <kbd class="keycap">→</kbd>
            </div>
          </div>
        </li>
        <li>
          <span class="howto-step">02</span>
          <div class="howto-content">
            <strong>Become Invisible</strong>
            <span>Toggle your Ghost Cloak to turn invisible and slip past guards or security sweeps. Your cloak energy drains while hidden and recharges once you are visible.</span>
            <div class="howto-keys">
              <kbd class="keycap">Space</kbd>
              <span>or</span>
              <kbd class="keycap">Shift</kbd>
              <span>— Toggle Ghost Cloak</span>
            </div>
          </div>
        </li>
        <li>
          <span class="howto-step">03</span>
          <div class="howto-content">
            <strong>Use Objects (When Visible)</strong>
            <span>You cannot interact while invisible. Turn your cloak <strong>off</strong> to become visible again, then interact with doors, switches, terminals, and keycards.</span>
            <div class="howto-keys">
              <kbd class="keycap">E</kbd>
              <span>— Use nearby object</span>
            </div>
          </div>
        </li>
      </ul>
      <div class="howto-tip">
        <strong>Core loop:</strong> Move into position → Become invisible to pass danger → Become visible again → Press <kbd class="keycap">E</kbd> to use objects.
      </div>
      <div class="modal-actions">
        <button type="button" class="action-btn action-btn--primary" id="howtoGotIt">Got It</button>
      </div>
      `
    );
    const gotItBtn = document.getElementById("howtoGotIt");
    if (gotItBtn) gotItBtn.addEventListener("click", closeModal);
  }

  function openSettings() {
    playClickBlip();
    const wrap = document.createElement("div");
    wrap.style.display = "flex";
    wrap.style.flexDirection = "column";
    wrap.style.gap = "12px";

    wrap.innerHTML = `
      <label class="setting-row">
        <span>Sound Effects</span>
        <input type="checkbox" id="settingSound" ${state.soundOn ? "checked" : ""} />
      </label>
      <label class="setting-row">
        <span>Difficulty</span>
        <select id="settingDifficulty" class="setting-select">
          <option value="Stealth" ${state.difficulty === "Stealth" ? "selected" : ""}>Stealth</option>
          <option value="Normal" ${state.difficulty === "Normal" ? "selected" : ""}>Normal</option>
          <option value="Ghost" ${state.difficulty === "Ghost" ? "selected" : ""}>Ghost</option>
        </select>
      </label>
      <label class="setting-row">
        <span>Reduced Motion</span>
        <input type="checkbox" id="settingMotion" ${state.reducedMotion ? "checked" : ""} />
      </label>
      <div class="setting-row">
        <span>Reset Progress</span>
        <button type="button" class="danger-btn" id="resetProgressBtn">Reset</button>
      </div>
    `;

    wrap.querySelector("#settingSound").addEventListener("change", (e) => {
      state.soundOn = e.target.checked;
      saveState();
      updateSoundUI();
      if (state.soundOn) playClickBlip(600);
    });

    wrap.querySelector("#settingDifficulty").addEventListener("change", (e) => {
      state.difficulty = e.target.value;
      saveState();
      playClickBlip(480);
    });

    wrap.querySelector("#settingMotion").addEventListener("change", (e) => {
      state.reducedMotion = e.target.checked;
      saveState();
      applyMotionPref();
    });

    wrap.querySelector("#resetProgressBtn").addEventListener("click", () => {
      state.completedLevels = [];
      saveState();
      renderDashboard();
      closeModal();
    });

    openModal("Settings", wrap);
  }

  function openAllGames() {
    playClickBlip();
    const listHtml = ALL_GAMES.map(
      (game) => `
      <div class="game-item">
        <div>
          <strong>${game.name}</strong>
          <span>${game.desc}</span>
        </div>
        <span class="game-tag">${game.tag}</span>
      </div>
    `
    ).join("");

    openModal("All Games", `<div class="games-list">${listHtml}</div>`);
  }

  // Event Listeners
  playBtn.addEventListener("click", () => {
    playClickBlip(640);
    startLevel1SafeRoom();
  });

  backToDashBtn.addEventListener("click", exitSafeRoom);
  returnDashBtn.addEventListener("click", exitSafeRoom);
  replayLevelBtn.addEventListener("click", startLevel1SafeRoom);
  toggleCloakBtn.addEventListener("click", toggleGhostMode);
  interactBtn.addEventListener("click", tryInteract);

  howToPlayBtn.addEventListener("click", openHowToPlay);
  settingsBtn.addEventListener("click", openSettings);
  allGamesBtn.addEventListener("click", openAllGames);

  soundToggleBtn.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    saveState();
    updateSoundUI();
    if (state.soundOn) playClickBlip(620);
  });

  skipIntroBtn.addEventListener("click", enterDashboard);
  replayIntroBtn.addEventListener("click", () => {
    if (state.soundOn) getAudioContext();
    runIntroSequence();
  });

  modalClose.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (inGame) {
      if (event.key === "Escape") {
        exitSafeRoom();
        return;
      }
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat && (event.key === " " || event.key === "Shift")) {
        toggleGhostMode();
        return;
      }
      if (!event.repeat && key === "e") {
        tryInteract();
        return;
      }
      keysPressed.add(key);
      return;
    }

    if (event.key === "Escape") {
      if (!modalBackdrop.hidden) {
        closeModal();
      } else if (inIntro) {
        enterDashboard();
      }
      return;
    }
    if (inIntro && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      enterDashboard();
    }
  });

  document.addEventListener("keyup", (event) => {
    keysPressed.delete(event.key.toLowerCase());
  });

  document.addEventListener(
    "pointerdown",
    () => {
      if (state.soundOn && audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    },
    { once: true }
  );

  // Initialize
  renderDashboard();
  runIntroSequence();
})();
