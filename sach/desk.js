// Đồ nghề dựng căn phòng: một loại vật liệu chỉnh bằng số (gỗ, đồng, sơn, cao su, nhung, giấy) và các khối có cạnh vát
// để mép vật nào cũng bắt được một vệt sáng. Kèm cái bàn: mép trước, hộc tủ có khoá, tường, sàn và vài món đặt trên bàn.
window.Desk = (() => {
  const T = THREE, K = Kit, PI = Math.PI, { front: FRONT } = Book.DESK;
  // Hộc tủ ở giữa, ngay dưới chỗ cuốn sách vẫn nằm. y tính từ mép trước của bàn khi hộc đang đóng.
  const DRAWER = { x: 0.42, w: 1.22, d: 1.17, top: -0.1, h: 0.37, floor: -0.41, face: FRONT + 0.04, lock: -0.235 };

  /* ---------- Khối ---------- */
  // Đường viền ngược chiều kim đồng hồ: [x, y, hướng ra ngoài].
  function roundRect(w, h, r, seg = 5) {
    const out = [];
    for (const [sx, sy, a0] of [[1, -1, -PI / 2], [1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI]])
      for (let i = 0; i <= seg; i++) {
        const a = a0 + ((i / seg) * PI) / 2, c = Math.cos(a), s = Math.sin(a);
        out.push([sx * (w / 2 - r) + c * r, sy * (h / 2 - r) + s * r, c, s]);
      }
    return out;
  }
  const circle = (r, seg = 64) => Array.from({ length: seg }, (_, i) => [r * Math.cos((i / seg) * 2 * PI), r * Math.sin((i / seg) * 2 * PI), Math.cos((i / seg) * 2 * PI), Math.sin((i / seg) * 2 * PI)]);
  // Cạnh trên vát tròn. b: cỡ vát.
  const slab = (h, b) => [[0, 0, 1, 0], [0, h - b, 1, 0], [b * 0.293, h - b * 0.293, 0.707, 0.707], [b, h, 0, 1]];
  const brick = (h, b) => [[b, 0, 0, -1], [b * 0.293, b * 0.293, 0.707, -0.707], [0, b, 1, 0], ...slab(h, b).slice(1)];
  // Kéo biên dạng [lùi vào, cao, pháp tuyến ra ngoài, lên trên] chạy quanh đường viền, đậy nắp phẳng.
  function loft(path, profile, base = false) {
    const pos = [], nor = [], uv = [], idx = [], n = path.length, xs = path.map((p) => p[0]), ys = path.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const put = (x, y, z, nx, ny, nz) => (pos.push(x, y, z), nor.push(nx, ny, nz), uv.push((x - x0) / w, (y - y0) / h), pos.length / 3 - 1);
    profile.forEach(([inset, z, out, up], row) => {
      path.forEach(([x, y, nx, ny]) => put(x - nx * inset, y - ny * inset, z, nx * out, ny * out, up));
      if (row) for (let i = 0; i < n; i++) {
        const a = (row - 1) * n + i, b = (row - 1) * n + ((i + 1) % n), c = a + n, d = b + n;
        idx.push(a, b, d, a, d, c);
      }
    });
    const cap = ([inset, z], up) => {
      const mid = put(x0 + w / 2, y0 + h / 2, z, 0, 0, up), first = pos.length / 3;
      path.forEach(([x, y, nx, ny]) => put(x - nx * inset, y - ny * inset, z, 0, 0, up));
      for (let i = 0; i < n; i++) up > 0 ? idx.push(mid, first + i, first + ((i + 1) % n)) : idx.push(mid, first + ((i + 1) % n), first + i);
    };
    cap(profile[profile.length - 1], 1);
    if (base) cap(profile[0], -1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const board = (w, d, h, b = 0.006) => loft(roundRect(w, d, b, 2), brick(h, b), true); // tấm ván, đáy ở z = 0
  const puck = (r, h, b = 0.004, seg = 48) => loft(circle(r, seg), slab(h, b)); // khối tròn, đáy ở z = 0
  const facing = (g) => g.rotateX(PI / 2); // dựng đứng lên: mặt trên quay ra phía người xem (-y)
  // Tiện tròn quanh trục z. points: [bán kính, cao], lặp lại một điểm thì chỗ đó là gờ sắc.
  function turned(points, seg = 48) {
    const pos = [], nor = [], uv = [], idx = [];
    const slope = (a, b) => { const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return l < 1e-6 ? null : [dz / l, -dr / l]; };
    points.forEach((p, i) => {
      const before = i ? slope(points[i - 1], p) : null, after = i < points.length - 1 ? slope(p, points[i + 1]) : null;
      const same = (a, b) => a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
      const twinBefore = i && same(points[i - 1], p), twinAfter = i < points.length - 1 && same(points[i + 1], p);
      let n = twinBefore ? after : twinAfter ? before : before && after ? [before[0] + after[0], before[1] + after[1]] : before ?? after;
      n ??= [1, 0];
      const l = Math.hypot(...n) || 1;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * 2 * PI, c = Math.cos(a), s = Math.sin(a);
        pos.push(p[0] * c, p[0] * s, p[1]);
        nor.push((c * n[0]) / l, (s * n[0]) / l, n[1] / l);
        uv.push(j / seg, i / (points.length - 1));
        if (i && j) {
          const k = i * (seg + 1) + j;
          idx.push(k - seg - 2, k - seg - 1, k, k - seg - 2, k, k - 1);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const rod = (r, l, seg = 14) => new T.CylinderGeometry(r, r, l, seg); // nằm dọc trục y
  // Khối thô để tính bóng, ít mặt.
  const lump = (w, d, h, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, d, h).translate(x, y, z + h / 2);
  const drum = (r, h, x = 0, y = 0, z = 0, r2 = r, seg = 26) => new T.CylinderGeometry(r2, r, h, seg).rotateX(PI / 2).translate(x, y, z + h / 2);

  /* ---------- Vật liệu ---------- */
  const VERT = `
    varying vec3 vP, vN, vL; varying vec2 vUv;
    void main() {
      vL = position; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    uniform vec3 uA, uB, uGlow; uniform vec4 uSurf, uMore, uCut; uniform sampler2D uMap, uNoise;
    varying vec3 vP, vN, vL; varying vec2 vUv;
    ${K.NOISE} ${K.LIGHT} ${Shade.READ}
    // uSurf: nhám, kim loại, có vân gỗ, thớ chạy theo trục nào (0 x, 1 y, 2 z)
    // uMore: xước tròn quanh trục z, nhung, độ tối sát mặt bàn, gờ cao su. uCut: độ đậm hình in, độ sâu nét khắc, một điểm ảnh của hình
    float bow(vec3 Tg, vec3 V, vec3 L, vec3 N) { float t = dot(Tg, normalize(L + V)); return pow(max(1. - t * t, 0.), 46.) * smoothstep(-.05, .4, dot(N, L)); }
    void main() {
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), c = uA; float rough = uSurf.x, metal = uSurf.y;
      if (uSurf.z > 0.) {
        vec3 l = uSurf.w < .5 ? vL : uSurf.w < 1.5 ? vL.yxz : vL.zxy; vec2 q = vec2(l.x, l.y + l.z * 1.3) + uSurf.z, w = texture2D(uNoise, q * vec2(.07, .21)).rg - .5;
        float silk = texture2D(uNoise, vec2(q.x * .05, q.y * 1.7 + w.x * .1)).g, ring = fract(q.y * 9. + w.x * 7. + w.y * 3.), late = smoothstep(.2, .92, ring) * smoothstep(1., .94, ring);
        float pore = smoothstep(.56, .84, texture2D(uNoise, q * vec2(.42, 4.6)).b);
        c = mix(mix(uA, uB, clamp(.55 + (silk - .5) * 1.2 - late * .34, 0., 1.)), uA * .5, pore * .5); rough += .16 * pore;
      }
      // Xước và vân tay mờ: chỗ nhẵn chỗ mờ thì mới ra kim loại thật.
      vec4 n = texture2D(uNoise, (vL.xy + vL.zx * .7) * vec2(5., .8)), blot = texture2D(uNoise, (vL.xy + vL.zx) * .9);
      rough = clamp(rough * (.78 + .34 * n.b + .24 * blot.r), .06, 1.);
      vec4 m = texture2D(uMap, vUv); c = mix(c, m.rgb, m.a * uCut.x); metal *= 1. - m.a * uCut.x;
      if (uCut.y > .001) {
        // Nét khắc lõm: nghiêng pháp tuyến theo sườn nét, đèn rọi xiên thì nổi lên.
        vec2 e = uCut.zw; vec2 g = vec2(texture2D(uMap, vUv + vec2(e.x, 0.)).a - texture2D(uMap, vUv - vec2(e.x, 0.)).a, texture2D(uMap, vUv + vec2(0., e.y)).a - texture2D(uMap, vUv - vec2(0., e.y)).a);
        vec3 a = dFdx(vP), b = dFdy(vP); vec2 s = dFdx(vUv), t = dFdy(vUv); float d = s.x * t.y - s.y * t.x;
        vec3 Tx = normalize((a * t.y - b * s.y) * sign(d)), Ty = normalize((b * s.x - a * t.x) * sign(d));
        N = normalize(N + (Tx * g.x + Ty * g.y) * uCut.y); c *= 1. - .45 * m.a * min(uCut.y, 1.);
      }
      vec3 Tg = normalize(vec3(-(vN.z * vL.y), vN.z * vL.x, 1e-4)); // chỉ dùng cho mặt nằm ngang
      if (uMore.w > 0.) { float r = length(vL.xy); N = normalize(N + vec3(vL.xy / max(r, 1e-3), 0.) * sin(r * uMore.w) * .30); c *= .9 + .1 * sin(r * uMore.w); }
      gVis = visOn(vP); gVis.z *= uDim * mix(mix(uMore.z, 1., smoothstep(0., .22, abs(vP.z))), 1., max(N.z, 0.));
      vec3 base = lin(c), tint = mix(vec3(1.), base * 1.12, metal), spec, dif = lit(vP, N, V, rough, mix(.042, .82, metal), 1., .9 * uDim, spec);
      float fr = .042 + .958 * pow(1. - max(dot(N, V), 0.), 5.);
      spec += roomEnv(vP, reflect(-V, N), rough) * mix(fr, 1., metal) * mix(.5, 1., gVis.z);
      if (uMore.x > 0.) {
        vec3 M = uLampP - vP; float l2 = dot(M, M); M /= sqrt(l2);
        spec += uMore.x * (uSunC * sunAt(vP) * gVis.x * bow(Tg, V, uSunD, N) + uLampC * coneAt(M) * gVis.y / (.35 + l2) * bow(Tg, V, M, N) + uTorchC.rgb * torchAt(vP) * bow(Tg, V, normalize(uTorch - vP), N)) * (.75 + .5 * n.a);
      }
      vec3 o = base * dif * (1. - metal * .82) + spec * tint * mix(.75, 1., metal) + uGlow * (uCut.y > .0005 ? m.a : 1.);
      if (vP.z < -.9) o *= mix(.10, 1., smoothstep(1., -1.7, vP.y)); // sàn nhà: càng vào sâu dưới gầm bàn càng tối
      if (uMore.y > 0.) o += base * (dif + uAmbient) * pow(1. - max(dot(N, V), 0.), 2.2) * uMore.y; // nhung: rìa ngả sáng
      gl_FragColor = show(o, 1.);
    }`;

  // Bộ làm vật liệu cho một cuốn sách (dùng chung đèn và tấm nhiễu của nó). Mọi thứ cùng một chương trình nên chỉ biên dịch một lần.
  function maker({ light, noise, blank, unseen }) {
    const made = [];
    const solid = (a, { b = a, rough = 0.5, metal = 0, wood = 0, axis = 0, ring = 0, velvet = 0, low = 0.4, rib = 0, on = null, map = null, print = 1, cut = 0, glow = 0, both = false } = {}) => {
      const m = new T.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, side: both ? T.DoubleSide : T.FrontSide,
        uniforms: {
          ...light, ...(on?.uniforms ?? unseen), uNoise: { value: noise }, uMap: { value: map ?? blank }, uA: { value: new T.Color(a) }, uB: { value: new T.Color(b) }, uGlow: { value: new T.Color(glow) },
          uSurf: { value: new T.Vector4(rough, metal, wood, axis) }, uMore: { value: new T.Vector4(ring, velvet, low, rib) },
          uCut: { value: new T.Vector4(map && !cut ? print : 0, cut, map ? 1.4 / map.image.width : 0, map ? 1.4 / map.image.height : 0) },
        },
      });
      made.push(m);
      return m;
    };
    return { solid, dispose: () => made.forEach((m) => m.dispose()) };
  }

  /* ---------- Hình khắc cáo và mèo ---------- */
  // Vẽ hai con vật bằng nét, để khắc lên gỗ và lên đồng. gap: khoảng cách giữa hai con, bold: nét dày gấp mấy lần.
  function pairCanvas(w, h, size, gap, { ring = false, soft = 0, bold = 1 } = {}) {
    const [c, g] = K.canvas(w, h);
    // Khắc theo nét viền, chỉ mắt mũi là đục đặc, nên nhỏ mấy vẫn ra con cáo con mèo.
    const animal = (kind, x) => {
      const [lc, lg] = K.canvas(size, size), line = (d, wide) => ((lg.lineWidth = wide * bold), lg.stroke(new Path2D(d))), fill = (d) => lg.fill(new Path2D(d));
      lg.scale(size / 200, size / 200);
      lg.fillStyle = lg.strokeStyle = "#1a0f08";
      lg.lineJoin = lg.lineCap = "round";
      if (kind === "fox") {
        // Cáo: tai nhọn, mõm thon, mắt nhắm cười.
        line("M40 96C33 62 36 30 43 21C60 27 76 41 85 54C95 51 105 51 115 54C124 41 140 27 157 21C164 30 167 62 160 96C168 104 176 114 181 125C160 130 144 146 127 164C113 179 87 179 73 164C56 146 40 130 19 125C24 114 32 104 40 96Z", 9);
        fill("M52 72C48 56 49 44 52 38C61 43 68 50 73 57ZM148 72C152 56 151 44 148 38C139 43 132 50 127 57Z");
        line("M34 121C58 108 78 122 86 146M166 121C142 108 122 122 114 146", 6);
        line("M58 104C62 95 74 95 78 104M122 104C126 95 138 95 142 104", 8);
        fill("M100 147C110 147 114 152 113 157C112 163 105 168 100 168C95 168 88 163 87 157C86 152 90 147 100 147Z");
      } else {
        const [ears, inner, head, rings, dots, nose] = K.CAT.map((l) => l[1]);
        line(ears, 9);
        fill(inner);
        lg.globalCompositeOperation = "destination-out"; // cái đầu che chân tai
        fill(head);
        lg.globalCompositeOperation = "source-over";
        line(head, 9);
        line(rings, 6);
        fill(dots);
        fill(nose);
        line("M38 134L10 130M38 146L10 148M162 134L190 130M162 146L190 148", 5); // ria mép
      }
      g.drawImage(lc, x - size / 2, h / 2 - size / 2);
    };
    if (soft) (g.shadowColor = "#1a0f08"), (g.shadowBlur = soft);
    animal("fox", w / 2 - gap / 2);
    animal("cat", w / 2 + gap / 2);
    if (ring) {
      g.strokeStyle = "#1a0f08";
      g.lineWidth = w * 0.012;
      for (const r of [0.47, 0.435]) g.beginPath(), g.arc(w / 2, h / 2, w * r, 0, 7), g.stroke();
    }
    return c;
  }

  // Tấm thảm cũ trải dưới sàn. Lúc nào cũng nằm ngoài nét nên chỉ cần mảng màu và vài đường viền.
  function rugCanvas() {
    const w = 768, h = 504, [c, g] = K.canvas(w, h), rand = K.random(9), box = (m, fill) => ((g.fillStyle = fill), g.fillRect(m, m, w - 2 * m, h - 2 * m));
    box(0, "#8b7a62");
    box(10, "#6a2f2c");
    box(40, "#c2a87e");
    box(48, "#2c3f6d");
    box(84, "#c2a87e");
    box(90, "#7d3833");
    const gem = (x, y, r, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) g.lineTo(x + a * r * 1.25, y + b * r);
      g.fill();
    };
    for (let x = 66; x < w - 50; x += 41) for (const y of [66, h - 66]) gem(x, y, 11, "#c2a87e");
    for (let y = 104; y < h - 80; y += 41) for (const x of [66, w - 66]) gem(x, y, 11, "#c2a87e");
    for (const [r, fill] of [[150, "#2c3f6d"], [128, "#c2a87e"], [118, "#6a2f2c"], [64, "#c2a87e"], [52, "#2c3f6d"]]) gem(w / 2, h / 2, r, fill);
    for (let i = 0; i < 9000; i++) (g.fillStyle = rand() > 0.5 ? "rgb(255 240 210 / 0.05)" : "rgb(20 10 8 / 0.07)"), g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1);
    return c;
  }

  /* ---------- Cái bàn ---------- */
  function build({ book, group, solid, add, keepTexture }) {
    const walnut = { a: "#2a1810", b: "#6b4329" }, wood = (axis, seed, more = {}) => solid(walnut.a, { b: walnut.b, rough: 0.4, wood: seed, axis, ...more });
    const brass = solid("#b98a45", { rough: 0.27, metal: 0.95 }), old = solid("#8d6a3a", { rough: 0.42, metal: 0.9 });
    // Mép trước của mặt bàn: gờ tròn dày, rồi tới khung hộc tủ lùi vào một chút.
    const nose = [];
    for (let i = 0; i <= 8; i++) nose.push([Math.sin((i / 8) * PI) * 0.034, -0.035 + Math.cos((i / 8) * PI) * 0.035]);
    const strip = (g) => {
      const pos = [], nor = [], uv = [], idx = [];
      nose.forEach(([out, z], i) => {
        const a = (i / 8) * PI;
        for (const x of [-4.6, 5.4]) pos.push(x, FRONT - out, z), nor.push(0, -Math.sin(a), Math.cos(a)), uv.push(0, 0);
        if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      });
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    };
    const edge = add(group, strip(new T.BufferGeometry()), wood(0, 0.7));
    edge.frustumCulled = false;
    const face = DRAWER.face, frame = wood(0, 1.9, { rough: 0.5 }), dark = solid("#090605", { rough: 0.95 });
    const rail = (x, w, z, h) => add(group, facing(board(w, h, 0.05, 0.004)), frame, x, face + 0.05, z);
    rail(0.42, 9.6, -0.085, 0.03);
    rail(0.42, 9.6, DRAWER.top - DRAWER.h - 0.045, 0.07);
    for (const x of [DRAWER.x - DRAWER.w / 2 - 0.04, DRAWER.x + DRAWER.w / 2 + 0.04, -2.2, 3.0]) rail(x, 0.07, DRAWER.top - DRAWER.h / 2, DRAWER.h + 0.02);
    add(group, new T.PlaneGeometry(DRAWER.w + 0.02, DRAWER.h + 0.03).rotateX(PI / 2), dark, DRAWER.x, face + 0.012, DRAWER.top - DRAWER.h / 2); // khoảng tối sau hộc
    // Hai hộc bên cạnh chỉ có mặt trước.
    const front = (g, w, x, seed) => {
      add(g, facing(loft(roundRect(w - 0.012, DRAWER.h - 0.012, 0.012, 3), slab(0.036, 0.007))), wood(0, seed), x, face, DRAWER.top - DRAWER.h / 2);
      add(g, facing(loft(roundRect(w - 0.11, DRAWER.h - 0.11, 0.006, 2), [[-0.012, 0, 1, 0], [-0.012, 0.0015, 0.3, 0.95], [0, 0.0055, 0, 1]])), wood(0, seed + 0.4), x, face - 0.036, DRAWER.top - DRAWER.h / 2);
    };
    const knob = (g, x) => {
      add(g, facing(turned([[0.03, 0], [0.03, 0.006], [0.03, 0.006], [0.012, 0.01], [0.011, 0.03], [0.024, 0.042], [0.03, 0.054], [0.024, 0.066], [0, 0.07]], 28)), brass, x, face - 0.036, DRAWER.lock - 0.045);
    };
    front(group, 1.94, -1.2, 3.1);
    knob(group, -1.2);
    front(group, 1.88, 2.01, 4.7);
    knob(group, 2.01);
    front(group, 1.9, -3.2, 5.9);
    front(group, 1.9, 4.0, 6.6);

    /* ----- Hộc giữa: kéo ra được, có ổ khoá đồng ----- */
    const drawer = new T.Group(), { x, w, d, floor } = DRAWER, inner = solid("#5b3d28", { b: "#8d6444", rough: 0.6, wood: 5.5, axis: 1 });
    group.add(drawer);
    front(drawer, w, x, 2.3);
    for (const s of [-1, 1]) knob(drawer, x + s * 0.41);
    const wall = (gw, gd, px, py) => add(drawer, board(gw, gd, 0.27, 0.004), inner, px, py, floor);
    wall(0.028, d, x - w / 2 + 0.03, face + d / 2);
    wall(0.028, d, x + w / 2 - 0.03, face + d / 2);
    wall(w - 0.06, 0.026, x, face + d - 0.013);
    wall(w - 0.06, 0.02, x, face + 0.012);
    add(drawer, new T.PlaneGeometry(w - 0.06, d), solid("#141d38", { b: "#141d38", rough: 0.95, velvet: 1.5 }), x, face + d / 2, floor + 0.012); // lót nhung xanh đêm

    // Mặt ổ khoá: đĩa đồng khắc cáo mèo, giữa là lỗ khoá.
    const plateT = keepTexture(K.texture(pairCanvas(512, 512, 194, 250, { ring: true, bold: 1.4 })));
    const plate = add(drawer, facing(loft(circle(0.082, 64), slab(0.007, 0.0025))), solid("#c0924c", { rough: 0.25, metal: 0.95, map: plateT, print: 0.85 }), x, face - 0.036, DRAWER.lock);
    const hole = new T.Shape();
    hole.absarc(0, 0.007, 0.0095, -PI / 2 + 0.45, PI * 1.5 - 0.45);
    hole.lineTo(-0.0075, -0.019);
    hole.lineTo(0.0075, -0.019);
    hole.closePath();
    const keyhole = add(drawer, new T.ShapeGeometry(hole, 14).rotateX(PI / 2), dark, x, face - 0.0436, DRAWER.lock);

    /* ----- Tường và sàn, chỉ thấy lờ mờ ----- */
    const paint = solid("#2b3238", { rough: 0.85, low: 0.5 });
    add(group, new T.PlaneGeometry(14, 5).rotateX(PI / 2), paint, 0.4, FRONT + 3.6, 2.1);
    for (const z of [0.62, 0.7, 1.9]) add(group, facing(board(14, z === 0.7 ? 0.03 : 0.012, 0.03, 0.004)), solid("#222a30", { rough: 0.7 }), 0.4, FRONT + 3.6, z);
    add(group, new T.PlaneGeometry(16, 10), solid("#1a100a", { b: "#3a2417", rough: 0.7, wood: 8.3, glow: 0x010102 }), 0.4, -3.2, -3.3);
    add(group, new T.PlaneGeometry(14, 3.4).rotateX(PI / 2), solid("#1b1a1c", { rough: 0.9, glow: 0x010102 }), 0.4, FRONT + 2.4, -1.7); // vách dưới gầm bàn
    add(group, new T.PlaneGeometry(6.4, 4.2), solid("#3a2a22", { rough: 0.95, map: keepTexture(K.texture(rugCanvas())) }), 0.42, -1.75, -3.28);
    return { drawer, plate, keyhole, brass, old, wood };
  }

  return { DRAWER, roundRect, circle, slab, brick, loft, board, puck, facing, turned, rod, lump, drum, maker, pairCanvas, build, VERT };
})();
