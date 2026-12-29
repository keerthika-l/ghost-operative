(() => {
  const particles = [];
  const arcs = [];
  let cachedPatterns = null;
  let arcCooldown = 1.8;
  let flashAlpha = 0;

  function makePatternCanvas(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d');
    drawFn(cx, w, h);
    return c;
  }

  function ensurePatterns(ctx) {
    if (cachedPatterns) return cachedPatterns;

    // Brushed metallic hull plating texture with seams & rivets
    const metalCanvas = makePatternCanvas(96, 64, (cx, w, h) => {
      cx.fillStyle = '#131d31';
      cx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        cx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
        cx.fillRect(0, y, w, 1);
      }
      // Panel seams
      cx.strokeStyle = 'rgba(0,0,0,0.35)';
      cx.lineWidth = 1;
      cx.strokeRect(0.5, 0.5, w - 1, h - 1);
      cx.beginPath();
      cx.moveTo(w / 2 + 0.5, 0);
      cx.lineTo(w / 2 + 0.5, h);
      cx.stroke();
      // Subtle top highlight seam
      cx.strokeStyle = 'rgba(186,230,253,0.08)';
      cx.beginPath();
      cx.moveTo(1, 1.5);
      cx.lineTo(w - 1, 1.5);
      cx.stroke();
      // Rivets
      cx.fillStyle = 'rgba(148,163,184,0.22)';
      for (const rx of [6, w / 2 - 6, w / 2 + 6, w - 6]) {
        for (const ry of [6, h - 6]) {
          cx.beginPath();
          cx.arc(rx, ry, 1.4, 0, Math.PI * 2);
          cx.fill();
        }
      }
    });

    // Industrial diamond-plate grating texture for walkways & decks
    const grateCanvas = makePatternCanvas(32, 32, (cx, w, h) => {
      cx.fillStyle = '#162238';
      cx.fillRect(0, 0, w, h);
      cx.strokeStyle = 'rgba(148,163,184,0.16)';
      cx.lineWidth = 1.5;
      cx.beginPath();
      cx.moveTo(0, h);
      cx.lineTo(w, 0);
      cx.moveTo(-w / 2, h / 2);
      cx.lineTo(w / 2, -h / 2);
      cx.moveTo(w / 2, h + h / 2);
      cx.lineTo(w + w / 2, h / 2);
      cx.stroke();
      cx.strokeStyle = 'rgba(0,0,0,0.25)';
      cx.lineWidth = 1;
      cx.strokeRect(0.5, 0.5, w - 1, h - 1);
    });

    // Asteroid / rock grain texture
    const rockCanvas = makePatternCanvas(80, 80, (cx, w, h) => {
      cx.fillStyle = '#241d21';
      cx.fillRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        const rx = (i * 37) % w;
        const ry = (i * 53) % h;
        const rr = 2 + (i % 6);
        cx.fillStyle = i % 2 === 0 ? 'rgba(255,220,185,0.04)' : 'rgba(0,0,0,0.16)';
        cx.beginPath();
        cx.arc(rx, ry, rr, 0, Math.PI * 2);
        cx.fill();
      }
    });

    // Diagonal hazard stripe pattern
    const hazardCanvas = makePatternCanvas(24, 24, (cx, w, h) => {
      cx.fillStyle = '#1f2937';
      cx.fillRect(0, 0, w, h);
      cx.fillStyle = 'rgba(245,158,11,0.55)';
      cx.beginPath();
      cx.moveTo(0, h);
      cx.lineTo(12, 0);
      cx.lineTo(22, 0);
      cx.lineTo(10, h);
      cx.closePath();
      cx.fill();
    });

    cachedPatterns = {
      metal: ctx.createPattern(metalCanvas, 'repeat'),
      grate: ctx.createPattern(grateCanvas, 'repeat'),
      rock: ctx.createPattern(rockCanvas, 'repeat'),
      hazard: ctx.createPattern(hazardCanvas, 'repeat'),
    };
    return cachedPatterns;
  }

  function spawn(x, y, vx, vy, size, life, color, gravity = 0, additive = false) {
    if (particles.length > 260) {
      particles.shift();
    }
    particles.push({ x, y, vx, vy, size, life, maxLife: life, color, gravity, additive });
  }

  function spawnDust(x, y, count = 4, speed = 45, color = 'rgba(203, 213, 225, 0.55)') {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI + (Math.random() - 0.5) * 1.4;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      spawn(
        x + (Math.random() - 0.5) * 10,
        y - 2,
        Math.cos(angle) * spd * (Math.random() > 0.5 ? 1 : -1),
        -12 - Math.random() * 28,
        2.5 + Math.random() * 4,
        0.3 + Math.random() * 0.28,
        color,
        -12,
        false,
      );
    }
  }

  function spawnBurst(x, y, color = '#38bdf8', count = 16, speed = 130) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (0.4 + Math.random() * 0.7) * speed;
      spawn(
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd - 20,
        1.8 + Math.random() * 2.8,
        0.35 + Math.random() * 0.4,
        color,
        240,
        true,
      );
    }
  }

  function spawnGhostWisps(x, y, h, isWarning) {
    const color = isWarning ? '#fbbf24' : '#38bdf8';
    for (let i = 0; i < 2; i++) {
      spawn(
        x + (Math.random() - 0.5) * 20,
        y - Math.random() * h,
        (Math.random() - 0.5) * 22,
        -18 - Math.random() * 26,
        2 + Math.random() * 2.6,
        0.35 + Math.random() * 0.35,
        color,
        -15,
        true,
      );
    }
  }

  function spawnThrusterExhaust(x, y, ghostMode) {
    const color = ghostMode ? '#7dd3fc' : '#38bdf8';
    for (let i = 0; i < 2; i++) {
      spawn(
        x + (Math.random() - 0.5) * 5,
        y,
        (Math.random() - 0.5) * 24,
        60 + Math.random() * 70,
        2 + Math.random() * 2.5,
        0.16 + Math.random() * 0.14,
        color,
        -40,
        true,
      );
    }
  }

  function spawnSpark(x, y, color = '#fbbf24') {
    spawn(
      x,
      y,
      (Math.random() - 0.5) * 140,
      -40 - Math.random() * 110,
      1.5 + Math.random() * 1.6,
      0.18 + Math.random() * 0.24,
      color,
      360,
      true,
    );
  }

  function createBolt(x1, y1, x2, y2, color = '#7dd3fc', life = 0.22) {
    const segments = 9;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (Math.random() - 0.5) * 28;
      pts.push({
        x: x1 + (x2 - x1) * t + jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 10,
      });
    }
    pts.push({ x: x2, y: y2 });
    arcs.push({ pts, color, life, maxLife: life });
    flashAlpha = Math.max(flashAlpha, 0.09);
  }

  function update(dt, gameState) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    for (let i = arcs.length - 1; i >= 0; i--) {
      arcs[i].life -= dt;
      if (arcs[i].life <= 0) arcs.splice(i, 1);
    }

    if (flashAlpha > 0) {
      flashAlpha = Math.max(0, flashAlpha - dt * 0.45);
    }

    if (!gameState) return;
    const { width: w, floorY } = gameState;

    // Ambient floating dust / spores per environment
    if (Math.random() < (gameState.isAlienGreenhouse ? 0.35 : 0.14)) {
      const color = gameState.isAlienGreenhouse
        ? Math.random() > 0.4
          ? 'rgba(110, 231, 183, 0.55)'
          : 'rgba(240, 171, 252, 0.5)'
        : gameState.isAbandonedShip
          ? 'rgba(251, 191, 36, 0.35)'
          : 'rgba(186, 230, 253, 0.28)';
      spawn(
        Math.random() * w,
        24 + Math.random() * (floorY - 40),
        (Math.random() - 0.5) * 14,
        -6 - Math.random() * 10,
        1.2 + Math.random() * 1.8,
        2.2 + Math.random() * 2.0,
        color,
        0,
        gameState.isAlienGreenhouse,
      );
    }

    // Periodic realistic electrical lightning arcs on industrial/stormy levels
    const hasArcs =
      gameState.isAbandonedShip || gameState.isAsteroidOutpost || gameState.isCommandStation;
    if (hasArcs) {
      arcCooldown -= dt;
      if (arcCooldown <= 0) {
        arcCooldown = 2.6 + Math.random() * 3.8;
        const ax = w * (0.18 + Math.random() * 0.62);
        const color = gameState.isAsteroidOutpost ? '#fde68a' : '#7dd3fc';
        createBolt(ax, 28, ax + (Math.random() - 0.5) * 44, floorY - 120 - Math.random() * 30, color, 0.2);
        spawnBurst(ax, 36, color, 6, 85);
        window.GhostAudio?.playThunderZap();
      }
    }
  }

  function drawVolumetricLights(ctx, w, floorY, color, count = 3) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const lx = ((i + 0.5) / count) * w;
      const grad = ctx.createLinearGradient(lx, 0, lx, floorY);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(lx - 26, 0);
      ctx.lineTo(lx + 26, 0);
      ctx.lineTo(lx + 110, floorY);
      ctx.lineTo(lx - 110, floorY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(ctx) {
    ctx.save();
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalCompositeOperation = pt.additive ? 'lighter' : 'source-over';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLightning(ctx, w, h) {
    if (arcs.length === 0 && flashAlpha <= 0) return;
    ctx.save();
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    for (const arc of arcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.2 * a;
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      // White-hot core bolt
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2 * a;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVignette(ctx, w, h) {
    ctx.save();
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.hypot(cx, cy) * 1.08;
    const grad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.34, cx, cy, rOuter);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(2, 4, 12, 0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function clear() {
    particles.length = 0;
    arcs.length = 0;
    flashAlpha = 0;
  }

  window.GhostVFX = {
    ensurePatterns,
    spawnDust,
    spawnBurst,
    spawnGhostWisps,
    spawnThrusterExhaust,
    spawnSpark,
    createBolt,
    update,
    drawVolumetricLights,
    drawParticles,
    drawLightning,
    drawVignette,
    clear,
  };
})();
