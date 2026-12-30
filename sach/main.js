// Trang "Cuốn sách cũ": máy quay, đèn, mở bìa, lật trang và bàn phím.
// Câu đố ở puzzles.js, bố cục và chữ trên giấy ở pages.js, lời văn ở data.js.
// Đi tìm sách ở quest.js, mở khoá số ở signal.js. Phép thuật và cú hút vào sách ở magic.js. Cánh cửa, hành lang và lá thư ở walk.js.
(async () => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, D = SACH_DATA, PI = Math.PI;
  const $ = (s) => document.querySelector(s), canvas = $("#stage"), hint = $("#hint"), give = $("#give"), again = $("#again"), sound = $("#sound"), audioBar = $("#audioBar"), discBtn = $("#discBtn"), discName = $("#discName"), rack = $("#rack"), rackList = $("#rackList"), rackClose = $("#rackClose"), rackSkip = $("#rackSkip"), vol = $("#vol"), keys = $("#keys");
  const say = (text) => ($("#say").textContent = text);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Vào thẳng một cảnh khi đang sửa trang: mặc định (không tham số hoặc ?canh=0) mở ở căn phòng có máy đĩa than,
  // ?canh=0.5 đi tìm cuốn sách, 0.7 mở khoá số, 1 sách đóng, 2 sách đã mở, 3.1 đến 3.4 bốn câu đố, 4 hoá mới, 5 bị hút, 6 cánh cửa, 7 lối đi, 8 lá thư, 9 cuốn sách trên cỏ, 10 đoạn phim cuối.
  const qCanh = new URLSearchParams(location.search).get("canh");
  const jump = qCanh === null ? 0 : Number(qCanh);
  const LAST = 4; // cặp trang cuối lật tay được, sau đó là phép thuật

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    document.documentElement.classList.add("no-gl");
    return;
  }
  renderer.outputColorSpace = T.LinearSRGBColorSpace;

  const glyphs = "Bảo & Trân q ăâđêôơư ạảãầấậẩẫằắặẳẵẹẻẽềếệểễịỉĩọỏõồốộổỗờớợởỡụủũừứựửữỳýỵỷỹ";
  const images = {};
  await Promise.all([
    ...Object.entries(SACH_TEXTURES).map(async ([name, uri]) => (images[name] = await K.picture(uri))),
    ...['400 40px "Bona Nova"', 'italic 400 40px "Bona Nova"', '700 40px "Bona Nova"', '400 40px "Mynerve"'].map((f) => document.fonts.load(f, glyphs)),
  ]);

  /* ---------- Trạng thái ---------- */
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(22, 1, 0.2, 30);
  const eye = { x: 0.4, y: 0, z: 0.05, d: 3.4, tilt: 0.4, yaw: 0, roll: 0 }, sway = { x: 0, y: 0 };
  const done = new Set(), placed = new Set();
  let stage = "room"; // room, turntable, cue, quest, toBook, locked, closed, opening, reading, turning, magic, closing, end, swallow, walk
  let spread = 0, portrait, layout, book, room, quest, signal, puzzles, dust, viewName = "cover";
  let toBookT = 0, toBookGoal = 0, toBookFrom = null, rackDrawerOpen = false, roomTouchY = null, pickedRecord = -1;
  let ratio = Math.min(devicePixelRatio, 2);
  let grip = null; // thứ tay đang giữ: { move, step, up }
  let turn = null; // tờ giấy đang lật hoặc đang hé góc
  let held = null; // mảnh đang cầm bằng bàn phím
  let magic = null, stare = null; // stare: điểm mà màn hình bị kéo méo về
  const mood = { sun: 0, x: 0, y: 0, z: 0.3, warm: 0 }; // sun: ánh sáng từ tấm ảnh hoàng hôn, warm: căn phòng ấm lên khi sách đã mới
  const post = Object.assign(Post.create(renderer), { on: false });

  /* ---------- Hẹn giờ: chỉ một lời mời tại một thời điểm ---------- */
  let pending = null;
  const later = (seconds, run) => (pending = { t: seconds, run });

  const showHint = (text) => ((hint.textContent = text), hint.classList.add("on"));
  const hideHint = () => hint.classList.remove("on");

  /* ---------- Máy quay ---------- */
  function aim(v) {
    const { z } = v, lift = z - 0.05;
    camera.position.set(v.x + v.d * Math.sin(v.yaw) * Math.cos(v.tilt), v.y - v.d * Math.sin(v.tilt), lift + v.d * Math.cos(v.tilt) * Math.cos(v.yaw));
    camera.lookAt(v.x, v.y, z);
    if (v.roll) camera.rotateZ(v.roll);
    camera.updateMatrixWorld();
  }
  const v3 = new T.Vector3();
  // Đứng ở đâu để khung chữ nhật cần thấy vừa khít màn hình, chừa chỗ bên dưới cho dòng gợi ý.
  function fit([x, y, w, h, tilt, yaw]) {
    const v = { x, y, z: 0.05, d: 3, tilt, yaw, roll: 0 }, low = -1 + ((portrait ? 58 : 26) / innerHeight) * 2, high = 1 - (8 / innerHeight) * 2, half = Math.tan(PI * (11 / 180));
    for (let i = 0; i < 12; i++) {
      aim(v);
      let l = 9, r = -9, b = 9, t = -9;
      for (const sx of [-0.5, 0.5])
        for (const sy of [-0.5, 0.5]) {
          v3.set(x + sx * w, y + sy * h, 0.06).project(camera);
          (l = Math.min(l, v3.x)), (r = Math.max(r, v3.x)), (b = Math.min(b, v3.y)), (t = Math.max(t, v3.y));
        }
      v.x += ((l + r) / 2) * v.d * half * camera.aspect;
      v.y += (((b + t) / 2 - (low + high) / 2) * v.d * half) / Math.cos(tilt);
      v.d *= Math.max((r - l) / 1.98, (t - b) / (high - low));
    }
    return v;
  }
  let look_ = 0;
  function look(name, seconds) {
    viewName = name;
    const from = { ...eye }, to = fit(layout.views[name]), me = ++look_;
    if (!seconds) return Object.assign(eye, to);
    return play(seconds, (k) => {
      if (me === look_) for (const p in to) eye[p] = lerp(from[p], to[p], k);
    });
  }
  const viewOf = (k) => ["intro", "torn", "match", "pairs", "halves", "end"][k];

  /* ---------- Con trỏ ---------- */
  const hand = { px: 0, py: 0, nx: 0, ny: 0, fresh: 0, touch: false };
  function track(e) {
    Object.assign(hand, { px: e.clientX, py: e.clientY, nx: (e.clientX / innerWidth) * 2 - 1, ny: 1 - (e.clientY / innerHeight) * 2, fresh: 6, touch: e.pointerType !== "mouse" });
    wake(0.9);
  }
  // Điểm tay đang chỉ, ở độ cao z.
  function at(z) {
    v3.set(hand.nx, hand.ny, 0.5).unproject(camera).sub(camera.position);
    const t = (z - camera.position.z) / v3.z;
    return { x: camera.position.x + v3.x * t, y: camera.position.y + v3.y * t };
  }
  const coverTop = () => book.hinge() + book.BOARD, pageTop = () => book.BOARD + book.THICK * (1 - book.split) + 0.01;

  /* ---------- Đèn ---------- */
  const torch = { x: 0.42, y: 0.1, on: 0 };
  const keyBook = new T.Vector3(-0.25, 0.45, 1).normalize(), keyRoom = new T.Vector3(-0.3, -0.85, 0.62).normalize();
  const COVER = [0.5, 1.25]; // bìa sách khép nhận bớt trăng, thêm đèn bàn, để đọc được tên
  let clock = 0;
  function lightUp(dt) {
    const inRoom = ["room", "turntable", "cue", "quest", "toBook", "locked"].includes(stage);
    if (inRoom && room) {
      // Trong phòng thì nắng, trăng và đèn bàn lo gần hết (room.js). Đèn theo tay chỉ hắt nhẹ cho dễ nhìn.
      const { uTorch, uTorchC, uAmbient, uKeyC, uKeyDir } = book.light, { gold, moon } = room.mood, tBook = stage === "toBook" ? ease(0, 1, toBookT) : stage === "locked" ? signal.near : 0;
      const s = stage === "quest" ? quest.spot : stage === "locked" ? signal.spot : { x: eye.x, y: eye.y + 0.1, z: 0.8, gain: 0.16, reach: 1.7 };
      let x = lerp(s.x, portrait ? 0.32 : 0.42, tBook), y = lerp(s.y, 0.1, tBook);
      if (hand.fresh > 0 && !hand.touch) {
        const p = at(s.z < 0.5 ? -0.2 : 0.18);
        (x = lerp(x, clamp(p.x, -3.2, 1.6), 0.4)), (y = lerp(y, clamp(p.y, -2.6, 1.4), 0.4));
      }
      const k = 1 - Math.exp(-5 * dt), flick = calm ? 1 : 1 + 0.028 * Math.sin(clock * 8.4) * Math.sin(clock * 5.1) + 0.014 * Math.sin(clock * 17), on = torch.on;
      torch.x += (x - torch.x) * k;
      torch.y += (y - torch.y) * k;
      const near = lerp(s.gain, 2.3, tBook) * on * flick, [tr, tg, tb] = s.tint ?? [1, 0.74, 0.48];
      uTorch.value.set(torch.x, torch.y, lerp(s.z, 0.42, tBook));
      uTorchC.value.set(near * lerp(tr, 1, tBook), near * lerp(tg, 0.74, tBook), near * lerp(tb, 0.48, tBook), lerp(s.reach, 1.15, tBook));
      uAmbient.value.setRGB((0.052 * gold + 0.018 * moon) * on, (0.066 * gold + 0.027 * moon) * on, (0.102 * gold + 0.050 * moon) * on);
      uKeyC.value.setRGB((0.150 * gold + 0.042 * moon) * on, (0.172 * gold + 0.058 * moon) * on, (0.218 * gold + 0.098 * moon) * on);
      book.light.uShare.value.set(lerp(1, COVER[0], tBook), lerp(1, COVER[1], tBook));
      book.light.uDim.value = 1;
      uKeyDir.value.copy(keyRoom).lerp(keyBook, tBook).normalize(); // trong phòng thì ánh sáng dịu tới từ phía người xem, cho mặt trước đồ vật không tối đen
      book.tableUniforms.uWarm.value = 0;
      book.tableUniforms.uPool.value.set(-0.9, 0.2, 5, 1);
      return;
    }
    const m = ease(0.1, 0.95, book.phi / PI), { sun, warm } = mood, day = Math.max(m, warm), dim = 1 - 0.62 * sun, { uTorch, uTorchC, uAmbient, uKeyC } = book.light, mid = portrait ? 0.32 : 0.42;
    let x = mid + 0.26 * Math.sin(clock * 0.42), y = 0.06 + 0.3 * Math.sin(clock * 0.31 + 1.2);
    if (calm) (x = mid), (y = 0.12);
    if (m > 0.5) (x = portrait ? 0.3 : 0.1), (y = 0.15);
    if (hand.fresh > 0) ({ x, y } = at(m > 0.5 ? pageTop() : coverTop()));
    const k = 1 - Math.exp(-(hand.fresh > 0 ? 9 : 1.6) * dt);
    torch.x += (clamp(x, -1.3, 1.5) - torch.x) * k;
    torch.y += (clamp(y, -0.9, 0.9) - torch.y) * k;
    const flicker = calm ? 1 : 1 + (1 - m) * (0.035 * Math.sin(clock * 11.3) * Math.sin(clock * 7.7) + 0.02 * Math.sin(clock * 23));
    const mix = (a, b) => lerp(a, b, m) * torch.on * flicker;
    const rise = Math.sin(book.phi) * (1 - m); // bìa nhấc tới đâu đèn lùi lên tới đó, không thì bìa thành cái bóng đen
    // Mở sách ra thì trang giấy sáng đều, chỉ nhận một chút trăng và đèn bàn cho dễ đọc, còn quanh nó vẫn là căn phòng đêm. Sách hoá mới thì nắng trở lại.
    Object.assign(room.mood, { lamp: lerp(1, 0.6, day), moon: lerp(1, 0.85, m) * (1 - warm), gold: 0.8 * warm });
    book.light.uShare.value.set(lerp(COVER[0], 0.05 + 0.10 * warm, day), lerp(COVER[1], 0.14, day));
    book.light.uDim.value = lerp(1, lerp(0.34, 0.5, warm), day);
    uTorch.value.set(lerp(torch.x, mood.x, sun), lerp(torch.y, mood.y, sun), lerp(lerp(0.42, 0.8, m) + rise * 0.75, mood.z, sun));
    uTorchC.value.set(lerp(mix(2.3, 0.46), 3.0, sun), lerp(mix(1.7, 0.38), 2.1, sun), lerp(mix(1.1, 0.27), 1.15, sun), lerp(lerp(calm ? 1.5 : 1.25, 1.8, m) + rise * 0.6, 1.35, sun));
    uAmbient.value.setRGB(lerp(0.022, 0.24 + 0.01 * warm, day) * torch.on * dim, lerp(0.018, 0.215 + 0.01 * warm, day) * torch.on * dim, lerp(0.018, 0.185 - 0.01 * warm, day) * torch.on * dim);
    uKeyC.value.setRGB((0.86 + 0.08 * warm) * day * dim, (0.79 + 0.06 * warm) * day * dim, (0.68 - 0.02 * warm) * day * dim);
    book.tableUniforms.uWarm.value = warm;
    book.tableUniforms.uPool.value.set(0.4 * (1 - m), 0, lerp(1.2, 1.9, warm), 1);
  }

  // Ống kính: trong phòng thì có chất phim và nhoè theo độ sâu, tới lúc đọc sách thì trả lại màn hình trong veo cho dễ đọc.
  let thrifty = false; // máy yếu, giảm nét hết cỡ rồi mà vẫn chậm thì bỏ phần nhoè theo độ sâu
  const LENS = { room: 0.02, turntable: 0.045, cue: 0.055, quest: 0.05, toBook: 0.045, closed: 0.034 };
  function lensUp(dt) {
    const { look } = post, goal = stage === "locked" ? signal.lens : LENS[stage] ?? 0, k = 1 - Math.exp(-2.6 * dt), daze = stage === "quest" ? quest.daze : 0;
    if (!goal && look.film < 0.004) {
      if (look.film) Object.assign(look, { film: 0, lens: 0 }, post.on ? {} : { glow: 0 }), post.rest();
      return;
    }
    look.film += ((goal ? 1 : 0) - look.film) * k;
    const wide = thrifty ? 0 : goal;
    look.lens = daze > 0 && !thrifty ? Math.max(wide, 0.034 * daze) : look.lens + (wide - look.lens) * k;
    look.focus = eye.d * (1 - 0.62 * daze * daze) - (stage === "locked" ? signal.lift : 0); // mới mở mắt thì chưa lấy nét được
    if (!post.on) (look.glow = 0.34 * look.film), (look.knee = 0.72);
  }

  /* ---------- Quét bụi trên bìa ---------- */
  let swept = null; // nét đang quét: chỗ vừa qua, quãng đã đi, mã nét
  function sweep(dt) {
    if (stage !== "closed" || hand.fresh < 5.9 || (hand.touch && !grip)) return (swept = null);
    const z = coverTop(), p = at(z), { bw, bh } = book, dx = p.x - (swept?.x ?? p.x), dy = p.y - (swept?.y ?? p.y), l = Math.hypot(dx, dy);
    if (!swept || l > 0.8) swept = { ...p, run: 0, seed: Math.random() * 40 };
    if (l < 0.0015 || l > 0.8) return;
    const on = p.x > -0.02 && p.x < bw + 0.02 && Math.abs(p.y) < bh / 2 + 0.02 && book.phi < 0.3;
    if (on) {
      const wide = lerp(0.038, 0.078, ease(0.4, 4, l / dt)); // quét nhanh thì gió tay thổi bay cả hai bên
      book.wipe(swept.x, swept.y + bh / 2, p.x, p.y + bh / 2, swept.run, swept.seed, 1, wide);
      dust.sweep(swept, p, wide, dx / dt, dy / dt, z);
      if (l / dt > 0.25) Sound.dustSwipe();
    }
    Object.assign(swept, p, { run: swept.run + l });
  }

  /* ---------- Bìa sách ---------- */
  const lid = (phi, bend) => ((book.phi = clamp(phi, 0, PI)), (book.bend = bend), book.update());
  let lidRun = 0; // bìa chỉ nghe theo chuyển động mới nhất
  // Góc mở nào đưa điểm đang cầm trên bìa tới gần con trỏ nhất.
  function lidUnder(r, y, near) {
    let best = 1e9, phi = near;
    for (let i = 0; i <= 60; i++) {
      const f = (i / 60) * PI;
      if (Math.abs(f - near) > 0.8) continue;
      v3.set(r * Math.cos(f), y, book.hinge() + r * Math.sin(f)).project(camera);
      const dx = (v3.x - hand.nx) * camera.aspect, dy = v3.y - hand.ny, d = dx * dx + dy * dy;
      if (d < best) (best = d), (phi = f);
    }
    return phi;
  }
  function grabCover() {
    const p = at(coverTop()), { bw, bh } = book;
    if (p.x < -0.05 || p.x > bw + 0.14 || Math.abs(p.y) > bh / 2 + 0.1) return;
    const pulls = !hand.touch || p.x > bw * 0.6, r = clamp(p.x, 0.25, bw), sx = hand.px, sy = hand.py, t0 = clock;
    let moved = false, goal = book.phi, speed = 0;
    pending = null;
    lidRun++;
    grip = {
      move() {
        if (Math.hypot(hand.px - sx, hand.py - sy) > 7) moved = true;
        if (!moved || !pulls) return;
        const next = lidUnder(r, p.y, goal);
        speed = lerp(speed, next - goal, 0.4);
        goal = next;
      },
      step(dt) {
        if (!moved || !pulls) return;
        const phi = lerp(book.phi, goal, 1 - Math.exp(-17 * dt));
        lid(phi, clamp((goal - phi) * 0.5, -0.16, 0.22) + 0.05 * Math.sin(phi));
      },
      up() {
        if (!moved && clock - t0 < 0.6) return openBook();
        if (moved && pulls && (book.phi > 0.3 * PI || (speed > 0.05 && book.phi > 0.12 * PI))) return openBook();
        shutLid();
        later(6, tease);
      },
    };
  }
  async function shutLid() {
    const from = book.phi, bend = book.bend, me = ++lidRun;
    await play(0.25 + from * 0.28, (k) => me === lidRun && lid(from * (1 - k), bend * (1 - k)), "in");
    if (me === lidRun && from > 0.25) for (let i = 0; i < 10; i++) dust.puff(book.bw * (0.55 + Math.random() * 0.45), (Math.random() - 0.5) * book.bh, coverTop(), 0.25, 0, 2);
  }
  // Lâu không ai đụng vào, mép bìa tự hé lên rồi khép lại.
  async function tease() {
    if (stage !== "closed" || grip) return;
    showHint(D.openHint);
    if (!calm) {
      const me = ++lidRun, rise = (k) => me === lidRun && lid(0.24 * k, 0.16 * k);
      await play(1.1, rise);
      await wait(0.4);
      await play(0.75, (k) => rise(1 - k), "in");
    }
    if (stage === "closed" && !pending) later(9, tease);
  }
  async function openBook() {
    if (stage !== "closed") return;
    stage = "opening";
    pending = null;
    lidRun++;
    hideHint();
    canvas.style.cursor = "";
    const from = book.phi, bend = book.bend, left = 1 - from / PI;
    look("intro", calm ? 0.5 : 0.5 + 1.5 * left);
    for (let i = 0; i < 16; i++) dust.puff(book.bw * Math.random(), (Math.random() - 0.5) * book.bh, coverTop(), -0.2, -0.1, 1, { seconds: 2.4 });
    await play(calm ? 0.4 : 0.35 + 1.35 * left, (k) => lid(lerp(from, PI, k), lerp(bend, 0.12 * Math.sin(PI * k), ease(0, 0.3, k))), from > 0.8 ? "out" : "soft");
    lid(PI, 0);
    for (let i = 0; i < 14; i++) dust.puff(-book.bw * (0.4 + Math.random() * 0.62), (Math.random() - 0.5) * book.bh * 1.05, 0.05, -0.35, 0, 1, { seconds: 1.8 });
    arrive(0);
  }

  /* ---------- Lật trang ---------- */
  const canTurn = () => spread < LAST && puzzles.over(spread);
  const put = () => book.setTurn(turn.q, turn.lead, turn.peel);
  const LEAVES = calm ? 1 : 3;
  function begin(dir) {
    const a = dir > 0 ? spread : spread - 1;
    if (turn?.a === a) return turn;
    if (turn) book.endTurn();
    book.beginTurn(a, a + 1, LEAVES, 0.16);
    turn = { a, dir, q: dir > 0 ? 0 : 1, goal: dir > 0 ? 0 : 1, lead: 0, peel: 0, peel0: 0 };
    put();
    return turn;
  }
  // Khi kéo tay, mép ngoài đi trước. Góc đang vểnh thì duỗi dần ra.
  const leadAt = (t, q) => t.dir * 0.72 * (t.dir > 0 ? 1 - 0.6 * q : 0.4 + 0.6 * q);
  const peelAt = (t, q) => t.peel0 * (1 - ease(0, 0.14, q));
  function dragPage(dir, y0, sx, sy, gain) {
    const t = begin(dir), j = dir > 0 ? 0 : LEAVES - 1, v = clamp(y0 + 0.5, 0, 1), free = dir < 0 || canTurn();
    t.peel0 = t.peel;
    const where = (q) => book.gripAt(q, leadAt(t, q), peelAt(t, q), j, v, v3).project(camera);
    where(t.q);
    const ox = v3.x - ((sx / innerWidth) * 2 - 1), oy = v3.y - (1 - (sy / innerHeight) * 2), hx = (sx / innerWidth) * 2 - 1;
    let raw = t.q, speed = 0, stamp = clock;
    stage = "reading";
    hideHint();
    return {
      move() {
        const X = hx + (hand.nx - hx) * gain + ox, Y = hand.ny + oy, start = raw;
        let best = 1e9, q = raw;
        const test = (c) => {
          c = clamp(c);
          where(c);
          const dx = (v3.x - X) * camera.aspect, dy = (v3.y - Y) * 0.45, d = dx * dx + dy * dy;
          if (d < best) (best = d), (q = c);
        };
        for (let i = -12; i <= 12; i++) test(start + i * 0.025);
        for (const s of [0.012, 0.006, 0.003]) {
          const c = q;
          test(c - s);
          test(c + s);
        }
        raw = q;
        // Chưa giải xong thì giấy ghì lại, chỉ hé được một đoạn.
        t.goal = free ? raw : 0.17 * (1 - Math.exp(-raw / 0.17));
        const dt = Math.max(clock - stamp, 0.008);
        speed = lerp(speed, (raw - start) / dt, 0.35);
        stamp = clock;
      },
      step(dt) {
        t.q = lerp(t.q, t.goal, 1 - Math.exp(-20 * dt));
        t.lead = lerp(t.lead, leadAt(t, t.q), 1 - Math.exp(-14 * dt));
        t.peel = peelAt(t, t.q);
        put();
      },
      up() {
        const far = t.goal + (clock - stamp < 0.09 ? speed * 0.16 : 0), need = portrait ? 0.17 : 0.3, over = dir > 0 ? free && far > need : far < 1 - need;
        settle(over === dir > 0 ? 1 : 0);
        if (!free && t.goal > 0.05) {
          puzzles.loose().forEach((it, i) => wait(0.15 + i * 0.09).then(() => puzzles.glint(it)));
          say("Trang này chưa xong nên chưa lật được.");
        }
      },
    };
  }
  // Thả tay ra: tờ giấy tự đi nốt, mép ngoài bị gió ghì lại phía sau.
  async function settle(to) {
    const t = turn, q0 = t.q, lead0 = t.lead, peel0 = t.peel, way = Math.abs(to - q0), moves = to === (t.dir > 0 ? 1 : 0), next = to ? t.a + 1 : t.a;
    stage = "turning";
    pending = null;
    if (moves) {
      hideHint();
      taught ||= to === 1;
      give.hidden = true;
      puzzles.leave();
      if (viewOf(next) !== viewName) look(viewOf(next), calm ? 0.3 : 0.6 + way * 0.7);
    }
    const drag = (to ? -1 : 1) * (moves ? 0.6 : 0.15);
    await play((calm ? 0.12 : 0.3) + way * (calm ? 0.3 : 1), (k) => {
      t.q = lerp(q0, to, k);
      t.lead = lerp(lead0, drag * Math.sin(PI * k), ease(0, 0.45, k));
      t.peel = peel0 * (1 - ease(0, 0.6, k));
      put();
    }, way > 0.75 ? "soft" : "out");
    book.endTurn();
    turn = null;
    arrive(next, moves);
  }
  function flip(dir) {
    if (stage !== "reading" || grip || held) return;
    if (dir > 0 ? spread >= LAST : spread <= 0) return;
    const t = begin(dir);
    if (dir < 0 || canTurn()) return settle(dir > 0 ? 1 : 0);
    // Chưa được lật: nhích lên một chút rồi rơi về.
    play(0.28, (k) => ((t.q = 0.09 * k), (t.lead = 0.6 * k), put()), "out").then(() => settle(0));
    puzzles.loose().forEach((it, i) => wait(0.3 + i * 0.09).then(() => puzzles.glint(it)));
    say("Trang này chưa xong nên chưa lật được.");
  }
  function arrive(k, moved = true) {
    spread = k;
    stage = "reading";
    book.prepare(k === LAST ? [0, k - 1, k, 5] : [k - 1, k, k + 1].filter((s) => s >= 0)); // xong trang cuối thì sách lật về đầu rồi tới trang kết
    if (moved) puzzles.enter(k);
    if (k >= 2) prepareWalk();
    if (k >= 3) rehearse();
    if (puzzles.stuck) offer(D.giveUp);
    refreshKeys();
    if (canTurn()) later(moved ? 2.4 : 5, invite);
    wake(1);
  }
  // Góc giấy vểnh lên mời lật. Đã tự lật được một lần thì thôi nhắc bằng chữ.
  let taught = false;
  async function invite() {
    if (stage !== "reading" || grip || turn || !canTurn()) return;
    const t = begin(1);
    if (!taught) showHint(D.turnHint);
    const curl = (from, to) => (k) => turn === t && !grip && stage === "reading" && ((t.peel = lerp(from, to, k)), put());
    await play(calm ? 0.01 : 1.1, curl(0, 0.62));
    if (!calm && turn === t && !grip && stage === "reading") later(6, async function again() {
      if (turn !== t || grip) return;
      await play(0.5, curl(0.62, 0.85));
      await play(0.7, curl(0.85, 0.62));
      if (turn === t && !grip) later(8, again);
    });
  }

  /* ---------- Phép thuật ---------- */
  function phase(name) {
    stage = name;
    pending = null;
    wake(1);
    hideHint();
    give.hidden = true;
    canvas.style.cursor = "";
    refreshKeys();
    if (name === "magic" || name === "end") prepareWalk();
    if (name === "closing") spread = 0;
    if (name === "end") {
      spread = 5;
      Object.assign(again, { hidden: false, disabled: false });
      again.style.cssText = "";
      requestAnimationFrame(() => again.classList.add("on"));
      later(jump >= 5 ? 1 : 7, swallow);
    }
  }
  // Từ câu 3 thì dựng sẵn trang kết, rồi vẽ nháp một khung có đủ những món còn giấu kèm hậu kỳ. Card đồ hoạ chuẩn bị xong
  // từ lúc này nên phép thuật chạy không khựng. Khung thật vẽ đè lên ngay, không ai thấy bản nháp.
  let rehearsed = null; // cuốn sách đã diễn nháp
  async function rehearse() {
    if (rehearsed === book) return;
    const mine = (rehearsed = book), still = async () => (await breathe(true, 60), !!(rehearsed = book === mine && stage === "reading" ? mine : null));
    if (!(await still())) return;
    puzzles.ending;
    for (const { u } of puzzles.items) renderer.initTexture(u.uMap.value);
    const faces = [];
    for (const c of flashes ? [] : Pages.flash(portrait, book.W, images)) {
      faces.push(K.texture(c));
      renderer.initTexture(faces.at(-1));
      if (!(await still())) return faces.forEach((t) => t.dispose());
    }
    flashes ??= faces;
    // Ba lượt cho nhẹ: riêng hậu kỳ, thêm nắng và giấy bay, rồi tới tất cả.
    for (const part of [new T.Group(), magic.group, scene]) {
      if (!(await still())) return;
      const shy = [], { glow } = post.look;
      part.traverse((o) => o.visible || shy.push(o));
      for (const o of shy) o.visible = true;
      post.look.glow = 1e-4;
      post.render(paint);
      post.look.glow = glow;
      for (const o of shy) o.visible = false;
      draw();
    }
  }
  async function startMagic() {
    phase("magic");
    book.prepare([0, 4, 5]);
    puzzles.ending; // dựng sẵn trang kết để lúc lật tới không khựng
    await magic.renew();
  }
  async function swallow() {
    if (stage !== "end") return;
    again.disabled = true;
    await magic.swallow();
    depart(6);
  }

  /* ---------- Phần đi bộ (walk.js) ---------- */
  let walk = null, ahead = null; // ahead: thế giới bên kia, dựng sẵn từ lúc còn đang giải đố để bị hút xong là có ngay
  // Nghỉ một nhịp. Trước khúc nặng thì đợi tới lúc không có gì đang chuyển động, để tay người chơi không thấy khựng.
  async function breathe(heavy, patience = 30) {
    if (stage === "walk") return;
    for (let i = 0; heavy && stage !== "swallow" && i < patience && (grip || held || turn || K.busy()); i++) await new Promise((go) => setTimeout(go, 100));
    await new Promise((go) => requestAnimationFrame(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 300 }) : setTimeout(go, 40))));
  }
  function prepareWalk() {
    if (ahead) return ahead;
    // Quá 15 giây mà chưa dựng xong thì thôi chờ lúc yên, kẻo tới cửa rồi mà cảnh chưa có.
    const weak = matchMedia("(pointer: coarse)").matches, due = performance.now() + 15000;
    ahead = Walk.load().then((photos) => Walk.build({ renderer, post, portrait, calm, weak, photos, breathe: (heavy) => breathe(heavy && performance.now() < due) }));
    ahead.portrait = portrait;
    ahead.catch(() => {});
    return ahead;
  }
  async function depart(start) {
    phase("walk");
    room?.setVisible(false);
    closeRack(true);
    Sound.outside();
    again.hidden = post.on = true;
    Object.assign(post.look, { pull: 0, twist: 0, blur: 0, white: 1 });
    stare = null;
    let world;
    try {
      world = await prepareWalk();
    } catch {
      return showHint("Chưa tải được đoạn tiếp theo. Tải lại trang để thử lại.");
    }
    walk = Walk.begin({ renderer, canvas, world, puzzles, pages: scene, book, magic, post, calm, hand, start, showHint, hideHint, say });
    refreshKeys();
  }
  again.textContent = D.end.again;
  again.addEventListener("click", swallow);
  // Nút bấm cũng không thoát: bị kéo tuột khỏi con trỏ rồi chui vào khe sách.
  function dragButton(seconds) {
    const box = again.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    return play(seconds, (k) => {
      const [x, y] = stare ? screen(stare.x, stare.y, stare.z) : [cx, cy];
      again.style.cssText = `opacity:${1 - ease(0.85, 1, k)};transform:translate(${(x - cx) * k}px,${(y - cy) * k}px) rotate(${-50 * k * k}deg) scale(${1 - 0.9 * k * k},${1 - 0.6 * k})`;
    }, "in").then(() => ((again.hidden = true), again.classList.remove("on")));
  }
  let flashes = null;
  const flash = () => (flashes ??= [...Pages.flash(portrait, book.W, images)].map((c) => K.texture(c)));

  /* ---------- Bấm và kéo ---------- */
  // Vùng mép trang: 1 lật tới, -1 lật lui.
  function zone() {
    const p = at(pageTop()), u = p.x / book.W;
    if (Math.abs(p.y) > 0.56) return 0;
    if (u > (portrait ? 0.74 : 0.8) && u < 1.08) return 1;
    return (portrait ? u < 0.16 && u > -0.1 : u < -0.8 && u > -1.08) ? -1 : 0;
  }
  function grabPage() {
    const p = at(pageTop()), u = p.x / book.W, side = zone(), sx = hand.px, sy = hand.py, t0 = clock;
    if (Math.abs(u) > 1.15 || Math.abs(p.y) > 0.62) return;
    let drag = null;
    grip = {
      move() {
        if (!drag) {
          const dx = hand.px - sx, dy = hand.py - sy;
          if (Math.hypot(dx, dy) < 9 || Math.abs(dx) < Math.abs(dy) * 0.5) return;
          const dir = dx < 0 ? 1 : -1;
          if ((!portrait && u * dir < 0) || (dir > 0 ? spread >= LAST : spread <= 0)) return (grip = null);
          // Kéo từ giữa trang trên điện thoại thì cho giấy đi nhanh hơn tay, vì màn hình hẹp.
          drag = dragPage(dir, p.y, sx, sy, portrait && side !== dir ? 1.6 : 1);
        }
        drag.move();
      },
      step: (dt) => drag?.step(dt),
      up() {
        if (drag) drag.up();
        else if (side && clock - t0 < 0.6) flip(side);
      },
    };
  }
  function grabItem(it) {
    puzzles.grab(it, at, hand.touch ? 0.05 : 0);
    Sound.grab();
    hideHint();
    grip = { up: () => drop(it) };
  }
  async function drop(it) {
    await puzzles.drop();
    if (!it.fixed) Sound.drop(), say("Chưa đúng chỗ.");
    refreshKeys();
  }

  /* ---------- Căn phòng gỗ & máy đĩa than (cảnh mở đầu) ---------- */
  function syncRackUI() {
    if (!rackList) return;
    [...rackList.querySelectorAll(".rec-card")].forEach((btn, i) => {
      const active = i === pickedRecord;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
      const badge = btn.querySelector(".rec-badge");
      if (badge) badge.textContent = active ? D.room.nowPlaying : "";
    });
    if (pickedRecord >= 0 && D.records[pickedRecord]) {
      const rec = D.records[pickedRecord];
      discBtn.hidden = false;
      discBtn.classList.remove("compact");
      discBtn.style.setProperty("--disc-accent", rec.ring || "#e8c893");
      discName.textContent = rec.title;
      discBtn.title = D.sound.pick;
      discBtn.classList.toggle("spinning", Sound.on && Sound.spinning);
    } else {
      discBtn.classList.add("compact");
      discName.textContent = "";
      discBtn.title = D.sound.pick;
      discBtn.classList.remove("spinning");
    }
    discBtn.setAttribute("aria-expanded", String(rackDrawerOpen || stage === "turntable"));
  }
  function openRack(asDrawer = false) {
    rackDrawerOpen = asDrawer;
    rack.hidden = false;
    rackClose.hidden = !asDrawer;
    rackSkip.hidden = asDrawer;
    syncRackUI();
    requestAnimationFrame(() => rack.classList.add("on"));
  }
  function closeRack(immediate = false) {
    rackDrawerOpen = false;
    rack.classList.remove("on");
    syncRackUI();
    if (immediate) rack.hidden = true;
    else setTimeout(() => {
      if (!rack.classList.contains("on")) rack.hidden = true;
    }, 520);
  }
  function buildRackUI() {
    if (!rackList || !D.records) return;
    rackList.innerHTML = "";
    D.records.forEach((rec, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rec-card";
      btn.style.setProperty("--rec-bg", rec.bg);
      btn.style.setProperty("--rec-ring", rec.ring);
      const art = document.createElement("div");
      art.className = "rec-art";
      const vinyl = document.createElement("span");
      vinyl.className = "rec-vinyl";
      const sleeve = document.createElement("span");
      sleeve.className = "rec-sleeve";
      const img = document.createElement("img");
      img.src = SACH_TEXTURES[rec.photo] || "";
      img.alt = rec.title;
      sleeve.appendChild(img);
      const badge = document.createElement("span");
      badge.className = "rec-badge";
      art.append(vinyl, sleeve, badge);
      const meta = document.createElement("div");
      meta.className = "rec-meta";
      meta.innerHTML = `<span class="rec-title">${rec.title}</span><span class="rec-sub">${rec.short}</span><span class="rec-time">${rec.artist} · ${rec.duration}</span>`;
      btn.append(art, meta);
      btn.addEventListener("pointerenter", () => room?.setHover(i));
      btn.addEventListener("pointerleave", () => room?.setHover(-1));
      btn.addEventListener("focus", () => room?.setHover(i));
      btn.addEventListener("blur", () => room?.setHover(-1));
      btn.addEventListener("click", () => chooseRecord(i));
      rackList.appendChild(btn);
    });
    vol.value = String(Sound.volume);
    vol.addEventListener("input", () => Sound.setVolume(vol.value));
    rackClose.addEventListener("click", () => closeRack());
    rackSkip.addEventListener("click", () => {
      closeRack();
      startQuest();
    });
    discBtn.addEventListener("click", () => {
      if (rack.classList.contains("on")) closeRack();
      else openRack(true);
    });
  }
  async function goTurntable() {
    if (stage !== "room" || !room) return;
    stage = "turntable";
    hideHint();
    Sound.setFocus("room");
    refreshKeys();
    const from = { ...eye }, to = room.views().rack;
    await play(calm ? 0.35 : 1.5, (k) => {
      for (const p in to) eye[p] = lerp(from[p], to[p], k);
    }, "soft");
    if (stage === "turntable") openRack(false);
  }
  async function chooseRecord(i) {
    if (!room || room.placing) return;
    const fromRoomFlow = stage === "turntable" || stage === "room" || stage === "cue";
    pickedRecord = i;
    Sound.prepareRecord(i);
    nameSound();
    closeRack();
    if (fromRoomFlow) {
      stage = "cue";
      toBookT = 0;
      toBookGoal = 0;
      hideHint();
      refreshKeys();
      // Đưa góc nhìn về CHÍNH GIỮA máy đĩa than sau khi kệ đĩa đã đóng
      const from = { ...eye }, to = room.views().turntable;
      play(calm ? 0.35 : 0.95, (k) => {
        for (const p in to) eye[p] = lerp(from[p], to[p], k);
      }, "soft");
    } else {
      syncRackUI();
    }
    await room.selectRecord(i, {
      quick: calm,
      manualArm: fromRoomFlow,
      onReady: () => {
        if (stage === "cue") {
          showHint(hand.touch ? D.room.placeArmTouch : D.room.placeArmHint);
          refreshKeys();
        }
      },
      onNeedle: (idx) => {
        Sound.needleDown(idx);
        nameSound();
        syncRackUI();
      },
    });
  }
  function onArmLanded(idx) {
    Sound.needleDown(idx);
    nameSound();
    syncRackUI();
    if (stage === "cue") startQuest();
  }
  function onArmParked() {
    Sound.needleUp();
    nameSound();
    syncRackUI();
  }
  // Nhạc đã chạy êm (hoặc người xem để sau): nắng tắt dần, bắt đầu đi tìm cuốn sách.
  function startQuest() {
    if (stage !== "room" && stage !== "turntable" && stage !== "cue") return;
    stage = "quest";
    closeRack();
    hideHint();
    quest.begin();
  }
  // Tìm thấy rồi: từ chỗ vừa mở mắt lướt thẳng tới cuốn sách giữa bàn.
  function goToBook() {
    if (stage !== "toBook") (stage = "toBook"), (toBookT = 0), (toBookFrom = { ...eye });
    toBookGoal = 1;
    hideHint();
    refreshKeys();
  }
  // Tới nơi mới biết sách còn khoá: cột đèn mọc lên giấu mấy con số. Mở được rồi thì tới bìa sách.
  function arriveBook() {
    if (signal.over) return arriveClosedBook();
    stage = "locked";
    toBookT = toBookGoal = 1;
    Sound.setFocus("book");
    look("cover", 0);
    signal.begin();
  }
  function arriveClosedBook() {
    stage = "closed";
    toBookT = toBookGoal = 1;
    hideHint();
    Sound.setFocus("book");
    look("cover", 0);
    refreshKeys();
    later(4.6, tease);
  }
  // Cuộn chuột hoặc vuốt để tiến lại máy đĩa và lướt sang cuốn sách.
  addEventListener("wheel", (e) => {
    if (rack.classList.contains("on")) return;
    if (stage === "room" && e.deltaY > 8) {
      e.preventDefault();
      goTurntable();
    } else if (stage === "quest") {
      e.preventDefault();
      quest.wheel(e.deltaY);
    } else if (stage === "locked") {
      e.preventDefault();
      signal.wheel(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
    }
  }, { passive: false });

  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button || grip || held) return;
    track(e);
    if (stage === "walk") return;
    if (stage === "quest") {
      roomTouchY = e.clientY;
      grip = quest.press(room.pick(hand.nx, hand.ny, camera));
      if (grip) canvas.setPointerCapture(e.pointerId);
      return cursor();
    }
    if (stage === "toBook") return;
    if (stage === "locked") {
      grip = signal.press();
      if (grip) canvas.setPointerCapture(e.pointerId);
      return cursor();
    }
    if (stage === "room" || stage === "turntable" || stage === "cue") {
      const hit = room?.pick(hand.nx, hand.ny, camera);
      if (stage === "room") goTurntable();
      else if (stage === "turntable") {
        if (hit?.kind === "sleeve") chooseRecord(hit.index);
        else if (hit && !rack.classList.contains("on")) openRack(false);
      } else {
        if (hit?.kind === "arm" && room.discLoaded && room.startArmDrag(hand.nx, hand.ny, camera)) {
          canvas.setPointerCapture(e.pointerId);
          Sound.grab();
          hideHint();
          grip = {
            move: () => room.moveArmDrag(hand.nx, hand.ny, camera),
            up: () => room.endArmDrag({ onNeedle: onArmLanded, onPark: onArmParked }),
          };
          canvas.style.cursor = "grabbing";
        } else if (hit?.kind === "sleeve") {
          chooseRecord(hit.index);
        }
      }
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (stage === "closed") grabCover();
    else if (stage === "reading") {
      const it = puzzles.pick(at, hand.touch ? 0.03 : 0.004);
      it ? grabItem(it) : grabPage();
    }
    cursor();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!e.isPrimary) return;
    track(e);
    if (grip) {
      grip.move?.();
      cursor();
      return;
    }
    if (stage === "quest" && roomTouchY !== null && e.pointerType !== "mouse") {
      quest.wheel(roomTouchY - e.clientY);
      roomTouchY = e.clientY;
    }
    if (stage === "room" || stage === "turntable" || stage === "cue") {
      const hit = room?.pick(hand.nx, hand.ny, camera);
      room?.setHover(hit?.kind === "sleeve" ? hit.index : -1);
      if (!hand.touch) canvas.style.cursor = hit?.kind === "arm" && room?.discLoaded ? "grab" : hit ? "pointer" : "";
      return;
    }
    cursor();
  });
  const release = (e) => {
    roomTouchY = null;
    if (!e.isPrimary || !grip) return;
    const g = grip;
    grip = null;
    g.up?.();
    cursor();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", (e) => hand.touch && !walk && e.preventDefault());
  function cursor() {
    if (hand.touch || stage === "walk") return;
    let c = "";
    if (grip) c = "grabbing";
    else if (stage === "quest") c = quest.cursor(room.pick(hand.nx, hand.ny, camera));
    else if (stage === "locked") c = signal.cursor();
    else if (stage === "closed") {
      const p = at(coverTop());
      if (p.x > 0 && p.x < book.bw + 0.08 && Math.abs(p.y) < book.bh / 2) c = "grab";
    } else if (stage === "reading") {
      const side = zone();
      if (puzzles.pick(at) || (side > 0 && canTurn()) || (side < 0 && spread > 0)) c = "grab";
    }
    canvas.style.cursor = c;
  }

  /* ---------- Bàn phím: mỗi thứ bấm được có một nút trong suốt nằm đè lên đúng chỗ ---------- */
  const screen = (x, y, z) => (v3.set(x, y, z).project(camera), [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight]);
  const around = (x, y, w, h, z) => {
    const c = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([a, b]) => screen(x + a * w, y + b * h, z)), X = c.map((p) => p[0]), Y = c.map((p) => p[1]);
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  };
  function refreshKeys() {
    const showBar = !["room", "turntable", "opening", "swallow"].includes(stage) && !(stage === "closed" && pickedRecord < 0 && !Sound.on);
    audioBar.hidden = !showBar;
    discBtn.hidden = !(pickedRecord >= 0 || showBar && ["reading", "turning", "end", "walk", "toBook"].includes(stage));
    syncRackUI();
    const list = walk ? walk.keys() : [];
    if (stage === "room" && room) {
      list.push(["turntable", "Lại gần máy đĩa than", goTurntable, () => room.boxOf("player", camera)]);
      list.push(["skipBook", "Đi tìm cuốn sách", startQuest, () => room.boxOf("lamp", camera)]);
    }
    if (stage === "cue" && room) {
      list.push(["dropArm", "Đặt kim lên đĩa than", () => room.dropArmAt(-0.62, { quick: calm, onNeedle: onArmLanded }), () => room.boxOf("arm", camera)]);
    }
    if (stage === "quest") list.push(...quest.keys());
    if (stage === "locked") list.push(...signal.keys());
    if (stage === "closed") list.push(["open", "Mở sách", openBook, () => around(book.bw / 2, 0, book.bw, book.bh, coverTop())]);
    if (stage === "reading") {
      for (const it of puzzles.loose().sort((a, b) => a.name.localeCompare(b.name))) list.push([it.name, it.label, () => carry(it), () => around(it.x, it.y, it.w, it.h, puzzles.height(it) + it.lift)]);
      const x = book.W * 0.94;
      if (spread > 0) list.push(["prev", "Lật về trang trước", () => flip(-1), () => around(portrait ? 0.03 : -x, 0, 0.07, 0.9, pageTop())]);
      if (canTurn()) list.push(["next", "Lật sang trang sau", () => flip(1), () => around(x, 0, 0.07, 0.9, pageTop())]);
    }
    const had = document.activeElement?.dataset?.key;
    keys.replaceChildren(
      ...list.map(([key, label, run, area, reach = null]) => {
        const b = document.createElement("button");
        Object.assign(b, { type: "button", textContent: label, onclick: run, onfocus: reach, area });
        b.dataset.key = key;
        return b;
      })
    );
    if (had) (keys.querySelector(`[data-key="${had}"]`) ?? keys.lastElementChild)?.focus({ preventScroll: true });
    placeKeys();
  }
  function placeKeys() {
    for (const b of keys.children) {
      const [l, t, r, d] = b.area();
      b.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${d - t}px`;
    }
  }
  function carry(it) {
    if (stage !== "reading" || grip || held) return;
    held = Object.assign(puzzles.lift(it), { it });
    Sound.grab();
    held.step(1);
    say(`Đang cầm ${it.label}. Phím mũi tên để chọn chỗ, Enter để đặt, Esc để thôi.`);
  }
  addEventListener("keydown", (e) => {
    wake(1.2);
    const go = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (held) {
      const { it } = held;
      if (go) say(held.step(go));
      else if (e.key === "Enter" || e.key === " ") {
        held = null;
        drop(it);
      } else if (e.key === "Escape") held.cancel(), (held = null), say("Đã đặt lại chỗ cũ.");
      else if (e.key !== "Tab") return;
      return e.preventDefault();
    }
    if (stage === "locked" && signal.key(e)) return e.preventDefault();
    if (go && stage === "reading" && !e.altKey && !e.ctrlKey && !e.metaKey) flip(go), e.preventDefault();
  });

  const offer = (text) => ((give.textContent = text), (give.hidden = false));
  give.addEventListener("click", () => {
    give.hidden = true;
    stage === "quest" ? quest.assist() : stage === "locked" ? signal.assist() : puzzles.recall();
  });

  /* ---------- Nút loa ---------- */
  const nameSound = () => {
    sound.setAttribute("aria-pressed", Sound.on);
    sound.title = Sound.on ? D.sound.off : D.sound.on;
    discBtn.classList.toggle("spinning", Sound.on && Sound.spinning);
  };
  sound.addEventListener("click", () => (Sound.toggle(), (pickedRecord = Sound.activeIdx), nameSound(), syncRackUI()));
  nameSound();
  buildRackUI();

  /* ---------- Dựng sách. Xoay ngang dọc điện thoại thì dựng lại, giữ nguyên những gì đã giải. ---------- */
  // Lúc đi bộ thì khung hình cao cố định, thanh địa chỉ của điện thoại thụt thò không làm giật cảnh.
  const view = () => (stage === "walk" && canvas.clientHeight ? [canvas.clientWidth, canvas.clientHeight] : [innerWidth, innerHeight]);
  function size() {
    const [w, h] = view();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
  }
  function build() {
    if (stage === "toBook") (stage = signal.over ? "closed" : "locked"), Sound.setFocus("book"); // đang lướt tới sách thì cho tới luôn
    const again = !!book, opened = stage !== "closed", needle = room?.needleOn ?? false, seeking = quest?.step ?? "idle", unlocking = signal?.save ?? null;
    if (again) {
      K.halt();
      Sound.still();
      turn = grip = held = pending = null;
      torch.on = 1;
      hideHint();
      puzzles.dispose();
      magic.dispose();
      dust.dispose();
      room?.dispose();
      book.dispose();
      flashes?.forEach((t) => t.dispose());
      flashes = null;
      scene.clear();
    }
    portrait = view()[0] / view()[1] < 0.85;
    layout = Pages.layout(portrait);
    size();
    if (ahead && !walk && ahead.portrait !== portrait) ahead = (ahead.then((w) => w.dispose()), null);
    book = Book.create(renderer, D.cover, portrait);
    const S = Math.round(clamp(innerHeight * ratio * (portrait ? 0.82 : 1.02), 1000, 1700));
    book.paint = Pages.painter(portrait, book.W, S, images);
    dust = Dust.create(renderer, book, matchMedia("(pointer: coarse)").matches);
    puzzles = Puzzles.create({
      book, images, layout, S, calm, done, placed,
      onPlace: (it, left) => ((give.hidden = true), Sound.place(it.spread, puzzles.items.filter((o) => o.goal && o.spread === it.spread).length - 1 - left, left), say(left ? `Đúng chỗ rồi. Còn ${left} ${puzzles.unit}.` : "Đủ hết rồi.")),
      onStuck: () => offer(D.giveUp),
      onSolved(k) {
        if (k === 4) return startMagic();
        say(k === 1 ? D.torn.done : k === 2 ? D.match.done.join(" ") : [...D.pairs.slots.map((s) => s.place), D.pairs.done.join(" ")].join(". "));
        refreshKeys();
        later(1.2, invite);
      },
    });
    magic = Magic.create({ book, puzzles, dust, mood, post, eye, camera, calm, phase, lid, look, say, flash, dragButton, stare: (x, y, z) => (stare = new T.Vector3(x, y, z)) });
    room = Room.create({ renderer, book, images, records: D.records, portrait, aspect: () => camera.aspect, lite: matchMedia("(pointer: coarse)").matches });
    quest = Quest.create({
      room, book, dust, eye, camera, post, portrait, calm, hand, showHint, hideHint, say,
      gripping: () => !!grip,
      letGo: () => (grip = null),
      onStep: () => ((give.hidden = true), refreshKeys(), wake(2)),
      onHelp: () => offer(D.quest.help),
      onDone: goToBook,
    });
    signal = Signal.create({
      room, book, dust, eye, camera, portrait, calm, hand, showHint, hideHint, say,
      // Chỉ hỏi chỗ đứng, máy quay vẫn ở nguyên chỗ cũ.
      coverView() {
        const p = camera.position.clone(), q = camera.quaternion.clone(), v = fit(layout.views.cover);
        camera.position.copy(p);
        camera.quaternion.copy(q);
        camera.updateMatrixWorld();
        return v;
      },
      gripping: () => !!grip,
      letGo: () => (grip = null),
      onStep: () => ((give.hidden = true), refreshKeys(), wake(2)),
      onHelp: () => offer(D.quest.help),
      onDone: arriveClosedBook,
    });
    if (!["room", "turntable", "cue", "quest", "locked"].includes(stage)) signal.skip();
    if (["room", "turntable", "cue"].includes(stage)) {
      // Mới mở trang thì phòng còn tối, rồi nắng quét dần qua mặt bàn.
      if (!again) room.tune({ gold: 0, lamp: 0, sweep: calm ? 0 : 0.55 });
      room.tune({ gold: 1, lamp: 0.6, sweep: 0 }, again ? 0 : calm ? 0.6 : 4.2);
      quest.hide();
    }
    else room.tune({ moon: 1, lamp: 1 }), stage === "quest" || quest.skip();
    if (["cue", "quest", "locked"].includes(stage)) room.restore(pickedRecord, needle || stage !== "cue");
    room.setVisible(stage !== "walk");
    scene.add(book.table, room.group, book.group, dust.points, magic.group);
    if (stage === "walk") {
      // Xoay màn hình hoặc mất ngữ cảnh đồ hoạ lúc đang đi: dựng lại thế giới bên kia rồi thay vào chỗ cũ.
      if (!walk) return depart(6);
      ahead = null;
      const mine = prepareWalk();
      return mine.then((world) => (mine === ahead ? walk.swap(world, scene, book, magic, puzzles) : world.dispose()));
    }
    if (["magic", "closing", "end", "swallow"].includes(stage)) {
      // Xoay màn hình giữa lúc phép thuật đang chạy: dựng thẳng trang kết.
      stare = null;
      spread = 5;
      magic.calmDown();
      magic.settleEnd();
      look("end", 0);
      return phase("end");
    }
    if (["room", "turntable", "cue", "quest", "locked"].includes(stage)) {
      book.prepare([0, 1]);
      book.phi = 0;
      book.show(0);
      Object.assign(eye, stage === "room" ? room.views().room : stage === "turntable" ? room.views().rack : stage === "locked" ? fit(layout.views.cover) : room.views().turntable);
      if (stage === "quest") again || seeking !== "idle" ? quest.resume(seeking) : quest.begin();
      if (stage === "locked") unlocking ? signal.resume(unlocking) : signal.begin();
      if (stage === "cue") showHint(hand.touch ? D.room.placeArmTouch : D.room.placeArmHint);
      aim(eye);
      for (const it of puzzles.items) renderer.initTexture(it.u.uMap.value);
      renderer.compile(scene, camera);
      dress(!again);
      refreshKeys();
      if (stage === "room") later(1.1, () => stage === "room" && showHint(hand.touch ? D.room.swipeEnter : D.room.enterHint));
      return;
    }
    book.prepare([0, 1]);
    book.phi = opened ? PI : 0;
    book.show(spread);
    look(opened ? viewOf(spread) : "cover", 0);
    aim(eye);
    for (const it of puzzles.items) renderer.initTexture(it.u.uMap.value);
    renderer.compile(scene, camera);
    if (opened) arrive(spread);
    else refreshKeys(), later(4.6, tease);
  }
  // Vẽ nháp một khung có đủ những món còn giấu trong phòng (đĩa than, hạt bụi, những thứ nằm ngoài khung hình), rồi cho kệ đĩa với
  // thanh âm thanh hiện ra mờ tịt vài khung. Card đồ hoạ chuẩn bị xong từ lúc phòng còn tối, nên lần đầu chúng hiện ra không khựng.
  function dress(first) {
    const shy = [], far = [];
    room.group.traverse((o) => o.visible || shy.push(o));
    for (const part of [room.group, book.group, dust.points]) part.traverse((o) => o.frustumCulled && far.push(o));
    for (const o of shy) o.visible = true;
    for (const o of far) o.frustumCulled = false;
    room.update(0, camera, calm, 0);
    post.render(paint, camera);
    for (const o of shy) o.visible = false;
    for (const o of far) o.frustumCulled = true;
    draw();
    if (!first) return;
    const faint = [rack, sound, discBtn];
    let n = 0;
    requestAnimationFrame(function next() {
      if (!n++) {
        for (const o of faint) Object.assign(o, { hidden: false, inert: true }).style.cssText = "opacity:.01;transition:none";
        audioBar.hidden = false;
      }
      if (n < 8) return requestAnimationFrame(next);
      for (const o of faint) (o.inert = false), (o.style.cssText = "");
      rack.hidden = !rack.classList.contains("on");
      refreshKeys();
    });
  }
  let settling = 0;
  addEventListener("resize", () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      const [w, h] = view();
      if (w / h < 0.85 !== portrait) build();
      else if (walk) {
        if (Math.round(w * ratio) !== canvas.width || Math.round(h * ratio) !== canvas.height) size();
        walk.measure();
      } else {
        size();
        if (stage === "quest") quest.reframe();
        else if (stage === "locked") signal.reframe();
        else if (["room", "turntable", "cue"].includes(stage)) Object.assign(eye, room.views()[stage === "room" ? "room" : stage === "turntable" ? "rack" : "turntable"]);
        else if (stage !== "toBook") look(viewName, 0);
      }
      wake(1);
      aim(eye);
      placeKeys();
    }, 120);
  });
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", build);

  /* ---------- Vòng lặp: chỉ vẽ khi có gì đổi ---------- */
  let last = performance.now(), awake = 2, slow = 0, frames = 0;
  function wake(seconds) {
    awake = Math.max(awake, seconds);
  }
  // Một nhịp: cho mọi thứ chạy tới, trả về true nếu cần vẽ lại.
  function tick(dt) {
    clock += dt;
    awake -= dt;
    hand.fresh -= dt;
    const moving = K.busy(); // kể cả thứ vừa dừng đúng nhịp này, để khung cuối của nó vẫn được vẽ
    K.step(dt);
    Sound.tick(dt, book);
    if (walk) {
      walk.update(dt);
      if (keys.contains(document.activeElement)) placeKeys();
      return !walk.covered;
    }
    puzzles.tick(dt);
    if (pending && !grip && !held && (pending.t -= dt) <= 0) {
      const { run } = pending;
      pending = null;
      run();
    }
    if (awake <= 0 && !moving && !K.busy() && !grip && !held && !["closed", "room", "turntable", "cue", "quest", "toBook", "locked"].includes(stage) && !post.look.film) return false;
    grip?.step?.(dt);
    if (stage === "toBook" && room) {
      toBookT += (toBookGoal - toBookT) * (1 - Math.exp(-(calm ? 14 : 4.2) * dt));
      if (Math.abs(toBookGoal - toBookT) < 0.002) toBookT = toBookGoal;
      const from = toBookFrom ?? room.views().turntable, to = fit(layout.views.cover), k = ease(0, 1, toBookT);
      for (const p in to) eye[p] = lerp(from[p], to[p], k);
      eye.d += Math.sin(PI * k) * (portrait ? 0.65 : 0.48); // lượn cao nhẹ qua mặt bàn
      if (toBookT >= 0.992 && toBookGoal >= 0.99) arriveBook();
    }
    sway.x += ((calm || hand.touch ? 0 : hand.nx) - sway.x) * (1 - Math.exp(-4 * dt));
    sway.y += ((calm || hand.touch ? 0 : hand.ny) - sway.y) * (1 - Math.exp(-4 * dt));
    aim({ ...eye, yaw: eye.yaw + sway.x * 0.03, tilt: eye.tilt - sway.y * 0.022 });
    quest.update(dt);
    signal.update(dt);
    lightUp(dt);
    lensUp(dt);
    room?.update(dt, camera, calm, Sound.trackRatio);
    sweep(dt);
    dust.px.value = canvas.height / (2 * Math.tan(PI * (11 / 180)));
    dust.update(dt);
    magic.update(dt);
    puzzles.update(dt);
    if (stare) v3.copy(stare).project(camera), (post.look.x = (v3.x + 1) / 2), (post.look.y = (v3.y + 1) / 2);
    if (keys.contains(document.activeElement)) placeKeys();
    return true;
  }
  const paint = () => (walk ? walk.paint() : renderer.render(scene, camera)), draw = () => (post.on || post.look.film > 0 ? post.render(paint, walk ? null : camera) : paint());
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    last = now;
    if (Sach.frozen) return;
    if (tick(Math.min(raw, 0.05))) draw();

    // Máy yếu thì giảm độ nét chứ không giảm số khung hình. Phần đi bộ nặng hơn nên được giảm sâu hơn, kèm bớt cỏ.
    if (raw < 0.2 && !walk?.covered && ++frames > 30) slow = lerp(slow, raw, 0.05);
    const least = walk ? 0.7 : 1;
    if (slow > 1 / 40 && ratio > least) {
      ratio = Math.max(least, ratio * 0.8);
      slow = 0;
      frames = 0;
      size();
      walk?.world.thin();
    } else if (slow > 1 / 40 && !walk && !thrifty) (thrifty = true), (slow = frames = 0);
  }

  window.Sach = {};
  if (jump >= 5 && jump < 6) stage = "end";
  else if (jump > 1) (stage = "reading"), (spread = jump < 3 ? 0 : jump === 4 ? 4 : clamp(Math.round((jump - 3) * 10), 1, 4));
  else if (jump === 1) stage = "closed";
  else if (jump === 0.5) (stage = "quest"), (pickedRecord = 0);
  else if (jump === 0.7) (stage = "locked"), (pickedRecord = 0);
  else stage = "room";
  build();
  if (jump === 4) puzzles.at(4).join();
  if (jump >= 6) {
    look("cover", 0);
    await depart(Math.min(10, Math.floor(jump)));
  }
  requestAnimationFrame((t) => ((last = t), frame(t)));
  play(jump > 1 || calm ? 0.4 : 2.2, (k) => (torch.on = k));
  document.documentElement.classList.add("ready");

  window.Sach = {
    frozen: false, // chỉ chạy bằng run(), để chụp đúng từng thời điểm
    get now() {
      return { stage, spread, phi: book.phi, q: turn?.q ?? null, peel: turn?.peel ?? 0, done: [...done], placed: [...placed], view: viewName, ratio, hint: hint.classList.contains("on") ? hint.textContent : "", portrait, toBookT, pickedRecord, spinning: room?.spinning ?? false, needleOn: room?.needleOn ?? false, waitingCue: room?.waitingCue ?? false, soundOn: Sound.on, quest: quest.step, lock: signal.step, away: !!book.away, thrifty };
    },
    goTurntable,
    chooseRecord,
    armPoints: () => (room ? { head: room.armHeadPoint(camera), groove: room.platterPoint(camera, 0.24, -0.58) } : null),
    setToBook(t) {
      if (stage !== "toBook") {
        quest.skip();
        room.tune({ gold: 0, moon: 1, lamp: 1 });
        stage = "toBook";
        toBookFrom = null;
        closeRack(true);
      }
      toBookT = toBookGoal = clamp(t);
    },
    get puzzles() {
      return puzzles;
    },
    get walk() {
      return walk;
    },
    get quest() {
      return quest;
    },
    get signal() {
      return signal;
    },
    spot: (x, y, z = pageTop()) => screen(x, y, z),
    lidSpot: (r, y) => screen(r, y, coverTop()),
    pieces: () => puzzles.items.filter((it) => it.goal && it.spread === spread).map((it) => ({ name: it.name, x: it.x, y: it.y, goal: it.goal, loose: it.loose, at: screen(it.x, it.y, puzzles.height(it)), to: screen(it.goal.x, it.goal.y, puzzles.height(it) + 0.085) })),
    skip: (seconds) => puzzles.tick(seconds),
    // Tua nhanh: chạy các nhịp liên tiếp không vẽ, chỉ vẽ khung cuối.
    async run(seconds, step = 1 / 30) {
      const { port1, port2 } = new MessageChannel();
      for (let t = 0; t < seconds; t += step) {
        tick(step);
        await new Promise((next) => ((port1.onmessage = next), port2.postMessage(0)));
      }
      draw();
    },
  };
})();
