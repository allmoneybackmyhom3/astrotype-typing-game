(() => {
  "use strict";

  const FALLBACK_VOCAB = [
    { en: "journey", pos: "n", vi: "hành trình, chuyến đi", topic: "daily" },
    { en: "network", pos: "n", vi: "mạng lưới", topic: "tech" },
    { en: "strategy", pos: "n", vi: "chiến lược", topic: "work" }
  ];

  const VOCAB_BANK = Array.isArray(window.ASTRO_VOCAB_BANK) && window.ASTRO_VOCAB_BANK.length > 0
    ? window.ASTRO_VOCAB_BANK
    : FALLBACK_VOCAB;

  const DEFAULT_CUSTOM_TEXT = [
    "resilient : kiên cường, bền bỉ",
    "momentum : đà phát triển, động lực",
    "optimize : tối ưu hóa",
    "velocity : vận tốc",
    "beacon : ngọn hải đăng, đèn hiệu",
    "voyager : người du hành",
    "eclipse : nhật thực / nguyệt thực",
    "gravity : trọng lực"
  ].join("\n");

  const DIFFICULTIES = {
    easy: { baseSpeed: 36, speedStep: 4.5, spawnMs: 2550, minSpawnMs: 1250, maxActive: 5 },
    normal: { baseSpeed: 50, speedStep: 6, spawnMs: 2050, minSpawnMs: 950, maxActive: 6 },
    hard: { baseSpeed: 68, speedStep: 8, spawnMs: 1550, minSpawnMs: 700, maxActive: 8 }
  };

  const MODE_VALUES = {
    time: [
      { label: "30 giây", value: 30 },
      { label: "60 giây", value: 60 },
      { label: "120 giây", value: 120 },
      { label: "180 giây", value: 180 }
    ],
    words: [
      { label: "10 từ", value: 10 },
      { label: "20 từ", value: 20 },
      { label: "30 từ", value: 30 },
      { label: "50 từ", value: 50 }
    ]
  };

  const STORAGE_KEYS = {
    best: "astrotype_best_score_v1",
    custom: "astrotype_custom_vocab_v1",
    prefs: "astrotype_prefs_v1"
  };

  const els = {
    topicSelect: document.getElementById("topicSelect"),
    modeSelect: document.getElementById("modeSelect"),
    modeValueWrap: document.getElementById("modeValueWrap"),
    modeValueLabel: document.getElementById("modeValueLabel"),
    modeValueSelect: document.getElementById("modeValueSelect"),
    difficultySelect: document.getElementById("difficultySelect"),
    voiceToggleBtn: document.getElementById("voiceToggleBtn"),
    soundToggleBtn: document.getElementById("soundToggleBtn"),
    customVocabBtn: document.getElementById("customVocabBtn"),
    scoreVal: document.getElementById("scoreVal"),
    destroyedVal: document.getElementById("destroyedVal"),
    progressHudLabel: document.getElementById("progressHudLabel"),
    waveVal: document.getElementById("waveVal"),
    comboWpmVal: document.getElementById("comboWpmVal"),
    heartsVal: document.getElementById("heartsVal"),
    bestVal: document.getElementById("bestVal"),
    gameCanvas: document.getElementById("gameCanvas"),
    startOverlay: document.getElementById("startOverlay"),
    pauseOverlay: document.getElementById("pauseOverlay"),
    endOverlay: document.getElementById("endOverlay"),
    startBtn: document.getElementById("startBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    replayFromPauseBtn: document.getElementById("replayFromPauseBtn"),
    finishEarlyBtn: document.getElementById("finishEarlyBtn"),
    lockedWordLabel: document.getElementById("lockedWordLabel"),
    typedBuffer: document.getElementById("typedBuffer"),
    mobileInput: document.getElementById("mobileInput"),
    clearWordBtn: document.getElementById("clearWordBtn"),
    replayDockBtn: document.getElementById("replayDockBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    endBtn: document.getElementById("endBtn"),
    reviewBadge: document.getElementById("reviewBadge"),
    reviewTitle: document.getElementById("reviewTitle"),
    finalScore: document.getElementById("finalScore"),
    finalDestroyed: document.getElementById("finalDestroyed"),
    finalWpm: document.getElementById("finalWpm"),
    finalAcc: document.getElementById("finalAcc"),
    vocabFilterTabs: document.getElementById("vocabFilterTabs"),
    countAll: document.getElementById("countAll"),
    countMissed: document.getElementById("countMissed"),
    countHit: document.getElementById("countHit"),
    vocabList: document.getElementById("vocabList"),
    practiceMissedBtn: document.getElementById("practiceMissedBtn"),
    playAgainBtn: document.getElementById("playAgainBtn"),
    customModal: document.getElementById("customModal"),
    closeCustomBtn: document.getElementById("closeCustomBtn"),
    customVocabInput: document.getElementById("customVocabInput"),
    resetCustomBtn: document.getElementById("resetCustomBtn"),
    saveCustomPlayBtn: document.getElementById("saveCustomPlayBtn")
  };

  const ctx = els.gameCanvas.getContext("2d");
  const W = els.gameCanvas.width;
  const H = els.gameCanvas.height;
  const SHIELD_Y = H - 72;
  const SHIP_X = W / 2;
  const SHIP_Y = H - 36;

  const state = {
    running: false,
    paused: false,
    gameOver: false,
    topic: "all",
    gameMode: "survival",
    timeLimit: 60,
    wordGoal: 20,
    timeLeft: 60,
    spawnedCount: 0,
    difficulty: "normal",
    voiceEnabled: true,
    soundEnabled: true,
    bestScore: 0,
    customList: [],
    missedPracticePool: null,
    practiceQueue: [],

    score: 0,
    destroyed: 0,
    wave: 1,
    combo: 0,
    hearts: 5,
    maxHearts: 5,
    correctKeys: 0,
    wrongKeys: 0,
    startTime: 0,
    pausedAt: 0,
    totalPausedMs: 0,

    meteors: [],
    lasers: [],
    particles: [],
    floatingTexts: [],
    stars: [],

    lockedMeteorId: null,
    typedBuffer: "",
    shipAngle: -Math.PI / 2,
    screenShake: 0,
    shieldFlash: 0,

    nextMeteorId: 1,
    spawnTimer: 0,
    lastFrameTime: 0,
    rafId: null,
    recentWords: [],
    sessionRecords: new Map(),
    reviewFilter: "all",
    audioCtx: null
  };

  function parseCustomVocab(rawText) {
    const lines = rawText.split(/\r?\n/);
    const items = [];
    const seen = new Set();

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const match = trimmed.match(/^([a-zA-Z]{2,20})\s*[:\-–=]\s*(.+)$/);
      if (!match) continue;
      const en = match[1].toLowerCase();
      const vi = match[2].trim();
      if (!vi || seen.has(en)) continue;
      seen.add(en);
      items.push({ en, pos: "custom", vi, topic: "custom" });
    }
    return items;
  }

  function loadStorage() {
    try {
      const best = Number(localStorage.getItem(STORAGE_KEYS.best) || "0");
      if (Number.isFinite(best)) state.bestScore = best;

      const rawCustom = localStorage.getItem(STORAGE_KEYS.custom);
      const customText = rawCustom && rawCustom.trim() ? rawCustom : DEFAULT_CUSTOM_TEXT;
      els.customVocabInput.value = customText;
      state.customList = parseCustomVocab(customText);

      const prefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.prefs) || "{}");
      if (typeof prefs.soundEnabled === "boolean") state.soundEnabled = prefs.soundEnabled;
      if (typeof prefs.voiceEnabled === "boolean") state.voiceEnabled = prefs.voiceEnabled;
    } catch {
      els.customVocabInput.value = DEFAULT_CUSTOM_TEXT;
      state.customList = parseCustomVocab(DEFAULT_CUSTOM_TEXT);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify({
        soundEnabled: state.soundEnabled,
        voiceEnabled: state.voiceEnabled
      }));
    } catch {
      // Ignore storage failures
    }
  }

  function initStars() {
    state.stars = Array.from({ length: 85 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.7 + Math.random() * 1.8,
      speed: 8 + Math.random() * 22,
      alpha: 0.25 + Math.random() * 0.75
    }));
  }

  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      if (!state.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        state.audioCtx = new AudioCtx();
      }
      if (state.audioCtx.state === "suspended") state.audioCtx.resume();

      const now = state.audioCtx.currentTime;
      const osc = state.audioCtx.createOscillator();
      const gain = state.audioCtx.createGain();

      if (type === "hit") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(gain);
        gain.connect(state.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === "boom") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(state.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === "err") {
        osc.type = "square";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain);
        gain.connect(state.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
      } else if (type === "damage") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.25);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(state.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } else if (type === "victory") {
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const o = state.audioCtx.createOscillator();
          const g = state.audioCtx.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(freq, now + idx * 0.09);
          g.gain.setValueAtTime(0.07, now + idx * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
          o.connect(g);
          g.connect(state.audioCtx.destination);
          o.start(now + idx * 0.09);
          o.stop(now + idx * 0.09 + 0.24);
        });
      }
    } catch {
      // Ignore Web Audio blocks
    }
  }

  function speakWord(word) {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = "en-US";
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  function getActivePool() {
    if (state.missedPracticePool && state.missedPracticePool.length > 0) {
      return state.missedPracticePool;
    }
    if (state.topic === "custom") {
      return state.customList.length > 0 ? state.customList : VOCAB_BANK;
    }
    if (state.topic === "all") return VOCAB_BANK;
    return VOCAB_BANK.filter((item) => item.topic === state.topic);
  }

  function isWordLimitMode() {
    return state.gameMode === "words" || (state.missedPracticePool && state.missedPracticePool.length > 0);
  }

  function getActiveWordGoal() {
    if (state.missedPracticePool && state.missedPracticePool.length > 0) {
      return state.missedPracticePool.length;
    }
    return state.wordGoal;
  }

  function pickNextWordItem() {
    if (state.practiceQueue.length > 0) {
      return state.practiceQueue.shift();
    }
    const pool = getActivePool();
    const activeWords = new Set(state.meteors.map((m) => m.word));
    const activeFirstLetters = new Set(state.meteors.map((m) => m.word[0]));

    // Prefer words not currently on screen and ideally with a distinct starting letter
    let candidates = pool.filter(
      (item) => !activeWords.has(item.en) && !activeFirstLetters.has(item.en[0]) && !state.recentWords.includes(item.en)
    );
    if (candidates.length === 0) {
      candidates = pool.filter((item) => !activeWords.has(item.en) && !state.recentWords.includes(item.en));
    }
    if (candidates.length === 0) {
      candidates = pool.filter((item) => !activeWords.has(item.en));
    }
    if (candidates.length === 0) {
      candidates = pool;
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    state.recentWords.push(chosen.en);
    if (state.recentWords.length > 40) state.recentWords.shift();
    return chosen;
  }

  function createMeteorShape(radius) {
    const verts = [];
    const points = 9;
    for (let i = 0; i < points; i++) {
      const ang = (i / points) * Math.PI * 2;
      const dist = radius * (0.76 + Math.random() * 0.34);
      verts.push({ x: Math.cos(ang) * dist, y: Math.sin(ang) * dist });
    }
    return verts;
  }

  function spawnMeteor() {
    if (isWordLimitMode() && state.destroyed + state.meteors.length >= getActiveWordGoal()) return;
    const diff = DIFFICULTIES[state.difficulty];
    if (state.meteors.length >= diff.maxActive) return;

    const item = pickNextWordItem();
    state.spawnedCount += 1;
    const radius = 20 + Math.min(10, item.en.length * 0.9);
    const margin = 84;
    const x = margin + Math.random() * (W - margin * 2);
    const speed = diff.baseSpeed + (state.wave - 1) * diff.speedStep + Math.random() * 12;

    // Slight drift toward ship X to look dynamic while keeping inside bounds
    const vx = ((SHIP_X - x) / (SHIELD_Y / speed)) * 0.18;

    state.meteors.push({
      id: state.nextMeteorId++,
      word: item.en,
      pos: item.pos,
      vi: item.vi,
      x,
      y: -radius - 12,
      vx,
      vy: speed,
      radius,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      verts: createMeteorShape(radius),
      hue: 16 + Math.floor(Math.random() * 24)
    });

    if (!state.sessionRecords.has(item.en)) {
      state.sessionRecords.set(item.en, {
        en: item.en,
        pos: item.pos,
        vi: item.vi,
        status: "active"
      });
    }
  }

  function recordWordOutcome(meteor, status) {
    const existing = state.sessionRecords.get(meteor.word);
    if (!existing) {
      state.sessionRecords.set(meteor.word, {
        en: meteor.word,
        pos: meteor.pos,
        vi: meteor.vi,
        status
      });
      return;
    }
    // Keep "missed" priority if any instance of the word hit the ship
    if (existing.status === "missed") return;
    existing.status = status;
  }

  function spawnExplosion(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 210;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 2 + Math.random() * 4,
        color
      });
    }
  }

  function updateTypedUI() {
    const locked = state.meteors.find((m) => m.id === state.lockedMeteorId);
    if (locked) {
      const remaining = locked.word.slice(state.typedBuffer.length);
      els.lockedWordLabel.innerHTML = `<span style="color:#34d399">${state.typedBuffer}</span><span style="color:#e2e8f0">${remaining}</span> <span style="color:#94a3b8;font-weight:400">(${locked.word.length} ký tự)</span>`;
    } else {
      els.lockedWordLabel.textContent = "Chưa chọn — gõ chữ cái đầu của thiên thạch bất kỳ";
    }

    if (state.typedBuffer) {
      els.typedBuffer.textContent = state.typedBuffer;
    } else {
      els.typedBuffer.innerHTML = '<span class="placeholder">Gõ trực tiếp trên bàn phím...</span>';
    }
  }

  function triggerBufferShake() {
    els.typedBuffer.classList.remove("shake");
    void els.typedBuffer.offsetWidth;
    els.typedBuffer.classList.add("shake");
  }

  function clearLockedTarget() {
    state.lockedMeteorId = null;
    state.typedBuffer = "";
    updateTypedUI();
  }

  function computeWpmAndAccuracy() {
    const now = state.paused ? state.pausedAt : Date.now();
    const elapsedMs = state.startTime ? Math.max(1000, now - state.startTime - state.totalPausedMs) : 1000;
    const wpm = Math.round((state.correctKeys / 5) / (elapsedMs / 60000));
    const total = state.correctKeys + state.wrongKeys;
    const acc = total > 0 ? Math.round((state.correctKeys / total) * 100) : 100;
    return { wpm: Math.max(0, wpm), acc };
  }

  function updateHud() {
    const { wpm } = computeWpmAndAccuracy();
    els.scoreVal.textContent = String(state.score);
    els.destroyedVal.textContent = String(state.destroyed);

    if (state.gameMode === "time" && !(state.missedPracticePool && state.missedPracticePool.length > 0)) {
      els.progressHudLabel.textContent = "Thời gian còn";
      els.waveVal.textContent = `${state.timeLeft}s`;
    } else if (isWordLimitMode()) {
      els.progressHudLabel.textContent = "Tiến độ từ";
      els.waveVal.textContent = `${state.destroyed}/${getActiveWordGoal()}`;
    } else {
      els.progressHudLabel.textContent = "Đợt (Wave)";
      els.waveVal.textContent = String(state.wave);
    }

    els.comboWpmVal.textContent = `x${state.combo} · ${wpm}`;
    els.heartsVal.textContent = "❤️".repeat(Math.max(0, state.hearts)) + "🖤".repeat(Math.max(0, state.maxHearts - state.hearts));
    els.bestVal.textContent = String(state.bestScore);
  }

  function destroyMeteor(meteor) {
    state.meteors = state.meteors.filter((m) => m.id !== meteor.id);
    recordWordOutcome(meteor, "hit");

    state.destroyed += 1;
    state.combo += 1;
    const mult = 1 + Math.min(3, Math.floor(state.combo / 5) * 0.5);
    const gained = Math.round(meteor.word.length * 10 * mult);
    state.score += gained;
    state.wave = 1 + Math.floor(state.destroyed / 8);

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      try {
        localStorage.setItem(STORAGE_KEYS.best, String(state.bestScore));
      } catch {
        // Ignore storage error
      }
    }

    state.lasers.push({
      x1: SHIP_X + Math.cos(state.shipAngle) * 24,
      y1: SHIP_Y + Math.sin(state.shipAngle) * 24,
      x2: meteor.x,
      y2: meteor.y,
      life: 0.16
    });
    spawnExplosion(meteor.x, meteor.y, "#38bdf8", 12);
    spawnExplosion(meteor.x, meteor.y, "#fb923c", 12);
    state.floatingTexts.push({
      x: meteor.x,
      y: Math.max(48, meteor.y - 6),
      text: `+${gained}`,
      meaning: `${meteor.word}: ${meteor.vi}`,
      life: 2.1,
      maxLife: 2.1,
      color: "#34d399"
    });

    playTone("boom");
    if (state.voiceEnabled) {
      speakWord(meteor.word);
    }
    clearLockedTarget();
    updateHud();

    if (isWordLimitMode() && state.destroyed >= getActiveWordGoal()) {
      endGame(`🏆 Chiến thắng! Hoàn thành đủ ${getActiveWordGoal()} từ!`, "victory");
    }
  }

  function handleTypedLetter(ch) {
    if (!state.running || state.paused || state.gameOver) return;
    const letter = ch.toLowerCase();
    if (!/^[a-z]$/.test(letter)) return;

    let locked = state.meteors.find((m) => m.id === state.lockedMeteorId);
    if (!locked) {
      // Lock onto the lowest (closest to ship) meteor starting with this letter
      const matches = state.meteors
        .filter((m) => m.word.startsWith(letter))
        .sort((a, b) => b.y - a.y);

      if (matches.length === 0) {
        state.wrongKeys += 1;
        state.combo = 0;
        playTone("err");
        triggerBufferShake();
        updateHud();
        return;
      }

      locked = matches[0];
      state.lockedMeteorId = locked.id;
      state.typedBuffer = letter;
      state.correctKeys += 1;
      playTone("hit");
      state.shipAngle = Math.atan2(locked.y - SHIP_Y, locked.x - SHIP_X);

      if (state.typedBuffer === locked.word) {
        destroyMeteor(locked);
      } else {
        updateTypedUI();
        updateHud();
      }
      return;
    }

    const expected = locked.word[state.typedBuffer.length];
    if (letter === expected) {
      state.typedBuffer += letter;
      state.correctKeys += 1;
      state.shipAngle = Math.atan2(locked.y - SHIP_Y, locked.x - SHIP_X);

      // Small tracer beam on each hit
      state.lasers.push({
        x1: SHIP_X + Math.cos(state.shipAngle) * 22,
        y1: SHIP_Y + Math.sin(state.shipAngle) * 22,
        x2: locked.x,
        y2: locked.y,
        life: 0.08
      });

      if (state.typedBuffer === locked.word) {
        destroyMeteor(locked);
      } else {
        playTone("hit");
        updateTypedUI();
        updateHud();
      }
    } else {
      state.wrongKeys += 1;
      state.combo = 0;
      playTone("err");
      triggerBufferShake();
      updateHud();
    }
  }

  function handleBackspace() {
    if (!state.running || state.paused || state.gameOver) return;
    if (!state.typedBuffer) return;
    state.typedBuffer = state.typedBuffer.slice(0, -1);
    if (state.typedBuffer.length === 0) {
      state.lockedMeteorId = null;
    }
    updateTypedUI();
  }

  function startGame(missedPool = null) {
    state.missedPracticePool = missedPool;
    state.practiceQueue = missedPool ? [...missedPool] : [];
    state.running = true;
    state.paused = false;
    state.gameOver = false;
    state.score = 0;
    state.destroyed = 0;
    state.wave = 1;
    state.combo = 0;
    state.hearts = state.maxHearts;
    state.correctKeys = 0;
    state.wrongKeys = 0;
    state.timeLeft = state.timeLimit;
    state.spawnedCount = 0;
    state.startTime = Date.now();
    state.totalPausedMs = 0;

    state.meteors = [];
    state.lasers = [];
    state.particles = [];
    state.floatingTexts = [];
    state.sessionRecords.clear();
    state.recentWords = [];
    state.spawnTimer = 0;
    state.screenShake = 0;
    state.shieldFlash = 0;
    state.shipAngle = -Math.PI / 2;

    clearLockedTarget();
    els.startOverlay.classList.add("hidden");
    els.pauseOverlay.classList.add("hidden");
    els.endOverlay.classList.add("hidden");

    spawnMeteor();
    updateHud();

    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.lastFrameTime = performance.now();
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function togglePause() {
    if (!state.running || state.gameOver) return;
    if (!state.paused) {
      state.paused = true;
      state.pausedAt = Date.now();
      els.pauseOverlay.classList.remove("hidden");
    } else {
      state.paused = false;
      state.totalPausedMs += Date.now() - state.pausedAt;
      els.pauseOverlay.classList.add("hidden");
      state.lastFrameTime = performance.now();
      state.rafId = requestAnimationFrame(gameLoop);
    }
  }

  function endGame(reasonTitle = "Kết thúc lượt chơi", outcome = "neutral") {
    state.running = false;
    state.paused = false;
    state.gameOver = true;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = null;

    // Only remaining meteors in defeat/early-end count as missed
    if (outcome !== "victory") {
      for (const m of state.meteors) {
        recordWordOutcome(m, "missed");
      }
    }

    const { wpm, acc } = computeWpmAndAccuracy();
    els.reviewBadge.className = `overlay-badge${outcome === "victory" ? " victory" : outcome === "defeat" ? " defeat" : ""}`;
    els.reviewBadge.textContent = reasonTitle;
    els.reviewTitle.textContent = outcome === "victory"
      ? "Nhiệm vụ hoàn thành — Ôn lại từ vựng"
      : "Tổng kết & Học từ vựng tiếng Anh";
    els.finalScore.textContent = String(state.score);
    els.finalDestroyed.textContent = String(state.destroyed);
    els.finalWpm.textContent = String(wpm);
    els.finalAcc.textContent = `${acc}%`;

    if (outcome === "victory") {
      playTone("victory");
    }

    state.reviewFilter = "all";
    els.vocabFilterTabs.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.filter === "all");
    });

    renderVocabReview();
    els.pauseOverlay.classList.add("hidden");
    els.endOverlay.classList.remove("hidden");
  }

  function renderVocabReview() {
    const all = Array.from(state.sessionRecords.values()).map((item) => ({
      ...item,
      status: item.status === "hit" ? "hit" : "missed"
    }));
    const missed = all.filter((i) => i.status === "missed");
    const hit = all.filter((i) => i.status === "hit");

    els.countAll.textContent = String(all.length);
    els.countMissed.textContent = String(missed.length);
    els.countHit.textContent = String(hit.length);
    els.practiceMissedBtn.classList.toggle("hidden", missed.length === 0);

    const visible = state.reviewFilter === "missed"
      ? missed
      : state.reviewFilter === "hit"
        ? hit
        : [...missed, ...hit];

    els.vocabList.innerHTML = "";
    if (visible.length === 0) {
      els.vocabList.innerHTML = '<div class="vocab-empty">Chưa có từ nào trong mục này. Hãy chơi một lượt để ghi nhận từ vựng nhé!</div>';
      return;
    }

    visible.forEach((item) => {
      const card = document.createElement("div");
      card.className = `vocab-item ${item.status}`;

      const top = document.createElement("div");
      top.className = "vocab-item-top";

      const wordGroup = document.createElement("div");
      wordGroup.className = "vocab-word-group";

      const enSpan = document.createElement("span");
      enSpan.className = "vocab-en";
      enSpan.textContent = item.en;
      wordGroup.appendChild(enSpan);

      const posSpan = document.createElement("span");
      posSpan.className = "vocab-pos";
      posSpan.textContent = item.pos;
      wordGroup.appendChild(posSpan);

      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "speak-btn";
      speakBtn.textContent = "🔊";
      speakBtn.title = `Nghe phát âm "${item.en}"`;
      speakBtn.addEventListener("click", () => speakWord(item.en));
      wordGroup.appendChild(speakBtn);

      const statusTag = document.createElement("span");
      statusTag.className = `status-tag ${item.status}`;
      statusTag.textContent = item.status === "hit" ? "✓ Đã phá" : "⚠ Bị lỡ";

      top.appendChild(wordGroup);
      top.appendChild(statusTag);

      const viDiv = document.createElement("div");
      viDiv.className = "vocab-vi";
      viDiv.textContent = item.vi;

      card.appendChild(top);
      card.appendChild(viDiv);
      els.vocabList.appendChild(card);
    });
  }

  function updateGame(dt) {
    for (const s of state.stars) {
      s.y += s.speed * dt;
      if (s.y > H) {
        s.y = -2;
        s.x = Math.random() * W;
      }
    }

    if (state.gameMode === "time" && !(state.missedPracticePool && state.missedPracticePool.length > 0)) {
      const elapsedSec = Math.floor((Date.now() - state.startTime - state.totalPausedMs) / 1000);
      const nextLeft = Math.max(0, state.timeLimit - elapsedSec);
      if (nextLeft !== state.timeLeft) {
        state.timeLeft = nextLeft;
        updateHud();
      }
      if (state.timeLeft <= 0) {
        endGame(`🏆 Chiến thắng! Bạn đã sống sót qua ${state.timeLimit} giây!`, "victory");
        return;
      }
    }

    const diff = DIFFICULTIES[state.difficulty];
    const spawnInterval = Math.max(diff.minSpawnMs, diff.spawnMs - (state.wave - 1) * 120);
    state.spawnTimer += dt * 1000;
    const canSpawnMore = !isWordLimitMode() || (state.destroyed + state.meteors.length) < getActiveWordGoal();
    if (canSpawnMore && (state.spawnTimer >= spawnInterval || state.meteors.length === 0)) {
      state.spawnTimer = 0;
      spawnMeteor();
    }

    for (let i = state.meteors.length - 1; i >= 0; i--) {
      const m = state.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.rot += m.rotSpeed * dt;

      if (m.x < 70) m.x = 70;
      if (m.x > W - 70) m.x = W - 70;

      if (m.y + m.radius >= SHIELD_Y) {
        state.meteors.splice(i, 1);
        recordWordOutcome(m, "missed");

        if (state.missedPracticePool && state.missedPracticePool.length > 0) {
          state.practiceQueue.push({ en: m.word, pos: m.pos, vi: m.vi, topic: "missed" });
        }

        if (m.id === state.lockedMeteorId) {
          clearLockedTarget();
        }
        state.hearts = Math.max(0, state.hearts - 1);
        state.combo = 0;
        state.screenShake = 0.28;
        state.shieldFlash = 0.35;

        spawnExplosion(m.x, SHIELD_Y, "#fb7185", 16);
        state.floatingTexts.push({
          x: m.x,
          y: SHIELD_Y - 14,
          text: `Va chạm! (${m.word})`,
          life: 1.0,
          color: "#fb7185"
        });
        playTone("damage");
        updateHud();

        if (state.hearts <= 0) {
          const defeatMsg = state.gameMode === "time" && !(state.missedPracticePool && state.missedPracticePool.length > 0)
            ? `💥 Thất bại! Giáp đã vỡ khi còn ${state.timeLeft}s`
            : isWordLimitMode()
              ? `💥 Thất bại! Mới phá ${state.destroyed}/${getActiveWordGoal()} từ`
              : "💥 Giáp phi thuyền đã vỡ!";
          endGame(defeatMsg, "defeat");
          return;
        }
      }
    }

    for (let i = state.lasers.length - 1; i >= 0; i--) {
      state.lasers[i].life -= dt;
      if (state.lasers[i].life <= 0) state.lasers.splice(i, 1);
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt);
    if (state.shieldFlash > 0) state.shieldFlash = Math.max(0, state.shieldFlash - dt);
  }

  function drawShip() {
    ctx.save();
    ctx.translate(SHIP_X, SHIP_Y);

    // Thruster flame
    const flameH = 12 + Math.random() * 7;
    const grad = ctx.createLinearGradient(0, 12, 0, 12 + flameH);
    grad.addColorStop(0, "#38bdf8");
    grad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(8, 12);
    ctx.lineTo(0, 12 + flameH);
    ctx.closePath();
    ctx.fill();

    // Ship wings/hull
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(26, 12);
    ctx.lineTo(10, 8);
    ctx.lineTo(0, 15);
    ctx.lineTo(-10, 8);
    ctx.lineTo(-26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit glow
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(0, -2, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating laser cannon
    ctx.save();
    ctx.rotate(state.shipAngle + Math.PI / 2);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(-2.5, -28, 5, 14);
    ctx.restore();

    ctx.restore();
  }

  function drawMeteor(m) {
    const isLocked = m.id === state.lockedMeteorId;

    // Fiery trail
    const trail = ctx.createLinearGradient(m.x, m.y - m.radius * 2.2, m.x, m.y);
    trail.addColorStop(0, "rgba(251, 146, 60, 0)");
    trail.addColorStop(1, isLocked ? "rgba(56, 189, 248, 0.45)" : "rgba(251, 146, 60, 0.48)");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(m.x - m.radius * 0.7, m.y);
    ctx.lineTo(m.x + m.radius * 0.7, m.y);
    ctx.lineTo(m.x, m.y - m.radius * 2.3);
    ctx.closePath();
    ctx.fill();

    // Rock polygon
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.rot);
    ctx.beginPath();
    m.verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fillStyle = isLocked ? "#1e3a5f" : "#3f2c24";
    ctx.strokeStyle = isLocked ? "#38bdf8" : "#fb923c";
    ctx.lineWidth = isLocked ? 2.6 : 1.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Targeting reticle around locked meteor
    if (isLocked) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Word label pill (English word only; Vietnamese meaning reveals when shattered)
    ctx.save();
    ctx.font = "700 16px Consolas, monospace";
    const textW = ctx.measureText(m.word).width;
    const padX = 10;
    const boxW = textW + padX * 2;
    const boxH = 26;
    const boxX = Math.max(8, Math.min(W - boxW - 8, m.x - boxW / 2));
    const boxY = m.y + m.radius + 8;

    ctx.fillStyle = isLocked ? "rgba(8, 25, 48, 0.94)" : "rgba(11, 17, 35, 0.88)";
    ctx.strokeStyle = isLocked ? "#38bdf8" : "rgba(148, 163, 184, 0.36)";
    ctx.lineWidth = isLocked ? 1.8 : 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    const textStartX = boxX + padX;
    const textY = boxY + 18;
    if (isLocked && state.typedBuffer.length > 0) {
      const typed = m.word.slice(0, state.typedBuffer.length);
      const rest = m.word.slice(state.typedBuffer.length);
      ctx.fillStyle = "#34d399";
      ctx.fillText(typed, textStartX, textY);
      const typedW = ctx.measureText(typed).width;
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(rest, textStartX + typedW, textY);
    } else {
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(m.word, textStartX, textY);
    }
    ctx.restore();
  }

  function renderGame() {
    ctx.save();
    if (state.screenShake > 0) {
      const mag = state.screenShake * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#050916");
    bgGrad.addColorStop(1, "#0b1430");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (const s of state.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shield defense line
    ctx.save();
    ctx.strokeStyle = state.shieldFlash > 0 ? "rgba(251, 113, 133, 0.9)" : "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = state.shieldFlash > 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(20, SHIELD_Y);
    ctx.quadraticCurveTo(SHIP_X, SHIELD_Y - 18, W - 20, SHIELD_Y);
    ctx.stroke();
    ctx.restore();

    // Lasers
    for (const l of state.lasers) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 3.5;
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Meteors
    for (const m of state.meteors) {
      drawMeteor(m);
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts & shatter Vietnamese meaning badges
    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, Math.max(0, ft.life / ((ft.maxLife || 1) * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;

      if (ft.meaning) {
        ctx.font = "700 13px 'Segoe UI', sans-serif";
        const label = `${ft.meaning}  (${ft.text})`;
        const tw = ctx.measureText(label).width;
        const padX = 11;
        const boxW = tw + padX * 2;
        const boxH = 28;
        const boxX = Math.max(10, Math.min(W - boxW - 10, ft.x - boxW / 2));
        const boxY = Math.max(10, ft.y - 14);

        ctx.fillStyle = "rgba(6, 24, 44, 0.92)";
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ecfdf5";
        ctx.fillText(label, boxX + padX, boxY + 18);
      } else {
        ctx.font = "700 14px Consolas, monospace";
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.max(12, Math.min(W - 160, ft.x - 40)), ft.y);
      }

      ctx.restore();
    }

    drawShip();
    ctx.restore();
  }

  function gameLoop(now) {
    if (!state.running || state.paused) return;
    const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;
    updateGame(dt);
    renderGame();
    if (state.running && !state.paused) {
      state.rafId = requestAnimationFrame(gameLoop);
    }
  }

  function updateToggleButtons() {
    els.voiceToggleBtn.textContent = `🗣️ Đọc từ: ${state.voiceEnabled ? "Bật" : "Tắt"}`;
    els.voiceToggleBtn.setAttribute("aria-pressed", String(state.voiceEnabled));
    els.soundToggleBtn.textContent = `🔊 Âm thanh: ${state.soundEnabled ? "Bật" : "Tắt"}`;
    els.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  }

  function populateModeValues() {
    if (state.gameMode === "survival") {
      els.modeValueWrap.classList.add("hidden");
      return;
    }
    els.modeValueWrap.classList.remove("hidden");
    const opts = MODE_VALUES[state.gameMode] || [];
    const activeVal = state.gameMode === "time" ? state.timeLimit : state.wordGoal;
    els.modeValueLabel.textContent = state.gameMode === "time" ? "Thời gian" : "Số từ";
    els.modeValueSelect.innerHTML = "";
    opts.forEach((opt) => {
      const optionEl = document.createElement("option");
      optionEl.value = String(opt.value);
      optionEl.textContent = opt.label;
      if (opt.value === activeVal) optionEl.selected = true;
      els.modeValueSelect.appendChild(optionEl);
    });
  }

  function bindEvents() {
    els.topicSelect.addEventListener("change", () => {
      state.topic = els.topicSelect.value;
      if (state.topic === "custom" && state.customList.length === 0) {
        els.customModal.classList.remove("hidden");
        return;
      }
      if (state.running) startGame(null);
    });

    els.modeSelect.addEventListener("change", () => {
      state.gameMode = els.modeSelect.value;
      state.timeLeft = state.timeLimit;
      populateModeValues();
      updateHud();
      if (state.running) startGame(null);
    });

    els.modeValueSelect.addEventListener("change", () => {
      const val = Number(els.modeValueSelect.value);
      if (state.gameMode === "time") {
        state.timeLimit = val;
        state.timeLeft = val;
      } else if (state.gameMode === "words") {
        state.wordGoal = val;
      }
      updateHud();
      if (state.running) startGame(null);
    });

    els.difficultySelect.addEventListener("change", () => {
      state.difficulty = els.difficultySelect.value;
      if (state.running) startGame(null);
    });

    els.voiceToggleBtn.addEventListener("click", () => {
      state.voiceEnabled = !state.voiceEnabled;
      savePrefs();
      updateToggleButtons();
    });

    els.soundToggleBtn.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      savePrefs();
      updateToggleButtons();
    });

    els.startBtn.addEventListener("click", () => startGame(null));
    els.pauseBtn.addEventListener("click", togglePause);
    els.resumeBtn.addEventListener("click", togglePause);
    els.replayFromPauseBtn.addEventListener("click", () => startGame(null));
    els.replayDockBtn.addEventListener("click", () => startGame(null));
    els.finishEarlyBtn.addEventListener("click", () => endGame("Đã kết thúc sớm để học từ"));
    els.endBtn.addEventListener("click", () => {
      if (state.running || state.sessionRecords.size > 0) {
        endGame("Tổng kết từ vựng đã gặp");
      }
    });

    els.clearWordBtn.addEventListener("click", clearLockedTarget);

    els.typedBuffer.addEventListener("click", () => {
      els.mobileInput.focus({ preventScroll: true });
    });

    els.mobileInput.addEventListener("input", () => {
      const val = els.mobileInput.value;
      els.mobileInput.value = "";
      for (const ch of val) {
        handleTypedLetter(ch);
      }
    });

    window.addEventListener("keydown", (e) => {
      const customOpen = !els.customModal.classList.contains("hidden");
      if (customOpen) {
        if (e.key === "Escape") {
          els.customModal.classList.add("hidden");
        }
        return;
      }

      if (!els.endOverlay.classList.contains("hidden")) {
        return;
      }

      if (e.target && e.target.tagName === "SELECT") return;

      if (e.key === "Escape") {
        e.preventDefault();
        clearLockedTarget();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (e.target === els.mobileInput) return;

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          handleTypedLetter(e.key);
        }
      }
    });

    els.vocabFilterTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      state.reviewFilter = btn.dataset.filter;
      els.vocabFilterTabs.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderVocabReview();
    });

    els.playAgainBtn.addEventListener("click", () => startGame(null));
    els.practiceMissedBtn.addEventListener("click", () => {
      const missed = Array.from(state.sessionRecords.values())
        .filter((item) => item.status !== "hit")
        .map((item) => ({ en: item.en, pos: item.pos, vi: item.vi, topic: "missed" }));
      if (missed.length > 0) {
        startGame(missed);
      }
    });

    els.customVocabBtn.addEventListener("click", () => {
      els.customModal.classList.remove("hidden");
      els.customVocabInput.focus();
    });
    els.closeCustomBtn.addEventListener("click", () => els.customModal.classList.add("hidden"));
    els.resetCustomBtn.addEventListener("click", () => {
      els.customVocabInput.value = DEFAULT_CUSTOM_TEXT;
    });
    els.saveCustomPlayBtn.addEventListener("click", () => {
      const raw = els.customVocabInput.value;
      const parsed = parseCustomVocab(raw);
      if (parsed.length < 3) {
        alert("Vui lòng nhập ít nhất 3 dòng hợp lệ theo mẫu: word : nghĩa tiếng Việt");
        return;
      }
      state.customList = parsed;
      try {
        localStorage.setItem(STORAGE_KEYS.custom, raw);
      } catch {
        // Ignore storage error
      }
      state.topic = "custom";
      els.topicSelect.value = "custom";
      els.customModal.classList.add("hidden");
      startGame(null);
    });
  }

  function populateTopicCounts() {
    const counts = { all: VOCAB_BANK.length };
    for (const item of VOCAB_BANK) {
      counts[item.topic] = (counts[item.topic] || 0) + 1;
    }
    const labels = window.ASTRO_VOCAB_TOPICS || {};
    Array.from(els.topicSelect.options).forEach((opt) => {
      const key = opt.value;
      if (key === "custom") return;
      const baseName = labels[key] || opt.textContent;
      if (key === "all") {
        opt.textContent = `Tổng hợp (${counts.all.toLocaleString("vi-VN")} từ)`;
      } else if (counts[key]) {
        opt.textContent = `${baseName} (${counts[key]})`;
      }
    });
  }

  function init() {
    loadStorage();
    populateTopicCounts();
    populateModeValues();
    initStars();
    updateToggleButtons();
    updateHud();
    updateTypedUI();
    bindEvents();
    renderGame();
  }

  init();
})();
