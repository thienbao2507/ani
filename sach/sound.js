// Âm thanh thật (nhạc cổ điển/guitar Public Domain & CC0 + foley thật đã lọc ấm, bỏ dải chói 3-8 kHz).
// Chạy bằng thẻ Audio thường (sach/audio/*.mp3) nên mở trực tiếp bằng file:// vẫn phát ổn định, không bị chặn CORS.
// Tắt sẵn cho tới khi người xem chọn một đĩa nhạc hoặc bấm nút loa.
window.Sound = (() => {
  const { clamp, lerp } = Kit, PI = Math.PI;
  const BASE = "sach/audio/";
  const RECORDS = () => SACH_DATA.records || [];

  // Danh sách foley thật. Nhiều biến thể lật trang để nghe tự nhiên, không bị lặp máy móc.
  const SFX_FILES = {
    page: ["page-1.mp3", "page-2.mp3", "page-3.mp3"],
    flutter: ["book-flutter.mp3"],
    slide: ["paper-slide.mp3"],
    grab: ["card-grab.mp3"],
    place: ["card-place.mp3"],
    dust: ["dust-sweep.mp3"],
    thump: ["book-thump.mp3"],
    needle: ["needle-drop.mp3"],
    vinylLift: ["vinyl-lift.mp3"],
    chimePlace: ["chime-place.mp3"],
    chimeSoft: ["chime-soft.mp3"],
    harpRenew: ["harp-renew.mp3"],
    harpSnap: ["harp-snap.mp3"],
    chimeEnd: ["chime-end.mp3"],
    doorCreak: ["door-creak.mp3"],
    whoosh: ["swallow-whoosh.mp3"],
    // Đi tìm cuốn sách
    lamp: ["lamp-turn.mp3"],
    keyPick: ["key-pick.mp3"],
    keyIn: ["key-in.mp3"],
    keyTurn: ["key-turn.mp3"],
    drawer: ["drawer-open.mp3"],
    slip: ["drawer-slip.mp3"],
    fall: ["soft-fall.mp3"],
  };

  let on = false, masterVol = 0.72, outdoors = false, stageScale = 1, stageGoal = 1;
  let activeIdx = -1, spinning = false, inited = false;
  let musicVol = 0, musicGoal = 0, musicRate = 1, musicRateGoal = 1;
  let crackleVol = 0, crackleGoal = 0;
  let windVol = 0, windGoal = 0;
  let musicEl = null, crackleEl = null, windEl = null;
  let pools = {}, lastPlay = {}, was = {}, doorPlayed = false, dustAt = 0, gateAt = 0, pageIdx = 0;
  let timers = [], pausedByHidden = false, sceneFocus = "room"; // room, book, end, swallow, outdoor, hush

  const nowMs = () => performance.now();
  const clearTimers = () => {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  };
  const later = (ms, fn) => {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  };

  function makeAudio(src, loop = false) {
    const a = new Audio();
    a.src = src;
    a.loop = loop;
    a.preload = loop ? "auto" : "auto";
    a.volume = 0;
    try {
      a.preservesPitch = false;
      a.mozPreservesPitch = false;
      a.webkitPreservesPitch = false;
    } catch {}
    return a;
  }

  // Tạo nhóm audio element nhỏ cho mỗi loại SFX để hai tiếng liên tiếp không cắt nhau.
  function initPools() {
    if (inited) return;
    inited = true;
    for (const [key, files] of Object.entries(SFX_FILES)) {
      pools[key] = files.map((file) => {
        const copies = key === "page" || key === "grab" || key === "place" || key === "chimePlace" ? 2 : 1;
        return Array.from({ length: copies }, () => {
          const el = makeAudio(BASE + file, false);
          el.addEventListener("error", () => (el._bad = true));
          return el;
        });
      });
    }
    crackleEl = makeAudio(BASE + "vinyl-crackle.mp3", true);
    crackleEl.addEventListener("error", () => (crackleEl._bad = true));
    windEl = makeAudio(BASE + "wind-loop.mp3", true);
    windEl.addEventListener("error", () => (windEl._bad = true));
    document.addEventListener("visibilitychange", onVisibility);
  }

  function onVisibility() {
    if (!inited) return;
    if (document.hidden) {
      pausedByHidden = true;
      musicEl?.pause();
      crackleEl?.pause();
      windEl?.pause();
    } else if (pausedByHidden && on) {
      pausedByHidden = false;
      if (musicEl && spinning) musicEl.play().catch(() => {});
      if (crackleEl && crackleGoal > 0.002) crackleEl.play().catch(() => {});
      if (windEl && windGoal > 0.002) windEl.play().catch(() => {});
    }
  }

  function playSfx(key, gain = 0.5, { rate = 1, jitter = 0, cooldown = 0, pick = -1 } = {}) {
    if (!on || !inited || stageGoal < 0.05) return;
    const t = nowMs();
    if (cooldown && t - (lastPlay[key] || 0) < cooldown) return;
    lastPlay[key] = t;
    const groups = pools[key];
    if (!groups?.length) return;
    let gIdx = pick;
    if (gIdx < 0) {
      if (key === "page") gIdx = pageIdx++ % groups.length;
      else gIdx = Math.floor(Math.random() * groups.length);
    }
    const list = groups[gIdx % groups.length];
    const el = list.find((a) => !a._bad && (a.paused || a.ended)) || list.find((a) => !a._bad);
    if (!el) return;
    try {
      el.currentTime = 0;
      el.playbackRate = clamp(rate + (Math.random() - 0.5) * jitter, 0.72, 1.32);
      el.volume = clamp(gain * masterVol * stageScale, 0, 1);
      el.play().catch(() => {});
    } catch {}
  }

  function updateTargets() {
    const isPlayingMusic = on && spinning && !!musicEl && !document.hidden;
    if (!on) {
      musicGoal = crackleGoal = windGoal = 0;
      return;
    }
    // Cân bằng dịu nhẹ: phòng máy đĩa và đoạn kết ấm rõ, khi giải đố thì dịu xuống làm nền.
    const musicBed =
      sceneFocus === "room" ? 0.58 :
      sceneFocus === "end" ? 0.54 :
      sceneFocus === "outdoor" ? 0.34 :
      sceneFocus === "hush" ? 0.15 :
      sceneFocus === "swallow" ? 0.25 : 0.42;
    musicGoal = isPlayingMusic ? musicBed * masterVol : 0;
    crackleGoal = on && spinning && !outdoors && sceneFocus !== "swallow" ? 0.095 * masterVol : 0;
    windGoal = on && outdoors ? (sceneFocus === "end" ? 0.16 : 0.24) * masterVol : 0;
  }

  function applyVolumes(dt) {
    const smooth = (cur, target, speed) => {
      if (Math.abs(target - cur) < 0.0008) return target;
      return cur + (target - cur) * (1 - Math.exp(-speed * dt));
    };
    stageScale = smooth(stageScale, stageGoal, stageGoal < stageScale ? 18 : 2.2);
    musicVol = smooth(musicVol, musicGoal, musicGoal > musicVol ? 1.8 : 3.2);
    crackleVol = smooth(crackleVol, crackleGoal, crackleGoal > crackleVol ? 1.4 : 3.5);
    windVol = smooth(windVol, windGoal, windGoal > windVol ? 1.1 : 2.8);
    musicRate = smooth(musicRate, musicRateGoal, sceneFocus === "swallow" ? 1.6 : 4.0);

    if (musicEl) {
      const v = clamp(musicVol * stageScale, 0, 1);
      if (Math.abs(musicEl.volume - v) > 0.002) musicEl.volume = v;
      if (Math.abs(musicEl.playbackRate - musicRate) > 0.004) {
        try { musicEl.playbackRate = clamp(musicRate, 0.25, 1.25); } catch {}
      }
      if (!on && v < 0.005 && !musicEl.paused) musicEl.pause();
    }
    if (crackleEl && !crackleEl._bad) {
      const v = clamp(crackleVol * stageScale, 0, 1);
      if (v > 0.004 && crackleEl.paused && on && !document.hidden) crackleEl.play().catch(() => {});
      if (Math.abs(crackleEl.volume - v) > 0.002) crackleEl.volume = v;
      if (v < 0.002 && crackleGoal === 0 && !crackleEl.paused) crackleEl.pause();
    }
    if (windEl && !windEl._bad) {
      const v = clamp(windVol * stageScale, 0, 1);
      if (v > 0.004 && windEl.paused && on && !document.hidden) windEl.play().catch(() => {});
      if (Math.abs(windEl.volume - v) > 0.002) windEl.volume = v;
      if (v < 0.002 && windGoal === 0 && !windEl.paused) windEl.pause();
    }
  }

  function startTrack(idx) {
    initPools();
    const list = RECORDS();
    if (!list.length) return;
    idx = clamp(idx, 0, list.length - 1);
    const rec = list[idx];
    if (musicEl) {
      try { musicEl.pause(); } catch {}
    }
    activeIdx = idx;
    spinning = true;
    musicRate = musicRateGoal = 1;
    musicEl = makeAudio(rec.audio, true);
    musicEl.volume = 0;
    musicVol = 0;
    if (on) {
      musicEl.play().catch(() => {});
      if (crackleEl && !crackleEl._bad && !outdoors) crackleEl.play().catch(() => {});
    }
    updateTargets();
  }

  function tick(dt, book) {
    if (!inited || !dt) return;
    updateTargets();
    applyVolumes(dt);
    if (!on || !book) return;

    const { turn, phi } = book, flat = (a) => a < 0.02 || a > PI - 0.02;
    if (was.book !== book) was = { book, phi, leaves: [], turn: null };
    if (flat(phi) && !flat(was.phi)) {
      const speed = clamp(Math.abs(phi - was.phi) / Math.max(dt, 0.01) / 3, 0.25, 1);
      playSfx("thump", 0.34 * speed, { jitter: 0.08, cooldown: 280 });
    }
    was.phi = phi;

    if (turn) {
      if (was.turn !== turn) Object.assign(was, { turn, q: turn.q, leaves: [] });
      const speed = Math.abs(turn.q - was.q) / Math.max(dt, 0.01);
      was.q = turn.q;
      for (let j = 0; j < turn.n; j++) {
        const t = book.leafT(j), p = was.leaves[j] ?? t;
        was.leaves[j] = t;
        if ((p < 0.9 && t >= 0.9) || (p > 0.1 && t <= 0.1)) {
          const g = clamp(speed, 0.35, 1) * (turn.n > 4 ? 0.22 : 0.44);
          playSfx("page", g, { jitter: 0.09, cooldown: turn.n > 4 ? 190 : 140 });
        }
      }
    } else was.turn = null;
  }

  function setOn(next) {
    initPools();
    on = !!next;
    if (navigator.audioSession) navigator.audioSession.type = on ? "playback" : "auto";
    clearTimers();
    if (on) {
      stageGoal = 1;
      if (activeIdx < 0 && RECORDS().length && !outdoors) {
        // Nếu người xem vào thẳng ?canh=2.. rồi bấm loa thì mở sẵn đĩa đầu tiên êm dịu.
        startTrack(0);
      } else if (musicEl && spinning) {
        musicEl.play().catch(() => {});
      }
      if (outdoors && windEl && !windEl._bad) windEl.play().catch(() => {});
      if (!outdoors && spinning && crackleEl && !crackleEl._bad) crackleEl.play().catch(() => {});
    }
    updateTargets();
    return on;
  }

  const live = (run) => (...args) => (on ? run(...args) : undefined);

  return {
    get on() { return on; },
    get volume() { return masterVol; },
    get activeIdx() { return activeIdx; },
    get spinning() { return spinning; },
    get trackRatio() {
      if (!musicEl || !musicEl.duration || !isFinite(musicEl.duration)) return 0;
      return clamp((musicEl.currentTime % musicEl.duration) / musicEl.duration);
    },
    setVolume(v) {
      masterVol = clamp(Number(v) || 0, 0, 1);
      updateTargets();
    },
    setFocus(focus) {
      sceneFocus = focus;
      updateTargets();
    },
    toggle() {
      setOn(!on);
      if (on) playSfx("chimeSoft", 0.24, { cooldown: 200 });
      return on;
    },
    // Mở khoá audio ngay trong thao tác bấm chọn đĩa, đợi kim hạ xong mới phát nhạc đúng nhịp.
    prepareRecord(idx) {
      initPools();
      const list = RECORDS();
      if (!list.length) return;
      idx = clamp(idx, 0, list.length - 1);
      on = true;
      stageGoal = 1;
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      if (musicEl) {
        try { musicEl.pause(); } catch {}
      }
      activeIdx = idx;
      spinning = false;
      musicRate = musicRateGoal = 1;
      musicVol = 0;
      musicGoal = 0;
      musicEl = makeAudio(list[idx].audio, true);
      musicEl.volume = 0;
      // Mở khoá thẻ Audio ngay trong cử chỉ bấm của người dùng (Chrome/Safari)
      const p = musicEl.play();
      if (p?.then) p.then(() => {
        if (!spinning && musicEl) {
          musicEl.pause();
          musicEl.currentTime = 0;
        }
      }).catch(() => {});
      if (crackleEl && !crackleEl._bad && !outdoors) {
        crackleEl.volume = 0;
        crackleEl.play().catch(() => {});
      }
      updateTargets();
    },
    // Tạm nhấc kim ra khỏi đĩa: dừng nhạc êm ái, giữ tiếng xào xạc nhẹ chờ hạ kim lại
    needleUp() {
      spinning = false;
      updateTargets();
    },
    needleDown(idx) {
      initPools();
      if (!on) return;
      playSfx("needle", 0.46, { rate: 0.98, cooldown: 200 });
      if (musicEl && activeIdx === idx) {
        spinning = true;
        musicEl.play().catch(() => {});
      } else {
        startTrack(idx);
      }
      updateTargets();
    },
    // Dùng cho nút đĩa than khi chọn lúc đã ở phòng/sách: tiếng rút đĩa khỏi bìa rồi đợi kim hạ xuống.
    armRecord(idx) {
      initPools();
      on = true;
      stageGoal = 1;
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      startTrack(idx);
    },
    // Dùng cho nút đĩa than khi chọn lúc đã ở phòng/sách: tiếng rút đĩa khỏi bìa rồi đợi kim hạ xuống.
    sleeve() {
      initPools();
      if (!on) return;
      playSfx("slide", 0.42, { rate: 0.96, jitter: 0.06, cooldown: 180 });
      later(220, () => playSfx("vinylLift", 0.26, { rate: 1.0, cooldown: 180 }));
    },
    needleDrop() {
      initPools();
      if (!on) return;
      playSfx("needle", 0.46, { rate: 0.98, cooldown: 200 });
    },
    // Phủi bụi trên bìa sách: tiếng chổi/tay lướt khẽ, tiết chế không lặp dồn.
    dustSwipe() {
      if (!on) return;
      const t = nowMs();
      if (t - dustAt < 380) return;
      dustAt = t;
      playSfx("dust", 0.16, { rate: 0.92, jitter: 0.12 });
    },
    tick,
    grab: live(() => playSfx("grab", 0.34, { jitter: 0.08, cooldown: 90 })),
    drop: live(() => playSfx("slide", 0.3, { rate: 0.92, jitter: 0.08, cooldown: 110 })),
    place: live((k, i, left) => {
      playSfx("place", 0.38, { jitter: 0.06, cooldown: 80 });
      later(40, () => playSfx("chimePlace", left ? 0.24 : 0.32, { rate: 0.9 + (i % 5) * 0.045, cooldown: 90 }));
      if (!left) later(280, () => playSfx("chimeSoft", 0.38, { rate: 0.98, cooldown: 200 }));
    }),
    snap: live(() => {
      playSfx("thump", 0.38, { rate: 0.88 });
      playSfx("harpSnap", 0.56);
    }),
    renew: live(() => {
      sceneFocus = "room";
      playSfx("flutter", 0.36);
      later(450, () => playSfx("harpRenew", 0.54));
      updateTargets();
    }),
    theEnd: live(() => {
      sceneFocus = "end";
      playSfx("chimeEnd", 0.34);
      updateTargets();
    }),
    // Bị hút vào sách: đĩa than chạy chậm dần (giống tắt nguồn máy hát) + gió cuộn tròn êm trầm.
    swallow: live((quick) => {
      sceneFocus = "swallow";
      musicRateGoal = 0.28;
      updateTargets();
      if (!quick) {
        later(250, () => playSfx("whoosh", 0.56, { rate: 0.88 }));
        later(850, () => playSfx("flutter", 0.38, { rate: 1.08 }));
      } else {
        playSfx("whoosh", 0.44, { rate: 1.1 });
      }
    }),
    // Ra khỏi ánh trắng tới ngọn đồi sao: im bặt tích tắc, rồi gió đồng đêm dâng lên êm ái.
    outside() {
      outdoors = true;
      sceneFocus = "outdoor";
      if (!on) return;
      clearTimers();
      stageGoal = 0;
      musicRate = musicRateGoal = 1;
      updateTargets();
      later(1600, () => {
        if (!on) return;
        stageGoal = 1;
        updateTargets();
        if (windEl && !windEl._bad) windEl.play().catch(() => {});
        if (musicEl && spinning) musicEl.play().catch(() => {});
      });
    },
    still: live(() => {
      musicRate = musicRateGoal = 1;
      stageGoal = 1;
      updateTargets();
    }),
    hinge: live((k) => {
      if (k > 0.14 && !doorPlayed) {
        doorPlayed = true;
        playSfx("doorCreak", 0.28, { rate: 0.94, cooldown: 2500 });
      } else if (k < 0.03) {
        doorPlayed = false;
      }
    }),
    gate: live((i) => {
      const t = nowMs();
      if (t - gateAt < 1800) return;
      gateAt = t;
      if (i % 2 === 0) playSfx("chimePlace", 0.14, { rate: 0.88 + (i % 4) * 0.05 });
    }),
    flutter: live(() => playSfx("flutter", 0.26, { rate: 1.0, cooldown: 900 })),
    onward: live(() => {
      sceneFocus = "end";
      playSfx("harpRenew", 0.42, { rate: 0.98 });
      updateTargets();
    }),
    unfinished: live(() => playSfx("chimeEnd", 0.3, { rate: 0.92 })),
    // Đi tìm cuốn sách. Hụt tay thì nhạc chùng xuống nửa giây rồi êm lại, như có ai chạm nhẹ vào mâm đĩa.
    quest(name, i = 0) {
      if (!on) return;
      if (name === "flip") return playSfx("grab", 0.3, { rate: 0.94 + i * 0.05, cooldown: 40 });
      if (name === "slip") {
        playSfx("slip", 0.5, { cooldown: 400 });
        later(210, () => playSfx("fall", 0.62, { cooldown: 400 }));
        later(300, () => (musicRateGoal = 0.62));
        later(330, () => playSfx("flutter", 0.3, { rate: 0.92, cooldown: 300 }));
        return later(860, () => (musicRateGoal = 1));
      }
      if (name === "land") {
        playSfx("thump", 0.46, { rate: 0.86, cooldown: 200 });
        return later(90, () => playSfx("slide", 0.16, { rate: 0.86 }));
      }
      const [key, gain, rate] = {
        lamp: ["lamp", 0.34, 1], found: ["chimeSoft", 0.3, 0.96], glint: ["chimePlace", 0.24, 1.06], take: ["keyPick", 0.36, 1], keyIn: ["keyIn", 0.4, 1], keyTurn: ["keyTurn", 0.44, 1],
        unlock: ["place", 0.24, 0.86], drawer: ["drawer", 0.46, 1], tug: ["slide", 0.26, 0.88],
      }[name];
      playSfx(key, gain, { rate, cooldown: 120 });
    },
    // Mở khoá số: cây đèn mọc lên, xoay trúng số, vặn khoá, rồi con số hiện ra và tan đi.
    signal(name, i = 0) {
      if (!on) return;
      if (name === "tick") return playSfx("place", 0.17, { rate: 1.24, jitter: 0.06, cooldown: 34 });
      if (name === "rattle") {
        playSfx("keyIn", 0.34, { rate: 0.9, cooldown: 300 });
        return later(190, () => playSfx("place", 0.24, { rate: 0.8 }));
      }
      if (name === "grow") {
        playSfx("slide", 0.2, { rate: 0.8, cooldown: 400 });
        return later(320, () => playSfx("harpRenew", 0.34, { rate: 1.08, cooldown: 900 }));
      }
      if (name === "found") {
        playSfx("chimePlace", 0.36, { rate: 0.92 + i * 0.09, cooldown: 120 });
        return later(140, () => playSfx("chimeSoft", 0.26, { rate: 1 + i * 0.05, cooldown: 120 }));
      }
      if (name === "unlock") {
        playSfx("keyTurn", 0.46, { cooldown: 300 });
        return later(320, () => playSfx("harpSnap", 0.4, { cooldown: 600 }));
      }
      const [key, gain, rate] = {
        burst: ["whoosh", 0.16, 1.2], home: ["flutter", 0.22, 1.06], ready: ["chimeSoft", 0.3, 0.9], nudge: ["dust", 0.12, 1.1],
        rise: ["flutter", 0.26, 0.94], tell: ["chimeEnd", 0.26, 1], fade: ["whoosh", 0.14, 0.86],
      }[name];
      playSfx(key, gain, { rate, cooldown: 120 });
    },
    // Đoạn phim cuối: mỗi cú bật của chữ và ảnh chỉ có một tiếng rất nhỏ, dồn hết cho lúc bắn tim.
    // Mở sách ra thấy clip thì nhạc lùi lại, trái tim bật ra thì nhạc dâng lên.
    film(name) {
      if (name === "page") sceneFocus = "hush";
      if (name === "heart" || name === "rest") sceneFocus = "end";
      updateTargets();
      if (!on || name === "rest") return;
      if (name === "heart") {
        playSfx("harpSnap", 0.56);
        later(50, () => playSfx("chimePlace", 0.4, { rate: 1.08 }));
        later(360, () => playSfx("chimeSoft", 0.42));
        return later(420, () => playSfx("flutter", 0.34, { rate: 1.05 }));
      }
      const [key, gain, rate] = {
        fly: ["whoosh", 0.16, 1.25], dive: ["whoosh", 0.4, 0.9], tick: ["place", 0.2, 1.15], click: ["place", 0.34, 1], stuck: ["place", 0.32, 0.94],
        slide: ["slide", 0.24, 1.08], page: ["page", 0.4, 1], found: ["chimeSoft", 0.24, 1], lock: ["chimePlace", 0.3, 1.1], press: ["thump", 0.3, 1.12], shut: ["thump", 0.4, 0.9],
      }[name];
      playSfx(key, gain, { rate, cooldown: 90 });
    },
  };
})();
