(() => {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  const titleCard = document.getElementById('title-card');
  const replayBtn = document.getElementById('replay-btn');

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const HOLD_DURATION_MS = 2800;

  let stars = [];
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let fadeTimerId = null;
  let sequenceToken = 0;
  let supportsDisplayTransition;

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

    replayBtn.hidden = true;
    showElement(titleCard);

    fadeTimerId = window.setTimeout(async () => {
      if (token !== sequenceToken) return;
      await hideElement(titleCard);
      if (token !== sequenceToken) return;
      showElement(replayBtn);
    }, HOLD_DURATION_MS);
  }

  replayBtn.addEventListener('click', runTitleSequence);

  window.addEventListener('resize', resizeCanvas);
  motionQuery.addEventListener('change', startStarfield);

  resizeCanvas();
  startStarfield();
  runTitleSequence();
})();
