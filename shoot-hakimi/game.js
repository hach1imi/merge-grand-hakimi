(() => {
  'use strict';

  // =========================================================================
  // 《向基米开炮》— Authentic Douyin Fake-Ad Bridge Runner Shooter!
  // Zero external deps, 60fps Canvas, shootable red->blue multiplier gates,
  // rolling prize barrels, Astra Dragon Airstrike super, and Esc Boss Key.
  // =========================================================================

  const W = 440;
  const H = 620;
  const ROAD_L = 26;
  const ROAD_R = W - 26;
  const MID_X = W * 0.5;
  const PLAYER_Y = H - 68;
  const DEFENSE_Y = H - 24;

  // Preload shared lightweight sprites
  function loadImg(src) {
    const im = new Image();
    im.src = src;
    return im;
  }
  const IMG = {
    astra:   loadImg('../assets/t7_astra_cheer.png'),
    qwen:    loadImg('../assets/t6_qwen_happy.png'),
    hungry:  loadImg('../assets/t5_hakimi_empty.png'),
    skate:   loadImg('../assets/t8_hakimi_ag.png'),
    hiss:    loadImg('../assets/t9_hakimi_hiss.png'),
    boss:    loadImg('../assets/t10_hakimi_cheer.png'),
    dragon:  loadImg('../assets/dragon_airstrike.png')
  };

  // DOM refs
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const waveEl = document.getElementById('waveVal');
  const scoreEl = document.getElementById('scoreVal');
  const bestEl = document.getElementById('bestVal');
  const hpEl = document.getElementById('hpVal');
  const quipEl = document.getElementById('quipBar');
  const statSquadEl = document.getElementById('statSquad');
  const statDmgEl = document.getElementById('statDmg');
  const statRateEl = document.getElementById('statRate');
  const statSpreadEl = document.getElementById('statSpread');
  const statPierceEl = document.getElementById('statPierce');
  const statFreezeEl = document.getElementById('statFreeze');
  const statDpsEl = document.getElementById('statDps');
  const weaponTierTag = document.getElementById('weaponTierTag');
  const overdriveBadge = document.getElementById('overdriveBadge');

  const btnSound = document.getElementById('btnSound');
  const btnPause = document.getElementById('btnPause');
  const btnRestart = document.getElementById('btnRestart');
  const btnBoss = document.getElementById('btnBoss');
  const startOverlay = document.getElementById('startOverlay');
  const btnStart = document.getElementById('btnStart');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const overSummary = document.getElementById('overSummary');
  const overWave = document.getElementById('overWave');
  const overKills = document.getElementById('overKills');
  const overSquad = document.getElementById('overSquad');
  const overScore = document.getElementById('overScore');
  const overBest = document.getElementById('overBest');
  const btnPlayAgain = document.getElementById('btnPlayAgain');

  // Boss Key refs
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
  const ORIGINAL_FAVICON = '../assets/favicon.png';
  const BOSS_FAVICON = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#24292f"/><circle cx="16" cy="16" r="7" fill="#2da44e"/></svg>'
  );

  // HiDPI setup
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();
  window.addEventListener('resize', setupHiDPI);

  // Procedural WebAudio synth (DEFAULT MUTED! Warm low-passed + compressed bus so it's never harsh)
  let soundOn = false;
  let audioCtx = null;
  let audioBus = null;
  let activeVoices = 0;
  let lastShotSfx = 0;
  let lastTickSfx = 0;
  let lastPopSfx = 0;
  let lastBigPopSfx = 0;
  let tickNoteIdx = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        const lpf = audioCtx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 1850;
        lpf.Q.value = 0.7;

        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.knee.value = 18;
        comp.ratio.value = 10;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        const master = audioCtx.createGain();
        master.gain.value = 0.52;

        lpf.connect(comp).connect(master).connect(audioCtx.destination);
        audioBus = lpf;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }

  function tone(freq, dur, type = 'sine', vol = 0.04, slideTo = null) {
    if (!soundOn || !audioCtx || !audioBus || activeVoices >= 8) return;
    activeVoices += 1;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.014, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(audioBus);
    osc.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function sfxShoot() {
    const now = performance.now();
    if (now - lastShotSfx < 115) return;
    lastShotSfx = now;
    // Soft muted bubble thump — cozy and rhythmic even at max fire rate
    tone(245 + Math.random() * 28, 0.055, 'sine', 0.024, 135);
  }
  function sfxGateTick(isBlue) {
    const now = performance.now();
    if (now - lastTickSfx < 85) return;
    lastTickSfx = now;
    const notes = isBlue ? [392, 440, 494, 523, 587] : [262, 294, 330];
    const f = notes[tickNoteIdx++ % notes.length];
    tone(f, 0.055, 'triangle', 0.026, f * 1.06);
  }
  function sfxGateClaim(good) {
    if (good) {
      tone(392, 0.11, 'sine', 0.055, 523);
      setTimeout(() => tone(587, 0.16, 'triangle', 0.048, 784), 60);
    } else {
      tone(220, 0.20, 'triangle', 0.05, 115);
    }
  }
  function sfxPop(big) {
    const now = performance.now();
    if (big) {
      if (now - lastBigPopSfx < 170) return;
      lastBigPopSfx = now;
      tone(190, 0.18, 'triangle', 0.055, 82);
      setTimeout(() => tone(330, 0.12, 'sine', 0.04, 494), 45);
    } else {
      if (now - lastPopSfx < 75) return;
      lastPopSfx = now;
      tone(290 + Math.random() * 40, 0.07, 'sine', 0.032, 460);
    }
  }
  function sfxDragon() {
    tone(262, 0.28, 'triangle', 0.055, 523);
    setTimeout(() => tone(392, 0.28, 'sine', 0.05, 784), 85);
    setTimeout(() => tone(523, 0.30, 'sine', 0.045, 988), 170);
  }

  // Persistence (use Number() so scientific-notation scores restore cleanly!)
  const BEST_KEY = 'shoot_hakimi_best_v1';
  const rawBest = Number(localStorage.getItem(BEST_KEY) || '0');
  let bestScore = Number.isFinite(rawBest) && rawBest > 0 ? rawBest : 0;

  // Game state
  let started = false;
  let paused = false;
  let gameOver = false;
  let bossMode = false;

  let elapsed = 0;
  let roadScroll = 0;
  let wave = 1;
  let waveTimer = 0;
  let score = 0;
  let kills = 0;
  let maxSquad = 1;
  let hp = 3;
  const MAX_HP = 5;
  const MAX_SQUAD = 1e120;
  const MAX_DAMAGE = 1e120;
  const MAX_RATE = 32.0;
  const MAX_SPREAD = 9;
  const MAX_PIERCE = 8;
  const MAX_FREEZE = 6;

  // True exponential wave HP curve (keeps pace into K / M / B / e12+ so late waves stay thrilling!)
  function waveBaseHp(w) {
    let base = 10;
    for (let k = 2; k <= w; k++) {
      let mult = 5.8;
      if (k <= 4) mult = 2.15;
      else if (k <= 10) mult = 2.38;
      else if (k <= 16) mult = 2.90;
      else if (k <= 22) mult = 3.55;
      else if (k <= 30) mult = 4.60;
      base *= mult;
    }
    return base;
  }

  function fmtNum(n) {
    if (!Number.isFinite(n)) return '∞';
    const sign = n < 0 ? '-' : '';
    const a = Math.abs(n);
    if (a >= 1e12) return sign + a.toExponential(2).replace('+', '');
    if (a >= 1e9) return sign + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return sign + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return sign + (a / 1e3).toFixed(1) + 'K';
    return sign + String(Math.ceil(a));
  }

  bestEl.textContent = fmtNum(bestScore);

  function weaponTierInfo() {
    if (damage >= 1e36) return { tier: 9, label: '🌠 Lv.9 创世奇点基米炮', color: '#fde047' };
    if (damage >= 1e22) return { tier: 8, label: '🪐 Lv.8 超星系团湮灭炮', color: '#f9a8d4' };
    if (damage >= 1e12) return { tier: 7, label: '👑 Lv.7 宇宙大基米神罚', color: '#fef08a' };
    if (damage >= 1e7)  return { tier: 6, label: '⚛️ Lv.6 量子反重力炮', color: '#38bdf8' };
    if (damage >= 1e4)  return { tier: 5, label: '🌌 Lv.5 银河超新星炮', color: '#e879f9' };
    if (damage >= 300)  return { tier: 4, label: '🌈 Lv.4 虹彩真龙炮', color: '#f472b6' };
    if (damage >= 100)  return { tier: 3, label: '⚡ Lv.3 星辉光束', color: '#5eead4' };
    if (damage >= 25)   return { tier: 2, label: '✦ Lv.2 紫金星芒', color: '#c4b5fd' };
    return { tier: 1, label: '🐟 Lv.1 鱼干弹', color: '#fde68a' };
  }

  function currentTotalDps() {
    const effRate = fireRate * (overdriveLeft > 0 ? 2.15 : 1.0);
    return squad * damage * effRate * spread * (overdriveLeft > 0 ? 1.25 : 1.0);
  }

  // Player & weapon stats
  let playerX = MID_X;
  let targetX = MID_X;
  let squad = 1;
  let damage = 2;
  let fireRate = 5.5;
  let spread = 1;
  let pierce = 0;
  let freezeLevel = 0;
  let overdriveLeft = 0;
  let fireAccum = 0;
  let hitFlash = 0;
  let screenShake = 0;

  // Entities
  let bullets = [];
  let missiles = [];
  let enemies = [];
  let gatePairs = [];
  let barrels = [];
  let particles = [];
  let popups = [];
  let airstrikes = [];

  // Spawn timers
  let nextGateIn = 2.6;
  let nextBarrelIn = 6.5;
  let nextEnemyIn = 0.7;
  let bossSpawnedForWave = 0;
  let nextEntityId = 1;

  const keys = { left: false, right: false };

  function setQuip(msg) {
    quipEl.textContent = msg;
  }

  function updateHUD() {
    waveEl.textContent = `Wave ${wave}`;
    scoreEl.textContent = fmtNum(score);
    if (score > bestScore) {
      bestScore = score;
      bestEl.textContent = fmtNum(bestScore);
      try { localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    }
    hpEl.textContent = hp > 0 ? '❤️'.repeat(hp) : '💔';
    statSquadEl.textContent = `${fmtNum(squad)} 人`;
    statDmgEl.textContent = fmtNum(damage);
    statRateEl.textContent = `${fireRate.toFixed(1)} /s`;
    statSpreadEl.textContent = `${spread} 道`;
    statPierceEl.textContent = pierce > 0 ? `+${pierce}` : '0';
    statFreezeEl.textContent = freezeLevel > 0 ? `Lv.${freezeLevel} 减速` : '未解锁';
    statDpsEl.textContent = `${fmtNum(currentTotalDps())} /s`;
    const wt = weaponTierInfo();
    weaponTierTag.textContent = wt.label;
    weaponTierTag.style.color = wt.color;

    if (overdriveLeft > 0) {
      overdriveBadge.classList.remove('hidden');
      overdriveBadge.textContent = `🔥 加特林过载剩余 ${overdriveLeft.toFixed(1)}s！`;
    } else {
      overdriveBadge.classList.add('hidden');
    }
  }

  function resetGame(autoStart = true) {
    started = autoStart;
    paused = false;
    gameOver = false;
    btnPause.textContent = '⏸ 暂停';
    startOverlay.classList.toggle('hidden', autoStart);
    gameOverOverlay.classList.add('hidden');

    elapsed = 0;
    roadScroll = 0;
    wave = 1;
    waveTimer = 0;
    score = 0;
    kills = 0;
    maxSquad = 1;
    hp = 3;

    playerX = MID_X;
    targetX = MID_X;
    squad = 1;
    damage = 2;
    fireRate = 5.5;
    spread = 1;
    pierce = 0;
    freezeLevel = 0;
    overdriveLeft = 0;
    fireAccum = 0;
    hitFlash = 0;
    screenShake = 0;

    bullets = [];
    missiles = [];
    enemies = [];
    gatePairs = [];
    barrels = [];
    particles = [];
    popups = [];
    airstrikes = [];

    nextGateIn = 2.2;
    nextBarrelIn = 6.8;
    nextEnemyIn = 0.65;
    bossSpawnedForWave = 0;

    updateHUD();
    setQuip('🔫 开火啦！先集火把左边或右边的门打成巨额蓝色增益再冲进去！');
  }

  function spawnParticles(x, y, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        r: 2.5 + Math.random() * 3.8,
        color,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65
      });
    }
  }

  function spawnPopup(x, y, text, color = '#fef08a', big = false) {
    popups.push({
      x: Math.max(54, Math.min(W - 54, x)),
      y,
      text,
      color,
      big,
      life: big ? 1.25 : 0.85,
      maxLife: big ? 1.25 : 0.85
    });
  }

  // =========================================================================
  // Gate Generator (Iconic Douyin Left vs Right Choice Gates!)
  // =========================================================================
  function makeGateOption(side, isTrapFriendly) {
    const x = side === 'left' ? ROAD_L + 6 : MID_X + 4;
    const w = (MID_X - ROAD_L) - 10;
    const roll = Math.random();

    // Scale gate flip toughness against single-lane DPS so upgrading to x4/x5 takes real commitment!
    const estDps = Math.max(10, currentTotalDps() * 0.72);
    const stepCost = Math.max(4, estDps * 0.13);
    const squadStep = Math.max(1, Math.floor(1 + squad * 0.032));
    const dmgStep = Math.max(1, Math.floor(1 + damage * 0.038));

    if (isTrapFriendly && roll < 0.44) {
      // Classic RED negative squad gate that FLIPS BLUE when focused down!
      const startVal = -Math.max(5, Math.floor(squadStep * (7 + Math.random() * 6)));
      return {
        side, x, w, kind: 'squad_add', val: startVal,
        stepInc: squadStep,
        stepCost, accum: 0, flash: 0, pop: 0
      };
    }

    if (roll < 0.23 && squad < MAX_SQUAD) {
      // Squad MULTIPLIER gate (÷2 -> ×2 -> ×3 -> ×4 -> ×5 with steep upgrade cost!)
      const startDiv = wave >= 2 && (isTrapFriendly || Math.random() < 0.56);
      return {
        side, x, w, kind: 'squad_mul', val: startDiv ? -2 : 2,
        flipCost: Math.max(16, estDps * (startDiv ? 0.88 : 1.35)),
        accum: 0, flash: 0, pop: 0
      };
    }
    if (roll < 0.40 && damage >= 12 && damage < MAX_DAMAGE) {
      // Damage MULTIPLIER gate (Wave 4+ can spawn as dangerous ÷2 red gate!)
      const startDiv = wave >= 4 && (isTrapFriendly || Math.random() < 0.46);
      return {
        side, x, w, kind: 'dmg_mul', val: startDiv ? -2 : 2,
        flipCost: Math.max(20, estDps * (startDiv ? 0.95 : 1.5)),
        accum: 0, flash: 0, pop: 0
      };
    }
    if (roll < 0.58 && squad < MAX_SQUAD) {
      // Positive squad +N gate
      const startVal = Math.max(2, Math.floor(squadStep * (2 + Math.random() * 3.5)));
      return {
        side, x, w, kind: 'squad_add', val: startVal,
        stepInc: squadStep,
        stepCost, accum: 0, flash: 0, pop: 0
      };
    }
    if (roll < 0.72 && fireRate < MAX_RATE) {
      // Fire rate boost (+10% .. +55%)
      return {
        side, x, w, kind: 'rate', val: 10 + Math.floor(Math.random() * 9),
        stepCost: stepCost * 1.35, accum: 0, flash: 0, pop: 0
      };
    }
    if (roll < 0.85 && damage < MAX_DAMAGE) {
      // Bullet Damage +N
      const startDmg = Math.max(1, Math.floor(1 + wave * 0.85 + dmgStep * 2.4));
      return {
        side, x, w, kind: 'dmg', val: startDmg,
        stepInc: dmgStep,
        stepCost: stepCost * 1.45, accum: 0, flash: 0, pop: 0
      };
    }
    if (spread < MAX_SPREAD && roll < 0.91) {
      return {
        side, x, w, kind: 'spread', val: 1,
        stepCost: stepCost * 5, accum: 0, flash: 0, pop: 0
      };
    }
    if (pierce < MAX_PIERCE && Math.random() < 0.5) {
      return {
        side, x, w, kind: 'pierce', val: 1,
        stepCost: stepCost * 5, accum: 0, flash: 0, pop: 0
      };
    }
    if (freezeLevel < MAX_FREEZE) {
      return {
        side, x, w, kind: 'freeze', val: 1,
        stepCost: stepCost * 5, accum: 0, flash: 0, pop: 0
      };
    }
    // High-wave multiplier fallback (often starts red to force greedy focus fire!)
    const startDiv = Math.random() < 0.55;
    return {
      side, x, w, kind: Math.random() < 0.5 ? 'squad_mul' : 'dmg_mul', val: startDiv ? -2 : 2,
      flipCost: Math.max(24, estDps * (startDiv ? 0.95 : 1.55)),
      accum: 0, flash: 0, pop: 0
    };
  }

  function spawnGatePair() {
    // Wave 7+ occasionally throws a double-red crisis gate pair!
    const doubleTrap = wave >= 7 && Math.random() < 0.28;
    const trapLeft = doubleTrap ? true : (Math.random() < 0.5);
    const trapRight = doubleTrap ? true : !trapLeft;
    let left = makeGateOption('left', trapLeft);
    let right = makeGateOption('right', trapRight);
    // Avoid identical boring pairs
    if (left.kind === right.kind && left.kind !== 'squad_add') {
      right = makeGateOption('right', true);
    }
    gatePairs.push({
      id: nextEntityId++,
      y: -64,
      h: 54,
      speed: 108 + Math.min(46, wave * 2.4),
      left,
      right,
      claimed: false
    });
  }

  function gateIsPositive(g) {
    if (g.kind === 'squad_add' || g.kind === 'squad_mul' || g.kind === 'dmg_mul') return g.val > 0;
    return true;
  }

  function gateLabel(g) {
    switch (g.kind) {
      case 'squad_add': return { main: (g.val >= 0 ? `+${fmtNum(g.val)}` : fmtNum(g.val)), sub: g.val > 0 ? '炮兵数量' : '红门→集火洗白' };
      case 'squad_mul': return { main: g.val > 0 ? `×${g.val}` : `÷2`, sub: g.val > 0 ? '🚀 炮兵倍增!' : '炮兵减半→洗白' };
      case 'dmg_mul':   return { main: g.val > 0 ? `×${g.val}` : `÷2`, sub: g.val > 0 ? '💥 威力倍增!' : '威力减半→洗白' };
      case 'rate':      return { main: `+${g.val}%`, sub: '⚡ 射速提升' };
      case 'dmg':       return { main: `+${fmtNum(g.val)}`, sub: '💥 鱼干威力' };
      case 'spread':    return { main: `散弹 +1`, sub: '🔱 多道扇射' };
      case 'pierce':    return { main: `穿透 +1`, sub: '⚡ 串糖葫芦' };
      case 'freeze':    return { main: `冰冻星晶`, sub: '❄️ 减速哈基米' };
      default:          return { main: '+1', sub: '强化' };
    }
  }

  function hitGate(g, dmgAmount, hitX, hitY) {
    g.flash = 1;
    g.pop = 1;
    g.accum += dmgAmount;

    if (g.kind === 'squad_add') {
      const inc = g.stepInc || 1;
      let loops = 0;
      while (g.accum >= g.stepCost && loops < 16) {
        g.accum -= g.stepCost;
        loops++;
        const wasNeg = g.val <= 0;
        g.val += inc;
        sfxGateTick(g.val > 0);
        if (wasNeg && g.val > 0) {
          spawnParticles(hitX, hitY, '#38bdf8', 16, 190);
          spawnPopup(g.x + g.w * 0.5, hitY - 12, '✨ 红门洗白成功!', '#5eead4', true);
        }
      }
    } else if (g.kind === 'squad_mul' || g.kind === 'dmg_mul') {
      const nextStep = g.kind === 'squad_mul'
        ? { '-2': 2, 2: 3, 3: 4, 4: 5 }
        : { '-2': 2, 2: 3, 3: 4 };
      const nextV = nextStep[g.val];
      if (nextV && g.accum >= g.flipCost) {
        const wasNeg = g.val < 0;
        g.val = nextV;
        g.accum = 0;
        g.flipCost *= 2.15;
        sfxGateClaim(true);
        spawnParticles(g.x + g.w * 0.5, hitY, '#fde047', 22, 230);
        spawnPopup(
          g.x + g.w * 0.5,
          hitY - 14,
          wasNeg ? '✨ 逆天洗白 → ×2!' : `🔥 进化至 ×${nextV}!!`,
          '#fde047',
          true
        );
      }
    } else if (g.kind === 'rate' && g.val < 55) {
      while (g.accum >= g.stepCost && g.val < 55) {
        g.accum -= g.stepCost;
        g.val += 2;
        sfxGateTick(true);
      }
    } else if (g.kind === 'dmg') {
      const inc = g.stepInc || 1;
      let loops = 0;
      while (g.accum >= g.stepCost && loops < 16) {
        g.accum -= g.stepCost;
        loops++;
        g.val += inc;
        sfxGateTick(true);
      }
    }
  }

  function applyGate(g, y) {
    const cx = g.x + g.w * 0.5;
    const good = gateIsPositive(g);
    sfxGateClaim(good);
    spawnParticles(cx, y, good ? '#38bdf8' : '#fb7185', 20, 210);

    switch (g.kind) {
      case 'squad_add':
        squad = Math.max(1, Math.min(MAX_SQUAD, Math.floor(squad + g.val)));
        if (squad > maxSquad) maxSquad = squad;
        spawnPopup(cx, y - 16, g.val >= 0 ? `🔫 炮兵 +${fmtNum(g.val)}!` : `💥 炮兵 ${fmtNum(g.val)}!`, good ? '#5eead4' : '#fb7185', true);
        setQuip(good
          ? `🔥 拿到 +${fmtNum(g.val)} 炮兵！当前 ${fmtNum(squad)} 位星光炮手同屏齐射喵！`
          : `🙀 踩到红门扣了 ${fmtNum(Math.abs(g.val))} 个炮兵！下次记得先开枪洗白它！`);
        break;
      case 'squad_mul':
        if (g.val > 0) {
          squad = Math.min(MAX_SQUAD, Math.floor(squad * g.val));
          if (squad > maxSquad) maxSquad = squad;
          screenShake = 8;
          spawnPopup(cx, y - 18, `🚀 炮兵 ×${g.val} → ${fmtNum(squad)}人!`, '#fef08a', true);
          setQuip(`🚀 炮兵直接 ×${g.val} 暴涨到 ${fmtNum(squad)} 人！宇宙级人海弹幕启动！`);
        } else {
          squad = Math.max(1, Math.floor(squad / 2));
          screenShake = 7;
          spawnPopup(cx, y - 18, `😱 炮兵减半 → ${fmtNum(squad)}人!`, '#fb7185', true);
          setQuip('😱 哎呀撞进了 ÷2 红门，火力惨遭腰斩！');
        }
        break;
      case 'dmg_mul': {
        if (g.val > 0) {
          const prevTier = weaponTierInfo().tier;
          damage = Math.min(MAX_DAMAGE, damage * g.val);
          const nextTierInfo = weaponTierInfo();
          screenShake = 9;
          spawnPopup(cx, y - 18, `💥 威力 ×${g.val} → ${fmtNum(damage)}!`, '#fde047', true);
          if (nextTierInfo.tier > prevTier) {
            spawnPopup(MID_X, H * 0.45, `✨ 武器进化：${nextTierInfo.label}!`, nextTierInfo.color, true);
            setQuip(`✨ 武器飞升为「${nextTierInfo.label}」！单发威力飙到 ${fmtNum(damage)}！`);
          } else {
            setQuip(`💥 单发鱼干威力直接 ×${g.val} 飙升至 ${fmtNum(damage)}！`);
          }
        } else {
          damage = Math.max(1, damage * 0.5);
          screenShake = 8;
          spawnPopup(cx, y - 18, `😱 威力腰斩 → ${fmtNum(damage)}!`, '#fb7185', true);
          setQuip('😱 撞进了 ÷2 威力红门，小鱼干被啃掉一半！快抢下一个蓝门翻盘！');
        }
        break;
      }
      case 'rate':
        fireRate = Math.min(MAX_RATE, fireRate * (1 + g.val / 100));
        spawnPopup(cx, y - 16, `⚡ 射速 +${g.val}%!`, '#7dd3fc', true);
        setQuip(`⚡ 射速狂飙至 ${fireRate.toFixed(1)} 发/秒，小鱼干机枪开始冒烟啦！`);
        break;
      case 'dmg': {
        const prevTier = weaponTierInfo().tier;
        damage = Math.min(MAX_DAMAGE, damage + g.val);
        const nextTierInfo = weaponTierInfo();
        spawnPopup(cx, y - 16, `💥 威力 +${fmtNum(g.val)}!`, '#fde047', true);
        if (nextTierInfo.tier > prevTier) {
          screenShake = 10;
          spawnPopup(MID_X, H * 0.45, `✨ 武器进化：${nextTierInfo.label}!`, nextTierInfo.color, true);
          setQuip(`✨ 武器突破进化为「${nextTierInfo.label}」！当前单发威力 ${fmtNum(damage)}！`);
        } else {
          setQuip(`💥 单发鱼干威力提升至 ${fmtNum(damage)}，暴走基米扛不住啦！`);
        }
        break;
      }
      case 'spread':
        spread = Math.min(MAX_SPREAD, spread + 1);
        spawnPopup(cx, y - 16, `🔱 弹道升级 → ${spread} 连散射!`, '#c4b5fd', true);
        setQuip(`🔱 解锁 ${spread} 道扇形弹幕，左右两路一起扫射爽歪歪！`);
        break;
      case 'pierce':
        pierce = Math.min(MAX_PIERCE, pierce + 1);
        spawnPopup(cx, y - 16, `⚡ 穿透鱼干 +1 (当前+${pierce})!`, '#5eead4', true);
        setQuip(`⚡ 穿透叠到 +${pierce}，一发直接串烧整排哈基米！`);
        break;
      case 'freeze':
        freezeLevel = Math.min(MAX_FREEZE, freezeLevel + 1);
        spawnPopup(cx, y - 16, `❄️ 冰冻星晶 Lv.${freezeLevel}!`, '#67e8f9', true);
        setQuip(`❄️ 冰冻星晶升到 Lv.${freezeLevel}，冲锋哈基米全员脚底打滑减速！`);
        break;
    }
    updateHUD();
  }

  // =========================================================================
  // Rolling Prize Barrels (Dragon Airstrike / Missiles / Overdrive / Boba Shield)
  // =========================================================================
  function spawnBarrel() {
    const laneLeft = Math.random() < 0.5;
    const x = laneLeft
      ? ROAD_L + 44 + Math.random() * (MID_X - ROAD_L - 88)
      : MID_X + 44 + Math.random() * (ROAD_R - MID_X - 88);
    const estDps = Math.max(12, currentTotalDps() * 0.72);
    const bHp = Math.max(18, Math.round(estDps * 1.45));

    const r = Math.random();
    let reward = 'dragon';
    let label = '🐉 真龙空袭';
    let color = '#5eead4';
    if (r < 0.28) {
      reward = 'dragon'; label = '🐉 真龙空袭'; color = '#5eead4';
    } else if (r < 0.56) {
      reward = 'missiles'; label = '🚀 追踪鱼干弹'; color = '#c4b5fd';
    } else if (r < 0.80) {
      reward = 'overdrive'; label = '🔫 超级加特林'; color = '#fde047';
    } else {
      reward = 'shield'; label = '🧋 奶茶护盾'; color = '#f472b6';
    }

    barrels.push({
      id: nextEntityId++,
      x,
      y: -36,
      r: 27,
      hp: bHp,
      maxHp: bHp,
      speed: 96,
      spin: 0,
      reward,
      label,
      color,
      hitFlash: 0
    });
  }

  function triggerBarrelReward(b) {
    spawnParticles(b.x, b.y, b.color, 26, 230);
    screenShake = 10;
    if (b.reward === 'dragon') {
      sfxDragon();
      airstrikes.push({ progress: 0, dealt: false });
      spawnPopup(b.x, b.y - 16, '🐉 召唤星辉大白龙全屏空袭!!', '#5eead4', true);
      setQuip('🐉 轰隆！！Astra 化作真身白龙掠过桥面，全屏星光吐息清场✧');
    } else if (b.reward === 'missiles') {
      sfxDragon();
      const mDmg = Math.max(45, currentTotalDps() * 0.42);
      for (let k = 0; k < 8; k++) {
        const ang = -Math.PI * 0.5 + ((k / 7) - 0.5) * 1.45;
        missiles.push({
          x: playerX + (k - 3.5) * 9,
          y: PLAYER_Y - 14,
          vx: Math.cos(ang) * 280,
          vy: Math.sin(ang) * 280,
          dmg: mDmg,
          life: 3.4
        });
      }
      spawnPopup(b.x, b.y - 16, '🚀 8 发追踪鱼干导弹齐射!!', '#c4b5fd', true);
      setQuip('🚀 8 枚星光追踪鱼干导弹发射，精准锁定血最厚的哈基米爆破喵！');
    } else if (b.reward === 'overdrive') {
      sfxGateClaim(true);
      overdriveLeft = 6.5;
      spawnPopup(b.x, b.y - 16, '🔥 超级加特林 6.5 秒过载!!', '#fde047', true);
      setQuip('🔫 超级加特林解锁！2.15 倍射速 + 穿透弹幕倾泻全屏！');
    } else {
      sfxGateClaim(true);
      if (hp < MAX_HP) hp += 1;
      for (const e of enemies) {
        e.y = Math.max(24, e.y - (e.isBoss ? 45 : 110));
      }
      spawnPopup(b.x, b.y - 16, '🧋 千问奶茶补给 +1❤️ & 全屏击退!', '#f472b6', true);
      setQuip('🧋 千问大小姐送来烤珍珠奶茶补给！防线 +1 鱼干并击退全体基米！');
    }
    updateHUD();
  }

  // =========================================================================
  // Enemy Spawner (Exponential Cosmic Wave Curve + Enraged Raiders + Giant Boss!)
  // =========================================================================
  function spawnEnemyPack() {
    const estDps = Math.max(12, currentTotalDps());
    const curveBase = waveBaseHp(wave);

    // Check Boss Wave (every 4 waves: Wave 4, 8, 12...)
    if (wave % 4 === 0 && bossSpawnedForWave !== wave) {
      bossSpawnedForWave = wave;
      const bossTier = Math.floor(wave / 4);
      // Boss scales with BOTH true wave exponential curve AND linear DPS floor so it's always a real showdown!
      const bossHp = Math.max(
        Math.round(curveBase * (18 + bossTier * 4)),
        Math.round(estDps * (6.5 + Math.min(5.5, bossTier * 0.85)))
      );
      enemies.push({
        id: nextEntityId++,
        kind: 'boss',
        isBoss: true,
        enraged: false,
        x: MID_X,
        y: -76,
        r: 58,
        hp: bossHp,
        maxHp: bossHp,
        speed: 32 + Math.min(26, bossTier * 4.5),
        wobblePhase: 0,
        minionTimer: 2.1,
        chill: 0,
        hitFlash: 0,
        scoreVal: Math.max(800 * bossTier, Math.round(Math.pow(bossHp, 0.58) * 10))
      });
      screenShake = 11;
      sfxDragon();
      setQuip(`👑 警报！Wave ${wave} 巨型抢鱼干大基米 BOSS (${fmtNum(bossHp)} 血) 压境！全力集火喵！！`);
      return;
    }

    // Linear (1.0 exponent!) late-game safety floor prevents lucky multipliers from trivializing late waves
    const linearFloor = wave >= 6
      ? estDps * (0.045 + Math.min(0.34, (wave - 5) * 0.015))
      : 0;
    const baseHp = Math.max(Math.round(curveBase), Math.round(linearFloor));
    const waveScoreScale = Math.max(1, Math.round(Math.pow(baseHp, 0.58) * 1.4));
    const count = Math.min(11, 2 + Math.floor(wave * 0.52) + (Math.random() < 0.4 ? 1 : 0));
    const formationRoll = Math.random();

    for (let i = 0; i < count; i++) {
      let kind = 'hungry';
      const r = Math.random();
      if (wave >= 3 && r < 0.25) kind = 'hiss';
      else if (wave >= 2 && r < 0.55) kind = 'skate';

      // Wave 9+: Elite Enraged Raiders rush fast with glowing crimson aura!
      const enraged = wave >= 9 && Math.random() < Math.min(0.32, 0.12 + (wave - 9) * 0.015);

      const x = formationRoll < 0.48
        ? ROAD_L + 36 + ((ROAD_R - ROAD_L - 72) * (i + 0.5)) / count + (Math.random() - 0.5) * 22
        : (Math.random() < 0.5 ? ROAD_L + 40 + Math.random() * 145 : MID_X + 26 + Math.random() * 145);
      const y = -32 - i * (22 + Math.random() * 16);

      const multHp = (kind === 'hiss' ? 2.8 : kind === 'skate' ? 0.92 : 1.0) * (enraged ? 1.7 : 1.0);
      const spdBase = kind === 'skate' ? 102 + wave * 4.8 : kind === 'hiss' ? 54 + wave * 2.8 : 70 + wave * 3.4;
      const spd = Math.min(enraged ? 245 : 220, spdBase * (enraged ? 1.28 : 1.0));
      const rad = kind === 'hiss' ? 30 : kind === 'skate' ? 23 : 22;
      const eHp = Math.max(4, Math.round(baseHp * multHp));

      enemies.push({
        id: nextEntityId++,
        kind,
        isBoss: false,
        enraged,
        x: Math.max(ROAD_L + rad, Math.min(ROAD_R - rad, x)),
        y,
        r: rad,
        hp: eHp,
        maxHp: eHp,
        speed: spd,
        wobblePhase: Math.random() * 6.28,
        chill: 0,
        hitFlash: 0,
        scoreVal: Math.max(kind === 'hiss' ? 45 : kind === 'skate' ? 25 : 15, Math.round(waveScoreScale * (kind === 'hiss' ? 3 : kind === 'skate' ? 2 : 1) * (enraged ? 2 : 1)))
      });
    }
  }

  // =========================================================================
  // Auto-Fire Weapon Barrage (60fps DPS-preserving compression up to 999 squad!)
  // =========================================================================
  function fireVolley(rateScale) {
    const isOver = overdriveLeft > 0;
    const volleyLanes = Math.min(5, 1 + Math.floor(Math.log2(squad + 1)));
    const visSpread = Math.min(7, spread);
    const totalVisualBullets = volleyLanes * visSpread;
    const spreadScale = spread / visSpread;
    const perBulletDmg = (damage * squad / volleyLanes) * spreadScale * rateScale * (isOver ? 1.25 : 1.0);
    const laneSpacing = Math.min(16, 70 / Math.max(1, volleyLanes));
    const effPierce = pierce + (isOver ? 2 : 0);
    const wTier = weaponTierInfo().tier;

    for (let l = 0; l < volleyLanes; l++) {
      const offset = (l - (volleyLanes - 1) * 0.5) * laneSpacing;
      const ox = Math.max(ROAD_L + 10, Math.min(ROAD_R - 10, playerX + offset));
      for (let s = 0; s < visSpread; s++) {
        const ang = visSpread === 1 ? 0 : ((s / (visSpread - 1)) - 0.5) * Math.min(0.46, 0.26 + visSpread * 0.03);
        const speed = isOver ? 780 : (620 + wTier * 35);
        bullets.push({
          x: ox,
          y: PLAYER_Y - 18,
          vx: Math.sin(ang) * speed,
          vy: -Math.cos(ang) * speed,
          dmg: perBulletDmg,
          pierceLeft: effPierce,
          hitIds: new Set(),
          over: isOver,
          tier: wTier,
          freeze: freezeLevel > 0,
          r: isOver ? 6.5 : (totalVisualBullets > 18 ? 4.8 : 5.5)
        });
      }
    }
    sfxShoot();
  }

  // =========================================================================
  // Core 60fps Update
  // =========================================================================
  function update(dt) {
    elapsed += dt;
    roadScroll = (roadScroll + (145 + Math.min(60, wave * 6)) * dt) % 48;

    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 3);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 34);
    if (overdriveLeft > 0) {
      overdriveLeft = Math.max(0, overdriveLeft - dt);
      updateHUD();
    }

    // Keyboard slide
    const slideSpeed = 380;
    if (keys.left) targetX -= slideSpeed * dt;
    if (keys.right) targetX += slideSpeed * dt;
    targetX = Math.max(ROAD_L + 26, Math.min(ROAD_R - 26, targetX));
    playerX += (targetX - playerX) * Math.min(1, dt * 18);

    // Wave progression (every 15 seconds, waits if Boss is alive)
    const hasBoss = enemies.some(e => e.isBoss);
    if (!hasBoss) {
      waveTimer += dt;
      if (waveTimer >= 15.0) {
        waveTimer = 0;
        wave += 1;
        updateHUD();
        spawnPopup(MID_X, H * 0.36, `🌊 Wave ${wave} 来袭!`, '#5eead4', true);
      }
    }

    // Auto-fire (cap visual emit rate at 18/s and fold excess into bullet power for 60fps!)
    const effRate = fireRate * (overdriveLeft > 0 ? 2.15 : 1.0);
    const emitRate = Math.min(18, effRate);
    const rateScale = effRate / emitRate;
    fireAccum += dt * emitRate;
    while (fireAccum >= 1) {
      fireAccum -= 1;
      fireVolley(rateScale);
    }

    // Spawners
    nextGateIn -= dt;
    if (nextGateIn <= 0) {
      spawnGatePair();
      nextGateIn = Math.max(3.6, 4.9 - wave * 0.08);
    }

    nextBarrelIn -= dt;
    if (nextBarrelIn <= 0) {
      spawnBarrel();
      nextBarrelIn = 7.8 + Math.random() * 3.8;
    }

    nextEnemyIn -= dt;
    if (nextEnemyIn <= 0) {
      spawnEnemyPack();
      nextEnemyIn = hasBoss ? 2.6 : Math.max(0.92, 2.75 - wave * 0.11);
    }

    // Update Dragon Airstrikes
    for (const st of airstrikes) {
      st.progress += dt * 1.15;
      if (!st.dealt && st.progress >= 0.42) {
        st.dealt = true;
        screenShake = 14;
        const strikeDmg = Math.max(waveBaseHp(wave) * 10, currentTotalDps() * 2.5);
        for (const e of enemies) {
          const applied = e.isBoss ? Math.min(strikeDmg, e.maxHp * 0.38) : strikeDmg;
          e.hp -= applied;
          e.hitFlash = 1;
          spawnParticles(e.x, e.y, '#5eead4', 8, 160);
        }
        spawnPopup(MID_X, H * 0.42, `🐉 星辉吐息 -${fmtNum(strikeDmg)}!`, '#5eead4', true);
      }
    }
    airstrikes = airstrikes.filter(s => s.progress < 1.15);

    // Update Homing Fish Missiles
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.life -= dt;
      if (m.life <= 0) { missiles.splice(i, 1); continue; }
      let bestTarget = null;
      let bestScore = -1;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const sVal = (e.isBoss ? 1e9 : e.hp) + e.y * 2;
        if (sVal > bestScore) { bestScore = sVal; bestTarget = e; }
      }
      if (bestTarget) {
        const dx = bestTarget.x - m.x;
        const dy = bestTarget.y - m.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredVx = (dx / dist) * 520;
        const desiredVy = (dy / dist) * 520;
        m.vx += (desiredVx - m.vx) * Math.min(1, dt * 8.5);
        m.vy += (desiredVy - m.vy) * Math.min(1, dt * 8.5);
      } else {
        m.vy -= 420 * dt;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.random() < 0.55) {
        particles.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 30, vy: 20, r: 2.5, color: '#c4b5fd', life: 0.22, maxLife: 0.22 });
      }

      let hit = false;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const rr = e.r + 12;
        if ((m.x - e.x) * (m.x - e.x) + (m.y - e.y) * (m.y - e.y) <= rr * rr) {
          // Splash blast!
          for (const other of enemies) {
            if (other.hp <= 0) continue;
            const d2 = (other.x - m.x) * (other.x - m.x) + (other.y - m.y) * (other.y - m.y);
            if (d2 <= 68 * 68) {
              other.hp -= other.id === e.id ? m.dmg : m.dmg * 0.45;
              other.hitFlash = 1;
            }
          }
          spawnParticles(m.x, m.y, '#c4b5fd', 14, 175);
          sfxPop(false);
          hit = true;
          break;
        }
      }
      if (hit || m.y < -40 || m.y > H + 40) missiles.splice(i, 1);
    }

    // Update Gates
    for (const pair of gatePairs) {
      pair.y += pair.speed * dt;
      pair.left.flash = Math.max(0, pair.left.flash - dt * 6);
      pair.right.flash = Math.max(0, pair.right.flash - dt * 6);
      pair.left.pop = Math.max(0, pair.left.pop - dt * 7);
      pair.right.pop = Math.max(0, pair.right.pop - dt * 7);

      if (!pair.claimed && pair.y + pair.h >= PLAYER_Y - 12 && pair.y <= PLAYER_Y + 18) {
        pair.claimed = true;
        const chosen = playerX < MID_X ? pair.left : pair.right;
        applyGate(chosen, pair.y + pair.h * 0.5);
      }
    }
    gatePairs = gatePairs.filter(p => !p.claimed && p.y < H + 40);

    // Update Barrels
    for (const b of barrels) {
      b.y += b.speed * dt;
      b.spin += dt * 4.5;
      b.hitFlash = Math.max(0, b.hitFlash - dt * 7);
    }
    barrels = barrels.filter(b => {
      if (b.hp <= 0) {
        triggerBarrelReward(b);
        return false;
      }
      return b.y < H + 40;
    });

    // Update Bullets & Collisions
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bul = bullets[i];
      bul.x += bul.vx * dt;
      bul.y += bul.vy * dt;
      if (bul.y < -20 || bul.x < ROAD_L - 10 || bul.x > ROAD_R + 10) {
        bullets.splice(i, 1);
        continue;
      }

      let consumed = false;

      // 1. Check Barrels
      for (const bar of barrels) {
        if (bar.hp <= 0) continue;
        const dx = bul.x - bar.x;
        const dy = bul.y - bar.y;
        const rr = bar.r + bul.r;
        if (dx * dx + dy * dy <= rr * rr) {
          bar.hp -= bul.dmg;
          bar.hitFlash = 1;
          spawnParticles(bul.x, bul.y, bar.color, 3, 95);
          consumed = true;
          break;
        }
      }
      if (consumed) { bullets.splice(i, 1); continue; }

      // 2. Check Enemies
      for (const e of enemies) {
        if (e.hp <= 0 || bul.hitIds.has(e.id)) continue;
        const dx = bul.x - e.x;
        const dy = bul.y - e.y;
        const rr = e.r + bul.r;
        if (dx * dx + dy * dy <= rr * rr) {
          e.hp -= bul.dmg;
          e.hitFlash = 1;
          if (bul.freeze) e.chill = Math.max(e.chill, 1.8);
          bul.hitIds.add(e.id);
          spawnParticles(bul.x, bul.y, bul.freeze ? '#67e8f9' : '#fbbf24', 3, 90);
          if (bul.pierceLeft > 0) {
            bul.pierceLeft -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) { bullets.splice(i, 1); continue; }

      // 3. Check Shootable Gates!
      for (const pair of gatePairs) {
        if (pair.claimed) continue;
        if (bul.y <= pair.y + pair.h && bul.y >= pair.y) {
          const g = bul.x < MID_X ? pair.left : pair.right;
          if (bul.x >= g.x && bul.x <= g.x + g.w) {
            hitGate(g, bul.dmg, bul.x, bul.y);
            spawnParticles(bul.x, bul.y, gateIsPositive(g) ? '#38bdf8' : '#fb7185', 2, 75);
            consumed = true;
            break;
          }
        }
      }
      if (consumed) bullets.splice(i, 1);
    }

    // Update Enemies & Handle Defeats / Breaches
    for (const e of enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt * 8);
      if (e.chill > 0) e.chill = Math.max(0, e.chill - dt);
      const minSlow = e.isBoss ? 0.76 : ((e.enraged || e.kind === 'hiss') ? 0.62 : 0.48);
      const slow = e.chill > 0 ? Math.max(minSlow, 1 - freezeLevel * 0.10) : 1;
      e.y += e.speed * slow * dt;
      e.wobblePhase += dt * (e.kind === 'skate' ? 6.5 : 4.2);

      if (e.kind === 'skate') {
        e.x += Math.sin(e.wobblePhase) * 90 * slow * dt;
        e.x = Math.max(ROAD_L + e.r, Math.min(ROAD_R - e.r, e.x));
      } else if (e.isBoss) {
        e.x = MID_X + Math.sin(e.wobblePhase * 0.55) * 95;
        e.minionTimer -= dt;
        if (e.minionTimer <= 0 && e.y > 40) {
          e.minionTimer = 2.3;
          const mHp = Math.max(Math.round(waveBaseHp(wave) * 0.9), Math.round(e.maxHp * 0.055));
          const mScore = Math.max(20, Math.round(Math.pow(mHp, 0.58) * 1.2));
          for (const side of [-1, 1]) {
            enemies.push({
              id: nextEntityId++,
              kind: 'hungry',
              isBoss: false,
              enraged: wave >= 12,
              x: Math.max(ROAD_L + 22, Math.min(ROAD_R - 22, e.x + side * 66)),
              y: e.y + 32,
              r: 21,
              hp: mHp,
              maxHp: mHp,
              speed: Math.min(210, 86 + wave * 3.5),
              wobblePhase: Math.random() * 6,
              chill: 0,
              hitFlash: 0,
              scoreVal: mScore
            });
          }
        }
      }
    }

    const alive = [];
    for (const e of enemies) {
      if (e.hp <= 0) {
        kills += 1;
        score += e.scoreVal;
        sfxPop(e.isBoss || e.kind === 'hiss');
        spawnParticles(e.x, e.y, e.isBoss ? '#fef08a' : '#f472b6', e.isBoss ? 36 : 10, e.isBoss ? 250 : 140);
        if (e.isBoss) {
          screenShake = 15;
          if (hp < MAX_HP) hp += 1;
          spawnPopup(e.x, e.y, `👑 BOSS 吃饱退散! +${fmtNum(e.scoreVal)} & +1❤️`, '#fef08a', true);
          setQuip(`🎉 Wave ${wave} 巨型大基米被喂得心满意足撤退啦！防线回复 1 颗心喵✨`);
          wave += 1;
          waveTimer = 0;
        } else {
          spawnPopup(e.x, e.y - 10, '❤️ 吃饱!', '#f9a8d4', false);
        }
        updateHUD();
        continue;
      }

      if (e.y + e.r >= DEFENSE_Y) {
        const dmgHearts = e.isBoss ? 2 : 1;
        hp = Math.max(0, hp - dmgHearts);
        hitFlash = 1;
        screenShake = 12;
        sfxGateClaim(false);
        spawnParticles(e.x, DEFENSE_Y - 12, '#fb7185', 18, 170);
        spawnPopup(e.x, DEFENSE_Y - 34, '🐟 抢走鱼干 -1❤️!', '#fb7185', true);
        updateHUD();
        if (hp <= 0) {
          triggerGameOver();
          return;
        }
        if (e.isBoss) {
          e.y -= 95;
          e.speed = Math.min(95, e.speed * 1.15);
          alive.push(e);
        }
        continue;
      }
      alive.push(e);
    }
    enemies = alive;

    // Update FX
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    }
    particles = particles.filter(p => p.life > 0);

    for (const pop of popups) {
      pop.y -= 48 * dt;
      pop.life -= dt;
    }
    popups = popups.filter(p => p.life > 0);
  }

  function triggerGameOver() {
    gameOver = true;
    overWave.textContent = `Wave ${wave}`;
    overKills.textContent = `${fmtNum(kills)} 只`;
    overSquad.textContent = `${fmtNum(maxSquad)} 人`;
    overScore.textContent = fmtNum(score);
    overBest.textContent = fmtNum(bestScore);
    overSummary.textContent = score >= bestScore && score > 0
      ? '✨ 刷新最高纪录！这才是真正的抖音广告爽感喵！'
      : `成功喂饱退散了 ${fmtNum(kills)} 只暴走哈基米，下把抢个 ×5 门直接轰出科学计数法！`;
    gameOverOverlay.classList.remove('hidden');
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function drawRoad() {
    // Deep bridge asphalt gradient
    const rg = ctx.createLinearGradient(0, 0, 0, H);
    rg.addColorStop(0, '#101432');
    rg.addColorStop(0.6, '#15193b');
    rg.addColorStop(1, '#1d1c44');
    ctx.fillStyle = rg;
    ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);

    // Subtle moving perspective chevron stripes
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.lineWidth = 2;
    for (let y = -48 + roadScroll; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(ROAD_L + 12, y);
      ctx.lineTo(MID_X, y + 14);
      ctx.lineTo(ROAD_R - 12, y);
      ctx.stroke();
    }

    // Center lane divider (Left vs Right gate guide)
    ctx.save();
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = -roadScroll;
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MID_X, 0);
    ctx.lineTo(MID_X, DEFENSE_Y);
    ctx.stroke();
    ctx.restore();

    // Glowing side bridge rails
    ctx.fillStyle = '#090b1a';
    ctx.fillRect(0, 0, ROAD_L, H);
    ctx.fillRect(ROAD_R, 0, W - ROAD_R, H);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ROAD_L, 0); ctx.lineTo(ROAD_L, H);
    ctx.moveTo(ROAD_R, 0); ctx.lineTo(ROAD_R, H);
    ctx.stroke();

    // Defense line glow
    ctx.strokeStyle = hitFlash > 0.1
      ? `rgba(251, 113, 133, ${0.45 + hitFlash * 0.55})`
      : 'rgba(94, 234, 212, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ROAD_L, DEFENSE_Y);
    ctx.lineTo(ROAD_R, DEFENSE_Y);
    ctx.stroke();
  }

  function drawGate(g, y, h) {
    const pos = gateIsPositive(g);
    const lbl = gateLabel(g);
    const scale = 1 + g.pop * 0.06;
    const cx = g.x + g.w * 0.5;
    const cy = y + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Translucent neon glass pane
    const isMul = g.kind === 'squad_mul' || g.kind === 'dmg_mul';
    const grad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    if (pos) {
      grad.addColorStop(0, isMul ? 'rgba(250, 204, 21, 0.55)' : 'rgba(56, 189, 248, 0.50)');
      grad.addColorStop(1, isMul ? 'rgba(45, 212, 191, 0.34)' : 'rgba(37, 99, 235, 0.32)');
    } else {
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.52)');
      grad.addColorStop(1, 'rgba(159, 18, 57, 0.34)');
    }
    roundRect(ctx, -g.w * 0.5, -h * 0.5, g.w, h, 12);
    ctx.fillStyle = grad;
    ctx.fill();

    // Hit flash overlay
    if (g.flash > 0.05) {
      ctx.fillStyle = `rgba(255, 255, 255, ${g.flash * 0.36})`;
      ctx.fill();
    }

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = pos
      ? (isMul ? '#fde047' : '#7dd3fc')
      : '#fda4af';
    ctx.stroke();

    // Flip/upgrade progress bar inside multiplier gates!
    const canUpgradeMul = (g.kind === 'squad_mul' && g.val < 5) || (g.kind === 'dmg_mul' && g.val < 4);
    if (isMul && g.accum > 0 && canUpgradeMul) {
      const pct = Math.min(1, g.accum / g.flipCost);
      ctx.fillStyle = g.val < 0 ? 'rgba(94, 234, 212, 0.80)' : 'rgba(253, 224, 71, 0.80)';
      ctx.fillRect(-g.w * 0.5 + 4, h * 0.5 - 6, (g.w - 8) * pct, 4);
    }

    // Main value text (auto-scales for scientific notation like +1.25e14)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    const fontSize = lbl.main.length >= 8 ? 16 : (lbl.main.length >= 6 ? 19 : 22);
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(8, 10, 24, 0.78)';
    ctx.strokeText(lbl.main, 0, 2);
    ctx.fillText(lbl.main, 0, 2);

    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = pos ? '#e0f2fe' : '#ffe4e6';
    ctx.fillText(lbl.sub, 0, 19);

    ctx.restore();
  }

  function drawBarrels() {
    for (const b of barrels) {
      ctx.save();
      ctx.translate(b.x, b.y);

      // Barrel glow
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Rolling prize barrel body
      ctx.save();
      ctx.rotate(b.spin);
      const bg = ctx.createRadialGradient(-6, -6, 3, 0, 0, b.r);
      bg.addColorStop(0, '#fde68a');
      bg.addColorStop(0.55, '#b45309');
      bg.addColorStop(1, '#451a03');
      ctx.fillStyle = b.hitFlash > 0.2 ? '#ffffff' : bg;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Metal barrel bands
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.r * 0.72, -8); ctx.lineTo(b.r * 0.72, -8);
      ctx.moveTo(-b.r * 0.72, 8); ctx.lineTo(b.r * 0.72, 8);
      ctx.stroke();
      ctx.restore();

      // Reward tag above barrel
      ctx.textAlign = 'center';
      ctx.font = '800 11px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8, 10, 24, 0.9)';
      ctx.strokeText(b.label, 0, -b.r - 8);
      ctx.fillStyle = b.color;
      ctx.fillText(b.label, 0, -b.r - 8);

      // Chunky HP inside barrel
      ctx.font = '900 14px sans-serif';
      const bHpTxt = fmtNum(b.hp);
      ctx.strokeText(bHpTxt, 0, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(bHpTxt, 0, 5);

      ctx.restore();
    }
  }

  function drawEnemies() {
    let activeBoss = null;
    for (const e of enemies) {
      if (e.isBoss) activeBoss = e;
      ctx.save();
      ctx.translate(e.x, e.y);

      const bounce = Math.sin(e.wobblePhase * 1.4) * (e.isBoss ? 0.06 : 0.11);
      ctx.rotate(bounce);

      // Chilled frost ring
      if (e.chill > 0) {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enraged crimson warning aura (Wave 9+ fast elite raiders)
      if (e.enraged && !e.isBoss) {
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 3 + Math.sin(elapsed * 12 + e.wobblePhase) * 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Boss golden warning aura
      if (e.isBoss) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 4 + Math.sin(elapsed * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      const im = e.isBoss ? IMG.boss : (e.kind === 'hiss' ? IMG.hiss : e.kind === 'skate' ? IMG.skate : IMG.hungry);
      const sz = e.r * 2.15;
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.drawImage(im, -sz * 0.5, -sz * 0.5, sz, sz);
      } else {
        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (e.hitFlash > 0.15) {
        ctx.fillStyle = `rgba(255, 255, 255, ${e.hitFlash * 0.48})`;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.92, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(-bounce);

      // Chunky HP badge right above Hakimi (auto-scales for scientific notation like 1.45e17)
      const hpStr = fmtNum(e.hp);
      const mobFont = hpStr.length >= 7 ? 10.5 : 12;
      ctx.font = e.isBoss ? '900 14.5px sans-serif' : `800 ${mobFont}px sans-serif`;
      const tw = Math.max(28, ctx.measureText(hpStr).width + 12);
      const bh = e.isBoss ? 20 : 16;
      const by = -e.r - bh - 2;
      roundRect(ctx, -tw * 0.5, by, tw, bh, 8);
      ctx.fillStyle = e.isBoss ? 'rgba(190, 24, 93, 0.92)' : (e.enraged ? 'rgba(159, 18, 57, 0.92)' : 'rgba(15, 14, 36, 0.88)');
      ctx.fill();
      ctx.strokeStyle = e.isBoss ? '#fde047' : (e.enraged ? '#fb7185' : 'rgba(244, 114, 182, 0.65)');
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(hpStr, 0, by + bh - 4);

      ctx.restore();
    }

    // Top Boss Health Bar if Boss is on screen!
    if (activeBoss) {
      const bw = W - 84;
      const bx = 42;
      const by = 14;
      const pct = Math.max(0, activeBoss.hp / activeBoss.maxHp);
      roundRect(ctx, bx, by, bw, 22, 11);
      ctx.fillStyle = 'rgba(15, 10, 32, 0.88)';
      ctx.fill();
      roundRect(ctx, bx + 2, by + 2, Math.max(8, (bw - 4) * pct), 18, 9);
      const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, '#f43f5e');
      bg.addColorStop(1, '#fbbf24');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      roundRect(ctx, bx, by, bw, 22, 11);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11.5px sans-serif';
      ctx.fillText(`👑 终极抢鱼干大基米 BOSS  ${fmtNum(activeBoss.hp)} / ${fmtNum(activeBoss.maxHp)}`, MID_X, by + 15);
    }
  }

  function drawPlayerSquad() {
    // Draw tight glowing Astra cannon squad! (Up to 15 visible minis in pyramid formation)
    const visualCount = Math.min(15, squad);
    const offsets = [[0, 0]];
    if (visualCount > 1) {
      const rings = [
        { n: 4, rx: 22, ry: 11 },
        { n: 6, rx: 40, ry: 19 },
        { n: 8, rx: 56, ry: 26 }
      ];
      for (const rg of rings) {
        for (let k = 0; k < rg.n && offsets.length < visualCount; k++) {
          const a = (Math.PI * 2 * k) / rg.n + 0.35;
          offsets.push([Math.cos(a) * rg.rx, Math.sin(a) * rg.ry]);
        }
      }
    }

    // Glowing squad base pad
    ctx.save();
    ctx.fillStyle = overdriveLeft > 0 ? 'rgba(253, 224, 71, 0.24)' : 'rgba(94, 234, 212, 0.16)';
    ctx.beginPath();
    ctx.ellipse(playerX, PLAYER_Y + 6, Math.min(68, 22 + visualCount * 3), 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = offsets.length - 1; i >= 0; i--) {
      const [ox, oy] = offsets[i];
      const px = Math.max(ROAD_L + 16, Math.min(ROAD_R - 16, playerX + ox));
      const py = PLAYER_Y + oy;
      const sz = i === 0 ? 44 : 30;
      if (IMG.astra && IMG.astra.complete && IMG.astra.naturalWidth > 0) {
        ctx.drawImage(IMG.astra, px - sz * 0.5, py - sz * 0.5, sz, sz);
      } else {
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(px, py, sz * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp squad counter pill right under leader (formats K / M / B / e12!)
    const tag = `×${fmtNum(squad)}`;
    ctx.font = tag.length >= 7 ? '900 11.5px sans-serif' : '900 13px sans-serif';
    const tw = Math.max(36, ctx.measureText(tag).width + 14);
    roundRect(ctx, playerX - tw * 0.5, PLAYER_Y + 20, tw, 20, 10);
    ctx.fillStyle = overdriveLeft > 0 ? '#f59e0b' : '#0f766e';
    ctx.fill();
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tag, playerX, PLAYER_Y + 34);
  }

  function drawBullets() {
    for (const b of bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const t = b.tier || 1;
      if (b.over || t >= 4) {
        const hue = (elapsed * 320 + b.y * 0.8) % 360;
        ctx.fillStyle = b.over ? '#fde047' : `hsl(${hue}, 95%, 72%)`;
        ctx.fillRect(-3.2, -12, 6.4, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.3, -9, 2.6, 18);
      } else if (t === 3) {
        ctx.fillStyle = b.freeze ? '#67e8f9' : '#5eead4';
        ctx.fillRect(-2.6, -11, 5.2, 22);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.0, -8, 2.0, 15);
      } else if (t === 2) {
        ctx.fillStyle = b.freeze ? '#67e8f9' : '#c4b5fd';
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 0.82, b.r * 1.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -2, b.r * 0.44, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.freeze) {
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -1, b.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Golden mini fish-bolt!
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 0.72, b.r * 1.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(0, -2, b.r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw homing fish missiles!
    for (const m of missiles) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(Math.atan2(m.vy, m.vx) + Math.PI * 0.5);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-7, 15);
      ctx.lineTo(7, 15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawAirstrikes() {
    for (const st of airstrikes) {
      const p = st.progress;
      const dx = -120 + p * (W + 280);
      const dy = H * 0.65 - p * H * 0.52;

      // Sweeping starlight beam
      if (p > 0.15 && p < 0.85) {
        const alpha = Math.sin(((p - 0.15) / 0.7) * Math.PI);
        ctx.save();
        ctx.globalAlpha = alpha * 0.45;
        const grad = ctx.createLinearGradient(0, dy - 70, 0, dy + 70);
        grad.addColorStop(0, 'rgba(94, 234, 212, 0)');
        grad.addColorStop(0.5, 'rgba(94, 234, 212, 0.95)');
        grad.addColorStop(1, 'rgba(167, 139, 250, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ROAD_L, dy - 70, ROAD_R - ROAD_L, 140);
        ctx.restore();
      }

      if (IMG.dragon && IMG.dragon.complete && IMG.dragon.naturalWidth > 0) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(-0.22);
        ctx.drawImage(IMG.dragon, -135, -102, 270, 206);
        ctx.restore();
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    drawRoad();

    // Gates
    for (const pair of gatePairs) {
      drawGate(pair.left, pair.y, pair.h);
      drawGate(pair.right, pair.y, pair.h);
    }

    drawBarrels();
    drawBullets();
    drawEnemies();
    drawPlayerSquad();
    drawAirstrikes();

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
      ctx.font = pop.big ? '900 17px sans-serif' : '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(8, 10, 24, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Pause banner
    if (paused && started && !gameOver) {
      ctx.fillStyle = 'rgba(8, 10, 24, 0.58)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px sans-serif';
      ctx.fillText('⏸ 已暂停（按 P 继续）', MID_X, H * 0.48);
    }

    // Damage vignette
    if (hitFlash > 0.05) {
      ctx.fillStyle = `rgba(244, 63, 94, ${hitFlash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // Loop
  let lastNow = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    if (started && !paused && !gameOver && !bossMode) {
      update(dt);
    }
    if (!bossMode) render();
    requestAnimationFrame(loop);
  }

  // Controls
  function canvasXFromClient(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * W;
  }

  let pointerDown = false;
  canvas.addEventListener('pointerdown', (e) => {
    pointerDown = true;
    targetX = canvasXFromClient(e.clientX);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || pointerDown) {
      targetX = canvasXFromClient(e.clientX);
    }
  });
  window.addEventListener('pointerup', () => { pointerDown = false; });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === '`' || e.key === '~') {
      e.preventDefault();
      toggleBossMode();
      return;
    }
    if (bossMode) return;
    if (e.key === 'p' || e.key === 'P') {
      if (started && !gameOver) {
        paused = !paused;
        btnPause.textContent = paused ? '▶ 继续' : '⏸ 暂停';
      }
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    if (soundOn) ensureAudio();
    btnSound.textContent = soundOn ? '🔊 音效开' : '🔇 静音';
    if (soundOn) tone(587, 0.09, 'sine', 0.05, 880);
  });

  btnPause.addEventListener('click', () => {
    if (!started || gameOver) return;
    paused = !paused;
    btnPause.textContent = paused ? '▶ 继续' : '⏸ 暂停';
  });

  btnStart.addEventListener('click', () => resetGame(true));
  btnRestart.addEventListener('click', () => resetGame(true));
  btnPlayAgain.addEventListener('click', () => resetGame(true));

  // =========================================================================
  // Boss Key Mode (Identical Fake DevOps CI Monitor)
  // =========================================================================
  const FAKE_LOG_LINES = [
    '[INFO] verifying container digest sha256:9f4c82... OK',
    '[INFO] shard 3/4 completed 107 assertions in 9.42s',
    '[INFO] checking bundle size budget: 176.5 KB / 512 KB (PASS)',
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
    const ts = new Date().toTimeString().slice(0, 8);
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
      lastNow = performance.now();
    }
  }

  btnBoss.addEventListener('click', () => toggleBossMode(true));
  btnBossExit.addEventListener('click', () => toggleBossMode(false));
  btnSecretResume.addEventListener('click', () => toggleBossMode(false));

  // Boot onto start card
  resetGame(false);
  requestAnimationFrame(loop);
})();
