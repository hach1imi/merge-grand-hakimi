(() => {
  'use strict';

  // =========================================================================
  // 《黄金基米矿工》— Authentic 4399 Gold Miner Feel + Hakimi Universe!
  // Zero external deps, 60fps Canvas, harmonic swinging cat-paw hook, weight
  // physics, dynamite blasting, TNT chain explosions, Qwen's between-level
  // miner shop, cozy muted-by-default WebAudio, and Esc Boss Key.
  // =========================================================================

  const W = 680;
  const H = 490;
  const SURFACE_Y = 92;
  const PIVOT_X = W * 0.5;
  const PIVOT_Y = 74;
  const BASE_LEN = 36;
  const MAX_ANGLE = 1.24; // ~71 deg each side
  const EXTEND_SPEED = 550;
  const EMPTY_RETRACT_SPEED = 660;

  // Preload shared sprites
  function loadImg(src) {
    const im = new Image();
    im.src = src;
    return im;
  }
  const IMG = {
    miner:  loadImg('../assets/t10_hakimi_cheer.png'),
    empty:  loadImg('../assets/t5_hakimi_empty.png'),
    skate:  loadImg('../assets/t8_hakimi_ag.png'),
    hiss:   loadImg('../assets/t9_hakimi_hiss.png'),
    astra:  loadImg('../assets/t7_astra_cheer.png'),
    dragon: loadImg('../assets/dragon_airstrike.png')
  };

  // DOM refs
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const levelEl = document.getElementById('levelVal');
  const moneyEl = document.getElementById('moneyVal');
  const goalEl = document.getElementById('goalVal');
  const timeEl = document.getElementById('timeVal');
  const bestEl = document.getElementById('bestVal');
  const quipEl = document.getElementById('quipBar');
  const dynCountTop = document.getElementById('dynCountTop');
  const buffListEl = document.getElementById('buffList');

  const btnSound = document.getElementById('btnSound');
  const btnDynamite = document.getElementById('btnDynamite');
  const btnPause = document.getElementById('btnPause');
  const btnRestart = document.getElementById('btnRestart');
  const btnBoss = document.getElementById('btnBoss');

  const startOverlay = document.getElementById('startOverlay');
  const btnStart = document.getElementById('btnStart');
  const shopOverlay = document.getElementById('shopOverlay');
  const shopTitle = document.getElementById('shopTitle');
  const shopMoney = document.getElementById('shopMoney');
  const shopNextGoal = document.getElementById('shopNextGoal');
  const shopGrid = document.getElementById('shopGrid');
  const shopHint = document.getElementById('shopHint');
  const btnNextLevel = document.getElementById('btnNextLevel');

  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const overSummary = document.getElementById('overSummary');
  const overLevel = document.getElementById('overLevel');
  const overMoney = document.getElementById('overMoney');
  const overHaul = document.getElementById('overHaul');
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

  // HiDPI canvas setup
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();
  window.addEventListener('resize', setupHiDPI);

  // =========================================================================
  // Cozy Muted-by-Default WebAudio Bus (1850Hz LPF + Compressor, never harsh)
  // =========================================================================
  let soundOn = false;
  let audioCtx = null;
  let audioBus = null;
  let activeVoices = 0;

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

  function tone(freq, dur, type = 'sine', vol = 0.045, slideTo = null) {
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

  function sfxCast() {
    tone(360, 0.09, 'triangle', 0.04, 210);
  }
  function sfxGrab(heavy) {
    if (heavy) {
      tone(150, 0.14, 'triangle', 0.06, 95);
    } else {
      tone(523, 0.09, 'sine', 0.048, 698);
    }
  }
  function sfxCash(big) {
    if (big) {
      tone(523, 0.10, 'sine', 0.055, 659);
      setTimeout(() => tone(659, 0.11, 'sine', 0.055, 784), 65);
      setTimeout(() => tone(784, 0.18, 'triangle', 0.05, 1046), 130);
    } else {
      tone(440, 0.09, 'sine', 0.045, 587);
      setTimeout(() => tone(587, 0.12, 'sine', 0.042, 784), 55);
    }
  }
  function sfxBoom() {
    tone(140, 0.24, 'sawtooth', 0.065, 42);
    setTimeout(() => tone(95, 0.20, 'triangle', 0.05, 48), 40);
  }
  function sfxBuy() {
    tone(587, 0.08, 'sine', 0.05, 784);
    setTimeout(() => tone(880, 0.14, 'triangle', 0.045, 1046), 60);
  }
  function sfxTick() {
    tone(660, 0.04, 'sine', 0.026, 580);
  }
  function sfxWin() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => tone(f, 0.16, 'triangle', 0.05, f * 1.03), idx * 75);
    });
  }
  function sfxFail() {
    tone(330, 0.18, 'triangle', 0.05, 247);
    setTimeout(() => tone(247, 0.26, 'triangle', 0.05, 165), 140);
  }

  // Persistence
  const BEST_KEY = 'gold_hakimi_best_v1';
  const rawBest = Number(localStorage.getItem(BEST_KEY) || '0');
  let bestMoney = Number.isFinite(rawBest) && rawBest > 0 ? Math.floor(rawBest) : 0;

  function fmtMoney(n) {
    return '$' + Math.floor(n).toLocaleString('en-US');
  }

  bestEl.textContent = fmtMoney(bestMoney);

  // =========================================================================
  // Game State
  // =========================================================================
  let started = false;
  let paused = false;
  let inShop = false;
  let gameOver = false;
  let bossMode = false;

  let elapsed = 0;
  let level = 1;
  let money = 0;
  let goal = 650;
  let timeLeft = 60;
  let lastWholeSec = 60;
  let totalHaul = 0;
  let screenShake = 0;
  let minerCheerTimer = 0;
  let clearBonusTimer = 0;

  // Persistent / next-level inventory & buffs
  let dynamite = 1;
  const buffs = {
    strength: false,   // 🧋 大力烤珍珠奶茶 (retract ×2.35)
    clover: false,     // 🍀 欧皇四叶草 (better mystery bags)
    polish: false,     // ✨ 星晶抛光膏 (gems/skater-gem/dragon +50%)
    rockBook: false,   // 📖 猫砂石头鉴赏书 (rocks ×3)
    extraTime: false   // ⏱️ 摸鱼续命闹钟 (+15s)
  };

  // Hook state machine: 'swing' | 'extend' | 'retract'
  const hook = {
    state: 'swing',
    swingPhase: 0,
    angle: 0,
    len: BASE_LEN,
    grabbed: null,
    dynamiteFlight: null // { t, target }
  };

  // World entities
  let items = [];
  let particles = [];
  let popups = [];
  let blasts = [];
  let pendingExplosions = [];
  let bgSpecks = [];
  let bgStars = [];
  let nextItemId = 1;

  // Pre-generate static decorative stars & mine specks
  for (let i = 0; i < 42; i++) {
    bgStars.push({
      x: Math.random() * W,
      y: 6 + Math.random() * (SURFACE_Y - 22),
      r: 0.7 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2
    });
  }
  for (let i = 0; i < 95; i++) {
    bgSpecks.push({
      x: 10 + Math.random() * (W - 20),
      y: SURFACE_Y + 14 + Math.random() * (H - SURFACE_Y - 24),
      r: 1.2 + Math.random() * 2.8,
      color: Math.random() < 0.28 ? 'rgba(251, 191, 36, 0.14)' : (Math.random() < 0.5 ? 'rgba(167, 139, 250, 0.12)' : 'rgba(255, 255, 255, 0.06)')
    });
  }

  function goalForLevel(lvl) {
    // Classic smooth escalating curve: 650, 1500, 2600, 3950, 5550, 7400...
    let g = 650;
    for (let k = 2; k <= lvl; k++) {
      g += 850 + (k - 2) * 260;
    }
    return g;
  }

  function setQuip(msg) {
    quipEl.textContent = msg;
  }

  function updateHUD() {
    levelEl.textContent = `第 ${level} 关`;
    moneyEl.textContent = fmtMoney(money);
    goalEl.textContent = fmtMoney(goal);
    const secs = Math.max(0, Math.ceil(timeLeft));
    timeEl.textContent = `${secs}s`;
    timeEl.classList.toggle('urgent', secs <= 10 && started && !inShop && !gameOver);

    if (money > bestMoney) {
      bestMoney = Math.floor(money);
      bestEl.textContent = fmtMoney(bestMoney);
      try { localStorage.setItem(BEST_KEY, String(bestMoney)); } catch (_) {}
    }
    dynCountTop.textContent = String(dynamite);

    // Render active buffs panel
    const rows = [
      { icon: '🧨', name: '哈气爆竹（雷管）', on: dynamite > 0, badge: `${dynamite} 颗` },
      { icon: '🧋', name: '大力烤珍珠奶茶', on: buffs.strength, badge: buffs.strength ? '本关生效 ×2.35' : '未装备' },
      { icon: '✨', name: '星晶抛光膏', on: buffs.polish, badge: buffs.polish ? '钻/星龙 +50%' : '未装备' },
      { icon: '🍀', name: '欧皇四叶草', on: buffs.clover, badge: buffs.clover ? '盲袋高爆率' : '未装备' },
      { icon: '📖', name: '石头鉴赏书', on: buffs.rockBook, badge: buffs.rockBook ? '石头售价 ×3' : '未装备' },
      { icon: '⏱️', name: '摸鱼续命闹钟', on: buffs.extraTime, badge: buffs.extraTime ? '本关 +15s' : '未装备' }
    ];
    buffListEl.innerHTML = rows.map(r => (
      `<div class="buff-row ${r.on ? 'active' : ''}">` +
      `<span>${r.icon} ${r.name}</span>` +
      `<span class="buff-badge">${r.badge}</span>` +
      `</div>`
    )).join('');
  }

  // =========================================================================
  // Level Generator (Guaranteed Solvable Rich Underground Mine!)
  // =========================================================================
  function createItemSpec(kind) {
    switch (kind) {
      case 'gold_s': return { kind, r: 15, weight: 1.45, value: 65,  label: '迷你金鱼干' };
      case 'gold_m': return { kind, r: 24, weight: 2.85, value: 165, label: '黄金烤鱼干' };
      case 'gold_l': return { kind, r: 36, weight: 5.10, value: 520, label: '巨无霸黄金鱼干' };
      case 'rock_s': return { kind, r: 18, weight: 3.40, value: 15,  label: '猫砂小石块' };
      case 'rock_l': return { kind, r: 29, weight: 5.80, value: 30,  label: '巨型黑曜猫砂石' };
      case 'gem':    return { kind, r: 13, weight: 1.05, value: 650, label: '薄荷星晶钻' };
      case 'bag':    return { kind, r: 18, weight: 1.85, value: 0,   label: '星光盲盒袋' };
      case 'tnt':    return { kind, r: 21, weight: 1.00, value: 0,   label: '暴走TNT桶' };
      case 'skater': return { kind, r: 18, weight: 1.15, value: 25,  label: '溜达滑板基米', vx: (Math.random() < 0.5 ? -1 : 1) * (58 + level * 5), hasGem: false };
      case 'skater_gem': return { kind, r: 19, weight: 1.20, value: 750, label: '叼钻滑板基米', vx: (Math.random() < 0.5 ? -1 : 1) * (72 + level * 6), hasGem: true };
      case 'dragon': return { kind, r: 21, weight: 1.55, value: 1200, label: '深渊星龙秘宝' };
      default:       return { kind: 'gold_s', r: 15, weight: 1.45, value: 65, label: '迷你金鱼干' };
    }
  }

  function itemActualValue(it) {
    if (it.kind === 'rock_s' || it.kind === 'rock_l') {
      return buffs.rockBook ? it.value * 3 : it.value;
    }
    if (it.kind === 'gem' || it.kind === 'skater_gem' || it.kind === 'dragon') {
      return buffs.polish ? Math.round(it.value * 1.5) : it.value;
    }
    return it.value;
  }

  function tryPlaceItem(kind, minY, maxY) {
    const spec = createItemSpec(kind);
    const padX = spec.r + 22;
    for (let attempt = 0; attempt < 90; attempt++) {
      const x = padX + Math.random() * (W - padX * 2);
      const y = minY + Math.random() * Math.max(10, maxY - minY);

      // Avoid placing right on top of pivot
      if (Math.hypot(x - PIVOT_X, y - PIVOT_Y) < 76) continue;

      let overlap = false;
      for (const other of items) {
        const minDist = spec.r + other.r + (spec.vx || other.vx ? 18 : 11);
        if (Math.hypot(x - other.x, y - other.y) < minDist) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        items.push({
          id: nextItemId++,
          ...spec,
          x,
          y,
          phase: Math.random() * Math.PI * 2
        });
        return true;
      }
    }
    return false;
  }

  function generateLevel(lvl) {
    items = [];
    particles = [];
    popups = [];
    blasts = [];
    pendingExplosions = [];
    clearBonusTimer = 0;

    hook.state = 'swing';
    hook.len = BASE_LEN;
    hook.grabbed = null;
    hook.dynamiteFlight = null;

    goal = goalForLevel(lvl);
    timeLeft = 60 + (buffs.extraTime ? 15 : 0);
    lastWholeSec = Math.ceil(timeLeft);

    // Hand-crafted richness per level tier
    const bigGoldCount = Math.min(4, 2 + Math.floor(lvl / 3));
    const medGoldCount = 3 + Math.min(3, Math.floor(lvl / 2));
    const smallGoldCount = 4 + (lvl % 2);
    const gemCount = lvl === 1 ? 1 : Math.min(5, 1 + Math.floor(lvl * 0.7));
    const rockLargeCount = Math.min(4, 1 + Math.floor(lvl / 2));
    const rockSmallCount = Math.min(4, 2 + Math.floor(lvl / 3));
    const bagCount = 2 + (lvl >= 3 ? 1 : 0);
    const tntCount = lvl === 1 ? 1 : Math.min(3, 1 + Math.floor(lvl / 2));
    const skaterCount = lvl >= 2 ? Math.min(2, 1 + Math.floor(lvl / 4)) : 0;
    const skaterGemCount = lvl >= 2 ? Math.min(2, Math.floor(lvl / 2)) : 0;
    const dragonCount = lvl >= 3 ? (lvl % 2 === 1 ? 1 : 2) : 0;

    // Place deep treasures first so big pieces never get squeezed out
    for (let i = 0; i < dragonCount; i++) tryPlaceItem('dragon', 345, 452);
    for (let i = 0; i < bigGoldCount; i++) tryPlaceItem('gold_l', 280, 445);
    for (let i = 0; i < gemCount; i++) tryPlaceItem('gem', 230, 452);
    for (let i = 0; i < tntCount; i++) tryPlaceItem('tnt', 210, 405);
    for (let i = 0; i < medGoldCount; i++) tryPlaceItem('gold_m', 180, 410);
    for (let i = 0; i < rockLargeCount; i++) tryPlaceItem('rock_l', 190, 420);
    for (let i = 0; i < bagCount; i++) tryPlaceItem('bag', 185, 435);
    for (let i = 0; i < skaterGemCount; i++) tryPlaceItem('skater_gem', 215, 425);
    for (let i = 0; i < skaterCount; i++) tryPlaceItem('skater', 175, 340);
    for (let i = 0; i < smallGoldCount; i++) tryPlaceItem('gold_s', 142, 330);
    for (let i = 0; i < rockSmallCount; i++) tryPlaceItem('rock_s', 148, 350);

    // Guarantee total mine value easily exceeds needed delta so no unfair dead levels!
    const neededDelta = Math.max(650, goal - money);
    const calcMineWorth = () => items.reduce((sum, it) => {
      if (it.kind === 'tnt') return sum;
      if (it.kind === 'bag') return sum + 280;
      return sum + itemActualValue(it);
    }, 0);

    let guard = 0;
    while (calcMineWorth() < neededDelta * 2.05 && guard < 8) {
      guard++;
      if (!tryPlaceItem(lvl >= 3 && guard % 2 === 0 ? 'dragon' : 'gem', 220, 452)) {
        tryPlaceItem('gold_l', 250, 448);
      }
    }

    updateHUD();
    const flavor = lvl === 1
      ? '⛏️ 第 1 关开工！瞄准大金鱼干和闪亮星晶钻，点击矿洞或按 ↓ / 空格 放钩喵！'
      : lvl === 3
      ? '🐉 第 3 关发现稀有【深渊星龙秘宝】！每颗值 $1,200，抓到直接暴富！'
      : `⛏️ 第 ${lvl} 关开启！目标 ${fmtMoney(goal)}，看准时机下钩，遇到巨石果断按 ↑ 扔雷管！`;
    setQuip(flavor);
  }

  function startNewRun() {
    started = true;
    paused = false;
    inShop = false;
    gameOver = false;
    btnPause.textContent = '⏸ 暂停';
    startOverlay.classList.add('hidden');
    shopOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');

    level = 1;
    money = 0;
    totalHaul = 0;
    dynamite = 1;
    buffs.strength = false;
    buffs.clover = false;
    buffs.polish = false;
    buffs.rockBook = false;
    buffs.extraTime = false;

    generateLevel(1);
  }

  // =========================================================================
  // FX Helpers
  // =========================================================================
  function spawnParticles(x, y, color, count = 12, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.8) * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        r: 2.2 + Math.random() * 3.8,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  function spawnPopup(x, y, text, color = '#fde047', big = false) {
    popups.push({
      x: Math.max(70, Math.min(W - 70, x)),
      y: Math.max(36, y),
      text,
      color,
      big,
      life: big ? 1.35 : 0.95,
      maxLife: big ? 1.35 : 0.95
    });
  }

  // =========================================================================
  // Hook Actions: Cast, Dynamite, TNT Chain Explosion, Loot Resolution
  // =========================================================================
  function castHook() {
    if (!started || paused || inShop || gameOver || bossMode) return;
    if (hook.state !== 'swing') return;
    hook.state = 'extend';
    sfxCast();
  }

  function throwDynamite() {
    if (!started || paused || inShop || gameOver || bossMode) return;
    if (hook.state !== 'retract' || !hook.grabbed || hook.dynamiteFlight) return;
    if (dynamite <= 0) {
      setQuip('🧨 雷管用光啦！过关后记得去千问小卖部多囤几颗哈气爆竹～');
      return;
    }
    dynamite -= 1;
    hook.dynamiteFlight = { t: 0, target: hook.grabbed };
    tone(480, 0.08, 'triangle', 0.04, 240);
    updateHUD();
  }

  function explodeTNT(tntItem) {
    const idx = items.indexOf(tntItem);
    if (idx !== -1) items.splice(idx, 1);

    sfxBoom();
    screenShake = 14;
    blasts.push({ x: tntItem.x, y: tntItem.y, r: 12, maxR: 118, life: 0.38, maxLife: 0.38 });
    spawnParticles(tntItem.x, tntItem.y, '#fb7185', 28, 250);
    spawnParticles(tntItem.x, tntItem.y, '#fde047', 22, 210);
    spawnPopup(tntItem.x, tntItem.y - 16, '💥 暴走TNT大爆炸!', '#fb7185', true);
    setQuip('💥 轰隆！！暴走哈气米火药桶原地炸飞了周围一大片地层！');

    const blastR = 118;
    const survivors = [];
    for (const other of items) {
      const dist = Math.hypot(other.x - tntItem.x, other.y - tntItem.y);
      if (dist <= blastR + other.r * 0.5) {
        if (other.kind === 'tnt') {
          // Chain detonation!
          pendingExplosions.push({ delay: 0.09, item: other });
          survivors.push(other);
        } else {
          spawnParticles(other.x, other.y, '#cbd5e1', 8, 130);
        }
      } else {
        survivors.push(other);
      }
    }
    items = survivors;
  }

  function resolveLoot(item) {
    totalHaul += 1;

    if (item.kind === 'bag') {
      // Mystery Lucky Bag!
      const roll = Math.random();
      const lucky = buffs.clover;
      if (roll < (lucky ? 0.30 : 0.22)) {
        buffs.strength = true;
        sfxWin();
        minerCheerTimer = 1.1;
        spawnPopup(PIVOT_X, SURFACE_Y - 12, '🧋 盲盒开出：本关大力神buff!', '#5eead4', true);
        setQuip('✨ 欧气爆棚！星光盲盒开出免费【大力奶茶】，本关拉重物直接起飞！');
      } else if (roll < (lucky ? 0.48 : 0.36)) {
        dynamite += 1;
        sfxCash(true);
        spawnPopup(PIVOT_X, SURFACE_Y - 12, '🧨 盲盒开出：哈气爆竹 +1!', '#fb7185', true);
        setQuip('🧨 盲盒白捡一颗哈气爆竹！再也不怕钩到大猫砂石头啦！');
      } else if (!lucky && roll > 0.88) {
        money += 25;
        sfxCash(false);
        spawnPopup(PIVOT_X, SURFACE_Y - 12, '🐟 盲盒碎渣 +$25', '#cbd5e1', false);
        setQuip('😿 盲盒里居然只有 $25 小鱼干碎渣……下关买片四叶草改改运吧！');
      } else {
        const cash = lucky
          ? (480 + Math.floor(Math.random() * 520))
          : (180 + Math.floor(Math.random() * 540));
        money += cash;
        sfxCash(cash >= 450);
        if (cash >= 450) minerCheerTimer = 1.0;
        spawnParticles(PIVOT_X, SURFACE_Y - 8, '#fde047', 22, 190);
        spawnPopup(PIVOT_X, SURFACE_Y - 12, `🎒 盲盒暴击 +${fmtMoney(cash)}!`, '#fde047', true);
        setQuip(`🎒 星光盲盒大丰收！开出 ${fmtMoney(cash)} 小鱼干私房钱喵！`);
      }
      updateHUD();
      checkEarlyMineClear();
      return;
    }

    const val = itemActualValue(item);
    money += val;
    const isBig = val >= 450;
    sfxCash(isBig);
    if (isBig) {
      minerCheerTimer = 1.1;
      spawnParticles(PIVOT_X, SURFACE_Y - 12, item.kind === 'dragon' ? '#5eead4' : '#fde047', 24, 200);
    } else {
      spawnParticles(PIVOT_X, SURFACE_Y - 12, '#fde68a', 10, 125);
    }
    spawnPopup(
      PIVOT_X,
      SURFACE_Y - 14,
      `+${fmtMoney(val)} ${item.label}`,
      item.kind === 'dragon' ? '#5eead4' : (isBig ? '#fde047' : '#e2e8f0'),
      isBig
    );

    if (item.kind === 'dragon') {
      setQuip(`🐉 发大财啦！！捞起稀有【深渊星龙秘宝】直接入账 ${fmtMoney(val)}！！`);
    } else if (item.kind === 'skater_gem') {
      setQuip(`🛸 精准预判！一把逮住怀抱星钻的滑板基米，入账 ${fmtMoney(val)} 喵！`);
    } else if (item.kind === 'gold_l') {
      setQuip(`🏆 巨无霸黄金鱼干到手 +${fmtMoney(val)}！猫盆瞬间沉甸甸！`);
    } else if (item.kind === 'rock_l' || item.kind === 'rock_s') {
      setQuip(buffs.rockBook
        ? `📖 石头鉴赏书生效！破猫砂石卖出 ${fmtMoney(val)} 高价哈哈哈！`
        : `🪨 吭哧吭哧拉上来一块 ${fmtMoney(val)} 的大石头……下次记得按 ↑ 扔雷管炸掉！`);
    } else if (item.kind === 'gem') {
      setQuip(`💎 璀璨薄荷星晶钻入账 ${fmtMoney(val)}！又轻又值钱最香啦！`);
    }

    updateHUD();
    checkEarlyMineClear();
  }

  function checkEarlyMineClear() {
    // If no valuable treasures remain and target is already met, grant fast-clear bonus!
    const valuableLeft = items.some(it => it.kind !== 'rock_s' && it.kind !== 'rock_l' && it.kind !== 'tnt');
    if (!valuableLeft && hook.grabbed === null && clearBonusTimer <= 0 && money >= goal) {
      const bonus = Math.floor(timeLeft) * 10;
      if (bonus > 0) {
        money += bonus;
        spawnPopup(MID_X_W(), H * 0.44, `✨ 矿洞掏空！速度奖励 +${fmtMoney(bonus)}`, '#5eead4', true);
      }
      setQuip(`✨ 哇塞！整座矿洞的宝贝全被师父掏空啦！剩余时间折现 +${fmtMoney(bonus)}！`);
      updateHUD();
      clearBonusTimer = 0.9;
    }
  }

  function MID_X_W() { return W * 0.5; }

  // =========================================================================
  // Level End & Qwen's Miner Shop!
  // =========================================================================
  let shopStock = [];

  function finishLevel() {
    if (money >= goal) {
      sfxWin();
      openShop();
    } else {
      sfxFail();
      gameOver = true;
      overLevel.textContent = `第 ${level} 关`;
      overMoney.textContent = fmtMoney(money);
      overHaul.textContent = `${totalHaul} 件`;
      overBest.textContent = fmtMoney(bestMoney);
      const shortBy = goal - money;
      overSummary.textContent = `本关目标 ${fmtMoney(goal)}，还差 ${fmtMoney(shortBy)} 就能逛千问小卖部啦，下把精准抓星钻和盲盒袋！`;
      gameOverOverlay.classList.remove('hidden');
      updateHUD();
    }
  }

  function openShop() {
    inShop = true;
    // Clear single-level buffs so player buys fresh ones for next level
    buffs.strength = false;
    buffs.clover = false;
    buffs.polish = false;
    buffs.rockBook = false;
    buffs.extraTime = false;

    const nextLvl = level + 1;
    const nextGoalVal = goalForLevel(nextLvl);

    // Build randomized classic shop inventory
    const priceScale = 1 + (level - 1) * 0.14;
    const catalog = [
      {
        id: 'dynamite',
        name: '🧨 哈气爆竹（雷管）',
        desc: '拉到笨重石头时按 ↑ 秒炸脱钩，可囤多颗！',
        price: Math.round((140 + Math.random() * 140) * priceScale / 10) * 10,
        repeatable: true,
        bought: false
      },
      {
        id: 'strength',
        name: '🧋 大力烤珍珠奶茶',
        desc: '下一关拉重物速度 ×2.35，巨型大鱼干一秒拽起！',
        price: Math.round((220 + Math.random() * 180) * priceScale / 10) * 10,
        repeatable: false,
        bought: false
      },
      {
        id: 'polish',
        name: '✨ 星晶抛光膏',
        desc: '下一关所有星晶钻、叼钻滑板基米与星龙秘宝售价 +50%！',
        price: Math.round((260 + Math.random() * 180) * priceScale / 10) * 10,
        repeatable: false,
        bought: false
      },
      {
        id: 'clover',
        name: '🍀 欧皇四叶草',
        desc: '下一关星光盲盒袋大幅提升爆率，绝不出碎渣！',
        price: Math.round((150 + Math.random() * 130) * priceScale / 10) * 10,
        repeatable: false,
        bought: false
      },
      {
        id: 'rockBook',
        name: '📖 猫砂石头鉴赏书',
        desc: '下一关所有石头身价 ×3，误钩石头也能回本！',
        price: Math.round((110 + Math.random() * 100) * priceScale / 10) * 10,
        repeatable: false,
        bought: false
      },
      {
        id: 'extraTime',
        name: '⏱️ 摸鱼续命闹钟',
        desc: '下一关多给 +15 秒挖矿时间，从容清场！',
        price: Math.round((180 + Math.random() * 130) * priceScale / 10) * 10,
        repeatable: false,
        bought: false
      }
    ];

    // Always include dynamite + strength, plus 2~3 random others
    const always = catalog.slice(0, 2);
    const rest = catalog.slice(2).sort(() => Math.random() - 0.5).slice(0, 3);
    shopStock = [...always, ...rest];

    shopTitle.textContent = `🎉 第 ${level} 关达标！欢迎光临千问矿工小卖部`;
    shopNextGoal.textContent = fmtMoney(nextGoalVal);
    shopHint.textContent = '💡 千问店长：“大力奶茶和抛光膏最畅销哦，买完点右下角出发～”';
    renderShop();
    shopOverlay.classList.remove('hidden');
    updateHUD();
  }

  function renderShop() {
    shopMoney.textContent = fmtMoney(money);
    shopGrid.innerHTML = '';
    for (const item of shopStock) {
      const canBuy = (!item.bought || item.repeatable) && money >= item.price;
      const card = document.createElement('div');
      card.className = 'shop-item' + (item.bought && !item.repeatable ? ' sold' : '') + (!canBuy ? ' cant-afford' : '');

      const info = document.createElement('div');
      info.className = 'shop-item-info';
      info.innerHTML = `<div class="shop-item-name">${item.name}</div><div class="shop-item-desc">${item.desc}</div>`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy-btn';
      btn.disabled = !canBuy;
      btn.textContent = (item.bought && !item.repeatable) ? '已购买 ✓' : fmtMoney(item.price);
      btn.addEventListener('click', () => buyShopItem(item));

      card.appendChild(info);
      card.appendChild(btn);
      shopGrid.appendChild(card);
    }
  }

  function buyShopItem(item) {
    if (money < item.price) return;
    if (item.bought && !item.repeatable) return;
    money -= item.price;
    sfxBuy();

    if (item.id === 'dynamite') {
      dynamite += 1;
      item.price = Math.round(item.price * 1.15 / 10) * 10;
      shopHint.textContent = `🧨 买下一颗哈气爆竹！现在背包共有 ${dynamite} 颗～`;
    } else {
      item.bought = true;
      buffs[item.id] = true;
      shopHint.textContent = `✨ 已购入【${item.name}】，下一关立刻生效喵！`;
    }
    renderShop();
    updateHUD();
  }

  function enterNextLevel() {
    if (!inShop) return;
    inShop = false;
    shopOverlay.classList.add('hidden');
    level += 1;
    generateLevel(level);
  }

  // =========================================================================
  // Core 60fps Update
  // =========================================================================
  function getHookTip() {
    return {
      x: PIVOT_X + Math.sin(hook.angle) * hook.len,
      y: PIVOT_Y + Math.cos(hook.angle) * hook.len
    };
  }

  function update(dt) {
    elapsed += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 36);
    if (minerCheerTimer > 0) minerCheerTimer = Math.max(0, minerCheerTimer - dt);

    // Delayed chain TNT explosions
    for (let i = pendingExplosions.length - 1; i >= 0; i--) {
      pendingExplosions[i].delay -= dt;
      if (pendingExplosions[i].delay <= 0) {
        const target = pendingExplosions[i].item;
        pendingExplosions.splice(i, 1);
        if (items.includes(target)) explodeTNT(target);
      }
    }

    // Early clear delay transition
    if (clearBonusTimer > 0) {
      clearBonusTimer -= dt;
      if (clearBonusTimer <= 0) {
        finishLevel();
        return;
      }
    } else {
      // Level countdown
      timeLeft -= dt;
      const whole = Math.ceil(timeLeft);
      if (whole !== lastWholeSec) {
        lastWholeSec = whole;
        if (whole <= 10 && whole > 0) sfxTick();
        updateHUD();
      }
      if (timeLeft <= 0) {
        timeLeft = 0;
        // If pulling something super close, tough luck—classic Gold Miner buzzer!
        finishLevel();
        return;
      }
    }

    // Patrol moving skater Hakimis underground
    for (const it of items) {
      it.phase += dt * 3.4;
      if (!it.vx || it === hook.grabbed) continue;
      it.x += it.vx * dt;
      if (it.x < it.r + 22) {
        it.x = it.r + 22;
        it.vx = Math.abs(it.vx);
      } else if (it.x > W - it.r - 22) {
        it.x = W - it.r - 22;
        it.vx = -Math.abs(it.vx);
      }
      // Bounce softly off other heavy obstacles
      for (const other of items) {
        if (other === it || other === hook.grabbed) continue;
        const dx = it.x - other.x;
        const dy = it.y - other.y;
        const minD = it.r + other.r + 6;
        if (dx * dx + dy * dy < minD * minD) {
          it.vx = dx >= 0 ? Math.abs(it.vx) : -Math.abs(it.vx);
          it.x += Math.sign(it.vx) * 2;
          break;
        }
      }
    }

    // Hook state machine
    if (hook.state === 'swing') {
      const swingSpeed = 1.68 + Math.min(0.35, (level - 1) * 0.04);
      hook.swingPhase += dt * swingSpeed;
      hook.angle = Math.sin(hook.swingPhase) * MAX_ANGLE;
      hook.len = BASE_LEN;
    } else if (hook.state === 'extend') {
      hook.len += EXTEND_SPEED * dt;
      const tip = getHookTip();

      // Check mine walls / floor
      if (tip.x <= 12 || tip.x >= W - 12 || tip.y >= H - 12) {
        hook.state = 'retract';
        tone(220, 0.06, 'sine', 0.03, 180);
      } else {
        // Check item hits
        for (const it of items) {
          const hitR = it.r + 7;
          const dx = tip.x - it.x;
          const dy = tip.y - it.y;
          if (dx * dx + dy * dy <= hitR * hitR) {
            if (it.kind === 'tnt') {
              explodeTNT(it);
              hook.grabbed = null;
              hook.state = 'retract';
            } else {
              hook.grabbed = it;
              hook.state = 'retract';
              sfxGrab(it.weight >= 3.0);
              spawnParticles(it.x, it.y, '#fde047', 8, 110);
              if (it.weight >= 3.4 && !buffs.strength && (it.kind === 'rock_l' || it.kind === 'rock_s') && dynamite > 0) {
                setQuip('🪨 好重的大猫砂石头！立刻按 ↑ / W 或点顶部【🧨 雷管】炸掉秒收钩！');
              }
            }
            break;
          }
        }
      }
    } else if (hook.state === 'retract') {
      // Handle thrown dynamite sliding down the rope!
      if (hook.dynamiteFlight) {
        hook.dynamiteFlight.t += dt * 7.2;
        if (hook.dynamiteFlight.t >= 1) {
          const victim = hook.grabbed;
          hook.dynamiteFlight = null;
          if (victim) {
            const idx = items.indexOf(victim);
            if (idx !== -1) items.splice(idx, 1);
            sfxBoom();
            screenShake = 9;
            blasts.push({ x: victim.x, y: victim.y, r: 8, maxR: 56, life: 0.28, maxLife: 0.28 });
            spawnParticles(victim.x, victim.y, '#fb7185', 22, 210);
            spawnParticles(victim.x, victim.y, '#fde047', 14, 160);
            spawnPopup(victim.x, victim.y - 10, '🧨 炸碎脱钩!', '#fb7185', true);
            setQuip('🧨 砰！碍事的巨石炸成星尘，猫爪钩飞速弹回喵！');
            hook.grabbed = null;
          }
        }
      }

      let speed = EMPTY_RETRACT_SPEED;
      if (hook.grabbed) {
        const mult = buffs.strength ? 2.35 : 1.0;
        speed = Math.max(54, Math.min(540, (515 / hook.grabbed.weight) * mult));
      }
      hook.len -= speed * dt;

      if (hook.grabbed) {
        const tip = getHookTip();
        hook.grabbed.x = tip.x + Math.sin(hook.angle) * (hook.grabbed.r * 0.55);
        hook.grabbed.y = tip.y + Math.cos(hook.angle) * (hook.grabbed.r * 0.55);
      }

      if (hook.len <= BASE_LEN) {
        hook.len = BASE_LEN;
        hook.state = 'swing';
        if (hook.grabbed) {
          const caught = hook.grabbed;
          hook.grabbed = null;
          const idx = items.indexOf(caught);
          if (idx !== -1) items.splice(idx, 1);
          resolveLoot(caught);
        }
      }
    }

    // Update FX
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.life -= dt;
    }
    particles = particles.filter(p => p.life > 0);

    for (const b of blasts) {
      b.life -= dt;
      const progress = 1 - b.life / b.maxLife;
      b.r = 10 + (b.maxR - 10) * progress;
    }
    blasts = blasts.filter(b => b.life > 0);

    for (const pop of popups) {
      pop.y -= 44 * dt;
      pop.life -= dt;
    }
    popups = popups.filter(p => p.life > 0);
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function roundRectPath(c, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function drawBackground() {
    // Starry sky above surface
    const sky = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
    sky.addColorStop(0, '#090b1d');
    sky.addColorStop(1, '#1d1942');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, SURFACE_Y);

    for (const st of bgStars) {
      const a = 0.35 + 0.45 * Math.sin(elapsed * 2.2 + st.phase);
      ctx.fillStyle = `rgba(254, 240, 138, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered underground crystal earth
    const earth = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
    earth.addColorStop(0, '#2a1f3d');
    earth.addColorStop(0.32, '#1f1733');
    earth.addColorStop(0.72, '#151028');
    earth.addColorStop(1, '#0e0a1d');
    ctx.fillStyle = earth;
    ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

    // Subtle geological strata waves
    ctx.fillStyle = 'rgba(251, 191, 36, 0.035)';
    ctx.beginPath();
    ctx.moveTo(0, 225);
    ctx.bezierCurveTo(180, 200, 440, 255, W, 220);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(94, 234, 212, 0.035)';
    ctx.beginPath();
    ctx.moveTo(0, 355);
    ctx.bezierCurveTo(220, 385, 480, 330, W, 365);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    for (const sp of bgSpecks) {
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden mine deck & surface border
    ctx.fillStyle = '#4c3525';
    ctx.fillRect(0, SURFACE_Y - 6, W, 10);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, SURFACE_Y - 6);
    ctx.lineTo(W, SURFACE_Y - 6);
    ctx.stroke();

    // Subtle aiming guide line when swinging
    if (hook.state === 'swing') {
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PIVOT_X, PIVOT_Y);
      ctx.lineTo(PIVOT_X + Math.sin(hook.angle) * 210, PIVOT_Y + Math.cos(hook.angle) * 210);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMinerRig() {
    const straining = hook.state === 'retract' && hook.grabbed && hook.grabbed.weight >= 3.0 && !buffs.strength;
    const shakeX = straining ? Math.sin(elapsed * 42) * 2.2 : 0;
    const cheerHop = minerCheerTimer > 0 ? -Math.abs(Math.sin(elapsed * 16)) * 7 : 0;

    // Mine cart platform
    ctx.save();
    ctx.translate(PIVOT_X, SURFACE_Y - 6);

    // Cart body
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    roundRectPath(ctx, -52, -32, 104, 28, 8);
    ctx.fill();
    ctx.stroke();

    // Cart wheels
    for (const wx of [-32, 32]) {
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(wx, -2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Hakimi miner sprite inside cart!
    const minerImg = IMG.miner;
    if (minerImg && minerImg.complete && minerImg.naturalWidth > 0) {
      ctx.drawImage(minerImg, -30 + shakeX, -76 + cheerHop, 60, 60);
    }

    // Strength milktea aura!
    if (buffs.strength) {
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -44, 34 + Math.sin(elapsed * 8) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sweat drop when straining on heavy stone!
    if (straining) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(24, -62 + Math.sin(elapsed * 14) * 3, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotating winch wheel right at pivot
    ctx.restore();
    ctx.save();
    ctx.translate(PIVOT_X, PIVOT_Y);
    ctx.rotate(hook.state === 'swing' ? 0 : hook.len * 0.08);
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
    ctx.moveTo(0, -8); ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawGoldFish(it) {
    const r = it.r;
    // Soft metallic glow
    ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();

    // Chunky golden fish-nugget body!
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.45, '#fbbf24');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;

    // Fish tail
    ctx.beginPath();
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r * 1.12, -r * 0.52);
    ctx.lineTo(r * 1.02, 0);
    ctx.lineTo(r * 1.12, r * 0.52);
    ctx.closePath();
    ctx.fill();

    // Plump oval body
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, 0, r * 0.88, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = r >= 30 ? 2.4 : 1.6;
    ctx.stroke();

    // Cute fish eye & shimmer
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(-r * 0.44, -r * 0.12, Math.max(1.8, r * 0.1), 0, Math.PI * 2);
    ctx.fill();

    // Specular twinkle
    if (Math.sin(elapsed * 4 + it.phase) > 0.35) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.32, Math.max(2, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(it) {
    const r = it.r;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, buffs.rockBook ? '#a78bfa' : '#94a3b8');
    grad.addColorStop(0.6, buffs.rockBook ? '#5b21b6' : '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;

    ctx.beginPath();
    const pts = 7;
    for (let i = 0; i < pts; i++) {
      const a = (Math.PI * 2 * i) / pts;
      const rr = r * (0.84 + 0.18 * Math.sin(i * 2.3 + it.id));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = buffs.rockBook ? '#ddd6fe' : '#64748b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Crack line
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.1);
    ctx.lineTo(0, r * 0.12);
    ctx.lineTo(r * 0.32, -r * 0.15);
    ctx.stroke();
  }

  function drawGem(it) {
    const r = it.r;
    const pulse = 1 + Math.sin(elapsed * 6 + it.phase) * 0.08;
    ctx.save();
    ctx.scale(pulse, pulse);

    // Diamond radiance
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#ecfeff');
    grad.addColorStop(0.45, '#5eead4');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 1.0, -r * 0.12);
    ctx.lineTo(0, r * 1.12);
    ctx.lineTo(-r * 1.0, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.lineTo(r * 0.45, -r * 0.12);
    ctx.lineTo(0, r * 0.2);
    ctx.lineTo(-r * 0.45, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBag(it) {
    const r = it.r;
    ctx.fillStyle = 'rgba(196, 181, 253, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();

    // Starlight mystery sack
    const grad = ctx.createRadialGradient(-4, -4, 2, 0, 2, r);
    grad.addColorStop(0, '#c4b5fd');
    grad.addColorStop(0.6, '#7c3aed');
    grad.addColorStop(1, '#3b0764');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 3, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Tied top pouch ruffle
    ctx.beginPath();
    ctx.moveTo(-7, -r * 0.6);
    ctx.lineTo(-10, -r * 1.05);
    ctx.lineTo(10, -r * 1.05);
    ctx.lineTo(7, -r * 0.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -r * 0.6);
    ctx.lineTo(8, -r * 0.6);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 17px sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('?', 0, 9);
  }

  function drawTNT(it) {
    const r = it.r;
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    roundRectPath(ctx, -r * 0.85, -r * 0.95, r * 1.7, r * 1.9, 6);
    ctx.fill();
    ctx.stroke();

    // Mini angry Hakimi sticker on TNT barrel!
    if (IMG.hiss && IMG.hiss.complete && IMG.hiss.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(IMG.hiss, -12, -r * 0.96, 24, 24);
      ctx.restore();
    }

    // Yellow hazard stripe
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-r * 0.82, 2, r * 1.64, 14);

    ctx.textAlign = 'center';
    ctx.font = '900 11px sans-serif';
    ctx.fillStyle = '#7f1d1d';
    ctx.fillText('TNT', 0, 13);

    // Sparking fuse!
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.quadraticCurveTo(6, -r * 1.35, 11, -r * 1.25);
    ctx.stroke();

    const spR = 3 + Math.sin(elapsed * 25 + it.id) * 1.4;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(11, -r * 1.25, spR, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSkater(it) {
    const dir = (it.vx || 1) >= 0 ? 1 : -1;
    ctx.save();
    ctx.scale(dir, 1);
    const sz = it.r * 2.35;
    if (IMG.skate && IMG.skate.complete && IMG.skate.naturalWidth > 0) {
      ctx.drawImage(IMG.skate, -sz * 0.5, -sz * 0.5, sz, sz);
    } else {
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.arc(0, 0, it.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carrying sparkling diamond in front!
    if (it.hasGem) {
      ctx.save();
      ctx.translate(it.r * 0.72, -3);
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawDragonRelic(it) {
    const r = it.r;
    // Mythic rotating halo
    ctx.save();
    ctx.rotate(elapsed * 1.4);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(94, 234, 212, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();

    if (IMG.dragon && IMG.dragon.complete && IMG.dragon.naturalWidth > 0) {
      ctx.drawImage(IMG.dragon, -r * 1.35, -r * 1.05, r * 2.7, r * 2.1);
    } else {
      drawGem(it);
    }
  }

  function drawItems() {
    for (const it of items) {
      ctx.save();
      ctx.translate(it.x, it.y);
      if (it.kind === 'gold_s' || it.kind === 'gold_m' || it.kind === 'gold_l') drawGoldFish(it);
      else if (it.kind === 'rock_s' || it.kind === 'rock_l') drawRock(it);
      else if (it.kind === 'gem') drawGem(it);
      else if (it.kind === 'bag') drawBag(it);
      else if (it.kind === 'tnt') drawTNT(it);
      else if (it.kind === 'skater' || it.kind === 'skater_gem') drawSkater(it);
      else if (it.kind === 'dragon') drawDragonRelic(it);
      ctx.restore();
    }
  }

  function drawHookAndRope() {
    const tip = getHookTip();

    // Metallic chain rope
    ctx.save();
    ctx.strokeStyle = buffs.strength ? '#5eead4' : '#e2e8f0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(PIVOT_X, PIVOT_Y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    // Subtle chain link ticks
    const links = Math.floor(hook.len / 12);
    ctx.fillStyle = '#fbbf24';
    for (let i = 1; i < links; i++) {
      const f = i / links;
      const lx = PIVOT_X + (tip.x - PIVOT_X) * f;
      const ly = PIVOT_Y + (tip.y - PIVOT_Y) * f;
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flying dynamite along rope!
    if (hook.dynamiteFlight) {
      const f = Math.min(1, hook.dynamiteFlight.t);
      const dx = PIVOT_X + (tip.x - PIVOT_X) * f;
      const dy = PIVOT_Y + (tip.y - PIVOT_Y) * f;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(dx, dy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(dx, dy - 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Starlight Cat-Paw Claw at tip
    ctx.translate(tip.x, tip.y);
    ctx.rotate(-hook.angle);
    const spread = hook.grabbed ? 0.25 : 0.62;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 15 * spread, 9, side * 9 * spread, 17);
      ctx.stroke();
    }
    // Cute cat-paw jewel knuckle
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    drawBackground();
    drawItems();
    drawHookAndRope();
    drawMinerRig();

    // Explosion shockwave rings
    for (const b of blasts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(251, 113, 133, 0.26)';
      ctx.fill();
      ctx.restore();
    }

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

    // Floating value popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.45));
      ctx.font = pop.big ? '900 18px sans-serif' : '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = 'rgba(8, 10, 24, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Goal progress ribbon at top-left & dynamite prompt at top-right
    if (started && !inShop && !gameOver) {
      const pct = Math.min(1, money / Math.max(1, goal));
      ctx.fillStyle = 'rgba(10, 12, 28, 0.65)';
      roundRectPath(ctx, 14, 14, 156, 18, 9);
      ctx.fill();
      ctx.fillStyle = pct >= 1 ? '#5eead4' : '#fbbf24';
      roundRectPath(ctx, 16, 16, Math.max(6, 152 * pct), 14, 7);
      ctx.fill();
      ctx.font = '800 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pct >= 0.45 ? '#0f172a' : '#f8fafc';
      ctx.fillText(pct >= 1 ? '✓ 已达标！继续猛挖' : `目标进度 ${Math.floor(pct * 100)}%`, 92, 26.5);

      if (hook.state === 'retract' && hook.grabbed && dynamite > 0) {
        ctx.fillStyle = 'rgba(159, 18, 57, 0.85)';
        roundRectPath(ctx, W - 178, 14, 164, 22, 10);
        ctx.fill();
        ctx.font = '800 11px sans-serif';
        ctx.fillStyle = '#ffe4e6';
        ctx.fillText('按 ↑ / W 扔雷管炸掉当前钩物', W - 96, 28.5);
      }
    }

    if (paused && started && !inShop && !gameOver) {
      ctx.fillStyle = 'rgba(8, 10, 24, 0.62)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px sans-serif';
      ctx.fillText('⏸ 已暂停（按 P 继续挖矿）', W * 0.5, H * 0.5);
    }

    ctx.restore();
  }

  // Main Loop
  let lastNow = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    if (started && !paused && !inShop && !gameOver && !bossMode) {
      update(dt);
    }
    if (!bossMode) render();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // Controls & Events
  // =========================================================================
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    castHook();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === '`' || e.key === '~') {
      e.preventDefault();
      toggleBossMode();
      return;
    }
    if (bossMode) return;
    if (e.key === 'p' || e.key === 'P') {
      if (started && !inShop && !gameOver) {
        paused = !paused;
        btnPause.textContent = paused ? '▶ 继续' : '⏸ 暂停';
      }
      return;
    }
    if (inShop) {
      if (e.key === 'Enter') enterNextLevel();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === ' ') {
      e.preventDefault();
      castHook();
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      throwDynamite();
    }
  });

  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    if (soundOn) ensureAudio();
    btnSound.textContent = soundOn ? '🔊 音效开' : '🔇 静音';
    if (soundOn) tone(587, 0.09, 'sine', 0.05, 880);
  });

  btnDynamite.addEventListener('click', throwDynamite);

  btnPause.addEventListener('click', () => {
    if (!started || inShop || gameOver) return;
    paused = !paused;
    btnPause.textContent = paused ? '▶ 继续' : '⏸ 暂停';
  });

  btnStart.addEventListener('click', startNewRun);
  btnRestart.addEventListener('click', startNewRun);
  btnPlayAgain.addEventListener('click', startNewRun);
  btnNextLevel.addEventListener('click', enterNextLevel);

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

  // Boot onto preview mine behind start card
  generateLevel(1);
  requestAnimationFrame(loop);
})();
