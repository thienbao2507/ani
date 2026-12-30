// Đi tìm cuốn sách: xoay chao đèn thấy dấu cáo mèo, lật hàng đĩa thấy chìa khoá, mở hộc tủ thấy cuốn sách,
// rút ra thì hụt tay một cái. Mở mắt ra vẫn căn phòng đó, đĩa vẫn quay, cuốn sách đã nằm giữa bàn.
// Bước nào cũng có ba cách qua: kéo, chạm một cái cho nó tự làm, hoặc dùng bàn phím. Đứng lâu thì chỗ cần chạm sáng lên.
// Lời gợi ý nằm ở mục "quest" trong data.js. Đồ đạc ở room.js và desk.js.
window.Quest = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, PI = Math.PI;
  const STEPS = ["seek", "lamp", "crate", "key", "lock", "pull", "fall", "wake", "done"];
  const NUDGE = 5, HELP = 20; // giây đứng yên trước khi chỗ cần chạm sáng lên, và trước khi hiện nút làm giúp

  // C: { room, book, dust, eye, camera, post, portrait, calm, hand, showHint, hideHint, say, onStep, onHelp, onDone }
  function create(C) {
    const { room, book, dust, eye, camera, post, portrait, calm, hand } = C, D = SACH_DATA.quest, { DRAWER } = Desk;
    const { solid, add, keepTexture, flat, glowMat, facingCamera, desk, sleeves, crate, mark, lamp, aimLamp, beam } = room.kit, { drawer } = desk, { LAMP, CRATE } = room;
    const light = book.light, spot = { x: 0, y: 0, z: 0.8, gain: 0.12, reach: 1.7 }; // spot: ánh sáng theo tay, main.js đọc
    let step = "idle", idle = 0, clock = 0, busy = false, helped = false, moves = 0;

    /* ---------- Góc máy ---------- */
    const { frame } = room, f = (x, y, wide, tall, tilt, yaw, z = 0.05) => frame(x, y, wide, tall, tilt, yaw, { z, roll: 0 });
    const views = {
      seek: () => (portrait ? f(-1.42, 0.42, 1.95, 3.3, 0.8, -0.03) : f(-1.0, 0.42, 4.3, 2.35, 0.84, -0.08)),
      lamp: () => (portrait ? f(-1.12, 0.86, 1.3, 2.3, 0.8, 0.02) : f(-1.66, 0.84, 3.0, 1.68, 0.8, 0.04)),
      crate: () => (portrait ? f(-2.38, 0.86, 1.0, 1.75, 0.66, 0.2, 0.16) : f(-2.36, 0.86, 1.7, 1.08, 0.66, 0.22, 0.18)),
      key: () => (portrait ? f(-2.42, 0.97, 0.86, 1.5, 0.54, 0.26, 0.2) : f(-2.4, 0.95, 1.4, 0.9, 0.56, 0.27, 0.2)),
      lock: () => (portrait ? f(0.42, -1.02, 0.72, 1.3, 1.0, 0, -0.1) : f(0.42, -1.2, 1.7, 0.98, 1.04, 0.05, -0.13)),
      pull: () => (portrait ? f(0.42, -1.6, 1.24, 2.2, 0.56, 0, -0.2) : f(0.42, -1.62, 2.3, 1.42, 0.58, 0.03, -0.2)),
      wake: () => (portrait ? f(-1.8, 0.06, 1.24, 2.5, 0.56, 0) : f(-0.3, 0.08, 4.2, 2.1, 0.62, -0.03)),
      book: () => (portrait ? f(0.31, 0.02, 0.98, 1.9, 0.46, 0.02) : null),
    };
    function glide(view, seconds, curve = "soft") {
      const from = { ...eye }, to = view, me = ++moves;
      return play(calm ? Math.min(seconds, 0.5) : seconds, (k) => {
        if (me === moves) for (const p in to) eye[p] = lerp(from[p] ?? 0, to[p], k);
      }, curve);
    }

    /* ---------- Chìa khoá đồng, tay cầm hình trái tim ----------
       Thân nằm dọc trục y (mũi chìa phía dương), răng chìa hướng xuống -z: đúng tư thế khi cắm vào ổ. */
    const key = new T.Group(), gold = solid("#d09a4a", { rough: 0.22, metal: 0.95 }), hookMat = solid("#6d5230", { rough: 0.4, metal: 0.9 });
    {
      const heart = (s) => {
        const p = new T.Path();
        p.moveTo(0, 0.030 * s);
        p.bezierCurveTo(-0.050 * s, -0.004 * s, -0.030 * s, -0.046 * s, 0, -0.020 * s);
        p.bezierCurveTo(0.030 * s, -0.046 * s, 0.050 * s, -0.004 * s, 0, 0.030 * s);
        return p;
      };
      const outline = new T.Shape(heart(1.25).getPoints(28));
      outline.holes.push(new T.Path(heart(0.78).getPoints(28)));
      const bow = new T.ExtrudeGeometry(outline, { depth: 0.006, bevelThickness: 0.0028, bevelSize: 0.0028, bevelSegments: 3, curveSegments: 20 }).translate(0, -0.03, -0.003).rotateY(PI / 2);
      add(key, bow, gold);
      const along = (points) => Desk.turned(points, 20).rotateX(-PI / 2); // tiện quanh z rồi ngả theo trục y
      add(key, along([[0, 0], [0.0068, 0.002], [0.0068, 0.008], [0.0115, 0.01], [0.0115, 0.015], [0.0068, 0.017], [0.0068, 0.021], [0.0095, 0.022], [0.0095, 0.026], [0.0062, 0.028], [0.006, 0.128], [0.0045, 0.134], [0, 0.135]]), gold);
      for (const [y, h] of [[0.098, 0.03], [0.116, 0.022]]) add(key, new T.BoxGeometry(0.0055, 0.011, h).translate(0, y, -h / 2 - 0.003), gold);
      // Sợi ruy băng xanh buộc ở tay cầm
      const satin = solid("#39508f", { rough: 0.5, both: true, velvet: 0.5 }), ribbon = new T.PlaneGeometry(0.014, 0.12, 1, 14), P = ribbon.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const t = 0.5 - P.getY(i) / 0.12, x = P.getX(i);
        P.setXYZ(i, 0.006 + Math.sin(t * 5) * 0.012 * t, -0.052 - t * 0.055, x + Math.sin(t * 6.5) * 0.02 * t + 0.01 * t);
      }
      ribbon.computeVertexNormals();
      add(key, ribbon, satin);
    }
    const hook = new T.Group();
    crate.add(hook);
    hook.position.set(0.14, room.kit.BACK, 0.262);
    add(hook, Desk.rod(0.0032, 0.034, 8).translate(0, -0.016, 0), hookMat);
    add(hook, new T.SphereGeometry(0.0055, 10, 8), hookMat, 0, -0.034, 0);
    // Treo lên móc: mũi chìa chúc xuống, mặt trái tim quay ra ngoài.
    const basis = (x, y, z) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z)));
    const HUNG = basis([0, -1, 0], [0, 0, -1], [1, 0, 0]), HELD = new T.Quaternion().setFromEuler(new T.Euler(0.5, 0.35, 0.75)), INTO = new T.Quaternion();
    room.group.add(key);
    const hungAt = new T.Vector3(), hungTurn = new T.Quaternion();
    function hang(swing = 0) {
      crate.updateMatrixWorld();
      hungAt.set(0.14, room.kit.BACK - 0.022, 0.258).applyMatrix4(crate.matrixWorld);
      crate.getWorldQuaternion(hungTurn).multiply(HUNG);
      key.quaternion.copy(hungTurn).multiply(q1.setFromAxisAngle(X, swing));
      // Tay cầm nằm ở phía -y của chìa nên phải dời thân xuống dưới móc.
      key.position.copy(hungAt).add(v1.set(0, 0.047, 0).applyQuaternion(key.quaternion));
    }
    const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
    const LOCK = new T.Vector3(DRAWER.x, DRAWER.face - 0.044, DRAWER.lock + 0.007);

    // Quầng sáng mời chạm, đặt lên bất cứ thứ gì đang cần được để ý.
    const callMat = glowMat("uniform float uK; void main() { float d = dot(vU, vU), r = length(vU); gl_FragColor = vec4(1., .70, .32, ((exp(-d * 4.) - .018) * .34 + smoothstep(.05, .0, abs(r - .62)) * .05) * uK); }", { uK: { value: 0 } }, false);
    const call = add(room.group, new T.PlaneGeometry(1, 1), callMat);
    call.renderOrder = 60;

    /* ---------- Cuốn sách nằm trong hộc, kèm một cành phi yến ép ---------- */
    const sprig = Flower.sprig(900, 11, { bend: 0.14 }), leaf = flat(sprig, 0.94 * (sprig.width / sprig.height), 0.94, 0, 0, 0.012, 0);
    leaf.children.forEach((m) => {
      // Trong hộc thì không đọc bóng của mặt bàn.
      for (const n of Object.keys(book.unseen)) if (m.material.uniforms[n]) m.material.uniforms[n] = book.unseen[n];
    });
    leaf.removeFromParent();
    drawer.add(leaf);
    leaf.position.set(DRAWER.x + book.bw / 2 + 0.03, DRAWER.face + DRAWER.d * 0.52, DRAWER.floor + 0.02);
    leaf.rotation.z = -0.1;
    const nest = new T.Vector3(DRAWER.x - book.bw / 2, DRAWER.face + DRAWER.d / 2 + 0.005, DRAWER.floor + 0.014), pose = { rise: 0, tip: 0, spin: 0 };
    function lay() {
      const { group } = book, { rise, tip, spin } = pose;
      group.position.set(nest.x, nest.y + drawer.position.y - rise * 0.34, nest.z + rise * 0.5);
      group.rotation.set(-tip, 0, spin);
    }
    // Đặt sách lên bàn (hoặc cất vào hộc). Lúc chưa ở trên bàn thì bóng và lớp chạm của nó cũng không có.
    const near01 = book.tableUniforms.uNear;
    function settle(away) {
      near01.value = 1;
      book.away = away;
      if (away) lay();
      else book.group.position.set(0, 0, 0), book.group.rotation.set(0, 0, 0);
      book.update();
    }

    /* ---------- Ải 1: chao đèn ---------- */
    const aim = { x: LAMP.x - 0.02, y: LAMP.y, tx: LAMP.x - 0.02, ty: LAMP.y, lit: 0, held: 0 };
    // Chỗ khắc hình trên thùng đĩa.
    const markAt = new T.Vector3(CRATE.x - Math.sin(CRATE.rot) * room.kit.FRONT, CRATE.y + Math.cos(CRATE.rot) * room.kit.FRONT, room.kit.FRONT_H / 2);
    const glowOf = (k, pulse) => {
      mark.uniforms.uCut.value.y = 0.001 + 2.6 * k;
      mark.uniforms.uGlow.value.setRGB(1.5 * k * pulse, 0.72 * k * pulse, 0.2 * k * pulse);
    };
    function lampStep(dt) {
      const k = 1 - Math.exp(-(calm ? 12 : 5.5) * dt);
      aim.x += (aim.tx - aim.x) * k;
      aim.y += (aim.ty - aim.y) * k;
      const dx = aim.x - LAMP.x, dy = aim.y - LAMP.y, far = Math.hypot(dx, dy), tilt = clamp(Math.atan(far / LAMP.bulb) * 0.66, 0, 0.74), t = tilt / 0.74;
      if (far > 1e-3) aimLamp(dx, dy, tilt);
      light.uLampK.value.set(lerp(0.42, 0.79, t), lerp(0.33, 0.56, t), 0.075, 0);
      // Đèn rọi trúng mặt trước thùng tới đâu thì hình khắc nổi lên tới đó.
      const mx = markAt.x - LAMP.x, my = markAt.y - LAMP.y, off = far > 0.02 ? Math.acos(clamp((dx * mx + dy * my) / (far * Math.hypot(mx, my)), -1, 1)) : 3;
      const hit = ease(0.62, 0.16, off) * ease(0.34, 0.62, tilt);
      aim.lit += (hit - aim.lit) * (1 - Math.exp(-6 * dt));
      return hit;
    }
    function point(x, y) {
      (aim.tx = clamp(x, -3.3, 1.4)), (aim.ty = clamp(y, -1, 2.2));
    }

    /* ---------- Từng bước ---------- */
    function enter(name) {
      step = name;
      idle = 0;
      helped = false;
      C.onStep(name);
    }
    const tell = (text) => (C.showHint(text), C.say(text));

    function begin() {
      settle(true);
      hang();
      enter("seek");
      room.tune({ gold: 0, moon: 1, lamp: 1 }, calm ? 1.5 : 5.5);
      glide(views.seek(), 4.6);
      wait(calm ? 0.3 : 1.6).then(() => step === "seek" && tell(D.seek));
    }
    async function toLamp() {
      if (step !== "seek") return;
      enter("lamp");
      C.hideHint();
      await glide(views.lamp(), 2);
      if (step === "lamp" && idle > 0.6) tell(D.lamp);
    }
    // Thấy dấu rồi: đèn giữ nguyên chỗ đó, máy quay lại gần thùng đĩa.
    async function found() {
      enter("crate");
      busy = true;
      point(markAt.x, markAt.y);
      C.hideHint();
      Sound.quest("found");
      const from = aim.lit;
      play(1.1, (k) => (aim.lit = lerp(from, 1, k)));
      await wait(calm ? 0.2 : 0.55);
      await glide(views.crate(), 1.9);
      busy = false;
      if (step === "crate") tell(D.crate);
    }
    // Lật bốn tấm bìa về phía trước như lật đĩa ngoài tiệm.
    async function flip(from = 0) {
      if (step !== "crate" || busy) return;
      busy = true;
      C.hideHint();
      const start = sleeves.map((s) => s.nod);
      sleeves.forEach((s, i) =>
        wait((calm ? 0.02 : 0.11) * i).then(() => {
          Sound.quest("flip", i);
          play(calm ? 0.2 : 0.5, (k) => (s.nod = lerp(start[i], 1, k)), "out");
        })
      );
      wait(0.25).then(() => glide(views.key(), 1.3));
      await wait(calm ? 0.5 : 1.05);
      enter("key");
      busy = false;
      swing = 1;
      Sound.quest("glint");
      tell(D.key);
    }
    let swing = 0, carry = null; // carry: chìa đang ở ngoài móc { depth, x, y, turn }
    // Cầm chìa lên: máy quay tự lướt tới hộc tủ, chìa vẫn nằm yên dưới ngón tay.
    async function take() {
      if (step !== "key" || busy) return;
      enter("lock");
      C.hideHint();
      Sound.quest("take");
      v1.copy(key.position).project(camera);
      carry = { nx: v1.x, ny: v1.y, tx: v1.x, ty: v1.y, k: 0, depth: camera.position.distanceTo(key.position), from: key.quaternion.clone() };
      for (const s of sleeves) play(0.9, (k) => (s.nod = 1 - k));
      await glide(views.lock(), 2.1);
      if (step === "lock" && !busy) tell(D.lock);
    }
    function holdKey(dt) {
      const c = carry, near = 1 - Math.exp(-14 * dt);
      c.k = Math.min(1, c.k + dt / (calm ? 0.4 : 1.5));
      if (!C.gripping()) {
        // Buông tay giữa chừng thì chìa lơ lửng chờ, bên cạnh ổ khoá.
        (c.tx = lerp(c.tx, portrait ? 0.46 : 0.26, 1 - Math.exp(-1.8 * dt))), (c.ty = lerp(c.ty, portrait ? -0.5 : -0.36, 1 - Math.exp(-1.8 * dt)));
      }
      c.nx += (c.tx - c.nx) * near;
      c.ny += (c.ty - c.ny) * near;
      v1.copy(LOCK).setY(LOCK.y - 0.34);
      const depth = lerp(c.depth, camera.position.distanceTo(v1), ease(0, 1, c.k));
      v2.set(c.nx, c.ny + (calm ? 0 : Math.sin(clock * 1.7) * 0.008), 0.5).unproject(camera).sub(camera.position).normalize();
      key.position.copy(camera.position).addScaledVector(v2, depth);
      // Càng gần ổ khoá thì chìa càng tự xoay cho đúng chiều.
      const close = ease(0.42, 0.06, toLockPx() / Math.min(innerWidth, innerHeight)) * ease(0.7, 1, c.k);
      q1.copy(c.from).slerp(HELD, ease(0, 0.6, c.k)).slerp(INTO, close);
      key.quaternion.slerp(q1, 1 - Math.exp(-10 * dt));
      if (C.gripping() && c.k > 0.85 && toLockPx() < Math.min(innerWidth, innerHeight) * 0.075) insert();
    }
    const screen = (p) => (v2.copy(p).project(camera), [((v2.x + 1) / 2) * innerWidth, ((1 - v2.y) / 2) * innerHeight]);
    // Mũi chìa cách lỗ khoá bao nhiêu điểm ảnh trên màn hình.
    function toLockPx() {
      const [ax, ay] = screen(v1.set(0, 0.1, 0).applyQuaternion(key.quaternion).add(key.position)), [bx, by] = screen(LOCK);
      return Math.min(Math.hypot(ax - bx, ay - by), Math.hypot(hand.px - bx, hand.py - by) + (C.gripping() ? 0 : 1e4));
    }
    async function insert() {
      if (step !== "lock" || busy) return;
      busy = true;
      C.hideHint();
      C.letGo();
      const c = carry;
      if (c.k < 0.85) await wait((1 - c.k) * 1.4); // máy quay còn đang lướt tới
      carry = null;
      const p0 = key.position.clone(), r0 = key.quaternion.clone(), front = LOCK.clone().setY(LOCK.y - 0.19), inside = LOCK.clone().setY(LOCK.y - 0.052);
      await play(calm ? 0.25 : 0.42, (k) => (key.position.lerpVectors(p0, front, k), key.quaternion.slerpQuaternions(r0, INTO, k)));
      Sound.quest("keyIn");
      await play(calm ? 0.2 : 0.34, (k) => key.position.lerpVectors(front, inside, k), "in");
      await wait(0.16);
      Sound.quest("keyTurn");
      await play(calm ? 0.25 : 0.5, (k) => key.quaternion.setFromAxisAngle(Y, k * PI * 0.5), "soft");
      drawer.attach(key);
      Sound.quest("unlock");
      await play(0.16, (k) => (drawer.position.y = -0.035 * k), "out");
      await wait(calm ? 0.05 : 0.22);
      open();
    }
    async function open() {
      Sound.quest("drawer");
      glide(views.pull(), 2);
      await play(calm ? 0.5 : 1.75, (k) => {
        drawer.position.y = lerp(-0.035, -0.92, k);
        lay();
      }, "soft");
      enter("pull");
      busy = false;
      tell(D.pull);
    }
    // Kéo sách lên. Đi được hơn nửa thì trượt tay.
    function tug(k) {
      if (step !== "pull" || busy) return;
      const e = ease(0, 1, k) * 0.7 + k * 0.3;
      Object.assign(pose, { rise: 0.34 * e, tip: 0.22 * e, spin: -0.05 * e });
      drawer.position.y = -0.92 - 0.05 * e;
      lay();
      if (k > 0.62) slip();
    }
    async function autoTug() {
      if (step !== "pull" || busy) return;
      C.hideHint();
      Sound.quest("tug");
      const from = pose.rise / 0.34;
      await play(calm ? 0.4 : 1, (k) => step === "pull" && tug(lerp(from, 0.66, k)), "soft");
    }

    /* ---------- Hụt tay một cái ---------- */
    async function slip() {
      enter("fall");
      busy = true;
      C.hideHint();
      C.letGo();
      const { look } = post, start = { ...pose }, d0 = drawer.position.y;
      const me = ++moves; // máy quay từ đây theo cú ngã, tới lúc nhắm mắt thì thôi
      const e0 = { ...eye }, puffAt = (n, z) => {
        for (let i = 0; i < n; i++) dust.puff(DRAWER.x + (Math.random() - 0.5) * 0.8, -1.7 + (Math.random() - 0.5) * 0.8, z, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 2, { spread: 0.2, seconds: 1.6 });
        for (let i = 0; i < 5; i++) dust.cloud(DRAWER.x + (Math.random() - 0.5) * 0.7, -1.7 + (Math.random() - 0.5) * 0.6, z, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
      };
      Sound.quest("slip");
      if (calm) await play(0.9, (k) => (look.lids = k));
      else {
        puffAt(18, -0.1);
        play(0.5, (k) => (look.haze = 0.55 * k), "out");
        // Hộc tủ trượt hết ray, cuốn sách bật lên, cả khung hình ngả ra sau rồi nghiêng nhẹ một nhịp.
        play(0.34, (k) => (drawer.position.y = lerp(d0, -1.12, k)), "out");
        play(0.62, (k) => {
          if (me !== moves) return;
          Object.assign(pose, { rise: lerp(start.rise, 1.05, k), tip: lerp(start.tip, 0.75, k), spin: lerp(start.spin, 0.3, k) });
          lay();
        }, "out");
        play(0.62, (k) => {
          if (me !== moves) return;
          const sway = Math.sin(k * PI * 1.15);
          eye.roll = 0.17 * sway + 0.05 * k;
          eye.y = e0.y + 0.2 * k;
          eye.z = e0.z + 0.3 * k * k;
          eye.tilt = e0.tilt + 0.3 * k * k;
          eye.d = e0.d * (1 + 0.1 * k);
          eye.x = e0.x + 0.05 * sway;
        }, "line");
        await wait(0.2);
        await play(0.4, (k) => (look.lids = k), "in");
      }
      asleep();
      await wait(calm ? 0.5 : 0.95);
      wakeUp();
    }
    // Trong lúc nhắm mắt: dọn lại căn phòng, sách treo ngay trên mặt bàn chờ rơi nốt.
    function asleep() {
      drawer.position.y = -0.3;
      glowOf((aim.lit = 0), 0);
      point(LAMP.x - 0.25, LAMP.y - 0.4);
      sleeves.forEach((s) => (s.nod = 0));
      settle(false);
      book.group.visible = false;
      near01.value = 0;
      Object.assign(eye, views.wake(), { roll: calm ? 0 : -0.025 });
      moves++;
    }
    async function wakeUp() {
      enter("wake");
      const { look } = post, g = book.group, dazed = { k: 1 };
      blurred = dazed;
      // Mở mắt hai nhịp: hé, nhíu lại, rồi mở hẳn. Lúc đầu còn nhoè, sau mới rõ dần.
      const lids = (a, b, s, c) => play(calm ? s * 0.6 : s, (k) => (look.lids = lerp(a, b, k)), c);
      play(calm ? 0.5 : 2.6, (k) => (look.haze = lerp(look.haze, 0, k * k)));
      play(calm ? 0.3 : 1.9, (k) => (dazed.k = 1 - k)).then(() => blurred === dazed && (blurred = null));
      play(calm ? 0.1 : 2.2, (k) => (eye.roll = lerp(calm ? 0 : -0.025, 0, k)));
      if (calm) await lids(1, 0, 1);
      else {
        await lids(1, 0.56, 0.42, "out");
        await lids(0.56, 0.86, 0.2);
        lids(0.86, 0, 0.95, "soft");
        await wait(0.42);
      }
      if (portrait && !calm) await wait(0.5), glide(views.book(), 1.5), await wait(0.55);
      // Cuốn sách rơi nốt đoạn cuối xuống đúng ô bụi còn chừa.
      g.visible = true;
      await play(calm ? 0.3 : 0.3, (k) => {
        near01.value = k;
        g.position.set(0, 0, 0.42 * (1 - k));
        g.rotation.set(0.06 * (1 - k), -0.05 * (1 - k), 0.05 * (1 - k));
      }, "in");
      landed();
      if (!calm) play(0.34, (k) => (g.position.z = 0.012 * Math.sin(PI * k)));
      await wait(calm ? 0.2 : 0.75);
      tell(D.wake);
      await wait(calm ? 1.6 : 2.7);
      finish();
    }
    function landed() {
      const { bw, bh } = book;
      Sound.quest("land");
      for (let i = 0; i < (calm ? 0 : 46); i++) {
        const side = i % 4, t = Math.random(), x = side < 2 ? t * bw : side === 2 ? 0 : bw, y = side < 2 ? (side ? bh / 2 : -bh / 2) : (t - 0.5) * bh;
        dust.puff(x, y, 0.03, (x - bw / 2) * 1.5, y * 1.5, 2, { spread: 0.05, seconds: 2.4 });
        if (i % 4 === 0) dust.cloud(x, y, 0.02, (x - bw / 2) * 0.6, y * 0.6);
      }
    }
    function finish() {
      enter("done");
      busy = false;
      C.onDone();
    }

    /* ---------- Tay chạm ---------- */
    const v = new T.Vector3();
    const at = (z) => {
      v.set(hand.nx, hand.ny, 0.5).unproject(camera).sub(camera.position);
      const t = (z - camera.position.z) / v.z;
      return { x: camera.position.x + v.x * t, y: camera.position.y + v.y * t };
    };
    const near = (p, r) => {
      const [x, y] = screen(p);
      return Math.hypot(hand.px - x, hand.py - y) < Math.max(r * innerHeight, hand.touch ? 56 : 40);
    };
    const overBook = () => {
      const p = at(nest.z + 0.15), { x, y } = book.group.position;
      return p.x > x - 0.12 && p.x < x + book.bw + 0.12 && Math.abs(p.y - y) < book.bh / 2 + 0.12;
    };
    // Trả về thứ tay đang giữ: { move, step, up }, hoặc null.
    function press(hit) {
      idle = 0;
      if (busy) return null;
      const sx = hand.px, sy = hand.py;
      let moved = false;
      const far = () => (moved ||= Math.hypot(hand.px - sx, hand.py - sy) > 7);
      if (step === "seek") {
        toLamp();
        if (hit?.kind !== "lamp") return null;
      }
      if (step === "lamp") {
        if (hit?.kind === "lamp") Sound.quest("lamp");
        return {
          move() {
            if (!far()) return;
            idle = 0;
            C.hideHint();
            const p = at(0.02);
            point(p.x, p.y);
          },
          up() {
            if (moved) return;
            // Chạm vào đèn hay thùng đĩa thì đèn tự quay về phía thùng, chạm chỗ khác thì rọi chỗ đó.
            const p = at(0.02);
            hit?.kind === "lamp" || hit?.kind === "crate" || hit?.kind === "sleeve" ? swingOver() : point(p.x, p.y);
          },
        };
      }
      if (step === "crate" && (hit?.kind === "sleeve" || hit?.kind === "crate")) {
        let pull = 0;
        return {
          move() {
            if (!far()) return;
            idle = 0;
            pull = clamp((hand.py - sy) / (innerHeight * 0.2));
            sleeves.forEach((s, i) => (s.nod = 0.75 * clamp(pull * 1.6 - i * 0.2)));
          },
          up() {
            if (!moved || pull > 0.22) return flip();
            const from = sleeves.map((s) => s.nod);
            play(0.25, (k) => sleeves.forEach((s, i) => (s.nod = from[i] * (1 - k))));
          },
        };
      }
      if (step === "key" && (near(key.position, 0.09) || hit?.kind === "sleeve" || hit?.kind === "crate")) {
        take();
        return carryGrip();
      }
      if (step === "lock" && carry) {
        if (near(key.position, 0.12)) return carryGrip();
        if (near(LOCK, 0.1)) insert();
        return null;
      }
      if (step === "pull" && overBook()) {
        Sound.quest("tug");
        C.hideHint();
        return {
          move() {
            if (far()) (idle = 0), tug(clamp(Math.hypot(hand.px - sx, hand.py - sy) / (innerHeight * 0.3)));
          },
          up() {
            if (!moved) return autoTug();
            const from = pose.rise / 0.34;
            if (step === "pull") play(0.4, (k) => step === "pull" && !busy && tug(from * 0.6 * (1 - k)));
          },
        };
      }
      return null;
    }
    function carryGrip() {
      const c = carry, sx = hand.px, sy = hand.py, ox = c.nx - hand.nx, oy = c.ny - hand.ny;
      let moved = false;
      return {
        move() {
          moved ||= Math.hypot(hand.px - sx, hand.py - sy) > 7;
          if (!moved || !carry) return;
          idle = 0;
          C.hideHint();
          (c.tx = hand.nx + ox * 0.4), (c.ty = hand.ny + oy * 0.4);
        },
        up() {
          if (!moved && step === "lock" && c.k > 0.9) insert(); // chạm vào chìa đang chờ thì nó tự vào ổ
        },
      };
    }
    function swingOver() {
      C.hideHint();
      Sound.quest("lamp");
      point(markAt.x, markAt.y);
    }
    // Con trỏ chuột hiện hình gì.
    function cursor(hit) {
      if (busy) return "";
      if (step === "seek") return "pointer";
      if (step === "lamp") return hit?.kind === "lamp" ? "grab" : hit ? "pointer" : "";
      if (step === "crate") return hit?.kind === "sleeve" || hit?.kind === "crate" ? "grab" : "";
      if (step === "key") return near(key.position, 0.09) ? "grab" : "";
      if (step === "lock") return near(key.position, 0.12) ? "grab" : near(LOCK, 0.08) ? "pointer" : "";
      return step === "pull" && overBook() ? "grab" : "";
    }
    // Làm giúp bước đang đứng: nút "chỉ giùm", bàn phím và cuộn chuột đều gọi vào đây.
    function assist() {
      idle = 0;
      if (busy) return;
      if (step === "seek") toLamp();
      else if (step === "lamp") swingOver();
      else if (step === "crate") flip();
      else if (step === "key") take().then(() => step === "lock" && !C.gripping() && wait(0.5).then(insert));
      else if (step === "lock") insert();
      else if (step === "pull") autoTug();
    }
    const box = (p, r) => {
      const [x, y] = screen(p);
      return [x - r, y - r, x + r, y + r];
    };
    const keys = () => {
      const label = D.keys[step];
      if (!label) return [];
      const area = {
        seek: () => room.boxOf("lamp", camera), lamp: () => room.boxOf("lamp", camera), crate: () => room.boxOf("crate", camera), key: () => box(key.position, 44), lock: () => box(LOCK, 44),
        pull: () => box(v1.copy(book.group.position).add(v2.set(book.bw / 2, 0, 0.1)), innerHeight * 0.2),
      }[step];
      return [[`quest-${step}`, label, assist, area]];
    };

    /* ---------- Mỗi nhịp ---------- */
    let blurred = null, wheelRun = 0, gilt = 0;
    function update(dt) {
      clock += dt;
      if (step === "idle" || step === "done") return;
      if (!C.gripping() && !busy) idle += dt;
      if (idle > HELP && !helped && D.keys[step]) (helped = true), C.onHelp();
      const wave = idle > NUDGE ? (calm ? 0.7 : 0.5 - 0.5 * Math.cos((idle - NUDGE) * 2.6)) : 0;

      // Đèn
      if (step === "seek" || step === "lamp") {
        const hit = lampStep(dt);
        aim.held = step === "lamp" && hit > 0.86 ? aim.held + dt : 0;
        if (aim.held > 0.3 && !busy) found();
        if (portrait && step === "lamp" && !travelling(moves)) eye.x += (lerp(views.lamp().x, -1.86, ease(0.1, 0.9, (LAMP.x - aim.x) / (LAMP.x - markAt.x))) - eye.x) * (1 - Math.exp(-2.4 * dt));
      } else if (step !== "fall") {
        const keep = aim.lit;
        lampStep(dt);
        aim.lit = step === "wake" ? 0 : Math.max(keep, 0);
      }
      const shown = step === "crate" || step === "key" ? 1 : step === "lock" || step === "pull" ? Math.max(0, aim.lit - dt) : aim.lit;
      if (step === "lock" || step === "pull") aim.lit = shown;
      glowOf(shown, step === "crate" ? 0.55 + 0.45 * Math.max(wave, Math.exp(-idle * 0.9)) : 0.25 + 0.5 * shown * (step === "lamp" ? 1 : 0.2));

      // Chìa
      if (["seek", "lamp", "crate", "key"].includes(step)) {
        swing = Math.max(0, swing - dt * 0.45);
        hang(calm ? 0 : Math.sin(clock * 6.2) * 0.34 * swing * swing);
      } else if (carry) holdKey(dt);
      // Đồng bắt sáng: từ lúc lộ ra tới lúc cắm vào ổ, chìa luôn sáng hơn những thứ quanh nó, thỉnh thoảng lại ánh lên.
      const shine = step === "key" || step === "lock" ? 0.10 + (calm ? 0 : 0.10 * Math.max(0, Math.sin(clock * 2.1)) ** 6) + 0.16 * wave : step === "crate" ? 0 : 0.03;
      gilt += (shine - gilt) * (1 - Math.exp(-4 * dt));
      gold.uniforms.uGlow.value.setRGB(1.5 * gilt, 0.86 * gilt, 0.3 * gilt);

      // Quầng mời chạm
      const goal = { seek: [LAMP.x, LAMP.y, LAMP.bulb - 0.05, 1.5], lamp: [LAMP.x, LAMP.y, LAMP.bulb - 0.05, 1.3], crate: [CRATE.x, CRATE.y, 0.36, 1.2], key: [key.position.x, key.position.y, key.position.z, 0.42], lock: [LOCK.x, LOCK.y - 0.03, LOCK.z, 0.44], pull: [book.group.position.x + book.bw / 2, book.group.position.y, nest.z + 0.2, 1.4] }[step];
      callMat.uniforms.uK.value += (((goal && !busy ? wave : 0) || (step === "key" && !busy ? 0.35 : 0)) - callMat.uniforms.uK.value) * (1 - Math.exp(-7 * dt));
      if (goal) call.position.set(goal[0], goal[1], goal[2]), call.scale.setScalar(goal[3]);
      facingCamera(call, camera);

      // Ánh sáng theo tay: càng vào chỗ khuất càng phải sáng hơn.
      const s = { crate: [-2.0, 0.3, 0.75, 0.9, 1.7], key: [-2.35, 0.75, 1.0, 1.9, 1.7], lock: [0.2, -2.05, 0.15, 3.0, 1.9], pull: [0.1, -2.05, 0.5, 2.5, 2.0], fall: [0.1, -2.05, 0.5, 2.5, 2.0] }[step] ?? [eye.x, eye.y, 0.8, 0.12, 1.7], n = 1 - Math.exp(-2.2 * dt);
      ["x", "y", "z", "gain", "reach"].forEach((p, i) => (spot[p] += (s[i] - spot[p]) * n));
    }
    const lastMove = { id: -1, until: 0 };
    // Máy quay còn đang lướt thì đừng giành tay lái.
    function travelling(id) {
      if (lastMove.id !== id) (lastMove.id = id), (lastMove.until = clock + 2.1);
      return clock < lastMove.until;
    }

    // Dựng lại giữa chừng: đặt mọi thứ như lúc đang chơi dở, không chạy lại phim.
    function resume(name) {
      const i = STEPS.indexOf(name), past = (s) => i >= STEPS.indexOf(s);
      room.tune({ gold: 0, moon: 1, lamp: 1 });
      hang();
      if (past("fall")) return asleep(), (book.group.visible = true), (near01.value = 1), (post.look.lids = post.look.haze = 0), finish();
      settle(true);
      if (past("crate")) point(markAt.x, markAt.y), Object.assign(aim, { x: markAt.x, y: markAt.y, lit: 1 });
      if (past("key")) sleeves.forEach((s) => (s.nod = past("lock") ? 0 : 1));
      if (past("lock")) carry = { nx: 0.3, ny: -0.3, tx: 0.3, ty: -0.3, k: 1, depth: 3, from: HELD.clone() };
      if (past("pull")) {
        carry = null;
        key.position.copy(LOCK).setY(LOCK.y - 0.052);
        key.quaternion.setFromAxisAngle(Y, PI / 2);
        drawer.attach(key);
        drawer.position.y = -0.92;
        lay();
      }
      moves++;
      Object.assign(eye, (views[name] ?? views.seek)());
      enter(name);
      tell(D[name]);
    }

    hang();
    return {
      begin, resume, press, cursor, assist, keys, update, spot,
      get step() { return step; },
      get busy() { return busy; },
      get idle() { return idle; },
      // Cuộn hoặc vuốt lên: đi tiếp nếu đang ở đoạn dẫn vào, còn lại thì như một lời nhắc.
      wheel(d) {
        if (step !== "seek" || busy) return;
        wheelRun += Math.max(0, d);
        if (wheelRun > 24) toLamp();
      },
      // Cỡ màn hình đổi mà không phải dựng lại phòng.
      reframe() {
        if (views[step] && !busy) moves++, Object.assign(eye, views[step]());
      },
      // Mắt còn mờ lúc mới tỉnh: nhoè cả khung hình.
      get daze() { return blurred?.k ?? 0; },
      // Chưa bắt đầu tìm: sách còn nằm trong hộc. skip: như thể đã tìm thấy rồi, cho các cảnh sau.
      hide: () => settle(true),
      skip() {
        settle(false);
        step = "done";
      },
      // Cho bài thử: toạ độ màn hình của những chỗ cần chạm.
      spots: () => ({ lamp: screen(v1.set(LAMP.x, LAMP.y, LAMP.bulb)), mark: screen(markAt), crate: screen(v1.set(CRATE.x, CRATE.y, 0.4)), key: screen(key.position), lock: screen(LOCK), book: screen(v1.copy(book.group.position).add(new T.Vector3(book.bw / 2, 0, 0.13))) }),
      get lit() { return aim.lit; },
    };
  }
  return { create, STEPS };
})();
