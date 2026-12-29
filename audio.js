(() => {
  let audioCtx = null;
  let noiseBuffer = null;
  let musicNodes = null;
  let getConfigFn = () => ({
    soundEnabled: true,
    musicEnabled: true,
    sfxEnabled: true,
    masterVolume: 80,
    musicVolume: 65,
    sfxVolume: 85,
  });

  function setConfigGetter(fn) {
    getConfigFn = fn;
  }

  function ensureContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (!noiseBuffer && audioCtx) {
      const length = audioCtx.sampleRate * 1.5;
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return audioCtx;
  }

  function sfxGainLevel(base = 1) {
    const cfg = getConfigFn();
    if (!cfg.soundEnabled || !cfg.sfxEnabled || cfg.masterVolume === 0 || cfg.sfxVolume === 0) {
      return 0;
    }
    return (cfg.masterVolume / 100) * (cfg.sfxVolume / 100) * base;
  }

  function syncAmbientMusic() {
    const cfg = getConfigFn();
    const shouldPlay =
      cfg.soundEnabled && cfg.musicEnabled && cfg.masterVolume > 0 && cfg.musicVolume > 0;

    if (!shouldPlay) {
      if (musicNodes && audioCtx) {
        const now = audioCtx.currentTime;
        musicNodes.master.gain.setTargetAtTime(0.0001, now, 0.2);
        const old = musicNodes;
        musicNodes = null;
        window.setTimeout(() => {
          try {
            old.osc1.stop();
            old.osc2.stop();
            old.osc3.stop();
            old.lfo.stop();
          } catch {
            // Ignore already-stopped oscillators
          }
        }, 650);
      }
      return;
    }

    const ctx = ensureContext();
    if (!ctx) return;

    const targetGain = (cfg.masterVolume / 100) * (cfg.musicVolume / 100) * 0.055;
    if (!musicNodes) {
      const master = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      // Warm deep-space minor ninth drone chord (A2 + E3 + B3)
      osc1.type = 'sawtooth';
      osc1.frequency.value = 55;
      osc2.type = 'triangle';
      osc2.frequency.value = 110;
      osc3.type = 'sine';
      osc3.frequency.value = 164.81;

      filter.type = 'lowpass';
      filter.frequency.value = 280;
      filter.Q.value = 2.2;

      lfo.type = 'sine';
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const g1 = ctx.createGain();
      g1.gain.value = 0.28;
      const g2 = ctx.createGain();
      g2.gain.value = 0.45;
      const g3 = ctx.createGain();
      g3.gain.value = 0.26;

      osc1.connect(g1).connect(filter);
      osc2.connect(g2).connect(filter);
      osc3.connect(g3).connect(filter);
      filter.connect(master).connect(ctx.destination);

      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.5);

      osc1.start();
      osc2.start();
      osc3.start();
      lfo.start();
      musicNodes = { osc1, osc2, osc3, lfo, master };
    } else {
      musicNodes.master.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.15);
    }
  }

  function playUiTone(freq = 540, duration = 0.08) {
    const level = sfxGainLevel(0.11);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + duration);

    gain.gain.setValueAtTime(Math.max(0.001, level), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playFootstep(mode = 'walk') {
    const volumeMult = mode === 'run' ? 0.11 : mode === 'crouch' ? 0.025 : 0.06;
    const level = sfxGainLevel(volumeMult);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = mode === 'run' ? 420 : mode === 'crouch' ? 220 : 320;
    filter.frequency.setValueAtTime(baseFreq + Math.random() * 140, now);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 0.5, 0.06);

    // Subtle metallic heel thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(mode === 'run' ? 115 : 85, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.05);
    tGain.gain.setValueAtTime(level * 0.55, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.06);
  }

  function playJump() {
    const level = sfxGainLevel(0.11);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer) return;

    const now = ctx.currentTime;
    // Suit thruster whoosh
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, 0.1, 0.26);

    // Soft lift tone
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    oGain.gain.setValueAtTime(level * 0.35, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playLand(intensity = 0.7) {
    const level = sfxGainLevel(0.11 * Math.min(1, Math.max(0.3, intensity)));
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(level * 0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    src.connect(filter).connect(nGain).connect(ctx.destination);
    src.start(now, Math.random() * 0.3, 0.09);
  }

  function playGhostToggle(activating) {
    const level = sfxGainLevel(0.12);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    if (activating) {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.22);
      osc2.frequency.setValueAtTime(440, now);
      osc2.frequency.exponentialRampToValueAtTime(990, now + 0.26);
    } else {
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);
      osc2.frequency.setValueAtTime(880, now);
      osc2.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(level * 0.75, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.29);
    osc2.stop(now + 0.29);

    // Phase shimmer noise
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(activating ? 900 : 2100, now);
    filter.frequency.exponentialRampToValueAtTime(activating ? 2800 : 600, now + 0.24);
    filter.Q.value = 3.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(level * 0.4, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    src.connect(filter).connect(nGain).connect(ctx.destination);
    src.start(now, 0.2, 0.27);
  }

  function playWarningBeep() {
    const level = sfxGainLevel(0.11);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    for (const offset of [0, 0.14]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now + offset);
      gain.gain.setValueAtTime(level, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    }
  }

  function playPickup() {
    const level = sfxGainLevel(0.13);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(level * 0.8, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.21);
    });
  }

  function playSwitch() {
    const level = sfxGainLevel(0.13);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Relay clunk + confirmation chime
    const clunk = ctx.createOscillator();
    const cGain = ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(180, now);
    clunk.frequency.exponentialRampToValueAtTime(70, now + 0.08);
    cGain.gain.setValueAtTime(level * 0.35, now);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    clunk.connect(cGain).connect(ctx.destination);
    clunk.start(now);
    clunk.stop(now + 0.1);

    const chime = ctx.createOscillator();
    const g = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, now + 0.05);
    chime.frequency.setValueAtTime(783.99, now + 0.12);
    g.gain.setValueAtTime(level * 0.75, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    chime.connect(g).connect(ctx.destination);
    chime.start(now + 0.05);
    chime.stop(now + 0.31);
  }

  function playBlocked() {
    const level = sfxGainLevel(0.11);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.setValueAtTime(150, now + 0.07);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    gain.gain.setValueAtTime(level * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playAlert() {
    const level = sfxGainLevel(0.14);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.18);
    osc.frequency.linearRampToValueAtTime(520, now + 0.34);
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    gain.gain.setValueAtTime(level * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  function playComplete() {
    const level = sfxGainLevel(0.13);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(level * 0.65, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.56);
    });
  }

  function playThunderZap() {
    const level = sfxGainLevel(0.045);
    if (level <= 0) return;
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 0.4, 0.16);
  }

  window.GhostAudio = {
    setConfigGetter,
    syncAmbientMusic,
    playUiTone,
    playFootstep,
    playJump,
    playLand,
    playGhostToggle,
    playWarningBeep,
    playPickup,
    playSwitch,
    playBlocked,
    playAlert,
    playComplete,
    playThunderZap,
  };
})();
