(() => {
  'use strict';

  // =========================================================================
  // 《合成大基米》v0.1 — Zero-dependency Canvas 2D Physics & Suika-style Merge
  // =========================================================================

  const W = 420;
  const H = 560;
  const WALL_L = 14;
  const WALL_R = W - 14;
  const FLOOR_Y = H - 14;
  const DANGER_Y = 104;
  const SPAWN_Y = 50;
  const GRAVITY = 1480;
  const FIXED_DT = 1 / 60;
  const SUBSTEPS = 8;
  const DROP_COOLDOWN = 0.42;
  const DANGER_GRACE_SEC = 2.4;

  const TIERS = [
    { name: '小鱼干',     r: 18,  pts: 1,   fill: '#3b2b5c', ring: '#fbbf24', glow: 'rgba(251,191,36,0.35)',  kind: 'fish',   emoji: '🐟' },
    { name: '烤珍珠',     r: 24,  pts: 3,   fill: '#3a241c', ring: '#f59e0b', glow: 'rgba(245,158,11,0.35)',  kind: 'boba',   emoji: '🧋' },
    { name: '薄荷星晶',   r: 31,  pts: 6,   fill: '#13343b', ring: '#5eead4', glow: 'rgba(94,234,212,0.40)',  kind: 'star',   emoji: '✦'  },
    { name: '打盹千问',   r: 39,  pts: 10,  fill: '#1a2744', ring: '#7dd3fc', glow: 'rgba(125,211,252,0.35)', img: 'assets/t3_qwen_empty.png' },
    { name: '阿巴 Astra', r: 48,  pts: 15,  fill: '#1a2f3c', ring: '#67e8f9', glow: 'rgba(103,232,249,0.38)', img: 'assets/t4_astra_aba.png' },
    { name: '委屈哈基米', r: 58,  pts: 21,  fill: '#2b1f4c', ring: '#c084fc', glow: 'rgba(192,132,252,0.40)', img: 'assets/t5_hakimi_empty.png' },
    { name: '奶茶千问',   r: 68,  pts: 28,  fill: '#282442', ring: '#fde047', glow: 'rgba(253,224,71,0.38)',  img: 'assets/t6_qwen_happy.png' },
    { name: '星光 Astra', r: 79,  pts: 36,  fill: '#163544', ring: '#5eead4', glow: 'rgba(94,234,212,0.45)',  img: 'assets/t7_astra_cheer.png' },
    { name: '反重力基米', r: 91,  pts: 45,  fill: '#2c1e5a', ring: '#a78bfa', glow: 'rgba(167,139,250,0.48)', img: 'assets/t8_hakimi_ag.png' },
    { name: '暴走哈气米', r: 104, pts: 55,  fill: '#411834', ring: '#f472b6', glow: 'rgba(244,114,182,0.52)', img: 'assets/t9_hakimi_hiss.png' },
    { name: '究极星辉大基米', r: 120, pts: 120, fill: '#311b63', ring: '#fef08a', glow: 'rgba(254,240,138,0.65)', img: 'assets/t10_hakimi_cheer.png', ultimate: true }
  ];

  const MERGE_QUIPS = [
    '🐟 小鱼干滚起来啦，继续叠喵！',
    '🧋 烤珍珠到位，千问大小姐表示满意～',
    '✦ 薄荷星晶亮起来了，Astra 在偷看你！',
    '💤 哎呀把打盹的千问吵醒了一点点～',
    '😵 阿巴阿巴 Astra 掉进猫盆啦！',
    '🥺 委屈哈基米出现！快合大一点喂饱我喵！',
    '🧋 奶茶千问大小姐驾到，优雅值拉满～',
    '🌟 闪耀星光 Astra 合成成功✧',
    '🛹 反重力基米上线！注意别让我倒挂卡在盆口喵！',
    '💢 哈——！！暴走哈气大基米压场，再合一个就通关啦！',
    '👑 究极星辉大基米降临！！今天摸鱼满分 100 分喵✨'
  ];

  // Preload lightweight sprite images
  const sprites = new Array(TIERS.length).fill(null);
  TIERS.forEach((t, idx) => {
    if (!t.img) return;
    const im = new Image();
    im.src = t.img;
    sprites[idx] = im;
  });

  // DOM elements
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const nextCanvas = document.getElementById('nextCanvas');
  const nextCtx = nextCanvas.getContext('2d');
  const scoreEl = document.getElementById('scoreVal');
  const bestEl = document.getElementById('bestVal');
  const quipEl = document.getElementById('quipBar');
  const evoListEl = document.getElementById('evoList');
  const btnSound = document.getElementById('btnSound');
  const btnShake = document.getElementById('btnShake');
  const btnRestart = document.getElementById('btnRestart');
  const btnBoss = document.getElementById('btnBoss');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const overSummary = document.getElementById('overSummary');
  const overScore = document.getElementById('overScore');
  const overBest = document.getElementById('overBest');
  const overMaxTier = document.getElementById('overMaxTier');
  const btnPlayAgain = document.getElementById('btnPlayAgain');

  // Boss screen elements
  const arcadeApp = document.getElementById('arcadeApp');
  const bossScreen = document.getElementById('bossScreen');
  const bossLogs = document.getElementById('bossLogs');
  const bossLatency = document.getElementById('bossLatency');
  const bossMem = document.getElementById('bossMem');
  const bossDur = document.getElementById('bossDur');
  const btnBossExit = document.getElementById('btnBossExit');
  const btnSecretResume = document.getElementById('btnSecretResume');
  const faviconEl = document.getElementById('favicon');

  const ORIGINAL_TITLE = document.title;
  const ORIGINAL_FAVICON = 'assets/favicon.png';
  const BOSS_FAVICON = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#24292f"/><circle cx="16" cy="16" r="7" fill="#2da44e"/></svg>'
  );

  // High-DPI canvas setup
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    nextCanvas.width = 52 * dpr;
    nextCanvas.height = 52 * dpr;
    nextCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();
  window.addEventListener('resize', () => {
    setupHiDPI();
    drawNextPreview();
  });

  // Procedural WebAudio synth (DEFAULT MUTED!)
  let soundOn = false;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, dur, type = 'sine', gainVal = 0.08, slideTo = null) {
    if (!soundOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function sfxDrop() {
    playTone(340, 0.09, 'triangle', 0.06, 210);
  }

  function sfxMerge(tier, combo) {
    const scale = [330, 370, 415, 494, 554, 659, 740, 831, 988, 1109, 1319];
    const base = scale[Math.min(tier, scale.length - 1)] * (1 + Math.min(combo - 1, 4) * 0.06);
    playTone(base, 0.16, 'sine', 0.09, base * 1.18);
    if (tier >= 7) {
      setTimeout(() => playTone(base * 1.25, 0.22, 'triangle', 0.07), 55);
    }
  }

  function sfxShake() {
    playTone(180, 0.24, 'sawtooth', 0.04, 420);
  }

  // Persistence
  const BEST_KEY = 'merge_hakimi_best_v1';
  let bestScore = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  bestEl.textContent = String(bestScore);

  // Game state
  let bodies = [];
  let particles = [];
  let popups = [];
  let rings = [];
  let nextId = 1;
  let score = 0;
  let maxTierReached = 0;
  let unlocked = new Set([0, 1, 2]);
  let aimX = W * 0.5;
  let curTier = 0;
  let nextTier = 1;
  let dropCooldown = 0;
  let combo = 0;
  let comboTimer = 0;
  let dangerTimer = 0;
  let shakeCharges = 1;
  let screenShake = 0;
  let gameOver = false;
  let bossMode = false;
  let elapsed = 0;
  let accumulator = 0;
  let lastFrameTime = performance.now();

  // Keyboard held movement
  const keys = { left: false, right: false };

  function randomSpawnTier() {
    // Weighted toward tiers 0..4 (keeps pace snappy and combos flowing!)
    const roll = Math.random();
    if (roll < 0.30) return 0;
    if (roll < 0.58) return 1;
    if (roll < 0.80) return 2;
    if (roll < 0.93) return 3;
    return 4;
  }

  function setQuip(text) {
    quipEl.textContent = text;
  }

  function buildEvoLegend() {
    evoListEl.innerHTML = '';
    TIERS.forEach((t, idx) => {
      const div = document.createElement('div');
      div.className = 'evo-item' + (unlocked.has(idx) ? ' unlocked' : '') + (t.ultimate ? ' ultimate' : '');
      div.dataset.tier = String(idx);

      const dot = document.createElement('div');
      dot.className = 'evo-dot';
      dot.style.background = t.fill;
      dot.style.borderColor = t.ring;
      if (t.img) {
        const im = document.createElement('img');
        im.src = t.img;
        im.alt = t.name;
        dot.appendChild(im);
      } else {
        dot.textContent = t.emoji;
      }

      const meta = document.createElement('div');
      meta.className = 'evo-meta';
      meta.innerHTML = `<span class="evo-name">${idx + 1}. ${t.name}</span><span class="evo-pts">+${t.pts} 分</span>`;
      div.appendChild(dot);
      div.appendChild(meta);
      evoListEl.appendChild(div);
    });
  }

  function markUnlocked(tier) {
    if (tier > maxTierReached) maxTierReached = tier;
    if (!unlocked.has(tier)) {
      unlocked.add(tier);
      const row = evoListEl.querySelector(`[data-tier="${tier}"]`);
      if (row) row.classList.add('unlocked');
    }
  }

  function updateScoreUI() {
    scoreEl.textContent = String(score);
    if (score > bestScore) {
      bestScore = score;
      bestEl.textContent = String(bestScore);
      try { localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }
  }

  function updateShakeUI() {
    btnShake.textContent = `🛸 摇一摇 (${shakeCharges})`;
    btnShake.disabled = shakeCharges <= 0 || gameOver;
  }

  function resetGame() {
    bodies = [];
    particles = [];
    popups = [];
    rings = [];
    score = 0;
    maxTierReached = 0;
    unlocked = new Set([0, 1, 2]);
    curTier = randomSpawnTier();
    nextTier = randomSpawnTier();
    aimX = W * 0.5;
    dropCooldown = 0;
    combo = 0;
    comboTimer = 0;
    dangerTimer = 0;
    shakeCharges = 1;
    screenShake = 0;
    gameOver = false;
    gameOverOverlay.classList.add('hidden');
    updateScoreUI();
    updateShakeUI();
    buildEvoLegend();
    drawNextPreview();
    setQuip('🐾 新的一局开始啦！两颗相同角色碰一起就能进化成更大一只喵～');
  }

  function clampAimX(x, tier) {
    const r = TIERS[tier].r;
    return Math.max(WALL_L + r + 2, Math.min(WALL_R - r - 2, x));
  }

  function dropCurrent() {
    if (gameOver || bossMode || dropCooldown > 0) return;
    const t = TIERS[curTier];
    const x = clampAimX(aimX, curTier);
    bodies.push({
      id: nextId++,
      tier: curTier,
      r: t.r,
      mass: t.r * t.r,
      x,
      y: SPAWN_Y,
      vx: (Math.random() - 0.5) * 14,
      vy: 40,
      angle: (Math.random() - 0.5) * 0.2,
      av: (Math.random() - 0.5) * 0.4,
      age: 0,
      pop: 1,
      merged: false
    });
    markUnlocked(curTier);
    sfxDrop();
    curTier = nextTier;
    nextTier = randomSpawnTier();
    aimX = clampAimX(aimX, curTier);
    dropCooldown = DROP_COOLDOWN;
    drawNextPreview();
  }

  function triggerBowlShake() {
    if (gameOver || bossMode || shakeCharges <= 0) return;
    shakeCharges -= 1;
    updateShakeUI();
    screenShake = 14;
    sfxShake();
    for (const b of bodies) {
      b.vy -= 260 + Math.random() * 140;
      b.vx += (Math.random() - 0.5) * 320;
      b.av += (Math.random() - 0.5) * 6;
    }
    spawnBurst(W * 0.5, H * 0.65, '#5eead4', 18);
    setQuip('🛸 启动反重力晃盆大法！大家全部起飞重新排座位喵～');
  }

  // FX spawners
  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 190;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        r: 3 + Math.random() * 4.5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        rot: Math.random() * 6.28
      });
    }
  }

  function spawnPopup(x, y, text, color = '#fef08a', big = false) {
    popups.push({
      x: Math.max(46, Math.min(W - 46, x)),
      y,
      text,
      color,
      big,
      life: big ? 1.15 : 0.85,
      maxLife: big ? 1.15 : 0.85
    });
  }

  function spawnRing(x, y, r, color) {
    rings.push({ x, y, r, maxR: r * 2.15, color, life: 0.38, maxLife: 0.38 });
  }

  // Physics Step (fixed timestep with 8 substeps for rock-solid stacking!)
  function stepPhysics(dt) {
    elapsed += dt;
    if (dropCooldown > 0) dropCooldown = Math.max(0, dropCooldown - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 36);

    // Keyboard aim
    const kbSpeed = 340;
    if (keys.left) aimX = clampAimX(aimX - kbSpeed * dt, curTier);
    if (keys.right) aimX = clampAimX(aimX + kbSpeed * dt, curTier);

    const subDt = dt / SUBSTEPS;
    const merges = [];

    for (let step = 0; step < SUBSTEPS; step++) {
      // Integrate velocities & positions
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.vy += GRAVITY * subDt;
        b.vx *= Math.pow(0.996, subDt * 60);
        b.vy *= Math.pow(0.998, subDt * 60);
        b.av *= Math.pow(0.965, subDt * 60);

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.av * subDt;

        // Walls & floor
        if (b.x - b.r < WALL_L) {
          b.x = WALL_L + b.r;
          if (b.vx < 0) {
            b.vx = -b.vx * 0.22;
            b.av += (b.vy / Math.max(18, b.r)) * 0.14;
          }
        } else if (b.x + b.r > WALL_R) {
          b.x = WALL_R - b.r;
          if (b.vx > 0) {
            b.vx = -b.vx * 0.22;
            b.av -= (b.vy / Math.max(18, b.r)) * 0.14;
          }
        }
        if (b.y + b.r > FLOOR_Y) {
          b.y = FLOOR_Y - b.r;
          if (b.vy > 0) b.vy = -b.vy * 0.16;
          // Floor rolling friction
          b.vx *= 0.96;
          b.av = b.av * 0.82 + (b.vx / b.r) * 0.18;
        }
      }

      // Pairwise circle collisions & merge detection
      const n = bodies.length;
      for (let i = 0; i < n; i++) {
        const a = bodies[i];
        if (a.merged) continue;
        for (let j = i + 1; j < n; j++) {
          const b = bodies[j];
          if (b.merged) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minD = a.r + b.r;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minD * minD) continue;

          // Same-tier merge!
          if (a.tier === b.tier) {
            a.merged = true;
            b.merged = true;
            merges.push([a, b]);
            break;
          }

          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minD - dist;
          const invA = 1 / a.mass;
          const invB = 1 / b.mass;
          const invSum = invA + invB;

          // Position correction
          const corr = (overlap * 0.82) / invSum;
          a.x -= nx * corr * invA;
          a.y -= ny * corr * invA;
          b.x += nx * corr * invB;
          b.y += ny * corr * invB;

          // Normal impulse
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const restitution = 0.14;
            const jImp = (-(1 + restitution) * vn) / invSum;
            a.vx -= jImp * nx * invA;
            a.vy -= jImp * ny * invA;
            b.vx += jImp * nx * invB;
            b.vy += jImp * ny * invB;

            // Tangential friction + spin transfer
            const tx = -ny;
            const ty = nx;
            const vt = rvx * tx + rvy * ty;
            const jt = Math.max(-jImp * 0.24, Math.min(jImp * 0.24, -vt / invSum * 0.18));
            a.vx -= jt * tx * invA;
            a.vy -= jt * ty * invA;
            b.vx += jt * tx * invB;
            b.vy += jt * ty * invB;
            a.av -= (jt / a.mass) * 0.035;
            b.av += (jt / b.mass) * 0.035;
          }
        }
      }
    }

    // Process merges after substeps
    if (merges.length > 0) {
      bodies = bodies.filter(b => !b.merged);
      for (const [a, b] of merges) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        combo += 1;
        comboTimer = 1.15;

        if (a.tier >= TIERS.length - 1) {
          // Two Tier-10 Mega Hakimis collide -> BIG BANG +500 BONUS!
          const bonus = 500 * Math.min(combo, 3);
          score += bonus;
          updateScoreUI();
          spawnBurst(mx, my, '#fef08a', 32);
          spawnBurst(mx, my, '#f472b6', 20);
          spawnRing(mx, my, 120, '#fef08a');
          spawnPopup(mx, my - 20, `🌟 究极大爆炸 +${bonus}!!`, '#fef08a', true);
          screenShake = 16;
          sfxMerge(10, combo + 2);
          setQuip('🎆 两只究极星辉大基米对撞引发超新星爆炸！+500 分清空猫盆喵！！');
          continue;
        }

        const newTier = a.tier + 1;
        const def = TIERS[newTier];
        const nx = Math.max(WALL_L + def.r, Math.min(WALL_R - def.r, mx));
        const ny = Math.min(FLOOR_Y - def.r, my);
        bodies.push({
          id: nextId++,
          tier: newTier,
          r: def.r,
          mass: def.r * def.r,
          x: nx,
          y: ny,
          vx: (a.vx + b.vx) * 0.35,
          vy: Math.min(-70, (a.vy + b.vy) * 0.35 - 55),
          angle: (a.angle + b.angle) * 0.5,
          av: (Math.random() - 0.5) * 1.4,
          age: 0.4,
          pop: 0.25,
          merged: false
        });

        const mult = combo >= 2 ? 1 + (combo - 1) * 0.25 : 1;
        const gained = Math.round(def.pts * mult);
        score += gained;
        markUnlocked(newTier);
        updateScoreUI();
        sfxMerge(newTier, combo);
        spawnBurst(nx, ny, def.ring, 10 + newTier * 2);
        spawnRing(nx, ny, def.r, def.ring);
        const label = combo >= 2 ? `+${gained}  ${combo}×连消!` : `+${gained}`;
        spawnPopup(nx, ny - def.r * 0.55, label, combo >= 2 ? '#5eead4' : '#fef08a', newTier >= 7 || combo >= 3);
        if (newTier >= 7) screenShake = Math.min(12, 4 + (newTier - 6) * 2);
        if (newTier >= 4 || combo >= 3) {
          setQuip(combo >= 3 ? `🔥 ${combo} 连消暴击！师父这手速摸鱼段位拉满啦喵！` : MERGE_QUIPS[newTier]);
        }
      }
    }

    // Age balls, pop animation, and check danger line
    let breaching = false;
    for (const b of bodies) {
      b.age += dt;
      if (b.pop < 1) b.pop = Math.min(1, b.pop + dt * 5.2);
      // Only count settled balls (>0.75s old) above danger line so newly dropped balls are never unfair
      if (b.age > 0.75 && b.y - b.r < DANGER_Y) {
        breaching = true;
      }
    }

    if (breaching) {
      dangerTimer += dt;
      if (dangerTimer >= DANGER_GRACE_SEC) {
        triggerGameOver();
      }
    } else {
      dangerTimer = Math.max(0, dangerTimer - dt * 2.2);
    }

    // Update particles / popups / rings
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
      p.rot += dt * 4;
    }
    particles = particles.filter(p => p.life > 0);

    for (const pop of popups) {
      pop.y -= 42 * dt;
      pop.life -= dt;
    }
    popups = popups.filter(p => p.life > 0);

    for (const rg of rings) {
      rg.life -= dt;
    }
    rings = rings.filter(rg => rg.life > 0);
  }

  function triggerGameOver() {
    gameOver = true;
    updateShakeUI();
    overScore.textContent = String(score);
    overBest.textContent = String(bestScore);
    overMaxTier.textContent = TIERS[maxTierReached].name;
    overSummary.textContent = score >= bestScore && score > 0
      ? '✨ 新纪录达成！虽然猫盆装不下了，摸鱼大胜利喵！'
      : `本局最高合成到「${TIERS[maxTierReached].name}」，再来一把冲究极大基米！`;
    gameOverOverlay.classList.remove('hidden');
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function drawFourStar(c, x, y, r, rot, color) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, -r);
    c.quadraticCurveTo(r * 0.22, -r * 0.22, r, 0);
    c.quadraticCurveTo(r * 0.22, r * 0.22, 0, r);
    c.quadraticCurveTo(-r * 0.22, r * 0.22, -r, 0);
    c.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawTierOrb(c, tierIdx, x, y, r, angle = 0, popScale = 1, pulse = 0) {
    const def = TIERS[tierIdx];
    const scale = popScale < 1
      ? 1 + Math.sin(popScale * Math.PI) * 0.16 - (1 - popScale) * 0.22
      : 1;

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);

    // Ultimate rainbow starlight halo for Tier 10!
    if (def.ultimate) {
      const grad = c.createRadialGradient(0, 0, r * 0.78, 0, 0, r * 1.14);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      grad.addColorStop(0.55, 'rgba(167, 139, 250, 0.25)');
      grad.addColorStop(1, 'rgba(94, 234, 212, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, r * 1.14, 0, Math.PI * 2);
      c.fill();
    }

    c.rotate(angle);

    // Glossy sphere backdrop
    const bg = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    bg.addColorStop(0, 'rgba(255,255,255,0.22)');
    bg.addColorStop(0.35, def.fill);
    bg.addColorStop(1, '#120e24');

    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = bg;
    c.fill();

    // Clip interior for crisp character art
    c.save();
    c.beginPath();
    c.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    c.clip();

    const im = sprites[tierIdx];
    if (im && im.complete && im.naturalWidth > 0) {
      const drawD = r * 1.84;
      c.drawImage(im, -drawD * 0.5, -drawD * 0.48, drawD, drawD);
    } else if (def.kind === 'fish') {
      // Crisp vector golden dried fish
      c.fillStyle = '#fbbf24';
      c.strokeStyle = '#78350f';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(2, 0, r * 0.52, r * 0.30, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 0.42, 0);
      c.lineTo(-r * 0.72, -r * 0.32);
      c.lineTo(-r * 0.72, r * 0.32);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#1e1b4b';
      c.beginPath();
      c.arc(r * 0.26, -r * 0.06, 2.2, 0, Math.PI * 2);
      c.fill();
    } else if (def.kind === 'boba') {
      // Shiny caramel boba pearl
      const pg = c.createRadialGradient(-r * 0.22, -r * 0.26, 2, 0, 0, r * 0.68);
      pg.addColorStop(0, '#92400e');
      pg.addColorStop(0.65, '#3b1d12');
      pg.addColorStop(1, '#1c0c08');
      c.fillStyle = pg;
      c.beginPath();
      c.arc(0, 2, r * 0.62, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 243, 214, 0.72)';
      c.beginPath();
      c.ellipse(-r * 0.22, -r * 0.18, r * 0.16, r * 0.10, -0.5, 0, Math.PI * 2);
      c.fill();
    } else if (def.kind === 'star') {
      // Glowing mint-gold faceted star crystal
      drawFourStar(c, 0, 0, r * 0.72, 0, '#5eead4');
      drawFourStar(c, 0, 0, r * 0.40, 0, '#fef9c3');
    }

    // Subtle specular glass highlight on upper-left arc
    c.fillStyle = 'rgba(255, 255, 255, 0.18)';
    c.beginPath();
    c.ellipse(-r * 0.30, -r * 0.42, r * 0.34, r * 0.15, -0.55, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Outer glowing rim
    c.beginPath();
    c.arc(0, 0, r - 1, 0, Math.PI * 2);
    c.strokeStyle = def.ring;
    c.lineWidth = def.ultimate ? 3.2 : 2.1;
    c.stroke();

    // Golden mini crown on Ultimate Tier 10!
    if (def.ultimate) {
      c.rotate(-angle);
      const cy = -r + 6 + Math.sin(pulse * 4) * 1.5;
      c.fillStyle = '#fde047';
      c.strokeStyle = '#854d0e';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-16, cy + 8);
      c.lineTo(-19, cy - 6);
      c.lineTo(-8, cy + 1);
      c.lineTo(0, cy - 10);
      c.lineTo(8, cy + 1);
      c.lineTo(19, cy - 6);
      c.lineTo(16, cy + 8);
      c.closePath();
      c.fill();
      c.stroke();
    }

    c.restore();
  }

  function drawNextPreview() {
    nextCtx.clearRect(0, 0, 52, 52);
    drawTierOrb(nextCtx, nextTier, 26, 26, 20, 0, 1, 0);
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    if (screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }

    // Subtle starry background inside jar
    ctx.fillStyle = 'rgba(167, 139, 250, 0.06)';
    for (let k = 0; k < 14; k++) {
      const sx = ((k * 97 + 31) % (W - 40)) + 20;
      const sy = ((k * 131 + 73) % (H - 140)) + 115;
      const sr = 1.5 + Math.sin(elapsed * 2.1 + k) * 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glass cat-bowl inner walls & floor
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(WALL_L, DANGER_Y);
    ctx.lineTo(WALL_L, FLOOR_Y - 12);
    ctx.quadraticCurveTo(WALL_L, FLOOR_Y, WALL_L + 12, FLOOR_Y);
    ctx.lineTo(WALL_R - 12, FLOOR_Y);
    ctx.quadraticCurveTo(WALL_R, FLOOR_Y, WALL_R, FLOOR_Y - 12);
    ctx.lineTo(WALL_R, DANGER_Y);
    ctx.stroke();

    // Danger line (pulses red when breaching!)
    const dangerRatio = Math.min(1, dangerTimer / DANGER_GRACE_SEC);
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = dangerRatio > 0.01
      ? `rgba(248, 113, 113, ${0.5 + 0.5 * Math.abs(Math.sin(elapsed * 9))})`
      : 'rgba(167, 139, 250, 0.26)';
    ctx.lineWidth = dangerRatio > 0.01 ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(WALL_L + 4, DANGER_Y);
    ctx.lineTo(WALL_R - 4, DANGER_Y);
    ctx.stroke();
    ctx.restore();

    if (dangerRatio > 0.05 && !gameOver) {
      const leftSec = Math.max(0, DANGER_GRACE_SEC - dangerTimer).toFixed(1);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.92)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`⚠ 即将溢出 ${leftSec}s`, WALL_R - 8, DANGER_Y - 6);
    }

    // Aim laser + floating ready orb at top
    if (!gameOver) {
      const x = clampAimX(aimX, curTier);
      const r = TIERS[curTier].r;
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, SPAWN_Y + r + 2);
      ctx.lineTo(x, FLOOR_Y);
      ctx.stroke();
      ctx.restore();

      if (dropCooldown <= 0.06) {
        drawTierOrb(ctx, curTier, x, SPAWN_Y, r, 0, 1, elapsed);
      }
    }

    // Draw all physics balls
    for (const b of bodies) {
      drawTierOrb(ctx, b.tier, b.x, b.y, b.r, b.angle, b.pop, elapsed);
    }

    // Merge expanding rings
    for (const rg of rings) {
      const p = 1 - rg.life / rg.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3 * (1 - p) + 0.5;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r + (rg.maxR - rg.r) * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Star particles
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      drawFourStar(ctx, pt.x, pt.y, pt.r, pt.rot, pt.color);
      ctx.restore();
    }

    // Floating score popups
    for (const pop of popups) {
      const alpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.big ? '800 18px sans-serif' : '700 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(12, 10, 24, 0.9)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();
  }

  // Main animation loop
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (!bossMode && !gameOver) {
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        stepPhysics(FIXED_DT);
        accumulator -= FIXED_DT;
      }
    }
    if (!bossMode) render();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // Pointer, Touch & Keyboard Controls
  // =========================================================================
  function canvasXFromClient(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * W;
  }

  let pointerActive = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerActive = true;
    aimX = clampAimX(canvasXFromClient(e.clientX), curTier);
    if (e.pointerType === 'mouse') {
      dropCurrent();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || pointerActive) {
      aimX = clampAimX(canvasXFromClient(e.clientX), curTier);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointerActive) return;
    pointerActive = false;
    if (e.pointerType !== 'mouse') {
      aimX = clampAimX(canvasXFromClient(e.clientX), curTier);
      dropCurrent();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === '`' || e.key === '~') {
      e.preventDefault();
      toggleBossMode();
      return;
    }
    if (bossMode) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      dropCurrent();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    if (soundOn) ensureAudio();
    btnSound.textContent = soundOn ? '🔊 音效开' : '🔇 静音';
    if (soundOn) playTone(587, 0.1, 'sine', 0.06, 784);
  });

  btnShake.addEventListener('click', triggerBowlShake);
  btnRestart.addEventListener('click', resetGame);
  btnPlayAgain.addEventListener('click', resetGame);

  // =========================================================================
  // Boss Key Mode (Fake DevOps CI Pipeline Monitor)
  // =========================================================================
  const FAKE_LOG_LINES = [
    '[INFO] verifying container digest sha256:9f4c82... OK',
    '[INFO] shard 3/4 completed 107 assertions in 9.42s',
    '[INFO] checking bundle size budget: 157.5 KB / 512 KB (PASS)',
    '[INFO] telemetry health probe 200 OK (41.2 ms)',
    '[INFO] uploading coverage report to artifact store...',
    '[INFO] cache hit rate: 94.6% (node-modules-v22)',
    '[INFO] validating CSP & TLS headers for edge deployment... OK',
    '[INFO] worker-09 heartbeat acknowledged (rss=1.42GB)'
  ];
  let bossTimer = null;
  let bossSeconds = 12.4;
  let logCursor = 0;

  function appendBossLog() {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    const line = `${ts} ${FAKE_LOG_LINES[logCursor % FAKE_LOG_LINES.length]}`;
    logCursor++;
    const lines = (bossLogs.textContent ? bossLogs.textContent.split('\n') : []).slice(-13);
    lines.push(line);
    bossLogs.textContent = lines.join('\n');
    bossLogs.scrollTop = bossLogs.scrollHeight;
    bossSeconds += 1.6;
    bossDur.textContent = bossSeconds.toFixed(1) + 's';
    bossLatency.textContent = (39.5 + Math.random() * 5.2).toFixed(1) + ' ms';
    bossMem.textContent = (1.39 + Math.random() * 0.06).toFixed(2) + ' GB';
  }

  function toggleBossMode(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !bossMode;
    if (next === bossMode) return;
    bossMode = next;
    keys.left = false;
    keys.right = false;

    if (bossMode) {
      arcadeApp.classList.add('hidden');
      bossScreen.classList.remove('hidden');
      bossScreen.setAttribute('aria-hidden', 'false');
      document.title = 'CI Pipeline Monitor — prod-us-east-1';
      faviconEl.href = BOSS_FAVICON;
      if (!bossLogs.textContent) {
        for (let i = 0; i < 6; i++) appendBossLog();
      }
      bossTimer = setInterval(appendBossLog, 1600);
    } else {
      bossScreen.classList.add('hidden');
      bossScreen.setAttribute('aria-hidden', 'true');
      arcadeApp.classList.remove('hidden');
      document.title = ORIGINAL_TITLE;
      faviconEl.href = ORIGINAL_FAVICON;
      if (bossTimer) { clearInterval(bossTimer); bossTimer = null; }
      lastFrameTime = performance.now();
    }
  }

  btnBoss.addEventListener('click', () => toggleBossMode(true));
  btnBossExit.addEventListener('click', () => toggleBossMode(false));
  btnSecretResume.addEventListener('click', () => toggleBossMode(false));

  // Boot!
  resetGame();
  requestAnimationFrame(loop);
})();
