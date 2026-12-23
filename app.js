(() => {
  const SOUND_KEY = "ghost_operative_sound_on";

  const OPERATIONS = [
    {
      code: "OP-041",
      title: "Nightfall Relay",
      region: "Northern Corridor",
      lead: "SPECTRE-2",
      window: "02:40 UTC",
      priority: "HIGH",
      status: "active",
      summary:
        "Silent intercept across coastal relay node. Maintain zero RF footprint until extraction window opens."
    },
    {
      code: "OP-044",
      title: "Glass Meridian",
      region: "Sector 07",
      lead: "CIPHER-9",
      window: "04:15 UTC",
      priority: "CRITICAL",
      status: "active",
      summary:
        "Verify compromised uplink credentials and rotate distributed node keys across eastern relay cluster."
    },
    {
      code: "OP-049",
      title: "Quiet Harbor",
      region: "West Dock",
      lead: "VANGUARD-1",
      window: "06:00 UTC",
      priority: "MODERATE",
      status: "standby",
      summary:
        "Hold perimeter surveillance and await encrypted green-light burst before initiating courier handoff."
    },
    {
      code: "OP-052",
      title: "Cold Echo",
      region: "Alpine Grid",
      lead: "WRAITH-4",
      window: "09:30 UTC",
      priority: "MODERATE",
      status: "active",
      summary:
        "Monitor low-band telemetry drift and archive anomalous packet signatures for analyst review."
    }
  ];

  // Elements
  const body = document.body;
  const introScreen = document.getElementById("introScreen");
  const introTitle = document.getElementById("introTitle");
  const introLine = document.getElementById("introLine");
  const skipIntroBtn = document.getElementById("skipIntro");
  const replayIntroBtn = document.getElementById("replayIntro");
  const dashboard = document.getElementById("dashboard");
  const soundToggle = document.getElementById("soundToggle");
  const soundLabel = soundToggle.querySelector(".sound-label");

  const utcClock = document.getElementById("utcClock");
  const signalValue = document.getElementById("signalValue");
  const signalFill = document.getElementById("signalFill");
  const opsList = document.getElementById("opsList");
  const filterTabs = Array.from(document.querySelectorAll(".filter-tab"));

  const detailCode = document.getElementById("detailCode");
  const detailTitle = document.getElementById("detailTitle");
  const detailBadge = document.getElementById("detailBadge");
  const detailSummary = document.getElementById("detailSummary");
  const detailRegion = document.getElementById("detailRegion");
  const detailLead = document.getElementById("detailLead");
  const detailWindow = document.getElementById("detailWindow");
  const detailPriority = document.getElementById("detailPriority");

  // State
  let soundOn = loadSoundPref();
  let introTimers = [];
  let inIntro = true;
  let audioCtx = null;
  let activeFilter = "all";
  let selectedCode = OPERATIONS[0].code;

  function loadSoundPref() {
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  }

  function saveSoundPref(val) {
    try {
      localStorage.setItem(SOUND_KEY, String(val));
    } catch {
      // ignore storage errors
    }
  }

  function updateSoundUI() {
    soundToggle.setAttribute("aria-pressed", String(soundOn));
    soundLabel.textContent = soundOn ? "SOUND ON" : "SOUND OFF";
  }

  function getAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  /**
   * Plays a soft, minimal electronic intro tone using the Web Audio API.
   * Respects the sound toggle and fails gracefully if autoplay is blocked.
   */
  function playIntroSound() {
    if (!soundOn) return;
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

      // Soft harmonic pair: subtle electronic swell
      const freqs = [196, 293.66, 392];
      freqs.forEach((freq, idx) => {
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

    // Reset state to pure black
    body.classList.add("phase-intro");
    dashboard.classList.remove("is-active");
    dashboard.setAttribute("aria-hidden", "true");
    introScreen.classList.remove("is-hidden");
    introTitle.classList.remove("is-visible", "is-fading-out");
    introLine.classList.remove("is-visible", "is-fading-out");

    // 1. Brief pure black start, then fade in title + soft electronic sound
    introTimers.push(
      setTimeout(() => {
        introTitle.classList.add("is-visible");
        introLine.classList.add("is-visible");
        playIntroSound();
      }, 320)
    );

    // 2. After fade-in and brief pause, fade title away
    introTimers.push(
      setTimeout(() => {
        introTitle.classList.add("is-fading-out");
        introLine.classList.add("is-fading-out");
      }, 3200)
    );

    // 3. Transition to Phase 2: the dashboard
    introTimers.push(
      setTimeout(() => {
        enterDashboard();
      }, 4150)
    );
  }

  // Dashboard rendering
  function renderOperations() {
    const visible =
      activeFilter === "all"
        ? OPERATIONS
        : OPERATIONS.filter((op) => op.status === activeFilter);

    opsList.innerHTML = "";
    visible.forEach((op) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ops-item" + (op.code === selectedCode ? " is-selected" : "");

      const badgeClass = op.status === "active" ? "badge--active" : "badge--standby";
      btn.innerHTML = `
        <span class="ops-code">${op.code}</span>
        <span>
          <span class="ops-name">${op.title}</span>
          <span class="ops-sub">${op.region} · ${op.lead}</span>
        </span>
        <span class="badge ${badgeClass}">${op.status.toUpperCase()}</span>
      `;

      btn.addEventListener("click", () => {
        selectedCode = op.code;
        updateDetail(op);
        renderOperations();
      });

      li.appendChild(btn);
      opsList.appendChild(li);
    });
  }

  function updateDetail(op) {
    detailCode.textContent = op.code;
    detailTitle.textContent = op.title;
    detailSummary.textContent = op.summary;
    detailRegion.textContent = op.region;
    detailLead.textContent = op.lead;
    detailWindow.textContent = op.window;
    detailPriority.textContent = op.priority;

    detailBadge.textContent = op.status.toUpperCase();
    detailBadge.className =
      "badge " + (op.status === "active" ? "badge--active" : "badge--standby");
  }

  function updateClock() {
    const now = new Date();
    const hh = String(now.getUTCHours()).padStart(2, "0");
    const mm = String(now.getUTCMinutes()).padStart(2, "0");
    const ss = String(now.getUTCSeconds()).padStart(2, "0");
    utcClock.textContent = `${hh}:${mm}:${ss} UTC`;
  }

  function jitterSignal() {
    const value = (97.2 + Math.random() * 2.4).toFixed(1);
    signalValue.textContent = `${value}%`;
    signalFill.style.width = `${value}%`;
  }

  // Events
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    saveSoundPref(soundOn);
    updateSoundUI();
    if (soundOn) {
      getAudioContext();
    }
  });

  skipIntroBtn.addEventListener("click", enterDashboard);
  replayIntroBtn.addEventListener("click", () => {
    if (soundOn) getAudioContext();
    runIntroSequence();
  });

  document.addEventListener("keydown", (event) => {
    if (inIntro && (event.key === "Enter" || event.key === " " || event.key === "Escape")) {
      event.preventDefault();
      enterDashboard();
    }
  });

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeFilter = tab.dataset.filter;
      filterTabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      renderOperations();
    });
  });

  // Unlock AudioContext on first interaction if browser blocked autoplay
  document.addEventListener(
    "pointerdown",
    () => {
      if (soundOn && audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    },
    { once: true }
  );

  // Initialize
  updateSoundUI();
  updateDetail(OPERATIONS[0]);
  renderOperations();
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(jitterSignal, 4000);
  runIntroSequence();
})();
