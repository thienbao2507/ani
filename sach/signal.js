// Cột đèn nở hoa và ổ khoá số. Tìm thấy sách rồi nhưng sách còn bị khoá: một cột đèn giao thông nhỏ mọc lên sau lưng nó,
// quanh cột đèn lơ lửng những đám cánh hoa, mỗi màu một đám. Nhìn thì lung tung, xoay đúng góc mới xếp lại thành một chữ số.
// Ghép các số lại là số ngày tính từ "since" (mục "signal" trong data.js) tới hôm mở trang. Vặn khoá đúng số đó thì khoá bung ra,
// cánh hoa bay lên xếp thành con số kèm lời giải nghĩa, rồi tan đi để mở sách.
// Bước nào cũng có ba cách qua: kéo, chạm, bàn phím. Đứng lâu thì có gợi ý rồi hiện nút làm giúp, giống đoạn tìm sách (quest.js).
window.Signal = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
  const { roundRect, circle, slab, brick, loft, board, puck, facing, turned, rod, lump, drum } = Desk;
  const STEPS = ["idle", "held", "grow", "spin", "dial", "open", "tell", "done"];
  const NUDGE = 5, HELP = 20, AGAIN = 8; // giây đứng yên trước khi có gợi ý, trước khi hiện nút làm giúp, và trước khi hiện lại nút sau một lần đã nhờ
  const SNAP = 4 * RAD, PULL = 10 * RAD; // lệch góc chừng nào thì coi là đứng đúng chỗ, và chừng nào thì cột đèn tự nhích vào

  // Mỗi chữ số một màu, từ trái sang phải, cũng là từ bóng trên cùng xuống. Màu thứ tư (đèn đi bộ) chỉ dùng khi đã đủ 1000 ngày.
  const HUES = [
    { css: "#f0604f", tip: "#e5392f", root: "#7a0c1a", glass: "#4c0a0e", glow: [1.0, 0.16, 0.08] },
    { css: "#f8c847", tip: "#ffc21f", root: "#d9700c", glass: "#7c4506", glow: [1.0, 0.62, 0.08] },
    { css: "#7d9df6", tip: "#3f63dc", root: "#9db6ff", glass: "#101c56", glow: [0.16, 0.34, 1.0] },
    { css: "#f3a9c6", tip: "#ef7fae", root: "#fbd3e2", glass: "#5a2038", glow: [1.0, 0.36, 0.6] },
  ];
  // Góc xoay mà mỗi đám cánh hoa xếp thành số. Cách xa nhau và không cái nào nằm sẵn ngay lúc mới hiện ra.
  const SWEET = { 3: [104, 205, 297], 4: [80, 155, 228, 300] };

  /* ---------- Con số ---------- */
  function daysSince(since, now = new Date()) {
    const [y, m, d] = since.split("-").map(Number);
    return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / 864e5);
  }
  let days = 0; // tính một lần lúc mở trang, để xoay màn hình hay qua nửa đêm giữa chừng thì số không đổi
  function theDays() {
    if (days) return days;
    const { since } = SACH_DATA.signal;
    days = daysSince(since);
    if (!(days > 99 && days < 1e4)) days = daysSince(since, new Date(`${SACH_DATA.newYear}T00:00`)); // đồng hồ máy chạy sai thì lấy theo ngày 1/1/2027
    return days;
  }

  // Nét của mười chữ số trong khung 100 x 150, đều tay để cánh hoa rải kín như nhau.
  const STROKES = [
    "M50 12C22 12 13 44 13 75C13 106 22 138 50 138C78 138 87 106 87 75C87 44 78 12 50 12Z",
    "M22 44L54 14L54 138",
    "M16 46C16 2 86 2 84 46C82 78 30 100 16 136L88 136",
    "M18 30C34 4 82 8 80 42C78 66 54 71 42 71C62 71 88 79 86 106C84 146 28 148 13 118",
    "M66 138L66 14L12 100L92 100",
    "M80 14L28 14L22 68C42 52 87 55 87 96C87 146 26 148 13 120",
    "M76 14C38 26 13 66 13 100C13 126 30 138 50 138C70 138 87 124 87 101C87 78 70 64 50 64C32 64 16 76 13 98",
    "M12 14L88 14C66 52 46 92 40 138",
    "M50 70C30 70 19 58 19 42C19 25 32 12 50 12C68 12 81 25 81 42C81 58 70 70 50 70C28 70 13 84 13 104C13 125 28 138 50 138C72 138 87 125 87 104C87 84 72 70 50 70Z",
    "M24 136C62 124 87 84 87 50C87 24 70 12 50 12C30 12 13 26 13 49C13 72 30 86 50 86C68 86 84 74 87 52",
  ];
  // Rải các điểm cách đều nhau trong nét chữ. Trả về toạ độ quanh tâm, chữ cao 1.
  function dots(digit, gap, rand) {
    const [c, g] = K.canvas(110, 160, true), out = [];
    g.translate(5, 5);
    g.lineWidth = 23;
    g.lineCap = g.lineJoin = "round";
    g.stroke(new Path2D(STROKES[digit]));
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < 12000; i++) {
      const x = rand() * 110, y = rand() * 160;
      if (px[((y | 0) * 110 + (x | 0)) * 4 + 3] > 128 && out.every(([a, b]) => (a - x) ** 2 + (b - y) ** 2 > gap * gap)) out.push([x, y]);
    }
    return out.map(([x, y]) => [(x - 55) / 150, (80 - y) / 150]);
  }

  /* ---------- Khối ---------- */
  // Gộp các khối đã đặt đúng chỗ thành một, để mỗi chất liệu chỉ tốn một lượt vẽ.
  function weld(list) {
    const pos = [], nor = [], uv = [], idx = [];
    for (const g of list) {
      const n = pos.length / 3, { position: P, normal: N, uv: U } = g.attributes;
      for (let i = 0; i < P.count; i++) pos.push(P.getX(i), P.getY(i), P.getZ(i)), nor.push(N.getX(i), N.getY(i), N.getZ(i)), uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(n + g.index.getX(i));
      else for (let i = 0; i < P.count; i++) idx.push(n + i);
      g.dispose();
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const shapeOf = (path, Kind = T.Shape) => new Kind(path.map(([x, y]) => new T.Vector2(x, y)));
  // Tấm phẳng khoét lỗ, cạnh vát. Mặt trên ở z = depth.
  function plateWith(outline, holes, depth, bevel) {
    const s = shapeOf(outline);
    for (const h of holes) s.holes.push(shapeOf([...h].reverse(), T.Path));
    return new T.ExtrudeGeometry(s, { depth: depth - bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  }
  // Lưới của một cánh hoa: dọc cánh từ 0 tới 1, ngang cánh theo bề rộng. full: đầu cánh tròn (nhỏ) hay nhọn (lớn).
  function petalGrid(wide, full, rows) {
    const at = rows, peak = 0.75 / (0.75 + full), top = peak ** 0.75 * (1 - peak) ** full, out = [], idx = [];
    at.forEach((r, i) => {
      const w = (wide * r ** 0.75 * Math.max(1 - r, 0) ** full) / top;
      for (const s of [-1, 0, 1]) out.push([r, s * w]);
      if (i) for (const c of [0, 1]) {
        const b = i * 3 + c, a = b - 3;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    return { points: out, idx };
  }
  /* Một bông: n cánh quanh nhuỵ. Cánh ghi (dọc, ngang, góc của cánh) để shader tự khép mở, nhuỵ thì ghi vị trí thật.
     aPart: 0 cánh, 1 chỉ nhị, 2 nhuỵ giữa. */
  function blossom({ n, wide, full, threads = 0, long = 0.5, heart = 0.12 }) {
    const pos = [], part = [], idx = [], grid = petalGrid(wide, full, [0.03, 0.3, 0.58, 0.8, 0.94, 1]);
    for (let k = 0; k < n; k++) {
      const b = part.length;
      for (const [r, w] of grid.points) pos.push(r, w, (k / n) * TAU), part.push(0);
      for (const i of grid.idx) idx.push(b + i);
    }
    for (let k = 0; k < threads; k++) {
      const a = k * 2.4, lean = 0.25 + 0.5 * ((k * 0.618) % 1), c = Math.cos(a) * lean, s = Math.sin(a) * lean, h = long * (0.8 + 0.4 * ((k * 0.37) % 1)), t = 0.018, b = part.length;
      for (const [x, y, z, p] of [[-s * t, c * t, 0.05, 1], [s * t, -c * t, 0.05, 1], [c * h, s * h, h, 1], [c * h - 0.05, s * h, h + 0.02, 2], [c * h + 0.05, s * h, h + 0.02, 2], [c * h, s * h + 0.05, h + 0.07, 2]]) pos.push(x, y, z), part.push(p);
      idx.push(b, b + 1, b + 2, b + 3, b + 4, b + 5);
    }
    if (heart) {
      const b = part.length;
      pos.push(0, 0, heart * 1.1), part.push(2);
      for (let j = 0; j < 7; j++) pos.push(Math.cos((j / 7) * TAU) * heart, Math.sin((j / 7) * TAU) * heart, 0.03), part.push(2);
      for (let j = 0; j < 7; j++) idx.push(b, b + 1 + j, b + 1 + ((j + 1) % 7));
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("aPart", new T.Float32BufferAttribute(part, 1));
    g.setIndex(idx);
    return g;
  }

  /* ---------- Vật liệu cánh hoa ---------- */
  // Cánh mỏng nên sáng cả hai mặt, gốc và ngọn khác màu, có gân. vLit: phần tự phát sáng.
  const PETAL_FRAG = `
    varying vec3 vP, vN, vRoot, vTip; varying vec2 vQ; varying float vPart, vLit, vOdd;
    uniform vec3 uThread, uHeart;
    ${K.NOISE} ${K.LIGHT}
    void main() {
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), spec;
      vec3 c = mix(vRoot, vTip, smoothstep(.02, .52, vQ.x)); float side = abs(vQ.y), vein = sin(side * 64. - vQ.x * 9.) * .5 + .5;
      c *= (1. - .07 * vein * smoothstep(.12, .4, vQ.x) * smoothstep(1., .7, vQ.x) - .16 * exp(-side * side * 900.) * smoothstep(1., .3, vQ.x)) * (.80 + .22 * vQ.x) * (.84 + .32 * vOdd); // gân tơ và sống giữa
      c = mix(c, vec3(1.), .13 * smoothstep(.72, 1., vQ.x)); // mép cánh nhạt hơn
      c = mix(c, vPart > 1.5 ? uHeart : uThread, step(.5, vPart));
      vec3 dif = lit(vP, N, V, .62, .035, 1., .9, spec), base = lin(c);
      vec3 through = (uTorchC.rgb * torchAt(vP) * .30 + uAmbient * 1.2); // ánh sáng xuyên qua cánh từ phía sau
      float rim = pow(1. - abs(dot(N, V)), 2.);
      vec3 o = base * (dif * .95 + through) + spec * .22 + base * rim * .10;
      float fold = dot(N, normalize(V + vec3(-.55, .25, .62))); // sáng nghiêng từ phía trên, cho cánh có khối
      o += base * vLit * mix(1.35, .8, smoothstep(0., .8, vQ.x)) * (.34 + .86 * smoothstep(-.15, 1., fold)) + vTip * vTip * vLit * .07;
      gl_FragColor = show(o, 1.);
    }`;
  const BLOOM_VERT = `
    attribute float aPart; attribute vec4 aAt, aDir; attribute vec3 aOdd; // aAt: chỗ mọc và cỡ, aDir: hướng mặt hoa và độ xoay, aOdd: nở trễ, đậm nhạt, ngả
    uniform float uOpen, uLit, uBud; uniform vec4 uForm; uniform vec3 uRoot, uTip; // uForm: khép, mở, cong ngược ra, khum
    varying vec3 vP, vN, vRoot, vTip; varying vec2 vQ; varying float vPart, vLit, vOdd;
    void main() {
      float k = clamp(uOpen * 1.7 - aOdd.x * .7, 0., 1.); k = k * k * (3. - 2. * k); vec3 p, n;
      if (aPart < .5) {
        float r = position.x, w = position.y, L = mix(uForm.x, uForm.y + aOdd.z * .22, k) - uForm.z * r * k; vec2 e = vec2(cos(position.z), sin(position.z)), s = vec2(-e.y, e.x);
        vec3 shut = vec3(e * (.03 + .30 * sin(3.1416 * min(r * .94 + .03, 1.))) + s * w * .55, r * 1.15), wide = vec3(e * r * cos(L) + s * w, r * sin(L) + uForm.w * w * w); // khép: bụng nụ phình, đầu chụm
        p = mix(shut, wide, k);
        n = normalize(mix(vec3(e + s * w * 1.4, .25), cross(vec3(e * cos(L), sin(L)), vec3(s, 2. * uForm.w * w)), k));
        vQ = vec2(r, w);
      } else { p = position * mix(.2, 1., k); n = normalize(vec3(position.xy, .25)); vQ = vec2(1., 0.); }
      vec3 z = normalize(aDir.xyz), x = normalize(cross(vec3(.13, .21, .97), z)), y = cross(z, x); float c = cos(aDir.w), d = sin(aDir.w); mat3 B = mat3(x * c + y * d, y * c - x * d, z);
      vec4 w = modelMatrix * vec4(aAt.xyz + B * p * aAt.w * mix(uBud, 1., k), 1.);
      vP = w.xyz; vN = mat3(modelMatrix) * (B * n); vRoot = uRoot; vTip = uTip; vPart = aPart; vOdd = aOdd.y; vLit = uLit * (.35 + .65 * k);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LOOSE_VERT = `
    attribute vec2 aHue; uniform vec3 uRoots[4], uTips[4]; uniform float uGlows[4]; // aHue: màu thứ mấy, đậm nhạt
    varying vec3 vP, vN, vRoot, vTip; varying vec2 vQ; varying float vPart, vLit, vOdd;
    void main() {
      int i = int(aHue.x + .5); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * (mat3(instanceMatrix) * normal);
      vQ = uv; vRoot = uRoots[i]; vTip = uTips[i]; vPart = 0.; vOdd = aHue.y; vLit = uGlows[i];
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;

  // C: { room, book, dust, eye, camera, portrait, calm, hand, coverView, showHint, hideHint, say, gripping, letGo, onStep, onHelp, onDone }
  function create(C) {
    const { room, book, dust, eye, camera, portrait, calm, hand, say } = C, D = SACH_DATA.signal, { solid, add, keep, keepTexture, glowMat, facingCamera, cast, desk } = room.kit;
    const $ = (s) => document.querySelector(s), tally = $("#tally"), meaning = $("#meaning"), { light } = book;
    const total = theDays(), code = [...String(total)].map(Number), N = code.length, sweet = SWEET[N].map((a) => a * RAD), hues = HUES.slice(0, N);
    const rand = K.random(41), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m1 = new T.Matrix4(), size1 = new T.Vector3();
    const AT = { x: book.bw / 2, y: 0.69 }; // chỗ cột đèn mọc lên: ngay sau mép trên cuốn sách, giữa sách và phong bì
    const spot = { x: AT.x, y: 0.1, z: 0.42, gain: 2.3, reach: 1.15, tint: [1, 0.74, 0.48] }; // ánh sáng theo tay ở main.js đọc từ đây
    let step = "idle", idle = 0, clock = 0, busy = false, helped = false, patience = HELP, moves = 0, near = 1, nearGoal = 1, over = false, focus = 0;

    /* ---------- Góc máy ---------- */
    const { frame } = room, f = (x, y, z, wide, tall, tilt, yaw = 0) => frame(x, y, wide, tall, tilt, yaw, { z, roll: 0 });
    const views = {
      spin: () => (portrait ? f(AT.x, 0.5, 0.81, 0.71, 1.4, 1.12) : f(AT.x, 0.5, 0.74, 2.2, 1.46, 1.12)),
      dial: () => (portrait ? f(AT.x, 0.0, 0.17, 0.11 + 0.5 * (PW / 0.45), 0.7, 0.46) : f(AT.x, 0.0, 0.17, 0.9, 0.52, 0.48)),
    };
    // Đứng ở góc máy này thì mắt nằm đâu, phải, trên và phía trước là hướng nào (cùng công thức với aim() trong main.js).
    function stand(v) {
      const E = new T.Vector3(v.x + v.d * Math.sin(v.yaw) * Math.cos(v.tilt), v.y - v.d * Math.sin(v.tilt), v.z - 0.05 + v.d * Math.cos(v.tilt) * Math.cos(v.yaw));
      const F = new T.Vector3(v.x, v.y, v.z).sub(E).normalize(), R = new T.Vector3().crossVectors(F, new T.Vector3(0, 1, 0)).normalize();
      return { E, F, R, U: new T.Vector3().crossVectors(R, F) };
    }
    function glide(to, seconds, curve = "soft") {
      const from = { ...eye }, me = ++moves;
      return play(calm ? Math.min(seconds, 0.5) : seconds, (k) => {
        if (me === moves) for (const p in to) eye[p] = lerp(from[p] ?? 0, to[p], k);
      }, curve);
    }

    /* ==================== Cột đèn ==================== */
    const post = new T.Group(), HEAD_Z = [1.03, 0.81, 0.59];
    post.position.set(AT.x, AT.y, 0);
    post.visible = false;
    room.group.add(post);
    const { brass, wood } = desk, chrome = solid("#dcd8d0", { rough: 0.15, metal: 1 }), shell = solid("#262b2e", { rough: 0.36, metal: 0.35 }), enamel = solid("#c98d25", { rough: 0.3 }), black = solid("#0f0f11", { rough: 0.42, both: true }), cable = solid("#121214", { rough: 0.6 });
    // Đế là hộp nhạc bằng gỗ, đai đồng, có chìa lên dây cót. Trên mặt là một ụ rêu.
    const foot = new T.Group();
    post.add(foot);
    add(foot, turned([[0.11, 0], [0.122, 0.004], [0.126, 0.014], [0.123, 0.026], [0.123, 0.026], [0.116, 0.03], [0.116, 0.044], [0.123, 0.047], [0.123, 0.047], [0.122, 0.056], [0.112, 0.062], [0, 0.062]], 64), wood(0, 7.7, { rough: 0.34 }));
    add(foot, weld([
      turned([[0.1165, 0.0305], [0.1185, 0.032], [0.1185, 0.042], [0.1165, 0.0435]], 64),
      rod(0.0042, 0.034, 10).rotateZ(PI / 2).translate(0.135, 0, 0.037), new T.TorusGeometry(0.0105, 0.0034, 8, 20).rotateY(PI / 2).rotateX(PI / 2).translate(0.156, 0.0125, 0.037), new T.TorusGeometry(0.0105, 0.0034, 8, 20).rotateY(PI / 2).rotateX(PI / 2).translate(0.156, -0.0125, 0.037),
    ]), brass);
    const moss = [[0.108, 0.058]];
    for (let i = 1; i <= 7; i++) moss.push([0.108 * Math.cos((i / 7) * PI * 0.5), 0.058 + 0.034 * Math.sin((i / 7) * PI * 0.5)]);
    add(foot, turned(moss, 40), solid("#2f4a22", { rough: 0.95, velvet: 1.4 }));
    cast(foot, [drum(0.122, 0.06), drum(0.09, 0.03, 0, 0, 0.06, 0.05, 14)], ["table"]);
    // Cột mạ crôm: kéo dài dần khi mọc lên.
    const mast = new T.Group();
    mast.position.z = 0.06;
    post.add(mast);
    add(mast, weld([rod(0.0135, 1.12, 22).rotateX(PI / 2).translate(0, 0, 0.56), turned([[0.0135, 0], [0.02, 0.003], [0.02, 0.012], [0.0135, 0.016]], 22).translate(0, 0, 1.105)]), chrome);
    add(mast, weld([turned([[0, 0], [0.012, 0.002], [0.019, 0.012], [0.0215, 0.022], [0.019, 0.032], [0.01, 0.042], [0, 0.044]], 24).translate(0, 0, 1.118)]), brass);
    cast(mast, [new T.CylinderGeometry(0.0145, 0.0145, 1.13, 8).rotateX(PI / 2).translate(0, 0, 0.565)], ["table"]);

    /* ----- Ba bóng: vỏ đậm, mặt men vàng khoét lỗ tròn, kính màu, vành che nắng ----- */
    const W = 0.2, DEEP = 0.115, BACK = -0.024, FACE = BACK - DEEP, HOLE = 0.069;
    const hood = (() => {
      // Vành che: nửa ống úp phía trên, miệng vát xiên ra trước.
      const pos = [], nor = [], idx = [], A = 30, r = 0.0755;
      for (let i = 0; i <= A; i++) {
        const a = (i / A - 0.5) * 3.9, c = Math.cos(a), s = Math.sin(a), long = 0.034 + 0.058 * clamp((c + 0.35) / 1.35);
        for (const t of [0, 1]) pos.push(s * r * (1 + 0.03 * t), -t * long, c * r * (1 + 0.03 * t)), nor.push(s, 0, c);
        if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      return g;
    })();
    const corners = (d) => [[-d, -d], [d, -d], [d, d], [-d, d]];
    const parts = {
      shell: () => [facing(loft(roundRect(W, W, 0.036, 7), brick(DEEP, 0.013), true)).translate(0, BACK, 0), board(0.05, 0.036, 0.03, 0.004).translate(0, BACK + 0.012, -0.05), board(0.05, 0.036, 0.03, 0.004).translate(0, BACK + 0.012, 0.03)],
      enamel: () => [facing(plateWith(roundRect(0.18, 0.18, 0.028, 6), [circle(HOLE + 0.002, 48)], 0.006, 0.0016)).translate(0, FACE + 0.0005, 0)],
      steel: () => [facing(loft(roundRect(0.146, 0.146, 0.018, 5), slab(0.005, 0.0016))).rotateZ(PI).translate(0, BACK - 0.0005, 0)],
      black: () => [hood.clone().translate(0, FACE - 0.002, 0), facing(turned([[HOLE + 0.006, 0.004], [HOLE + 0.006, 0.0105], [HOLE - 0.001, 0.0105], [HOLE - 0.003, 0.001]], 48)).translate(0, FACE, 0)],
      brass: () => corners(0.0755).flatMap(([x, z]) => [facing(turned([[0.0062, 0], [0.0062, 0.0018], [0.0045, 0.0032], [0, 0.0036]], 14)).translate(x, FACE - 0.0055, z), facing(turned([[0.0055, 0], [0.0055, 0.0018], [0, 0.0032]], 12)).rotateZ(PI).translate(x * 0.8, BACK + 0.0045, z * 0.8)]),
    };
    const KIND = { shell, enamel, steel: solid("#3d454a", { rough: 0.3, metal: 0.7 }), black, brass };
    const lamps = hues.map((hue, i) => {
      const side = i > 2, box = new T.Group();
      box.position.set(side ? 0.205 : 0, 0, side ? 0.7 : HEAD_Z[i]);
      post.add(box);
      return { hue, i, side, box, lit: 0, open: 0, halo: null, glass: null, flowers: [], mouth: new T.Vector3(0, side ? -0.13 : FACE - 0.055, 0) };
    });
    for (const l of lamps.filter((l) => !l.side)) {
      for (const k in parts) add(l.box, weld(parts[k]()), KIND[k]);
      l.glass = solid(l.hue.glass, { rough: 0.1, low: 1 });
      const dome = [];
      for (let j = 0; j <= 6; j++) dome.push([HOLE * Math.cos((j / 6) * PI * 0.5), 0.002 + 0.02 * Math.sin((j / 6) * PI * 0.5)]);
      add(l.box, facing(turned(dome, 40)), l.glass, 0, FACE, 0);
      cast(l.box, [lump(W, DEEP, W, 0, BACK - DEEP / 2, -W / 2), drum(0.07, 0.07, 0, 0, 0, 0.07, 12).rotateX(PI / 2).translate(0, FACE, 0)], ["table"]);
    }
    // Đèn đi bộ gắn bên hông: thay hình người là cáo với mèo.
    const walker = new T.Group();
    walker.position.set(0.205, 0, 0.7);
    post.add(walker);
    const signT = keepTexture(K.texture(Desk.pairCanvas(256, 256, 104, 116, { bold: 1.7 }))), signMat = solid("#0c1210", { rough: 0.22, map: signT, cut: 0.02 });
    add(walker, weld([facing(loft(roundRect(0.126, 0.126, 0.026, 6), brick(0.07, 0.009), true)).translate(0, 0.03, 0)]), shell);
    add(walker, facing(plateWith(roundRect(0.11, 0.11, 0.02, 5), [circle(0.044, 40)], 0.005, 0.0014)).translate(0, -0.0395, 0), enamel);
    add(walker, facing(new T.CircleGeometry(0.0455, 40)).translate(0, -0.0408, 0), signMat);
    add(walker, facing(turned([[0.048, 0], [0.048, 0.007], [0.0435, 0.007], [0.0435, 0]], 40)).translate(0, -0.04, 0), black);
    // Hai ống nối từ cột qua, cong ở khuỷu.
    const pipe = (points, r) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, "catmullrom", 0.35), 26, r, 9);
    add(walker, weld([pipe([[-0.205, 0, 0.13], [-0.06, 0, 0.13], [-0.012, 0, 0.12], [0, 0, 0.09], [0, 0, 0.06]], 0.0062), pipe([[-0.205, 0, -0.13], [-0.06, 0, -0.13], [-0.012, 0, -0.12], [0, 0, -0.09], [0, 0, -0.06]], 0.0062)]), chrome);
    cast(walker, [lump(0.126, 0.07, 0.126, 0, -0.005, -0.063)], ["table"]);
    // Dây điện lòng thòng phía sau.
    const wires = new T.Group();
    post.add(wires);
    add(wires, weld([
      pipe([[-0.05, -0.02, 1.0], [-0.075, 0.03, 0.96], [-0.07, 0.04, 0.86], [-0.045, 0.012, 0.79]], 0.0042),
      pipe([[-0.055, -0.02, 0.78], [-0.09, 0.034, 0.73], [-0.085, 0.045, 0.63], [-0.05, 0.012, 0.57]], 0.0042),
      pipe([[-0.04, -0.02, 0.55], [-0.06, 0.04, 0.47], [-0.03, 0.045, 0.34], [0.02, 0.022, 0.22], [0.02, 0.012, 0.09]], 0.0042),
      pipe([[0.05, -0.02, 0.8], [0.07, 0.035, 0.74], [0.06, 0.04, 0.6], [0.03, 0.03, 0.42], [-0.018, 0.012, 0.3], [-0.018, 0.01, 0.09]], 0.0036),
    ]), cable);

    /* ----- Hoa và lá: mỗi loài một lượt vẽ ----- */
    const bloomU = { ...light };
    const kinds = [
      { geo: { n: 5, wide: 0.3, full: 0.62, threads: 7, long: 0.62, heart: 0.07 }, form: [1.4, 0.72, 0.62, 0.5], thread: "#ffb9a6", heart: "#ffe2a0" }, // đỗ quyên đỏ
      { geo: { n: 5, wide: 0.4, full: 0.3, threads: 12, long: 0.3, heart: 0.11 }, form: [1.45, 0.34, 0.2, 0.42], thread: "#ffb52e", heart: "#e2711d" }, // mai vàng
      { geo: { n: 5, wide: 0.37, full: 0.36, threads: 4, long: 0.14, heart: 0.17 }, form: [1.42, 0.42, 0.34, 0.5], thread: "#f4f6ff", heart: "#f7f8ff" }, // phi yến xanh dương
      { geo: { n: 5, wide: 0.36, full: 0.4, threads: 8, long: 0.36, heart: 0.09 }, form: [1.42, 0.4, 0.3, 0.45], thread: "#fff0c8", heart: "#ffd77a" }, // anh đào hồng, cho số thứ tư
    ];
    // bud: nụ to bằng mấy phần bông đã nở.
    function plant(parent, geo, list, { root, tip, form, thread, heart, bud = 0.62 }) {
      const at = [], dir = [], odd = [];
      for (const [x, y, z, s, dx, dy, dz, roll, late, tone, lean] of list) at.push(x, y, z, s), dir.push(dx, dy, dz, roll), odd.push(late, tone, lean);
      const g = blossom(geo);
      g.setAttribute("aAt", new T.InstancedBufferAttribute(new Float32Array(at), 4));
      g.setAttribute("aDir", new T.InstancedBufferAttribute(new Float32Array(dir), 4));
      g.setAttribute("aOdd", new T.InstancedBufferAttribute(new Float32Array(odd), 3));
      g.instanceCount = list.length;
      const m = add(parent, g, new T.ShaderMaterial({
        vertexShader: BLOOM_VERT, fragmentShader: PETAL_FRAG, side: T.DoubleSide,
        uniforms: { ...bloomU, uOpen: { value: 0 }, uLit: { value: 0 }, uBud: { value: bud }, uForm: { value: new T.Vector4(...form) }, uRoot: { value: new T.Color(root) }, uTip: { value: new T.Color(tip) }, uThread: { value: new T.Color(thread) }, uHeart: { value: new T.Color(heart) } },
      }));
      m.frustumCulled = false;
      return m;
    }
    for (const l of lamps) {
      // Mười mấy bông chen nhau tràn khỏi miệng đèn, trĩu xuống phía dưới. Thêm vài bông thò ra mặt sau.
      const list = [], n = l.side ? 9 : 24, R = l.side ? 0.044 : 0.07, y0 = l.side ? -0.05 : FACE - 0.014;
      for (let k = 0; k < n; k++) {
        const q = Math.sqrt((k + 0.5) / n) * R * 1.02, a = k * 2.39996 + l.i, x = Math.cos(a) * q, z = Math.sin(a) * q, low = clamp(-z / R), up = clamp(z / R);
        list.push([x * (1 + 0.14 * low), y0 - 0.042 * (1 - (q / R) ** 2) - 0.018 * low - 0.012 * rand(), z * (1 - 0.12 * up) - 0.012 * low - 0.004, (l.side ? 0.021 : 0.0265) * (0.84 + 0.36 * rand()), (x / R) * 0.95 + (rand() - 0.5) * 0.4, -1, (z / R) * 0.9 + (rand() - 0.5) * 0.4, rand() * 6.3, rand(), 0.75 * rand() + 0.25 * low, rand() - 0.5]);
      }
      if (!l.side) for (const [x, z] of [[-0.062, -0.066], [-0.03, -0.078], [0.064, -0.058], [0.082, 0.02], [-0.084, 0.05]]) list.push([x, BACK + 0.012, z, 0.027 * (0.85 + 0.3 * rand()), x * 5, 1, z * 4 - 0.2, rand() * 6.3, rand(), rand(), rand() - 0.5]);
      l.flowers.push(plant(l.box, kinds[l.i].geo, list, { ...l.hue, ...kinds[l.i] }));
      const haloMat = glowMat("uniform float uK; uniform vec3 uC; void main() { float d = dot(vU, vU); gl_FragColor = vec4(uC, (exp(-d * 5.) - .0067) * .36 * mix(.25, 1., smoothstep(.0, .16, d)) * uK); }", { uK: { value: 0 }, uC: { value: new T.Vector3(...l.hue.glow) } }, false);
      l.halo = add(l.box, new T.PlaneGeometry(0.62, 0.62), haloMat, 0, l.mouth.y, 0);
      l.halo.renderOrder = 41;
    }
    // Lá: quấn quanh chân cột, chen giữa các bông và bò lên mép sau vỏ đèn.
    const greens = [];
    for (let k = 0; k < 34; k++) {
      const z = 0.075 + k * 0.0118, a = k * 1.25, big = 0.05 * (1.15 - k / 60) * (0.8 + 0.4 * rand());
      greens.push([Math.cos(a) * 0.014, Math.sin(a) * 0.014, z, big, Math.cos(a) * 0.35 + 0.1, Math.sin(a) * 0.35, 1, a - 0.3 + rand() * 0.6, k / 34, rand(), rand() - 0.5]);
    }
    for (let k = 0; k < 74; k++) {
      const a = k * 2.39996, q = 0.018 + 0.094 * Math.sqrt(k / 74);
      greens.push([Math.cos(a) * q, Math.sin(a) * q, 0.058 + 0.034 * Math.sqrt(Math.max(0, 1 - (q / 0.108) ** 2)) - 0.004, 0.044 * (0.7 + 0.6 * rand()), Math.cos(a) * (0.5 + q * 5), Math.sin(a) * (0.5 + q * 5), 1, a + (rand() - 0.5) * 1.4, rand() * 0.4, rand(), rand() - 0.5]);
    }
    for (const z of HEAD_Z) for (const [x, y, dz] of [[-0.094, -0.05, -0.09], [0.1, -0.07, -0.08], [0.07, BACK + 0.008, -0.075], [-0.088, BACK + 0.008, 0.03], [0.05, FACE - 0.012, -0.07], [-0.058, FACE - 0.012, -0.066], [0.0, FACE - 0.02, -0.082]])
      greens.push([x, y, z + dz, 0.046 * (0.8 + 0.4 * rand()), x * 3, y < FACE ? -1 : y > BACK ? 1 : 0, 0.5, Math.atan2(-1, x * 6) + rand() * 0.8, 0.5 + 0.5 * rand(), rand(), rand() - 0.5]);
    const leaves = plant(post, { n: 1, wide: 0.24, full: 0.8, heart: 0 }, greens, { root: "#24451f", tip: "#6f9a45", form: [1.5, 0.5, 0.5, 0.6], thread: "#ffffff", heart: "#ffffff" });

    // Mỗi màu vài bông nhỏ nở sẵn trong đám lá dưới chân.
    const bed = hues.map((hue, i) => plant(post, kinds[i].geo, Array.from({ length: 5 }, (_, k) => {
      const a = (k + i / N) * 1.2566 + rand() * 0.5, q = 0.052 + 0.045 * rand();
      return [Math.cos(a) * q, Math.sin(a) * q, 0.066 + 0.032 * Math.sqrt(1 - (q / 0.108) ** 2), 0.019 * (0.8 + 0.4 * rand()), Math.cos(a) * 0.9, Math.sin(a) * 0.9, 1, rand() * 6.3, rand() * 0.5, rand(), rand() - 0.5];
    }), { ...hue, ...kinds[i] }));

    // Vũng sáng màu mà cột đèn hắt xuống mặt bàn.
    const poolMat = glowMat("uniform vec3 uC; void main() { float d = dot(vU, vU); gl_FragColor = vec4(uC * (exp(-d * 4.2) - .015), 1.); }", { uC: { value: new T.Vector3() } });
    const pool = add(room.group, new T.PlaneGeometry(2.3, 2.3), poolMat, AT.x, AT.y - 0.1, 0.005);
    pool.renderOrder = 3;

    /* ==================== Cánh hoa rời ==================== */
    const loose = petalGrid(0.36, 0.34, [0, 0.22, 0.48, 0.72, 0.9, 1]), petalG = new T.BufferGeometry();
    {
      const P = [], Nn = [], U = [];
      for (const [r, w] of loose.points) P.push(r - 0.5, w, 0.16 * Math.sin(r * PI) * -1 + w * w * 0.9), Nn.push(0.5 * Math.cos(r * PI), -1.8 * w, 1), U.push(r, w);
      petalG.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      petalG.setAttribute("normal", new T.Float32BufferAttribute(Nn, 3));
      petalG.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
      petalG.setIndex(loose.idx);
    }
    const TALL = 0.35, RISE = N > 3 ? [1.02, 0.78, 0.55, 0.66] : [1.03, 0.79, 0.54]; // chữ số cao bao nhiêu, tâm nằm ở đâu trên cột
    const bitsOf = (gap, size) => code.flatMap((digit, i) => dots(digit, gap, rand).map(([u, v]) => ({ i, u, v, scale: 1, lag: rand(), size: size * (0.84 + 0.36 * rand()), a: rand() * TAU, b: rand() * TAU, c: rand() * 2 - 1, at: new T.Vector3(), q: new T.Quaternion(), goal: new T.Vector3(), goalQ: new T.Quaternion() })));
    const clue = bitsOf(8.6, 0.04), bits = [...clue, ...bitsOf(6.2, 0.036)]; // clue: đám bay quanh cột đèn. Đám thêm vào chỉ dùng lúc xếp con số cuối cho dày.
    petalG.setAttribute("aHue", new T.InstancedBufferAttribute(new Float32Array(bits.flatMap((b) => [b.i, rand()])), 2));
    const looseMat = new T.ShaderMaterial({
      vertexShader: LOOSE_VERT, fragmentShader: PETAL_FRAG, side: T.DoubleSide,
      uniforms: { ...light, uRoots: { value: HUES.map((h) => new T.Color(h.root).lerp(new T.Color(h.tip), 0.55)) }, uTips: { value: HUES.map((h) => new T.Color(h.tip)) }, uGlows: { value: [0, 0, 0, 0] }, uThread: { value: new T.Color() }, uHeart: { value: new T.Color() } },
    });
    const swarm = keep(new T.InstancedMesh(petalG, looseMat, bits.length));
    swarm.frustumCulled = swarm.visible = false;
    room.group.add(swarm);
    // Quay mặt phẳng (x phải, y lên, z ra ngoài) theo ba hướng cho trước.
    const facingQ = (R, U, F) => new T.Quaternion().setFromRotationMatrix(m1.makeBasis(R, U, F));
    const tilted = (b, out, spread) => out.multiply(q2.setFromAxisAngle(v3.set(Math.cos(b.b), Math.sin(b.b), 0), b.c * spread)).multiply(q2.setFromAxisAngle(Z, b.a));

    // Những khối che mắt người xem, tính trong hệ của cột đèn: [x0, y0, z0, x1, y1, z1].
    const SOLIDS = [[-0.12, -0.26, 0.47, 0.12, 0.02, 1.15], [-0.035, -0.035, 0, 0.035, 0.035, 1.2], [0.12, -0.08, 0.55, 0.29, 0.05, 0.85]];
    function blocked(P, E) {
      const d = [E.x - P.x, E.y - P.y, E.z - P.z], o = [P.x, P.y, P.z];
      return SOLIDS.some((s) => {
        let a = 0, b = 1;
        for (let k = 0; k < 3; k++) {
          const t0 = (s[k] - o[k]) / d[k], t1 = (s[k + 3] - o[k]) / d[k];
          (a = Math.max(a, Math.min(t0, t1))), (b = Math.min(b, Math.max(t0, t1)));
        }
        return a <= b;
      });
    }
    // Rải cánh hoa: đứng ở góc xoay của mình thì mọi cánh nằm trên cùng những tia nhìn làm nên chữ số, nhưng xa gần khác nhau,
    // nên chỉ cần lệch đi một chút là con số vỡ ra.
    function scatter() {
      const { E, R, U, F } = stand(views.spin()), shade = K.random(7), back = v2.copy(F).negate().clone();
      for (const b of clue) {
        const turn = sweet[b.i], eyeAt = E.clone().sub(post.position).applyAxisAngle(Z, -turn);
        const flat = new T.Vector3(0, -0.04, RISE[b.i]).addScaledVector(R, b.u * TALL).addScaledVector(U, b.v * TALL), ray = flat.clone().add(post.position).sub(E), far = ray.length();
        for (let tries = 0; tries < 60; tries++) {
          const near = lerp(-0.5, 0.62, shade()), s = 1 - near / far;
          b.at.copy(E).addScaledVector(ray, s).sub(post.position).applyAxisAngle(Z, -turn);
          b.scale = s;
          if (b.at.z > 0.235 && b.at.z < 1.42 && Math.abs(near) > 0.07 && !blocked(b.at, eyeAt)) break;
        }
        b.q.copy(q1.setFromAxisAngle(Z, -turn)).multiply(tilted(b, facingQ(R, U, back), 0.62));
      }
    }
    // Chỗ của từng cánh hoa khi con số hiện lên trước mặt người xem.
    let number = null; // { E, F, R, U, dist, tall, focus }
    // Hoa nở trên con số: mỗi màu một loài, vẽ trong khung cao 1 quanh tâm con số.
    const crown = new T.Group(), petalsOn = (i, digit) => dots(digit, 17, rand).map(([u, v]) => [(i - (N - 1) / 2) * 0.797 + u + (rand() - 0.5) * 0.03, v + (rand() - 0.5) * 0.03, 0.03 + 0.03 * rand(), 0.066 * (0.72 + 0.5 * rand()), (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.9, 1, rand() * 6.3, rand(), rand(), rand() - 0.5]);
    room.group.add(crown);
    const crowns = code.map((digit, i) => plant(crown, kinds[i].geo, petalsOn(i, digit), { ...hues[i], ...kinds[i], bud: 0 }));
    crown.visible = false;
    function compose() {
      const v = C.coverView(), s = stand(v), dist = v.d * 0.8, high = 2 * dist * Math.tan(11 * RAD), wide = high * camera.aspect, back = s.F.clone().negate();
      const span = N * 0.667 + (N - 1) * 0.13, tall = Math.min(high * 0.32, (wide * 0.84) / span), mid = s.E.clone().addScaledVector(s.F, dist).addScaledVector(s.U, high * (portrait ? 0.1 : 0.1));
      number = { ...s, dist, tall, focus: v.d - dist };
      crown.position.copy(mid);
      crown.quaternion.copy(facingQ(s.R, s.U, back));
      crown.scale.setScalar(tall);
      for (const b of bits) {
        b.goal.copy(mid).addScaledVector(s.R, ((b.i - (N - 1) / 2) * 0.797 + b.u) * tall).addScaledVector(s.U, b.v * tall).addScaledVector(back, (b.c * 0.5) * 0.03);
        b.goalQ.copy(tilted(b, facingQ(s.R, s.U, back), 0.62));
      }
    }

    const state = lamps.map(() => ({ home: 1, glow: 0 })); // home: 1 là nằm trong bông hoa, 0 là đang lơ lửng
    const got = lamps.map(() => false);
    let rally = 0, gone = 0, flourish = 0; // rally: xếp thành con số cuối, flourish: hoa nở trên con số, gone: tan đi
    const turn = { a: 0, v: 0, goal: null };
    const mouth = lamps.map(() => new T.Vector3());
    function flutter() {
      swarm.visible = state.some((s) => s.home < 1) || (rally > 0 && gone < 1);
      if (!swarm.visible) return;
      const spin = q1.setFromAxisAngle(Z, turn.a).clone(), M = swarm.instanceMatrix.array, breezy = calm ? 0 : 1, live = rally > 0 ? bits : clue;
      swarm.count = live.length;
      lamps.forEach((l, i) => mouth[i].copy(l.mouth).applyMatrix4(l.box.matrixWorld));
      live.forEach((b, n) => {
        const s = state[b.i], m = mouth[b.i]; let size = b.size * b.scale;
        // Chỗ đang lơ lửng quanh cột đèn, khẽ đưa lên đưa xuống.
        v1.copy(b.at);
        v1.x += Math.sin(clock * 0.9 + b.a) * 0.0035 * breezy;
        v1.z += Math.sin(clock * 0.7 + b.b) * 0.0045 * breezy;
        v1.applyQuaternion(spin).add(post.position);
        q2.copy(spin).multiply(b.q);
        if (s.home > 0) {
          // Bay vào (hoặc bung ra từ) miệng đèn theo đường xoắn.
          const k = ease(0, 1, clamp(s.home * 1.5 - b.lag * 0.5)), w = Math.sin(k * PI) * 0.11, a = b.a + k * 5;
          v1.lerp(m, k);
          v1.x += Math.cos(a) * w;
          v1.y += Math.sin(a) * w * 0.7;
          v1.z += Math.sin(a * 0.8 + b.b) * w * 0.8;
          size *= 1 - 0.72 * k;
          if (k > 0.995) size = 0;
        }
        if (rally > 0) {
          const k = calm ? ease(0, 1, rally) : ease(0, 1, clamp(rally * 1.7 - b.lag * 0.7)), w = Math.sin(k * PI) * (calm ? 0 : 0.3), a = b.a + k * 4.2;
          v1.copy(m).lerp(b.goal, k);
          v1.x += Math.cos(a) * w;
          v1.y += Math.sin(a) * w * 0.8;
          v1.z += w * (0.5 + 0.5 * Math.sin(b.b));
          q2.copy(spin).multiply(b.q).slerp(b.goalQ, k);
          const flicker = breezy * 0.004 * k;
          v1.x += Math.sin(clock * 1.1 + b.a) * flicker;
          v1.y += Math.cos(clock * 0.9 + b.b) * flicker;
          size = b.size * lerp(0.3, 1.02 * (number.tall / TALL), k) * ease(0, 0.12, k);
          if (gone > 0) {
            // Gió thổi: rời ra từng cánh, bay chéo lên rồi nhỏ dần.
            const g = clamp(gone * 2.2 - ((b.i + 0.5 + b.u) / N) * 0.62 - b.lag * 0.58), e = g * g;
            if (!calm) {
              v1.addScaledVector(number.R, e * (0.75 + 0.6 * b.lag)).addScaledVector(number.U, e * (0.32 + 0.4 * Math.sin(b.b)) + Math.sin(g * 6 + b.a) * 0.03 * g).addScaledVector(number.F, e * -0.25 * b.c);
              q2.multiply(q1.setFromAxisAngle(v3.set(Math.cos(b.a), Math.sin(b.a), 0.3).normalize(), e * 5));
            }
            size *= 1 - ease(0.35, 1, g);
          }
        }
        m1.compose(v1, q2, size1.setScalar(Math.max(size, 1e-5)));
        m1.toArray(M, n * 16);
      });
      swarm.instanceMatrix.needsUpdate = true;
    }

    /* ==================== Ổ khoá trên cuốn sách ==================== */
    // Đai da quấn ngang sách, mặt khoá đồng nằm đúng giữa hai cái tên, hai bên khắc cáo và mèo như ổ khoá hộc tủ.
    const safe = new T.Group(), topZ = book.BOARD * 2 + book.THICK + 0.003, bw = book.bw, cx = (0.105 + bw - 0.05) / 2, STRAP = 0.105, CELL = 0.071, GAP = 0.011, DR = 0.112;
    book.group.add(safe);
    const strapT = (() => {
      const [c, g] = K.canvas(1024, 128), r = K.random(12);
      g.fillStyle = "#2b1a12";
      g.fillRect(0, 0, 1024, 128);
      for (let i = 0; i < 2600; i++) (g.fillStyle = r() > 0.5 ? "rgb(255 220 180 / 0.035)" : "rgb(0 0 0 / 0.10)"), g.fillRect(r() * 1024, r() * 128, 2 + r() * 7, 1 + r() * 2);
      for (const [y, a] of [[0, 0.5], [118, 0.5]]) (g.fillStyle = `rgb(8 4 2 / ${a})`), g.fillRect(0, y, 1024, 10);
      g.strokeStyle = "#c9ab7c";
      g.lineWidth = 5;
      g.lineCap = "round";
      g.setLineDash([17, 13]);
      for (const y of [20, 108]) g.beginPath(), g.moveTo(6, y), g.lineTo(1020, y), g.stroke();
      return keepTexture(K.texture(c));
    })();
    const strapMat = solid("#2b1a12", { rough: 0.5, map: strapT, low: 1 });
    // Đai đi từ mặt bàn lên, vòng qua mép rồi chạy ngang mặt bìa. Mỗi nửa một dải để lúc mở khoá thì tuột về hai phía.
    function strap(edge, inner) {
      const way = Math.sign(inner - edge), r = 0.02, line = [[edge, 0], [edge, topZ - r]], pos = [], nor = [], uv = [], idx = [], thick = 0.009;
      for (let i = 1; i <= 6; i++) line.push([edge + way * r * (1 - Math.cos((i / 6) * PI * 0.5)), topZ - r + (r + thick) * Math.sin((i / 6) * PI * 0.5)]);
      line.push([inner, topZ + thick]);
      let run = 0;
      line.forEach(([x, z], i) => {
        const p = line[Math.max(0, i - 1)], n = line[Math.min(line.length - 1, i + 1)], tx = n[0] - p[0], tz = n[1] - p[1], l = Math.hypot(tx, tz) || 1, nx = (-tz / l) * way, nz = (tx / l) * way;
        if (i) run += Math.hypot(x - p[0], z - p[1]);
        for (const [y, d, ny] of [[-STRAP / 2, -thick, -1], [-STRAP / 2, 0, -0.7], [-STRAP / 2 + 0.004, 0.001, 0], [STRAP / 2 - 0.004, 0.001, 0], [STRAP / 2, 0, 0.7], [STRAP / 2, -thick, 1]])
          pos.push(x + nx * d, y, z + nz * d), nor.push(nx * (1 - Math.abs(ny)), ny, nz * (1 - Math.abs(ny))), uv.push(run / 0.84, y / STRAP + 0.5);
        if (i) for (let k = 0; k < 5; k++) {
          const b = i * 6 + k, a = b - 6;
          way > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g.translate(-edge, 0, 0);
    }
    strapMat.side = T.DoubleSide;
    const straps = [[-0.047, cx], [bw + 0.007, cx]].map(([edge, inner]) => add(safe, strap(edge, inner), strapMat, edge, 0, 0));

    const lock = new T.Group(), PW = N * CELL + (N - 1) * GAP + 0.216, PH = 0.158, PT = 0.017, base = topZ + 0.0095;
    lock.position.set(cx, 0, base);
    safe.add(lock);
    const wheelX = code.map((_, j) => (j - (N - 1) / 2) * (CELL + GAP));
    const slot = (x) => roundRect(CELL + 0.005, 0.082, 0.006, 3).map(([a, b]) => [a + x, b]);
    const engraveT = (() => {
      // Cáo bên trái, mèo bên phải, viền mảnh chạy quanh mặt khoá.
      const S = 1700, [c, g] = K.canvas(PW * S, PH * S), pair = Desk.pairCanvas(PW * S, PH * S, 0.093 * S, (PW - 0.105) * S, { bold: 1.25 });
      g.drawImage(pair, 0, 0);
      g.strokeStyle = "#1a0f08";
      g.lineWidth = 0.0022 * S;
      const m = 0.009 * S;
      g.beginPath();
      g.roundRect ? g.roundRect(m, m, c.width - 2 * m, c.height - 2 * m, 0.016 * S) : g.rect(m, m, c.width - 2 * m, c.height - 2 * m);
      g.stroke();
      return keepTexture(K.texture(c));
    })();
    const plateG = plateWith(roundRect(PW, PH, 0.024, 6), wheelX.map(slot), PT, 0.0035);
    {
      const P = plateG.attributes.position, U = plateG.attributes.uv; // hình khắc trải đúng theo mặt khoá
      for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / PW + 0.5, P.getY(i) / PH + 0.5);
    }
    add(lock, plateG, solid("#bd8f48", { rough: 0.27, metal: 0.95, map: engraveT, cut: 0.95, low: 1 }));
    add(lock, new T.PlaneGeometry(PW - 0.02, 0.104), solid("#0a0605", { rough: 0.95 }), 0, 0, 0.002);
    add(lock, weld(corners(1).map(([x, y]) => turned([[0.0068, 0], [0.0068, 0.002], [0.005, 0.0038], [0, 0.0042]], 14).translate(x * (PW / 2 - 0.016), y * (PH / 2 - 0.016), PT - 0.0005))), desk.old);
    const wheelT = (() => {
      // Dải mười số quấn quanh trống, số 0 ở trên cùng. Số vẽ bằng đúng nét của cánh hoa cho dễ nhận.
      const w = 220, h = 2048, [c, g] = K.canvas(w, h), cell = h / 10, r = K.random(3);
      g.fillStyle = "#cfc09a";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) (g.fillStyle = r() > 0.5 ? "rgb(255 250 232 / 0.16)" : "rgb(120 84 40 / 0.07)"), g.fillRect(r() * w, r() * h, 1 + r() * 8, 1 + r() * 2);
      g.lineCap = g.lineJoin = "round";
      g.strokeStyle = "#1a0d06";
      for (let k = 0; k < 10; k++) {
        g.save();
        g.translate(w / 2, cell * (k + 0.5));
        g.scale(1.02, 1);
        g.translate(-50, -75);
        g.lineWidth = 16;
        g.stroke(new Path2D(STROKES[k]));
        g.restore();
        g.fillStyle = "rgb(90 58 24 / 0.5)";
        g.fillRect(0, cell * k - 1.5, w, 3);
      }
      return keepTexture(K.texture(c, { wrapT: T.RepeatWrapping }));
    })();
    const ivory = solid("#e6d8b8", { rough: 0.55, map: wheelT, low: 1 }), AIM = 0.056, ARC = 31 * RAD, TOOTH = TAU / 56; // AIM: số đang đọc hơi ngả về phía người xem
    const wheels = wheelX.map((x, j) => {
      const g = new T.Group(), pos = [], nor = [], uv = [], idx = [], seg = 26, half = CELL / 2 - 0.0075;
      g.position.set(x, 0, PT + 0.012 - DR);
      for (let i = 0; i <= seg; i++) {
        const a = ((i / seg) * 2 - 1) * ARC, s = Math.sin(a), c = Math.cos(a);
        for (const e of [-1, 1]) pos.push(e * half, s * DR, c * DR), nor.push(0, s, c), uv.push(e * 0.5 + 0.5, a / TAU);
        if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
      }
      const drumG = new T.BufferGeometry();
      drumG.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      drumG.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      drumG.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      drumG.setIndex(idx);
      add(g, drumG, ivory);
      // Hai vành có khía để ngón tay bám.
      const teeth = [];
      for (const e of [-1, 1]) {
        teeth.push(new T.CylinderGeometry(DR + 0.0022, DR + 0.0022, 0.0064, 24, 1, true, -ARC - TOOTH, 2 * (ARC + TOOTH)).rotateZ(PI / 2).translate(e * (half + 0.0032), 0, 0));
        for (let k = -5; k <= 5; k++) teeth.push(new T.BoxGeometry(0.0062, 0.0034, 0.0032).translate(0, 0, DR + 0.0028).rotateX(k * TOOTH).translate(e * (half + 0.0032), 0, 0));
      }
      const rim = add(g, weld(teeth), brass);
      lock.add(g);
      return { g, x, j, rim, face: drumG.attributes.uv, at: 0, goal: 0, last: 0 }; // at: đang chỉ số mấy (số thực), goal: đang tới số mấy
    });
    // Mỗi vòng một hạt kính màu phía trên, cho biết vòng đó là của đèn nào.
    const gems = wheels.map((w, j) => {
      const m = solid(hues[j].tip, { rough: 0.08, low: 1 });
      add(lock, turned([[0.0098, 0], [0.0098, 0.003], [0.0072, 0.003], [0.0072, 0]], 24), desk.old, w.x, PH / 2 - 0.0165, PT - 0.001);
      add(lock, new T.SphereGeometry(0.0074, 18, 12).scale(1, 1, 0.75), m, w.x, PH / 2 - 0.0165, PT + 0.001);
      return m;
    });
    // Bóng của đai và mặt khoá in xuống bìa.
    {
      const S = 420, pad = 0.05, w = bw + 0.02, h = PH + pad * 2, [c, g] = K.canvas(w * S, h * S);
      g.translate(0, -2000);
      g.shadowColor = "rgb(0 0 0 / 0.95)";
      g.shadowBlur = 0.02 * S;
      g.shadowOffsetY = 2000 + 0.007 * S;
      g.shadowOffsetX = 0.004 * S;
      g.fillRect(0, (h / 2 - STRAP / 2) * S, w * S, STRAP * S);
      g.fillRect((cx - PW / 2) * S, (h / 2 - PH / 2) * S, PW * S, PH * S);
      const m = add(safe, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: keepTexture(K.texture(c, { premultiplyAlpha: true })), transparent: true, premultipliedAlpha: true, depthWrite: false, opacity: 0.62 }), w / 2 - 0.004, 0, topZ + 0.0012);
      m.renderOrder = 1;
      safe.userData.shadow = m;
    }
    function setWheel(w) {
      const a = AIM - w.at * (TAU / 10), { face } = w;
      for (let i = 0; i < face.count; i++) face.setY(i, 0.95 + (((i >> 1) / (face.count / 2 - 1)) * 2 - 1) * (ARC / TAU) + a / TAU);
      face.needsUpdate = true;
      w.rim.rotation.x = a - TOOTH * Math.round(a / TOOTH);
    }
    wheels.forEach(setWheel);

    /* ==================== Từng bước ==================== */
    function enter(name) {
      step = name;
      idle = 0;
      helped = false;
      C.onStep(name);
    }
    const hintBox = $("#hint"), tell = (text) => (hintBox.classList.add("wide"), C.showHint(text), say(text));
    const colours = D.names.slice(0, N).join(", "), dialText = D.dial.replace("{colors}", colours[0].toUpperCase() + colours.slice(1));
    const wrap = (a) => a - TAU * Math.round(a / TAU);
    // Mấy bóng nhỏ trên đầu màn hình: tìm được số nào thì sáng số đó.
    function count() {
      if (tally.childElementCount !== N) tally.replaceChildren(...hues.map((h) => Object.assign(document.createElement("i"), { style: `--c:${h.css}` })));
      [...tally.children].forEach((o, i) => ((o.textContent = got[i] ? code[i] : ""), o.classList.toggle("on", got[i])));
    }
    const showTally = (on) => ((tally.hidden = false), requestAnimationFrame(() => tally.classList.toggle("on", on)));
    // Lúc vặn khoá thì từng số xuống đứng ngay trên vòng của nó.
    function seat() {
      const on = step === "dial" || step === "open";
      if (!on) return tally.removeAttribute("style");
      const [a, b] = [wheels[0], wheels[N - 1]].map((w) => screen(v1.set(w.x, PH / 2, PT).applyMatrix4(lock.matrixWorld)));
      tally.style.cssText = `top:${Math.round(a[1] - 50)}px;left:${Math.round((a[0] + b[0]) / 2)}px;gap:${Math.round((b[0] - a[0]) / (N - 1) - 34)}px`;
    }

    // Ổ khoá lách cách: bìa hé được một chút rồi bị đai giữ lại.
    let shaking = null;
    function rattle() {
      Sound.signal("rattle");
      return (shaking ??= play(calm ? 0.2 : 0.62, (k) => {
        const s = Math.sin(k * PI * 5) * (1 - k);
        lock.rotation.z = s * 0.018;
        lock.position.z = base + Math.abs(s) * 0.004;
      }).then(() => (shaking = null)));
    }
    async function begin() {
      safe.visible = true;
      enter("held");
      busy = true;
      await wait(calm ? 0.2 : 0.75);
      await rattle();
      tell(D.held);
      await wait(calm ? 0.8 : 1.5);
      grow();
    }
    // Cột đèn mọc lên: hộp nhạc trồi ra, cột vươn cao, từng bóng nảy ra như nụ, rồi cánh hoa bung khắp nơi.
    const pop = (o, k) => o.scale.setScalar(Math.max(k, 1e-4));
    function pose(k) {
      const t = (a, b) => clamp((k - a) / (b - a)), back = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
      pop(foot, back(t(0, 0.26)));
      mast.scale.set(ease(0.1, 0.24, k) || 1e-4, ease(0.1, 0.24, k) || 1e-4, Math.max(ease(0.12, 0.62, k), 1e-4));
      const reach = 0.06 + 1.12 * ease(0.12, 0.62, k);
      lamps.forEach((l) => {
        const z = l.side ? 0.7 : HEAD_Z[l.i];
        pop(l.box, back(t(0.62 - z * 0.26, 0.92 - z * 0.26)));
        l.box.position.z = Math.min(z, reach);
      });
      pop(walker, back(t(0.62, 0.9)));
      pop(wires, ease(0.55, 0.95, k));
      leaves.material.uniforms.uOpen.value = ease(0.15, 1, k);
      bed.forEach((m, i) => ((m.visible = k > 0.2), (m.material.uniforms.uOpen.value = ease(0.35 + i * 0.1, 1, k))));
    }
    async function grow() {
      enter("grow");
      busy = true;
      scatter();
      post.visible = true;
      turn.a = turn.v = 0;
      pose(0);
      nearGoal = 0;
      const seconds = calm ? 0.5 : 2.5;
      glide(views.spin(), calm ? 0.5 : 2.4);
      Sound.signal("grow");
      if (!calm) for (let i = 0; i < 26; i++) dust.puff(AT.x + (rand() - 0.5) * 0.2, AT.y + (rand() - 0.5) * 0.2, 0.03, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, 1, { spread: 0.1, seconds: 1.6 });
      await play(seconds, pose, "line");
      C.hideHint();
      Sound.signal("burst");
      state.forEach((s, i) => wait(calm ? 0 : i * 0.16).then(() => play(calm ? 0.4 : 1.5, (k) => (s.home = got[i] ? 1 : 1 - k), "line")));
      if (!calm) play(2.6, (k) => (turn.a = -0.35 * Math.sin(k * PI * 0.5)), "soft"); // tự xoay một chút cho biết là xoay được
      await wait(calm ? 0.45 : 1.9);
      count();
      showTally(true);
      busy = false; // hết bận rồi mới vào bước, để có nút cho bàn phím
      enter("spin");
      tell(hand.touch ? D.spinTouch : D.spin);
    }

    /* ----- Xoay tìm số ----- */
    const missing = () => sweet.map((_, i) => i).filter((i) => !got[i]);
    // Đám nào đang gần xếp thành số nhất: { i, off }. off: còn lệch bao nhiêu.
    function closest() {
      let best = null;
      for (const i of missing()) {
        const off = wrap(sweet[i] - turn.a);
        if (!best || Math.abs(off) < Math.abs(best.off)) best = { i, off };
      }
      return best;
    }
    let held = 0, flipped = 0, warned = false;
    async function found(i) {
      if (step !== "spin" || busy || got[i]) return;
      busy = got[i] = true;
      C.letGo();
      C.hideHint();
      turn.v = 0;
      turn.goal = null;
      const a0 = turn.a, off = wrap(sweet[i] - a0), s = state[i];
      Sound.signal("found", N - missing().length - 1);
      play(calm ? 0.1 : 0.4, (k) => (turn.a = a0 + off * k), "out");
      await play(calm ? 0.2 : 0.5, (k) => (s.glow = k), "out");
      say(`${D.names[i]}: ${code[i]}`);
      await wait(calm ? 0.8 : 0.95); // đứng yên cho kịp đọc
      count();
      // Quay mặt đèn lại phía người xem, cánh hoa bay về đúng bóng của nó, bóng sáng lên và hoa nở.
      const a1 = turn.a, home = TAU * Math.round(a1 / TAU);
      play(calm ? 0.4 : 1.5, (k) => (turn.a = lerp(a1, home, k)));
      await wait(calm ? 0 : 0.25);
      Sound.signal("home", i);
      play(calm ? 0.4 : 1.35, (k) => (s.home = k), "line").then(() => (s.glow = 0));
      await wait(calm ? 0.2 : 0.85);
      bloom(i);
      await wait(calm ? 0.3 : 0.85);
      const left = missing().length;
      if (!left) return toDial();
      busy = helped = warned = false;
      idle = 0;
      C.onStep(step);
      tell(D.left[left - 1] ?? D.left[D.left.length - 1]);
    }
    function bloom(i, quick = false) {
      const l = lamps[i];
      play(quick ? 0.01 : calm ? 0.4 : 1.5, (k) => (l.open = k), "out");
      play(quick ? 0.01 : 0.7, (k) => (l.lit = k), "out");
    }
    async function toDial() {
      enter("dial");
      busy = true;
      C.hideHint();
      Sound.signal("ready");
      await wait(calm ? 0.2 : 0.5);
      nearGoal = 0.72;
      showTally(false);
      await glide(views.dial(), 1.9);
      seat();
      showTally(true);
      busy = false;
      C.onStep(step);
      tell(dialText);
    }

    /* ----- Vặn khoá ----- */
    const reading = (w) => ((Math.round(w.goal) % 10) + 10) % 10;
    function check() {
      if (step !== "dial" || busy || C.gripping()) return;
      if (wheels.every((w) => Math.abs(w.at - w.goal) < 0.04 && reading(w) === code[w.j])) open();
    }
    function dialTo(w, digit) {
      let d = (((digit - reading(w)) % 10) + 10) % 10;
      if (d > 5) d -= 10;
      w.goal = Math.round(w.goal) + d;
    }
    async function open() {
      enter("open");
      busy = true;
      C.letGo();
      C.hideHint();
      showTally(false);
      compose();
      await play(calm ? 0.1 : 0.3, (k) => gems.forEach((m, j) => m.uniforms.uGlow.value.setRGB(...hues[j].glow.map((v) => v * 1.6 * k))));
      Sound.signal("unlock");
      // Mặt khoá nảy lên, đai tuột về hai phía, tất cả vỡ thành bụi vàng.
      await play(calm ? 0.15 : 0.26, (k) => (lock.position.z = base + 0.035 * k), "out");
      const spray = (n, wide) => {
        for (let i = 0; i < n && !calm; i++) {
          const x = (rand() - 0.5) * PW * wide, y = (rand() - 0.5) * PH * wide;
          dust.puff(cx + x, y, topZ + 0.05 + 0.08 * rand(), x * 3.4, y * 5, 1, { gold: 1, glow: 1.1, spread: 0.015, seconds: 2.4, big: 1 + 1.6 * rand() });
        }
      };
      spray(110, 1);
      play(calm ? 0.2 : 0.18, (k) => (safe.userData.shadow.material.opacity = 0.62 * (1 - k)));
      play(calm ? 0.2 : 0.5, (k) => straps.forEach((m) => (m.scale.x = Math.max(1 - k, 1e-3))), "in");
      let shed = 0;
      play(calm ? 0.2 : 0.46, (k) => {
        lock.position.z = base + 0.035 + 0.09 * k;
        lock.rotation.z = 0.12 * k;
        lock.scale.setScalar(Math.max(1 - k ** 3, 1e-3));
        for (; shed < k * 8; shed++) spray(20, 1 - 0.7 * k);
      }, "line").then(() => (safe.visible = false));
      await wait(calm ? 0.1 : 0.12);
      showNumber();
    }

    /* ----- Con số và lời giải nghĩa ----- */
    const lines = () => D.meaning.map((s) => s.replace("{n}", total).replace("{next}", total + 1).replace("{since}", D.since.split("-").reverse().join(".")));
    function write() {
      let n = 0;
      meaning.replaceChildren(...lines().map((line) => {
        const p = document.createElement("p");
        // Từng chữ cái hiện dần và tan riêng, nhưng cả từ không bị ngắt dòng.
        p.append(...line.split(" ").flatMap((word, w) => {
          const b = document.createElement("b");
          b.append(...[...word].map((ch) => Object.assign(document.createElement("i"), { textContent: ch, style: `--n:${n++};--x:${(rand() * 2 - 0.4).toFixed(2)};--y:${rand().toFixed(2)}` })));
          return w ? [" ", b] : [b];
        }));
        n += 8;
        return p;
      }));
      meaning.style.setProperty("--top", `${belowNumber()}px`);
      meaning.hidden = false;
    }
    // Chân con số nằm ở đâu trên màn hình, để lời giải nghĩa đứng ngay bên dưới.
    function belowNumber() {
      const high = 2 * number.dist * Math.tan(11 * RAD);
      return Math.round((0.5 - (0.1 * high - number.tall * 0.62) / high) * innerHeight);
    }
    let hurry = null; // chạm vào lúc đang hiện con số thì cho tan sớm
    async function showNumber() {
      enter("tell");
      busy = true;
      if (!number) compose();
      nearGoal = 1;
      glide(C.coverView(), 2.2);
      Sound.signal("rise");
      post.visible && lamps.forEach((l) => play(calm ? 0.3 : 0.7, (k) => (l.open = Math.min(l.open, 1 - k)))); // hoa trút hết cánh
      play(calm ? 0.5 : 0.9, (k) => state.forEach((s) => (s.glow = 0.75 * k)));
      const wilt = post.visible;
      if (wilt) wait(calm ? 0 : 0.5).then(() => play(calm ? 0.4 : 1.3, (k) => (pose(1 - k), lamps.forEach((l) => (l.lit = Math.min(l.lit, 1 - k)))), "line")).then(() => (post.visible = false));
      await play(calm ? 0.6 : 2.3, (k) => (rally = Math.max(k, 1e-4)), "line");
      crown.visible = true;
      play(calm ? 0.5 : 2.4, (k) => (flourish = k), "line");
      write();
      say(`${total} ${lines().join(". ")}`);
      Sound.signal("tell");
      requestAnimationFrame(() => meaning.classList.add("on"));
      await Promise.race([wait(calm ? 6.5 : 7.4), new Promise((go) => (hurry = go))]);
      hurry = null;
      fade();
    }
    async function fade() {
      Sound.signal("fade");
      meaning.classList.add("off");
      play(calm ? 0.5 : 1.7, ((from) => (k) => (flourish = from * (1 - k)))(flourish)).then(() => (crown.visible = false));
      await play(calm ? 0.8 : 4.2, (k) => (gone = Math.max(k, 1e-4)), "line");
      finish();
    }
    function finish() {
      rest();
      enter("done");
      C.onDone();
    }
    // Cất hết đồ của màn này, coi như đã mở khoá.
    function rest() {
      over = true;
      busy = false;
      post.visible = swarm.visible = safe.visible = pool.visible = false;
      rally = 0;
      near = nearGoal = 1;
      meaning.hidden = tally.hidden = true;
      hintBox.classList.remove("wide");
      crown.visible = false;
      meaning.className = tally.className = "";
      meaning.replaceChildren();
    }

    /* ==================== Tay chạm ==================== */
    const screen = (p) => (v2.copy(p).project(camera), [((v2.x + 1) / 2) * innerWidth, ((1 - v2.y) / 2) * innerHeight]);
    const at = (z) => {
      v3.set(hand.nx, hand.ny, 0.5).unproject(camera).sub(camera.position);
      const t = (z - camera.position.z) / v3.z;
      return { x: camera.position.x + v3.x * t, y: camera.position.y + v3.y * t };
    };
    const wheelAt = (w, dy = 0) => v1.set(w.x, dy, PT + 0.015).applyMatrix4(lock.matrixWorld);
    // Vòng số nằm dưới tay. slack: cho lố ra ngoài bao nhiêu phần bề rộng một vòng.
    function under(slack = hand.touch ? 0.3 : 0.08) {
      const p = at(base + PT);
      return wheels.find((w) => Math.abs(p.x - cx - w.x) < CELL * (0.5 + slack) && Math.abs(p.y) < PH * (hand.touch ? 0.75 : 0.5)) ?? null;
    }
    const onBook = () => {
      const p = at(topZ);
      return p.x > 0 && p.x < bw && Math.abs(p.y) < 0.52;
    };
    const perDrag = () => (TAU * 0.92) / clamp(innerWidth, 340, 1000);
    function press() {
      idle = 0;
      if (step === "tell") return hurry?.(), null;
      if (busy) return null;
      const sx = hand.px, sy = hand.py;
      let moved = false;
      const far = () => (moved ||= Math.hypot(hand.px - sx, hand.py - sy) > 6);
      if (step === "spin") {
        const a0 = turn.a, book_ = onBook();
        turn.v = 0;
        turn.goal = null;
        let last = sx, stamp = clock, speed = 0;
        return {
          move() {
            if (!far()) return;
            idle = 0;
            C.hideHint();
            turn.goal = a0 + (hand.px - sx) * perDrag();
            const dt = Math.max(clock - stamp, 1 / 120);
            speed = lerp(speed, ((hand.px - last) * perDrag()) / dt, 0.4);
            (last = hand.px), (stamp = clock);
          },
          up() {
            turn.goal = null;
            if (moved) return (turn.v = clock - stamp < 0.09 ? clamp(speed, -7, 7) : 0);
            if (book_) return rattle();
            turn.v = hand.px > innerWidth / 2 ? -1.5 : 1.5; // chạm một cái thì đẩy nhẹ cho nó quay
            Sound.signal("nudge");
          },
        };
      }
      if (step === "dial") {
        const w = under();
        if (!w) return null;
        const g0 = w.goal, [, ya] = screen(wheelAt(w, -0.02)), [, yb] = screen(wheelAt(w, 0.02)), cell = (Math.abs(ya - yb) / 0.04) * DR * (TAU / 10);
        return {
          move() {
            if (!far()) return;
            idle = 0;
            C.hideHint();
            w.goal = g0 + (sy - hand.py) / cell;
          },
          up() {
            w.goal = moved ? Math.round(w.goal) : Math.round(g0) + 1; // chạm một cái thì nhích một số
            C.onStep(step);
          },
        };
      }
      return null;
    }
    function cursor() {
      if (step === "tell") return "pointer";
      if (busy) return "";
      if (step === "spin") return "grab";
      return step === "dial" && under() ? "grab" : "";
    }
    function wheel(d) {
      if (busy) return;
      idle = 0;
      if (step === "spin") (turn.v = clamp(turn.v + d * 0.0042, -5, 5)), C.hideHint();
      else if (step === "dial") {
        const w = under(0.2);
        if (w && Math.abs(w.at - w.goal) < 0.6) (w.goal = Math.round(w.goal) + (d > 0 ? 1 : -1)), C.onStep(step);
      }
    }
    // Bàn phím: mũi tên xoay đèn hoặc vặn vòng đang chọn, gõ số thì đặt lần lượt từng vòng.
    let typing = 0;
    function key(e) {
      if (busy || e.altKey || e.ctrlKey || e.metaKey) return false;
      const go = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (step === "spin" && go) return (turn.v = 0), (idle = 0), C.hideHint(), (turn.goal = (turn.goal ?? turn.a) + go * 8 * RAD), true;
      if (step !== "dial") return false;
      const focused = Number(/^dial-(\d)$/.exec(document.activeElement?.dataset?.key ?? "")?.[1] ?? NaN);
      if (go && focused >= 0) return (wheels[focused].goal = Math.round(wheels[focused].goal) + go), (idle = 0), C.onStep(step), say(`${reading(wheels[focused])}`), true;
      if (/^\d$/.test(e.key)) return dialTo(wheels[typing % N], Number(e.key)), typing++, (idle = 0), C.hideHint(), C.onStep(step), true;
      return false;
    }
    // Làm giúp: xoay tới con số gần nhất, hoặc vặn giùm vòng đầu tiên còn sai.
    let helping = null;
    function assist() {
      idle = 0;
      helped = false;
      if (busy) return;
      patience = AGAIN;
      if (step === "spin") {
        const c = closest();
        if (c && !helping) (C.hideHint(), (turn.v = 0), (helping = play(calm ? 0.4 : 0.7 + Math.abs(c.off) * 0.55, ((a) => (k) => step === "spin" && !busy && !C.gripping() && (turn.a = a + c.off * k))(turn.a)).then(() => (helping = null))));
      } else if (step === "dial") {
        const w = wheels.find((o) => reading(o) !== code[o.j]);
        if (w) dialTo(w, code[w.j]), C.hideHint(), C.onStep(step);
      }
    }
    const boxOf = (points) => {
      const s = points.map((p) => screen(p));
      return [Math.min(...s.map((p) => p[0])), Math.min(...s.map((p) => p[1])), Math.max(...s.map((p) => p[0])), Math.max(...s.map((p) => p[1]))];
    };
    function keys() {
      if (busy && step !== "tell") return [];
      if (step === "spin") return [["lock-spin", D.keys.spin, assist, () => boxOf([new T.Vector3(AT.x - 0.16, AT.y, 0.12), new T.Vector3(AT.x + 0.16, AT.y, 1.2)])]];
      if (step === "dial") return wheels.map((w) => [`dial-${w.j}`, `${D.keys.dial} ${w.j + 1}, ${D.names[w.j]}: ${reading(w)}`, () => ((w.goal = Math.round(w.goal) + 1), (idle = 0), C.onStep(step)), () => boxOf([wheelAt(w, -0.05).clone().add(v3.set(-CELL / 2, 0, 0)), wheelAt(w, 0.05).clone().add(v3.set(CELL / 2, 0, 0))])]);
      if (step === "tell") return [["lock-tell", D.keys.tell, () => hurry?.(), () => [innerWidth * 0.2, innerHeight * 0.2, innerWidth * 0.8, innerHeight * 0.8]]];
      return [];
    }

    /* ==================== Mỗi nhịp ==================== */
    function update(dt) {
      clock += dt;
      if (step === "idle" || step === "done") return;
      if (!C.gripping() && !busy) idle += dt;
      if (idle > patience && !helped && (step === "spin" || step === "dial")) (helped = true), C.onHelp();
      near += (nearGoal - near) * (1 - Math.exp(-2.4 * dt));

      if (step === "spin" && !busy) {
        const c = closest();
        if (turn.goal !== null) {
          const a = turn.a;
          turn.a += (turn.goal - turn.a) * (1 - Math.exp(-16 * dt));
          if (!C.gripping() && Math.abs(turn.goal - turn.a) < 0.002) turn.goal = null;
          held = c && Math.abs(c.off) < SNAP && Math.abs(turn.a - a) / dt < 0.9 ? held + dt : 0;
        } else {
          turn.a += turn.v * dt;
          turn.v *= Math.exp(-1.9 * dt);
          // Gần đúng rồi thì tự nhích vào cho khớp.
          if (c && !helping && Math.abs(c.off) < PULL && Math.abs(turn.v) < 0.75) (turn.a += c.off * (1 - Math.exp(-4.5 * dt))), (turn.v *= Math.exp(-6 * dt));
          held = c && Math.abs(c.off) < SNAP && Math.abs(turn.v) < 0.8 ? held + dt : 0;
        }
        if (c && held > 0.16) held = 0, found(c.i);
        // Đứng ngay phía sau con số thì chỉ thấy nó lật ngược: nhắc một câu.
        const behind = missing().some((i) => Math.abs(wrap(sweet[i] + PI - turn.a)) < 7 * RAD);
        flipped = behind && idle < NUDGE && Math.abs(turn.v) < 0.4 ? flipped + dt : 0;
        if (flipped > 1.1 && !warned) (warned = true), tell(D.behind);
        // Càng gần đúng góc thì đám cánh hoa đó càng sáng lên.
        for (const i of missing()) {
          const k = ease(34 * RAD, 5 * RAD, Math.abs(wrap(sweet[i] - turn.a))), beat = idle > NUDGE && !calm ? 0.10 * (0.5 - 0.5 * Math.cos((idle - NUDGE) * 2.6)) : 0;
          state[i].glow += (0.10 + 0.42 * k * k + beat - state[i].glow) * (1 - Math.exp(-6 * dt));
        }
        // Đứng lâu thì cột đèn tự quay chậm về phía con số gần nhất, rồi dừng lại trước khi tới nơi.
        if (c && idle > NUDGE && !calm && !helping && Math.abs(c.off) > 24 * RAD) turn.v += (Math.sign(c.off) * 0.22 - turn.v) * (1 - Math.exp(-1.5 * dt));
      }
      if (step === "dial" || step === "open") {
        for (const w of wheels) {
          const d = w.goal - w.at;
          if (Math.abs(d) > 1e-4) {
            w.at += d * (1 - Math.exp(-(C.gripping() ? 26 : 13) * dt));
            if (Math.abs(w.goal - w.at) < 1e-3) w.at = w.goal;
            if (Math.round(w.at) !== w.last) (w.last = Math.round(w.at)), Sound.signal("tick", w.j);
          }
          setWheel(w);
        }
        check();
      }

      // Đèn, hoa và quầng sáng
      post.rotation.z = turn.a;
      post.updateMatrixWorld();
      safe.updateMatrixWorld();
      const hum = calm ? 1 : 1 + 0.04 * Math.sin(clock * 2.1) + 0.02 * Math.sin(clock * 5.3), sum = [0, 0, 0], wave = idle > NUDGE && !busy && step === "dial" ? (calm ? 0.7 : 0.5 - 0.5 * Math.cos((idle - NUDGE) * 2.6)) : 0;
      lamps.forEach((l, i) => {
        const k = l.lit * hum, { glow } = l.hue;
        l.flowers.forEach((m) => ((m.material.uniforms.uOpen.value = lerp(0.12, 1, l.open)), (m.material.uniforms.uLit.value = 0.34 * k)));
        l.glass?.uniforms.uGlow.value.setRGB(glow[0] * 1.9 * k, glow[1] * 1.9 * k, glow[2] * 1.9 * k);
        v1.set(0, -1, 0).applyAxisAngle(Z, turn.a);
        v2.copy(camera.position).sub(post.position).normalize();
        l.halo.material.uniforms.uK.value = k * ease(-0.15, 0.6, v1.dot(v2)) * l.box.scale.x;
        facingCamera(l.halo, camera);
        glow.forEach((v, c) => (sum[c] += v * k));
        if (step !== "open") gems[i].uniforms.uGlow.value.setRGB(...glow.map((v) => v * (got[i] ? 0.2 + 0.5 * (reading(wheels[i]) !== code[i] ? wave : 0) : 0)));
      });
      poolMat.uniforms.uC.value.set(sum[0], sum[1], sum[2]).multiplyScalar(0.075 * (step === "tell" ? 1 - rally : 1));
      pool.visible = post.visible;
      signMat.uniforms.uGlow.value.setRGB(0.95 * walker.scale.x, 0.82 * walker.scale.x, 0.55 * walker.scale.x);
      looseMat.uniforms.uGlows.value = [0, 1, 2, 3].map((i) => state[i]?.glow ?? 0);
      crowns.forEach((m) => ((m.material.uniforms.uOpen.value = flourish), (m.material.uniforms.uLit.value = 0.62)));
      flutter();

      // Ánh sáng quanh cột đèn: dịu lúc còn tối, rồi ngả theo màu các bóng đã sáng.
      const lit = sum[0] + sum[1] + sum[2], far = 1 - near, s = step === "dial" ? [cx, -0.12, 0.52, 1.5, 1.3] : [AT.x - 0.05, AT.y - 0.62, 1.0, 1.55, 1.75], n = 1 - Math.exp(-2.4 * dt), warm = [1, 0.8, 0.6], mixK = Math.min(0.5, lit * 0.2) * far;
      ["x", "y", "z", "gain", "reach"].forEach((p, i) => (spot[p] += (s[i] - spot[p]) * n));
      warm.forEach((v, c) => (spot.tint[c] += (lerp(v, lit ? (sum[c] / lit) * 2.2 : v, mixK) - spot.tint[c]) * n));
      focus += ((step === "tell" && number ? number.focus : 0) - focus) * n;
    }

    // Dựng lại giữa chừng (xoay điện thoại, mất ngữ cảnh đồ hoạ): đặt mọi thứ như lúc đang chơi dở, không chạy lại phim.
    function resume(old) {
      const i = STEPS.indexOf(old.step), past = (s) => i >= STEPS.indexOf(s);
      if (past("open")) return finish();
      safe.visible = true;
      old.got.forEach((g, k) => (got[k] = g && k < N));
      old.dials.forEach((g, k) => wheels[k] && ((wheels[k].at = wheels[k].goal = wheels[k].last = g), setWheel(wheels[k])));
      if (!past("grow")) return begin();
      scatter();
      post.visible = true;
      pose(1);
      turn.a = old.a;
      got.forEach((g, k) => ((state[k].home = g ? 1 : 0), g && Object.assign(lamps[k], { open: 1, lit: 1 })));
      moves++;
      count();
      const next = missing().length ? "spin" : "dial";
      near = nearGoal = next === "dial" ? 0.72 : 0;
      Object.assign(eye, views[next]());
      enter(next);
      wait(0.05).then(() => (seat(), showTally(true))); // đợi máy quay đứng vào chỗ rồi mới đo
      tell(next === "dial" ? dialText : hand.touch ? D.spinTouch : D.spin);
    }

    pose(1); // khung vẽ nháp đầu tiên cần thấy đủ hình đủ dạng
    scatter();
    compose();
    flutter();
    return {
      begin, resume, press, cursor, assist, keys, update, wheel, key, spot,
      get step() { return step; },
      get busy() { return busy; },
      get idle() { return idle; },
      get over() { return over; },
      get near() { return near; }, // 1: đang nhìn cuốn sách, 0: đang nhìn cột đèn
      get lens() { return step === "spin" ? 0.02 : 0.034; }, // lúc tìm số thì bớt nhoè cho rõ cánh hoa
      get lift() { return focus; }, // thứ cần nét nằm gần máy quay hơn mặt bàn bao nhiêu
      get save() { return { step, got: [...got], dials: wheels.map((w) => Math.round(w.goal)), a: turn.a }; },
      reframe() {
        scatter();
        compose();
        if (!views[step] || busy) return;
        moves++;
        Object.assign(eye, views[step]());
        wait(0.05).then(seat);
      },
      skip: rest,
      // Chưa tới màn này thì ổ khoá vẫn nằm trên sách.
      wait: () => (safe.visible = true),
      // Cho bài thử.
      code, sweet, total,
      get angle() { return turn.a; },
      get dials() { return wheels.map(reading); },
      spots: () => ({ light: screen(v1.set(AT.x, AT.y - 0.1, 0.85)), book: screen(v1.set(cx, -0.35, topZ)), dials: wheels.map((w) => screen(wheelAt(w))) }),
    };
  }
  return { create, STEPS, daysSince };
})();
