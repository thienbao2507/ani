// Căn phòng lúc mở đầu: máy đĩa than, thùng đựng đĩa, đèn bàn chao vải và cái bàn có hộc tủ khoá.
// Nằm bên trái cuốn sách trên cùng mặt bàn (book.table, z = 0) để máy quay lướt liền một mạch từ máy đĩa sang cuốn sách.
// Vật liệu và cách dựng khối ở desk.js, bóng đổ ở shade.js. Nắng, trăng và đèn trong phòng chỉnh ở đây (mood).
window.Room = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, PI = Math.PI;
  const { roundRect, circle, slab, loft, board, puck, facing, turned, rod, lump, drum } = Desk;
  // Vị trí máy đĩa và thùng đĩa (đơn vị: chiều cao trang sách = 1). Sách khi mở ra chỉ tới x = -0.82.
  const PLAYER = { x: -1.8, y: -0.02, w: 1.06, d: 0.84, h: 0.14 };
  const CRATE = { x: -2.5, y: 0.95, rot: 0.42 };
  const LAMP = { x: -0.86, y: 1.02, bulb: 0.6, wide: 0.25, neck: 0.125, low: 0.5, high: 0.745 };
  const PLATTER_R = 0.34, PLATTER_X = -0.1, PLATTER_Y = 0.01; // tâm đĩa trên máy
  const DISC_R = 0.33, DISC_T = 0.012;
  const PLATTER_Z = PLAYER.h + 0.028; // mặt trên thảm lót
  const PIVOT_LOCAL = new T.Vector3(0.36, 0.26, PLAYER.h + 0.072); // trục cần đĩa cao hơn mặt đĩa than
  const ARM_LEN = 0.56;
  const REST_YAW = 0.02, DROP_MIN_YAW = -0.56, DROP_MAX_YAW = -0.84, ARM_MIN_YAW = -0.86, ARM_MAX_YAW = 0.06;
  // Nắng chiều và trăng cùng vào từ một cửa sổ bên phải phía sau. SUN: hướng nhìn về mặt trời, WALL: bức tường có cửa sổ chạy theo hướng nào.
  const SUN = (() => { const a = 0.5, e = 0.7; return new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)); })();
  const WALL = new T.Vector3(Math.cos(-0.66), Math.sin(-0.66), 0);

  // Nhãn giấy giữa đĩa than: vẽ bằng Canvas từ ảnh kỷ niệm sẵn có (SACH_TEXTURES) + tên đĩa.
  function labelTexture(rec, img) {
    const S = 512, [c, g] = K.canvas(S, S), r = S / 2;
    g.translate(r, r);
    // Nền vòng nhãn
    g.beginPath();
    g.arc(0, 0, r, 0, PI * 2);
    g.fillStyle = rec.ring || "#e8c893";
    g.fill();
    // Ảnh tròn trung tâm
    if (img) {
      g.save();
      g.beginPath();
      g.arc(0, 0, r * 0.66, 0, PI * 2);
      g.clip();
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const side = Math.min(iw, ih), sx = (iw - side) / 2, sy = (ih - side) / 2;
      g.drawImage(img, sx, sy, side, side, -r * 0.66, -r * 0.66, r * 1.32, r * 1.32);
      g.restore();
    }
    // Viền mảnh vintage
    g.strokeStyle = rec.ringText || "#261710";
    g.globalAlpha = 0.45;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, r * 0.675, 0, PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, r * 0.96, 0, PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    // Chữ cong quanh nhãn
    const arcText = (text, rad, size, bottom) => {
      g.font = `700 ${size}px "Bona Nova", Georgia, serif`;
      g.fillStyle = rec.ringText || "#261710";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const chars = [...text.normalize("NFC")];
      const widths = chars.map((ch) => g.measureText(ch).width * 1.06);
      const total = widths.reduce((a, b) => a + b, 0);
      const dir = bottom ? -1 : 1;
      let a = (-dir * total) / rad / 2;
      chars.forEach((ch, i) => {
        a += (dir * widths[i]) / rad / 2;
        g.save();
        g.rotate(a);
        g.fillText(ch, 0, bottom ? rad : -rad);
        g.restore();
        a += (dir * widths[i]) / rad / 2;
      });
    };
    arcText(rec.title.toUpperCase(), r * 0.815, 25, false);
    arcText(rec.short || "33 RPM", r * 0.83, 21, true);
    // Lỗ trục giữa đĩa
    g.beginPath();
    g.arc(0, 0, r * 0.08, 0, PI * 2);
    g.fillStyle = "#16110e";
    g.fill();
    const tex = K.texture(c);
    return tex;
  }

  // Bìa giấy vuông cho từng đĩa trong thùng đựng.
  function sleeveTexture(rec, img) {
    const S = 512, [c, g] = K.canvas(S, S);
    g.fillStyle = rec.bg || "#2e2019";
    g.fillRect(0, 0, S, S);
    // Vân giấy kraft cũ nhẹ
    const rand = K.random(rec.title.length * 97 + 13);
    for (let i = 0; i < 650; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255,235,200,0.035)" : "rgba(0,0,0,0.055)";
      g.fillRect(rand() * S, rand() * S, 2 + rand() * 8, 1 + rand() * 3);
    }
    // Khung ảnh giữa bìa
    if (img) {
      const m = 58, w = S - m * 2, h = S * 0.58;
      g.save();
      g.beginPath();
      g.rect(m, m, w, h);
      g.clip();
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const scale = Math.max(w / iw, h / ih), dw = iw * scale, dh = ih * scale;
      g.drawImage(img, m + (w - dw) / 2, m + (h - dh) / 2, dw, dh);
      g.restore();
      g.strokeStyle = "rgba(245,220,175,0.45)";
      g.lineWidth = 3;
      g.strokeRect(m, m, w, h);
    }
    // Chữ bìa dưới ảnh
    g.fillStyle = rec.ring || "#f0d8a8";
    g.textAlign = "center";
    g.font = `700 32px "Bona Nova", Georgia, serif`;
    g.fillText(rec.title, S / 2, S * 0.77);
    g.globalAlpha = 0.78;
    g.font = `italic 21px "Bona Nova", Georgia, serif`;
    g.fillText(rec.short || "", S / 2, S * 0.845);
    g.globalAlpha = 0.35;
    g.strokeStyle = rec.ring || "#f0d8a8";
    g.lineWidth = 2;
    g.strokeRect(18, 18, S - 36, S - 36);
    // Vệt vòng đĩa hằn nhẹ trên bìa giấy cũ
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.44, 0, PI * 2);
    g.strokeStyle = "rgba(255,240,210,0.06)";
    g.lineWidth = 10;
    g.stroke();
    return K.texture(c);
  }

  // Mặt đĩa than: rãnh tròn đồng tâm bắt đèn thành vệt hình nơ, nhãn giấy ở giữa.
  function vinylDisc(light, on, labelTex, tintHex = "#151110") {
    const geo = new T.CylinderGeometry(DISC_R, DISC_R, DISC_T, 128, 1);
    geo.rotateX(PI / 2); // đổi trục Y thành Z
    const mat = new T.ShaderMaterial({
      vertexShader: `
        varying vec3 vO, vW, vU, vR;
        void main() {
          vO = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
          float l = max(length(position.xy), 1e-4); vU = mat3(modelMatrix) * vec3(0., 0., 1.); vR = mat3(modelMatrix) * vec3(position.xy / l, 0.);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform mat4 modelMatrix; uniform sampler2D uLabel; uniform vec3 uBase; uniform float uLabelR;
        varying vec3 vO, vW, vU, vR;
        ${K.NOISE} ${K.LIGHT} ${Shade.READ}
        float bow(vec3 Tg, vec3 V, vec3 L, vec3 N, float p) { float t = dot(Tg, normalize(L + V)); return pow(max(1. - t * t, 0.), p) * smoothstep(-.05, .45, dot(N, L)); }
        void main() {
          float r = length(vO.xy) / ${DISC_R.toFixed(4)}, side = vO.z >= 0. ? 1. : -1.; vec2 rad = vO.xy / max(length(vO.xy), 1e-4);
          mat3 M = mat3(modelMatrix); vec3 V = normalize(cameraPosition - vW), Tg = normalize(M * vec3(-rad.y, rad.x, 0.)), out_ = M * vec3(rad, 0.);
          vec3 N = normalize(M * mix(vec3(0., 0., side), vec3(rad, 0.), smoothstep(.975, 1., r) * .75));
          gVis = visOn(vW);
          // Rãnh thưa giữa các bài, rãnh dày trong bài, vành ngoài nhẵn.
          float groove = smoothstep(uLabelR + .03, uLabelR + .06, r) * (1. - smoothstep(.945, .965, r)), gap = smoothstep(.006, .002, abs(fract(r * 5.2 + .33) - .5) / 5.2) * groove;
          float fine = .5 + .5 * sin(r * 6.2832 * 130.), band = .62 + .55 * vn(vec2(r * 60., 3.)) * vn(vec2(r * 17., 8.)) + .25 * h21(vec2(floor(r * 26.), 4.));
          vec3 L = normalize(uTorch - vW), Q = uLampP - vW; float l2 = dot(Q, Q); Q /= sqrt(l2);
          vec3 lamp = uLampC * coneAt(Q) * gVis.y / (.35 + l2), sun = uSunC * sunAt(vW) * gVis.x, torch = uTorchC.rgb * torchAt(vW);
          vec3 base = lin(uBase) * (.7 + .3 * fine * groove), spec, dif = lit(vW, normalize(N + out_ * sin(r * 6.2832 * 130.) * .10 * groove), V, mix(.17, .42, groove), .045, 1., .85, spec);
          vec3 shine = (torch * bow(Tg, V, L, N, 40.) * .55 + lamp * bow(Tg, V, Q, N, 40.) * .85 + sun * bow(Tg, V, uSunD, N, 60.) * .42 + uKeyC * bow(Tg, V, normalize(uKeyDir), N, 60.) * .3) * mix(.05, 1., groove) * band * (.7 + .3 * fine) * (1. - .8 * gap);
          vec3 env = roomEnv(vW, reflect(-V, N), mix(.10, .30, groove)) * (.05 + .95 * pow(1. - max(dot(N, V), 0.), 5.));
          vec3 col = base * dif + spec * .5 + shine * .34 + env * 1.2;
          // Nhãn giấy giữa đĩa
          vec2 uv = .5 + .5 * vec2(vO.x, vO.y * side) / (${DISC_R.toFixed(4)} * uLabelR);
          vec3 lab = lin(texture2D(uLabel, clamp(uv, 0., 1.)).rgb) * dif * 1.1 + spec * .12;
          col = mix(col * (1. - .5 * smoothstep(.02, 0., abs(r - uLabelR - .012))), lab, 1. - smoothstep(uLabelR - .006, uLabelR + .006, r));
          col = mix(col, vec3(.004), 1. - smoothstep(.030, .040, r)); // lỗ trục
          gl_FragColor = show(col, 1.);
        }`,
      uniforms: { ...light, ...on.uniforms, uLabel: { value: labelTex }, uBase: { value: new T.Color(tintHex) }, uLabelR: { value: 0.38 } },
    });
    return new T.Mesh(geo, mat);
  }

  // Chữ và vạch in trên mặt máy.
  function deckCanvas() {
    const [c, g] = K.canvas(1024, 804), X = (x) => (x / 1 + 0.5) * 1024, Y = (y) => (0.5 - y / 0.785) * 804;
    const ink = "#c8ab78", put = (text, x, y, px, font = "Bona Nova", italic = "") => ((g.font = `${italic} ${px}px "${font}"`), (g.fillStyle = ink), (g.textAlign = "center"), g.fillText(text, X(x), Y(y)));
    put("33", 0.305, -0.345, 21);
    put("45", 0.415, -0.345, 21);
    put("âm lượng", 0.36, -0.135, 19, "Bona Nova", "italic");
    put("Stereo", -0.4, -0.35, 25, "Bona Nova", "italic");
    g.strokeStyle = ink;
    g.lineWidth = 2;
    // Vạch chia quanh núm vặn
    for (let i = 0; i <= 10; i++) {
      const a = -PI * 0.75 + (i / 10) * PI * 1.5, s = Math.sin(a), k = Math.cos(a), r = i % 5 ? 0.062 : 0.066;
      g.beginPath();
      g.moveTo(X(0.36 + s * 0.056), Y(-0.21 + k * 0.056));
      g.lineTo(X(0.36 + s * r), Y(-0.21 + k * r));
      g.stroke();
    }
    return c;
  }

  // Mặt sau bìa đĩa: tên bài, người viết nhạc và mấy hàng chữ nhỏ. In ngược để lúc lật đĩa về phía mình thì đọc được.
  function backCanvas(rec, k) {
    const n = 440, [c, g] = K.canvas(n, n), rand = K.random(50 + k);
    g.fillStyle = "#8a744f";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 2400; i++) (g.fillStyle = rand() > 0.5 ? "rgb(255 244 214 / 0.10)" : "rgb(70 46 20 / 0.08)"), g.fillRect(rand() * n, rand() * n, 1 + rand() * 7, 1);
    g.strokeStyle = g.fillStyle = "#2a1c10";
    g.lineWidth = 1.5;
    g.strokeRect(22, 22, n - 44, n - 44);
    g.textAlign = "center";
    g.font = '700 34px "Bona Nova"';
    g.fillText(rec.title, n / 2, 84);
    g.font = 'italic 19px "Bona Nova"';
    g.fillText(rec.artist, n / 2, 116);
    g.globalAlpha = 0.55;
    for (const [x, rows] of [[52, 9], [238, 9]]) for (let r = 0; r < rows; r++) g.fillRect(x, 156 + r * 19, (0.55 + rand() * 0.45) * 150, 3);
    g.globalAlpha = 1;
    g.font = '18px "Bona Nova"';
    g.fillText(`Mặt A  ·  33⅓  ·  ${rec.duration}`, n / 2, 376);
    const ring = g.createRadialGradient(n / 2, n / 2, n * 0.4, n / 2, n / 2, n * 0.47); // vết hằn tròn của đĩa bên trong
    ring.addColorStop(0, "rgb(60 38 14 / 0)");
    ring.addColorStop(0.5, "rgb(60 38 14 / 0.16)");
    ring.addColorStop(1, "rgb(60 38 14 / 0)");
    g.fillStyle = ring;
    g.fillRect(0, 0, n, n);
    return c;
  }

  // Phong bì giấy cũ, nắp gấp niêm sáp đỏ. Không ghi gì.
  function letterCanvas() {
    const [c, g] = K.canvas(700, 470), rand = K.random(31), w = 700, h = 470, m = 14;
    g.shadowColor = "transparent";
    g.fillStyle = "#e6d9bb";
    g.beginPath();
    g.roundRect ? g.roundRect(m, m, w - 2 * m, h - 2 * m, 5) : g.rect(m, m, w - 2 * m, h - 2 * m);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rand() > 0.5 ? "rgb(255 250 235 / 0.10)" : "rgb(120 88 48 / 0.06)";
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 9, 1 + rand() * 1.6);
    }
    const fold = (pts, from, to) => {
      const f = g.createLinearGradient(...from, ...to);
      f.addColorStop(0, "rgb(84 58 30 / 0.34)");
      f.addColorStop(0.35, "rgb(84 58 30 / 0.05)");
      f.addColorStop(1, "rgb(255 250 235 / 0.10)");
      g.beginPath();
      pts.forEach((p) => g.lineTo(...p));
      g.closePath();
      g.fillStyle = f;
      g.fill();
      g.strokeStyle = "rgb(96 66 34 / 0.35)";
      g.lineWidth = 1.6;
      g.stroke();
    };
    fold([[m, h - m], [w / 2, h * 0.42], [w - m, h - m]], [w / 2, h * 0.42], [w / 2, h]);
    g.shadowColor = "rgb(60 38 16 / 0.55)";
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    g.beginPath();
    for (const p of [[m, m], [w / 2 - 16, h * 0.56], [w / 2 + 16, h * 0.56], [w - m, m]]) g.lineTo(...p);
    g.closePath();
    g.fillStyle = "#eadfc4";
    g.fill();
    g.restore();
    // Sáp đỏ in hình trái tim
    const x = w / 2, y = h * 0.53, r = 47;
    g.shadowColor = "rgb(50 20 10 / 0.6)";
    g.shadowBlur = 10;
    g.shadowOffsetY = 4;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * 2 * PI, q = r * (1 + 0.05 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 9));
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    const wax = g.createRadialGradient(x - 14, y - 18, 4, x, y, r * 1.1);
    wax.addColorStop(0, "#c2463c");
    wax.addColorStop(0.55, "#8f221f");
    wax.addColorStop(1, "#6a1414");
    g.fillStyle = wax;
    g.fill();
    g.shadowColor = "transparent";
    g.lineWidth = 3;
    g.strokeStyle = "rgb(60 8 8 / 0.55)";
    g.beginPath();
    g.arc(x, y, r * 0.72, 0, 7);
    g.stroke();
    g.translate(x, y + 3);
    g.scale(0.9, 0.9);
    g.beginPath();
    g.moveTo(0, 19);
    g.bezierCurveTo(-32, -3, -17, -27, 0, -11);
    g.bezierCurveTo(17, -27, 32, -3, 0, 19);
    g.fillStyle = "rgb(58 8 8 / 0.62)";
    g.fill();
    return c;
  }

  // aspect(): tỉ lệ khung hình lúc này. lite: máy cảm ứng, bớt chi tiết.
  function create({ renderer, book, images, records, portrait, aspect = () => (portrait ? 0.46 : 1.78), lite = false }) {
    const { light } = book, group = new T.Group(), disposables = [];
    const { solid, dispose: dropPaint } = Desk.maker(book), shades = Shade.create(renderer, lite);
    const keepTexture = (t) => (disposables.push(t), t);
    const keep = (m) => (m.geometry && disposables.push(m.geometry), m.material && disposables.push(m.material), m);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = keep(new T.Mesh(geo, mat));
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    // Tấm sáng cộng thêm (quầng, tia), không ghi độ sâu.
    const glowMat = (fragment, uniforms, test = true) => new T.ShaderMaterial({
      vertexShader: "varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec2 vU; ${fragment}`, uniforms, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: test,
    });

    const desk = Desk.build({ book, group, solid, add, keepTexture }), { brass, wood } = desk;
    // Ba mặt phẳng nhận bóng: mặt bàn, mặt máy đĩa và mặt đĩa than. Những vật in bóng khai ngay cạnh chỗ dựng chúng.
    const casts = { table: [], deck: [], disc: [] }, cast = (node, parts, on, more) => {
      const t = shades.cast(node, parts, more);
      for (const name of on) casts[name].push(t);
      return t;
    };
    const ALL = ["table", "deck", "disc"];
    const onTable = shades.plane(0, [-3.7, Book.DESK.front, 2.5, 2.4], 2048, casts.table);
    const onDeck = shades.plane(PLAYER.h + 0.002, [PLAYER.x - PLAYER.w / 2, PLAYER.y - PLAYER.d / 2, PLAYER.x + PLAYER.w / 2, PLAYER.y + PLAYER.d / 2], 1024, casts.deck);
    const onDisc = shades.plane(PLATTER_Z + DISC_T, [PLAYER.x + PLATTER_X - 0.38, PLAYER.y + PLATTER_Y - 0.38, PLAYER.x + PLATTER_X + 0.38, PLAYER.y + PLATTER_Y + 0.38], 768, casts.disc);
    for (const k in onTable.uniforms) book.tableUniforms[k].value = onTable.uniforms[k].value;

    /* ---------- Máy đĩa than ---------- */
    const player = new T.Group();
    player.position.set(PLAYER.x, PLAYER.y, 0);
    group.add(player);
    const chrome = solid("#d9d6d0", { rough: 0.16, metal: 1 }), satin = solid("#a9a49b", { rough: 0.34, metal: 1 }), black = solid("#17161a", { rough: 0.42, metal: 0.25 }), rubber = solid("#141316", { rough: 0.85 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(player, turned([[0.05, 0], [0.052, 0.012], [0.046, 0.024], [0, 0.024]], 24), rubber, sx * (PLAYER.w / 2 - 0.1), sy * (PLAYER.d / 2 - 0.1), 0);
    add(player, loft(roundRect(PLAYER.w, PLAYER.d, 0.055, 7), Desk.brick(PLAYER.h - 0.026, 0.014), true), wood(0, 6.1, { rough: 0.3 }), 0, 0, 0.02); // thân gỗ
    const deckT = keepTexture(K.texture(deckCanvas()));
    add(player, loft(roundRect(PLAYER.w - 0.06, PLAYER.d - 0.055, 0.034, 6), slab(0.009, 0.004)), solid("#1d1c20", { rough: 0.40, metal: 0.42, on: onDeck, map: deckT, print: 0.9 }), 0, 0, PLAYER.h - 0.0065);
    cast(player, [lump(PLAYER.w - 0.08, PLAYER.d, 0.12, 0, 0, 0.02), lump(PLAYER.w, PLAYER.d - 0.08, 0.12, 0, 0, 0.02)], ["table"]);
    // Vặn âm lượng, hai nút tốc độ, đèn báo
    const top = PLAYER.h + 0.002;
    add(player, turned([[0.05, 0], [0.05, 0.004], [0.05, 0.004], [0.043, 0.006], [0.042, 0.03], [0.042, 0.03], [0.038, 0.034], [0, 0.034]], 40), brass, 0.36, -0.21, top);
    add(player, new T.BoxGeometry(0.005, 0.022, 0.002), black, 0.36, -0.188, top + 0.035);
    for (const x of [0.305, 0.415]) add(player, puck(0.02, 0.009, 0.003, 28), satin, x, -0.305, top);
    cast(player, [drum(0.046, 0.034, 0.36, -0.21, top), drum(0.02, 0.009, 0.305, -0.305, top, 0.02, 14), drum(0.02, 0.009, 0.415, -0.305, top, 0.02, 14)], ["deck", "table"]);
    const ledMat = new T.MeshBasicMaterial({ color: 0x3b2210 });
    add(player, new T.SphereGeometry(0.008, 14, 10), ledMat, 0.445, -0.105, top + 0.002);
    const ledGlowMat = glowMat("uniform float uOn; void main() { float a = exp(-dot(vU, vU) * 7.) * uOn; gl_FragColor = vec4(1., .62, .22, a * .9); }", { uOn: { value: 0 } });
    const ledHalo = add(player, new T.PlaneGeometry(0.13, 0.13), ledGlowMat, 0.445, -0.105, top + 0.014);

    // Mâm nhôm xước tròn, vành có chấm, thảm cao su có gờ
    const platter = new T.Group();
    platter.position.set(PLATTER_X, PLATTER_Y, 0);
    player.add(platter);
    add(platter, puck(PLATTER_R + 0.036, 0.0015, 0.0005, 96), solid("#08080a", { rough: 0.7, on: onDeck }), 0, 0, top);
    add(platter, loft(circle(PLATTER_R + 0.024, 120), slab(PLATTER_Z - top - 0.002, 0.005)), solid("#cdbb9a", { rough: 0.26, metal: 1, ring: 0.9, on: onDisc }), 0, 0, top);
    add(platter, puck(PLATTER_R - 0.002, 0.004, 0.002, 96), solid("#1b1a1d", { rough: 0.82, rib: 420, on: onDisc }), 0, 0, PLATTER_Z - 0.004);
    add(platter, turned([[0.0075, 0], [0.0075, 0.03], [0.005, 0.036], [0, 0.037]], 18), chrome, 0, 0, PLATTER_Z - 0.002);
    cast(platter, [drum(PLATTER_R + 0.024, PLATTER_Z - top, 0, 0, top, PLATTER_R + 0.024, 40)], ["table", "deck"]);
    cast(platter, [drum(0.007, 0.03, 0, 0, PLATTER_Z)], ["disc"]);

    // Trụ cần đĩa, cái ngàm và chỗ gác cần
    const base = [[0.07, 0], [0.07, 0.008], [0.066, 0.012], [0.066, 0.012], [0.052, 0.014], [0.05, 0.022], [0.05, 0.022], [0.032, 0.026], [0.03, 0.05], [0.036, 0.054], [0.036, 0.062], [0, 0.062]];
    add(player, turned(base, 44), black, PIVOT_LOCAL.x, PIVOT_LOCAL.y, top);
    add(player, turned([[0.0665, 0.0095], [0.0675, 0.0125], [0.063, 0.0135]], 44), brass, PIVOT_LOCAL.x, PIVOT_LOCAL.y, top);
    add(player, turned([[0.008, 0], [0.008, 0.04], [0, 0.04]], 14), black, 0.386, 0.0, top);
    add(player, facing(new T.TorusGeometry(0.014, 0.004, 8, 18, PI)).rotateX(PI), black, 0.386, 0.0, top + 0.056);
    cast(player, [drum(0.07, 0.014, PIVOT_LOCAL.x, PIVOT_LOCAL.y, top), drum(0.034, 0.05, PIVOT_LOCAL.x, PIVOT_LOCAL.y, top + 0.014), lump(0.026, 0.01, 0.055, 0.386, 0, top)], ["table", "deck"]);

    // Cần đĩa (tonearm) xoay quanh PIVOT_LOCAL.z và nhấc theo trục X của nó
    const armYaw = new T.Group();
    armYaw.position.copy(PIVOT_LOCAL);
    player.add(armYaw);
    add(armYaw, new T.TorusGeometry(0.03, 0.005, 10, 36), satin, 0, 0, 0.014); // vòng ngàm
    for (const s of [-1, 1]) add(armYaw, new T.CylinderGeometry(0.004, 0.004, 0.016, 10).rotateZ(PI / 2), brass, s * 0.022, 0, 0.014);
    const armLift = new T.Group();
    armYaw.add(armLift);
    add(armLift, new T.SphereGeometry(0.0165, 20, 14), satin, 0, 0, 0.014);
    const tube = new T.CylinderGeometry(0.0082, 0.0066, ARM_LEN - 0.04, 20);
    add(armLift, tube, chrome, 0, -ARM_LEN / 2 + 0.014, 0.014);
    add(armLift, rod(0.0062, 0.11), satin, 0, 0.055, 0.014);
    const weight = (g) => g.rotateX(-PI / 2); // tiện quanh z rồi ngả dọc theo cần
    add(armLift, weight(turned([[0, 0], [0.024, 0], [0.024, 0], [0.028, 0.003], [0.028, 0.014], [0.0255, 0.016], [0.0255, 0.02], [0.028, 0.022], [0.028, 0.046], [0.0255, 0.05], [0.0255, 0.05], [0, 0.05]], 36)), black, 0, 0.082, 0.014);
    add(armLift, weight(turned([[0.0225, 0], [0.0285, 0.0015], [0.0285, 0.0065], [0.0225, 0.008]], 36)), satin, 0, 0.074, 0.014);
    add(armLift, weight(turned([[0.0085, 0], [0.0108, 0.002], [0.0108, 0.018], [0.0085, 0.02]], 20)), brass, 0, -ARM_LEN + 0.046, 0.014); // khâu nối đầu kim
    // Đầu kim: vỏ nhôm đen, hộp kim đỏ sậm, tai cầm cong
    const head = new T.Group();
    head.position.set(0, -ARM_LEN + 0.046, 0);
    head.rotation.z = 0.24;
    armLift.add(head);
    add(head, loft(roundRect(0.042, 0.088, 0.008, 4), Desk.brick(0.009, 0.0025), true), black, 0, -0.04, 0.012);
    add(head, board(0.03, 0.044, 0.02, 0.002), solid("#7c1f1c", { rough: 0.3 }), 0, -0.052, -0.008);
    add(head, new T.ConeGeometry(0.0035, 0.014, 10).rotateX(-PI / 2), chrome, 0, -0.07, -0.013);
    const finger = add(head, new T.TorusGeometry(0.024, 0.0026, 8, 20, PI * 0.62), chrome, 0.024, -0.036, 0.018);
    finger.rotation.set(PI / 2, 0.35, 0);
    cast(armLift, [new T.CylinderGeometry(0.0085, 0.007, ARM_LEN - 0.03, 8).translate(0, -ARM_LEN / 2 + 0.01, 0.014), new T.CylinderGeometry(0.027, 0.027, 0.056, 14).translate(0, 0.104, 0.014), rod(0.006, 0.1, 6).translate(0, 0.05, 0.014), drum(0.02, 0.02, 0, 0, 0.004, 0.02, 12)], ALL);
    cast(head, [lump(0.042, 0.088, 0.018, 0, -0.04, 0.002), lump(0.03, 0.044, 0.014, 0, -0.052, -0.01), lump(0.03, 0.006, 0.006, 0.034, -0.04, 0.026)], ALL);

    // Quầng sáng ấm cực nhẹ quanh đầu kim để mời kéo đặt lên đĩa
    const armCueMat = glowMat("uniform float uK; void main() { float d = dot(vU, vU); float a = exp(-d * 4.5) * .42 * uK; gl_FragColor = vec4(1., .72, .34, a); }", { uK: { value: 0 } }, false);
    const armCue = add(armLift, new T.PlaneGeometry(0.28, 0.28), armCueMat, 0.018, -ARM_LEN, 0.02);

    // Góc nghỉ và góc đặt kim trên rãnh đĩa
    const PLAY_YAW_START = DROP_MIN_YAW, PLAY_YAW_END = DROP_MAX_YAW;
    // Vùng bấm: khối vô hình, rộng hơn vật thật cho ngón tay dễ trúng.
    const unseenMat = new T.MeshBasicMaterial({ visible: false });
    const hitBox = (parent, kind, w, d, h, x, y, z) => {
      const m = add(parent, new T.BoxGeometry(w, d, h), unseenMat, x, y, z);
      m.userData.kind = kind;
      return m;
    };
    const armHit = hitBox(armYaw, "arm", 0.24, ARM_LEN + 0.3, 0.24, 0.01, -ARM_LEN / 2 + 0.02, 0.01);
    const setArm = (yaw, lift) => {
      armYaw.rotation.z = yaw;
      armLift.rotation.x = -lift * 0.16; // góc âm quanh +X mới nhấc đầu cần (-Y) lên (+Z)
    };
    setArm(REST_YAW, 0.4);

    /* ---------- Thùng đựng đĩa ---------- */
    const crate = new T.Group();
    crate.position.set(CRATE.x, CRATE.y, 0);
    crate.rotation.z = CRATE.rot;
    group.add(crate);
    const CW = 0.8, CD = 0.5, FRONT_H = 0.2, plank = (seed, axis = 0) => wood(axis, seed, { rough: 0.46 });
    add(crate, board(CW - 0.04, CD - 0.03, 0.02), plank(1.2), 0, 0, 0.006);
    for (const sx of [-1, 1]) {
      add(crate, board(0.026, CD - 0.05, 0.27, 0.007), plank(2.1 + sx * 0.3, 1), sx * (CW / 2 - 0.013), 0, 0.004);
      for (const sy of [-1, 1]) add(crate, board(0.036, 0.036, sy < 0 ? FRONT_H + 0.02 : 0.33, 0.006), plank(3.3 + sx + sy * 0.4, 2), sx * (CW / 2 - 0.014), sy * (CD / 2 - 0.014), 0);
    }
    add(crate, board(CW - 0.05, 0.022, 0.31, 0.006), plank(4.2), 0, CD / 2 - 0.013, 0.004);
    // Mặt trước khắc hình cáo và mèo. Bình thường nét khắc chìm hẳn trong bóng, đèn rọi xiên mới nổi lên.
    const markT = keepTexture(K.texture(Desk.pairCanvas(1024, 256, 208, 300, { soft: 4 })));
    const markMat = wood(0, 5.4, { rough: 0.46, map: markT, cut: 0.001 });
    add(crate, board(CW - 0.05, 0.02, FRONT_H, 0.006), plank(5.4), 0, -CD / 2 + 0.015, 0.004);
    add(crate, new T.PlaneGeometry(CW - 0.08, FRONT_H - 0.03).rotateX(PI / 2), markMat, 0, -CD / 2 + 0.0045, 0.004 + FRONT_H / 2);
    for (const sx of [-1, 1]) for (const z of [0.05, 0.16]) add(crate, facing(puck(0.007, 0.004, 0.002, 14)), brass, sx * (CW / 2 - 0.014), -CD / 2 + 0.004, z); // đinh đồng
    cast(crate, [lump(CW, 0.03, FRONT_H, 0, -CD / 2 + 0.012), lump(CW, 0.026, 0.31, 0, CD / 2 - 0.013), lump(0.028, CD, 0.27, -CW / 2 + 0.013, 0), lump(0.028, CD, 0.27, CW / 2 - 0.013, 0), lump(CW, CD, 0.03)], ALL);

    // Bốn bìa đĩa xếp trong thùng, ngả ra sau để thấy ảnh bìa
    const paper = solid("#7d6847", { rough: 0.85 });
    const sleeves = records.map((rec, i) => {
      const tex = keepTexture(sleeveTexture(rec, images[rec.photo]));
      const holder = new T.Group(), yPos = -0.13 + i * 0.086, lean = 1.22 - i * 0.008;
      holder.position.set(0, yPos, 0.026);
      holder.rotation.x = lean;
      add(holder, board(0.66, 0.66, 0.009, 0.0015), paper, 0, 0.33, -0.0095);
      const card = add(holder, new T.PlaneGeometry(0.655, 0.655), solid("#2e2019", { rough: 0.55, map: tex, low: 0.25 }), 0, 0.33, 0.0002);
      add(holder, new T.PlaneGeometry(0.655, 0.655).rotateX(PI), solid("#8f7b58", { rough: 0.9, map: keepTexture(K.texture(backCanvas(rec, i))) }), 0, 0.33, -0.0098);
      card.userData.recordIndex = i;
      crate.add(holder);
      cast(holder, [lump(0.66, 0.66, 0.012, 0, 0.33, -0.01)], ALL);
      return { holder, card, baseY: yPos, baseRotX: lean, lift: 0, hover: 0, nod: 0 };
    });

    /* ---------- Đèn bàn: đế đồng tiện, chao vải xếp ly nghiêng được quanh bóng đèn ---------- */
    const lamp = new T.Group();
    lamp.position.set(LAMP.x, LAMP.y, 0);
    group.add(lamp);
    const aged = solid("#a87a3c", { rough: 0.3, metal: 0.95, ring: 0.5 });
    add(lamp, turned([[0.155, 0], [0.158, 0.008], [0.152, 0.018], [0.152, 0.018], [0.135, 0.022], [0.125, 0.036], [0.06, 0.046], [0.034, 0.06], [0.026, 0.085], [0.034, 0.1], [0.034, 0.108], [0.02, 0.118], [0.014, 0.16], [0.012, 0.3], [0.017, 0.33], [0.024, 0.345], [0.017, 0.36], [0.012, 0.385], [0.012, 0.5], [0.022, 0.505], [0.024, 0.56], [0, 0.56]], 52), aged);
    cast(lamp, [drum(0.156, 0.022), drum(0.11, 0.03, 0, 0, 0.02, 0.05), drum(0.014, 0.42, 0, 0, 0.05, 0.012, 10)], ALL);
    const lampHead = new T.Group(); // xoay quanh tâm bóng đèn
    lampHead.position.z = LAMP.bulb;
    lamp.add(lampHead);
    const shadeU = { uGlow: { value: 1 }, uLow: { value: LAMP.low - LAMP.bulb }, uHigh: { value: LAMP.high - LAMP.bulb } };
    const shadeMat = new T.ShaderMaterial({
      vertexShader: Desk.VERT,
      fragmentShader: `
        uniform float uGlow, uLow, uHigh; varying vec3 vP, vN, vL; varying vec2 vUv;
        ${K.NOISE} ${K.LIGHT}
        void main() {
          vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP); bool inside = !gl_FrontFacing;
          float a = atan(vL.y, vL.x), t = clamp((vL.z - uLow) / (uHigh - uLow), 0., 1.), fold = sin(a * 44.), weave = .90 + .10 * vn(vec2(a * 260., vL.z * 1400.)) + .06 * vn(vec2(a * 40., vL.z * 60.));
          vec3 side = normalize(vec3(-vN.y, vN.x, 0.)); N = normalize(N + side * cos(a * 44.) * .55);
          // Bóng đèn nằm bên trong: ngang bóng thì vải sáng nhất, lên xuống hai mép thì sẫm dần, nếp gấp dày hơn nên tối hơn.
          float d = length(vec2(length(vL.xy), vL.z)), hot = .021 / (d * d) * (.70 + .30 * fold) * weave, hem = smoothstep(.0, .035, t) * smoothstep(1., .955, t);
          vec3 cloth = lin(vec3(.86, .74, .55)) * weave * mix(.55, 1., hem), spec, dif = lit(vP, N, V, .9, .03, 1., .8, spec);
          vec3 through = mix(vec3(1., .40, .12), vec3(1., .62, .30), clamp(hot, 0., 1.)) * hot * mix(.30, 1., hem) * uGlow * (inside ? 2.3 : 1.);
          gl_FragColor = show(cloth * (dif - uLampC * .03) * (inside ? .3 : .55) + through, 1.);
        }`,
      uniforms: { ...light, ...shadeU }, side: T.DoubleSide,
    });
    add(lampHead, new T.CylinderGeometry(LAMP.neck, LAMP.wide, LAMP.high - LAMP.low, lite ? 66 : 132, 6, true).rotateX(PI / 2).translate(0, 0, (LAMP.high + LAMP.low) / 2 - LAMP.bulb), shadeMat);
    for (const [r, z] of [[LAMP.wide, LAMP.low], [LAMP.neck, LAMP.high]]) add(lampHead, new T.TorusGeometry(r, 0.0045, 8, 72), aged, 0, 0, z - LAMP.bulb); // viền
    for (let i = 0; i < 3; i++) add(lampHead, rod(0.0028, LAMP.neck, 8).translate(0, LAMP.neck / 2, 0).rotateZ((i * 2 * PI) / 3), aged, 0, 0, LAMP.high - LAMP.bulb - 0.004);
    add(lampHead, turned([[0.012, 0], [0.012, 0.008], [0.006, 0.012], [0.006, 0.02], [0.013, 0.028], [0.015, 0.038], [0.009, 0.05], [0, 0.054]], 20), aged, 0, 0, LAMP.high - LAMP.bulb - 0.006);
    const bulbMat = new T.ShaderMaterial({ vertexShader: Desk.VERT, fragmentShader: "uniform float uGlow; varying vec3 vP, vN, vL; varying vec2 vUv; void main() { float f = max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.); gl_FragColor = vec4(mix(vec3(.10, .08, .06), mix(vec3(1., .78, .46), vec3(1., .97, .88), f), clamp(uGlow, 0., 1.)), 1.); }", uniforms: { uGlow: shadeU.uGlow } });
    add(lampHead, new T.SphereGeometry(0.042, 20, 16), bulbMat, 0, 0, 0.004);
    cast(lampHead, [new T.CylinderGeometry(LAMP.neck, LAMP.wide, LAMP.high - LAMP.low, 34, 1, true).rotateX(PI / 2).translate(0, 0, (LAMP.high + LAMP.low) / 2 - LAMP.bulb), drum(LAMP.neck, 0.004, 0, 0, LAMP.high - LAMP.bulb - 0.01)], ALL, { lamp: false });
    // Quầng ấm lơ lửng quanh chao
    const haloMat = glowMat("uniform float uK; void main() { float d = dot(vU, vU); gl_FragColor = vec4(1., .60, .26, (exp(-d * 5.) - .0067) * .20 * uK); }", { uK: { value: 1 } }, false);
    const halo = add(lamp, new T.PlaneGeometry(2.1, 2.1), haloMat, 0, 0, LAMP.bulb - 0.02);
    halo.renderOrder = 40;
    const lampHit = hitBox(lamp, "lamp", 0.62, 0.62, 0.86, 0, 0, 0.43);

    /* ---------- Vài món nằm trên bàn ---------- */
    const props = new T.Group();
    group.add(props);
    // Bút máy sơn đen khoen đồng
    const pen = new T.Group();
    pen.position.set(1.52, 0.02, 0.021);
    pen.rotation.z = 0.32;
    props.add(pen);
    const along = (points, seg = 26) => turned(points, seg).rotateX(-PI / 2); // tiện rồi đặt nằm dọc y
    const lacquer = solid("#101116", { rough: 0.14 });
    add(pen, along([[0, -0.3], [0.009, -0.298], [0.0165, -0.27], [0.019, -0.1], [0.0195, 0.0]]), lacquer);
    add(pen, along([[0.0195, 0.0], [0.0215, 0.001], [0.0215, 0.011], [0.0205, 0.012]]), brass);
    add(pen, along([[0.0205, 0.012], [0.0215, 0.1], [0.0195, 0.25], [0.011, 0.285], [0, 0.29]]), lacquer);
    add(pen, along([[0.0202, 0.236], [0.0212, 0.238], [0.0212, 0.246], [0.0195, 0.248]]), brass);
    add(pen, board(0.009, 0.17, 0.004, 0.0015), brass, 0, 0.16, 0.0215);
    cast(pen, [new T.CylinderGeometry(0.018, 0.021, 0.56, 10)], ["table"]);
    // Tách cà phê đang uống dở
    const cup = new T.Group();
    cup.position.set(1.72, 0.92, 0);
    props.add(cup);
    const glaze = solid("#d8cfbf", { rough: 0.2 });
    add(cup, turned([[0, 0.006], [0.09, 0.006], [0.1, 0.012], [0.185, 0.03], [0.198, 0.038], [0.2, 0.042], [0.196, 0.044], [0.18, 0.038], [0.105, 0.021], [0.092, 0.018], [0, 0.018]], 56), glaze);
    add(cup, turned([[0.055, 0.018], [0.062, 0.02], [0.085, 0.05], [0.108, 0.11], [0.113, 0.152], [0.1125, 0.157], [0.108, 0.157], [0.103, 0.11], [0.09, 0.07]], 56), glaze);
    add(cup, puck(0.1035, 0.002, 0.0005, 48), solid("#1a0d07", { rough: 0.05 }), 0, 0, 0.118);
    add(cup, facing(new T.TorusGeometry(0.036, 0.0085, 10, 26)).rotateZ(-0.5), glaze, 0.13, -0.07, 0.095);
    cast(cup, [drum(0.12, 0.02, 0, 0, 0, 0.2), drum(0.065, 0.13, 0, 0, 0.02, 0.112), lump(0.07, 0.02, 0.07, 0.13, -0.07, 0.06)], ["table"]);
    // Bức thư niêm sáp và cành phi yến gác lên
    const flat = (canvas, w, h, x, y, z, rot, more = {}) => {
      const g = new T.Group(), tex = keepTexture(K.texture(canvas, { premultiplyAlpha: true })), blurred = keepTexture(K.texture(Tear.shade(canvas, 0.12), { premultiplyAlpha: true })), rim = 0.24 * Math.max(w, h);
      g.position.set(x, y, z);
      g.rotation.z = rot;
      const see = (geo, fragment, uniforms, order) => {
        const m = add(g, geo, new T.ShaderMaterial({ vertexShader: Desk.VERT, fragmentShader: `uniform sampler2D uMap; varying vec3 vP, vN, vL; varying vec2 vUv; ${K.NOISE} ${K.LIGHT} ${Shade.READ} ${fragment}`, uniforms: { ...light, ...onTable.uniforms, ...uniforms }, transparent: true, premultipliedAlpha: true, depthWrite: false }));
        m.renderOrder = order;
        return m;
      };
      see(new T.PlaneGeometry(w + rim, h + rim).translate(-0.006, -0.004, -z + 0.0012), "void main() { gl_FragColor = vec4(0., 0., 0., texture2D(uMap, vUv).a * .62); }", { uMap: { value: blurred } }, 1);
      see(new T.PlaneGeometry(w, h), `void main() { vec4 m = texture2D(uMap, vUv); if (m.a < .01) discard; vec3 N = normalize(vN), V = normalize(cameraPosition - vP), spec; gVis = visAt(vP.xy);
        vec3 dif = lit(vP, N, V, .75, .03, 1., 1., spec); gl_FragColor = vec4(show(lin(m.rgb / m.a) * dif + spec * .4, 1.).rgb * m.a, m.a); }`, { uMap: { value: tex } }, 2);
      props.add(g);
      return g;
    };
    const letter = letterCanvas();
    flat(letter, 0.62, 0.62 * (letter.height / letter.width), 0.4, 1.12, 0.004, -0.16);
    const sprig = Flower.sprig(900, 4, { bend: 0.1 });
    flat(sprig, 0.86 * (sprig.width / sprig.height), 0.86, 0.74, 0.98, 0.016, -1.2);

    /* ---------- Đĩa than đang đặt hoặc đang quay ---------- */
    const labelCache = new Map();
    const getLabel = (idx) => {
      if (!labelCache.has(idx)) labelCache.set(idx, keepTexture(labelTexture(records[idx], images[records[idx].photo])));
      return labelCache.get(idx);
    };
    const discMesh = keep(vinylDisc(light, onDisc, getLabel(0), records[0].discTint || "#14100f"));
    discMesh.visible = false;
    discMesh.position.set(PLAYER.x + PLATTER_X, PLAYER.y + PLATTER_Y, PLATTER_Z + DISC_T / 2);
    group.add(discMesh);
    cast(discMesh, [drum(DISC_R, DISC_T, 0, 0, -DISC_T / 2, DISC_R, 40)], ["table", "deck"]);

    /* ---------- Cuốn sách in bóng lên bàn: hai khối hộp theo số đo của book.js ---------- */
    const lying = new T.Object3D(), flap = new T.Object3D(), unit = [new T.BoxGeometry(1, 1, 1)];
    group.add(lying, flap);
    cast(lying, unit, ["table"]);
    cast(flap, unit, ["table"]);
    const boxed = (o, b, tall, lift) => {
      o.visible = tall > 0.002;
      o.position.set((b.x + b.z) / 2, (b.y + b.w) / 2, lift + tall / 2);
      o.scale.set(Math.max(b.z - b.x, 1e-3), b.w - b.y, Math.max(tall, 1e-3));
    };

    /* ---------- Hạt bụi trôi trong vệt nắng ---------- */
    const DUST = lite ? 260 : 620, motes = new T.BufferGeometry(), seeds = new Float32Array(DUST * 4), seedAt = K.random(77), time = { value: 0 }, dustPx = { value: 1000 };
    for (let i = 0; i < seeds.length; i++) seeds[i] = seedAt();
    motes.setAttribute("position", new T.BufferAttribute(new Float32Array(DUST * 3), 3));
    motes.setAttribute("aSeed", new T.BufferAttribute(seeds, 4));
    const moteMesh = add(group, motes, new T.ShaderMaterial({
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime, uPx; varying vec4 vC; ${K.RAYS}
        void main() {
          vec3 p = vec3(-3.4, -1.1, .06) + fract(aSeed.xyz + vec3(.006, -.004, -.0022) * uTime * (.4 + aSeed.w)) * vec3(5.4, 3.0, 1.25);
          p += vec3(sin(uTime * .31 + aSeed.w * 40.), cos(uTime * .23 + aSeed.x * 40.), sin(uTime * .19 + aSeed.y * 40.)) * .05;
          vec3 M = uLampP - p; float l2 = dot(M, M); vec3 c = uSunC * sunAt(p) * .85 + uLampC * coneAt(M / sqrt(l2)) / (.25 + l2) * .55;
          vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float s = (.0016 + .0052 * pow(aSeed.w, 7.)) * uPx / -v.z; gl_PointSize = max(s, 1.5);
          vC = vec4(c, min(1., s / 1.5) * smoothstep(0., .12, fract(aSeed.z - .0022 * uTime * (.4 + aSeed.w))) * .5);
        }`,
      fragmentShader: "varying vec4 vC; void main() { float a = smoothstep(.5, .05, length(gl_PointCoord - .5)) * vC.a; gl_FragColor = vec4(min(vC.rgb, 1.5) * a, 0.); }",
      uniforms: { ...light, uTime: time, uPx: dustPx }, transparent: true, premultipliedAlpha: true, depthWrite: false,
    }));
    moteMesh.visible = false;
    group.remove(moteMesh);
    const moteCloud = new T.Points(motes, moteMesh.material);
    moteCloud.frustumCulled = false;
    moteCloud.renderOrder = 50;
    group.add(moteCloud);

    /* ---------- Vùng bấm ---------- */
    const playerHit = hitBox(group, "player", PLAYER.w + 0.12, PLAYER.d + 0.12, 0.35, PLAYER.x, PLAYER.y, 0.15);
    const crateHit = hitBox(group, "crate", 0.9, 0.62, 0.72, CRATE.x, CRATE.y, 0.34);
    crateHit.rotation.z = CRATE.rot;
    const bookHit = hitBox(group, "book", book.bw + 0.1, book.bh + 0.1, 0.25, book.bw / 2, 0, 0.1);

    /* ---------- Nắng, trăng, đèn ----------
       gold: nắng chiều, moon: trăng, lamp: đèn bàn, mỗi thứ từ 0 tới 1. sweep: vệt nắng lệch khỏi chỗ của nó bao xa. Chuyển bằng tune(). */
    const mood = { gold: 0, moon: 0, lamp: 0, sweep: 0 }, beam = { x: 0, y: 0, tilt: 0 };
    light.uSunD.value.copy(SUN);
    light.uSunY.value.crossVectors(WALL, SUN).normalize();
    {
      const n = new T.Vector3(-WALL.y, WALL.x, 0);
      light.uSunX.value.copy(WALL).addScaledVector(n, -SUN.dot(WALL) / SUN.dot(n));
    }
    light.uSlat.value.set(0.142, 0.5, 0.2, 0);
    light.uPane.value.set(-3.0, -1.45, 1.75, 1.2);
    light.uLampP.value.set(LAMP.x, LAMP.y, LAMP.bulb);
    const DOWN = new T.Vector3(0, 0, -1), axis = new T.Vector3(), GOLD = [5.4, 3.0, 1.45], MOON = [0.30, 0.50, 0.96], BULB = [3.9, 2.15, 0.95];
    // Nghiêng chao đèn: miệng chao ngả về phía (x, y), tilt là góc nghiêng.
    function aimLamp(x, y, tilt) {
      Object.assign(beam, { x, y, tilt });
      const l = Math.hypot(x, y) || 1;
      axis.set((Math.sin(tilt) * x) / l, (Math.sin(tilt) * y) / l, -Math.cos(tilt));
      lampHead.quaternion.setFromUnitVectors(DOWN, axis);
      light.uLampA.value.copy(axis);
    }
    aimLamp(-1, 0, 0);
    light.uLampK.value.set(0.42, 0.33, 0.075, 0);
    // Đổi dần sang giờ khác trong ngày: tune({ gold: 0, moon: 1, lamp: 1 }, 4).
    let tuning = 0;
    function tune(goal, seconds = 0) {
      const from = { ...mood }, me = ++tuning;
      if (!seconds) return Object.assign(mood, goal), Promise.resolve();
      return play(seconds, (k) => {
        if (me === tuning) for (const p in goal) mood[p] = lerp(from[p], goal[p], k);
      });
    }
    function shine(flicker) {
      const { gold, moon, lamp: on } = mood, set = (u, a, k, b = a, j = 0) => u.value.setRGB(...a.map((v, i) => v * k + b[i] * j));
      set(light.uSunC, GOLD, gold, MOON, moon);
      set(light.uLampC, BULB, on * flicker);
      light.uSlat.value.w = mood.sweep + (calm ? 0 : 0.008 * Math.sin(clock * 0.43) + 0.005 * Math.sin(clock * 0.19 + 1)); // mành khẽ đưa theo gió
      shadeU.uGlow.value = on * flicker;
      haloMat.uniforms.uK.value = on * flicker;
    }

    /* ---------- Trạng thái hoạt ảnh ---------- */
    let activeIdx = -1, spinning = false, placing = false, discLoaded = false, needleOn = false, draggingArm = false, waitingCue = false;
    let discAngle = 0, progress = 0, hoverIdx = -1, calm = false, clock = 0;
    let dropYaw = PLAY_YAW_START;
    const armState = { yaw: REST_YAW, lift: 0.4, yawGoal: REST_YAW, liftGoal: 0.4 };
    const applyArm = () => setArm(armState.yaw, armState.lift);

    // Vòng sáng mảnh chỉ vùng hạ kim khi người xem chờ kéo hoặc đang cầm cần
    const grooveRingMat = new T.ShaderMaterial({
      vertexShader: "varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `
        varying vec2 vU; uniform float uK;
        void main() {
          float r = length(vU);
          float band = smoothstep(0.41, 0.46, r) * (1. - smoothstep(0.92, 0.96, r));
          float edge = exp(-pow((r - 0.86) / 0.035, 2.)) * 0.7;
          float a = (band * 0.09 + edge * 0.28) * uK;
          gl_FragColor = vec4(1.0, 0.76, 0.42, a);
        }`,
      uniforms: { uK: { value: 0 } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const grooveRing = add(player, new T.PlaneGeometry(DISC_R * 2, DISC_R * 2), grooveRingMat, PLATTER_X, PLATTER_Y, PLATTER_Z + DISC_T + 0.004);

    // Ba góc nhìn tách bạch: căn phòng, kệ chọn đĩa (chừa chỗ dưới cho #rack), và máy đĩa căn giữa tuyệt đối.
    // wide, tall: khung cần thấy trọn, máy quay tự lùi cho vừa với tỉ lệ màn hình.
    const TAN = 2 * Math.tan(PI * (11 / 180));
    const frame = (x, y, wide, tall, tilt, yaw, more) => ({ x, y, d: Math.max(wide / aspect(), tall) / TAN, tilt, yaw, z: 0.05, ...more });
    const views = () =>
      portrait
        ? {
            room: frame(-1.62, 0.44, 1.9, 3.3, 0.84, -0.04),
            rack: frame(PLAYER.x, PLAYER.y - 0.5, 1.24, 2.62, 0.49, 0),
            turntable: frame(PLAYER.x, PLAYER.y + 0.02, 1.2, 2.5, 0.5, 0),
          }
        : {
            room: frame(-0.92, 0.44, 4.3, 2.42, 0.86, -0.13),
            rack: frame(PLAYER.x - 0.04, PLAYER.y - 0.25, 1.9, 1.21, 0.49, -0.02),
            turntable: frame(PLAYER.x, PLAYER.y + 0.02, 1.9, 1.19, 0.5, -0.02),
          };

    async function selectRecord(idx, { quick = false, manualArm = false, onReady, onNeedle } = {}) {
      if (placing) return;
      placing = true;
      const same = idx === activeIdx && (spinning || discLoaded);
      if (same && needleOn) {
        placing = false;
        return;
      }
      const hadDisc = activeIdx >= 0;
      const targetPos = new T.Vector3(PLAYER.x + PLATTER_X, PLAYER.y + PLATTER_Y, PLATTER_Z + DISC_T / 2);
      const sleeve = sleeves[idx];

      // 1. Nhấc cần đĩa về chỗ nghỉ nếu đang đặt trên đĩa cũ
      if (hadDisc && (needleOn || Math.abs(armState.yaw - REST_YAW) > 0.04)) {
        spinning = false;
        needleOn = false;
        const y0 = armState.yaw, l0 = armState.lift;
        await play(quick ? 0.12 : 0.3, (k) => {
          armState.lift = lerp(l0, 0.72, k);
          applyArm();
        });
        await play(quick ? 0.15 : 0.44, (k) => {
          armState.yaw = lerp(y0, REST_YAW, k);
          armState.lift = lerp(0.72, 0.4, k);
          applyArm();
        });
      }
      if (hadDisc) {
        const oldPos = discMesh.position.clone();
        await play(quick ? 0.15 : 0.4, (k) => {
          discMesh.position.set(lerp(oldPos.x, CRATE.x, k), lerp(oldPos.y, CRATE.y + 0.1, k), lerp(oldPos.z, 0.62, Math.sin(PI * k) * 0.75 + k * 0.35));
          discMesh.rotation.set(lerp(0, 0.55, k), 0, discAngle);
        });
      }

      // 2. Bìa đĩa được chọn nhô lên khỏi thùng, đĩa than trượt ra và hạ xuống mâm
      activeIdx = idx;
      discLoaded = false;
      needleOn = false;
      discMesh.material.uniforms.uLabel.value = getLabel(idx);
      discMesh.material.uniforms.uBase.value.set(records[idx].discTint || "#0b0908");
      discMesh.visible = true;
      Sound.sleeve();

      const fromSleeve = new T.Vector3();
      sleeve.holder.getWorldPosition(fromSleeve);
      fromSleeve.z += 0.36;

      await play(quick ? 0.15 : 0.4, (k) => {
        sleeve.lift = Math.sin(PI * k) * 0.24 + (k > 0.5 ? 0.12 * (1 - k) * 2 : 0);
      });
      await play(quick ? 0.2 : 0.85, (k) => {
        const arc = Math.sin(PI * k);
        discMesh.position.set(lerp(fromSleeve.x, targetPos.x, k), lerp(fromSleeve.y, targetPos.y, k), lerp(fromSleeve.z, targetPos.z + 0.22, k) + arc * 0.36);
        discMesh.rotation.set(lerp(1.05, 0, ease(0, 0.75, k)), lerp(-0.18, 0, k), discAngle + k * 0.4);
      }, "soft");
      await play(quick ? 0.08 : 0.26, (k) => {
        discMesh.position.set(targetPos.x, targetPos.y, lerp(targetPos.z + 0.22, targetPos.z, k) - Math.sin(PI * k) * 0.008);
        discMesh.rotation.set(0, 0, discAngle + 0.4);
      }, "in");
      discAngle += 0.4;
      discMesh.position.copy(targetPos);
      discLoaded = true;
      spinning = true; // mâm đĩa quay nhẹ chờ người xem kéo cần kim đặt lên

      // Đèn báo hổ phách bật dịu
      play(0.35, (k) => {
        ledGlowMat.uniforms.uOn.value = manualArm ? 0.48 * k : k;
        ledMat.color.setHex(manualArm ? 0xd98a38 : 0xffb454);
      });

      if (manualArm) {
        waitingCue = true;
        armState.yaw = armState.yawGoal = REST_YAW;
        armState.lift = armState.liftGoal = 0.42;
        applyArm();
        placing = false;
        onReady?.(idx);
        return;
      }

      // 3. Tự động hạ kim (chỉ dùng khi đổi đĩa từ ngăn kéo lúc đang đọc sách / đi bộ)
      await dropArmAt(PLAY_YAW_START, { quick, onNeedle });
      placing = false;
    }

    async function dropArmAt(targetYaw, { quick = false, onNeedle } = {}) {
      waitingCue = false;
      const yaw = clamp(targetYaw, DROP_MAX_YAW, DROP_MIN_YAW);
      dropYaw = yaw;
      const y0 = armState.yaw, l0 = armState.lift;
      await play(quick ? 0.16 : Math.max(0.18, Math.abs(yaw - y0) * 0.9), (k) => {
        armState.lift = lerp(l0, 0.85, ease(0, 0.3, k));
        armState.yaw = lerp(y0, yaw, k);
        applyArm();
      });
      await play(quick ? 0.1 : 0.28, (k) => {
        armState.lift = lerp(0.85, 0.0, k);
        applyArm();
      }, "in");
      needleOn = true;
      armState.yaw = armState.yawGoal = yaw;
      armState.lift = armState.liftGoal = 0;
      play(0.28, (k) => {
        ledGlowMat.uniforms.uOn.value = lerp(0.48, 1.0, k);
        ledMat.color.setHex(0xffb454);
      });
      onNeedle?.(activeIdx, (DROP_MIN_YAW - yaw) / (DROP_MIN_YAW - DROP_MAX_YAW));
    }

    // Chuyển điểm con trỏ sang góc cần kim quanh trục PIVOT_LOCAL
    const armPlane = new T.Plane(new T.Vector3(0, 0, 1), -PIVOT_LOCAL.z);
    const hitPt = new T.Vector3();
    function armYawFromPointer(nx, ny, camera) {
      ray.setFromCamera(v2.set(nx, ny), camera);
      if (!ray.ray.intersectPlane(armPlane, hitPt)) return armState.yaw;
      const dx = hitPt.x - (PLAYER.x + PIVOT_LOCAL.x);
      const dy = hitPt.y - (PLAYER.y + PIVOT_LOCAL.y);
      return clamp(Math.atan2(dx, -dy), ARM_MIN_YAW, ARM_MAX_YAW);
    }
    function startArmDrag(nx, ny, camera) {
      if (!discLoaded || placing) return false;
      draggingArm = true;
      needleOn = false;
      armState.liftGoal = 0.72;
      armState.yawGoal = armYawFromPointer(nx, ny, camera);
      return true;
    }
    function moveArmDrag(nx, ny, camera) {
      if (!draggingArm) return;
      armState.yawGoal = armYawFromPointer(nx, ny, camera);
    }
    function endArmDrag({ onNeedle, onPark } = {}) {
      if (!draggingArm) return false;
      draggingArm = false;
      const yaw = armState.yawGoal;
      if (yaw <= DROP_MIN_YAW + 0.04) {
        const land = clamp(yaw, DROP_MAX_YAW, DROP_MIN_YAW);
        dropYaw = land;
        waitingCue = false;
        needleOn = false;
        armState.yawGoal = land;
        armState.liftGoal = 0;
        const y0 = armState.yaw, l0 = armState.lift;
        play(0.22, (k) => {
          armState.lift = lerp(l0, 0, k);
          armState.yaw = lerp(y0, land, k);
          applyArm();
        }, "in").then(() => {
          needleOn = true;
          armState.lift = armState.liftGoal = 0;
          ledGlowMat.uniforms.uOn.value = 1;
          ledMat.color.setHex(0xffb454);
          onNeedle?.(activeIdx, clamp((DROP_MIN_YAW - land) / (DROP_MIN_YAW - DROP_MAX_YAW)));
        });
        return true;
      } else {
        needleOn = false;
        waitingCue = true;
        armState.yawGoal = REST_YAW;
        armState.liftGoal = 0.42;
        const y0 = armState.yaw, l0 = armState.lift;
        play(0.32, (k) => {
          armState.yaw = lerp(y0, REST_YAW, k);
          armState.lift = lerp(l0, 0.42, k);
          applyArm();
        }, "out");
        onPark?.();
        return false;
      }
    }

    const ray = new T.Raycaster(), v2 = new T.Vector2();
    function pick(nx, ny, camera) {
      ray.setFromCamera(v2.set(nx, ny), camera);
      const targets = [...(discLoaded ? [armHit] : []), playerHit, crateHit, lampHit, ...(book.away ? [] : [bookHit]), ...sleeves.map((s) => s.card)];
      const hits = ray.intersectObjects(targets, false);
      if (!hits.length) return null;
      const obj = hits[0].object;
      if (obj.userData.recordIndex !== undefined) return { kind: "sleeve", index: obj.userData.recordIndex };
      return { kind: obj.userData.kind };
    }

    function update(dt, camera, isCalm, trackRatio = 0) {
      calm = isCalm;
      clock += dt;
      const flicker = calm ? 1 : 1 + 0.025 * Math.sin(clock * 6.3) + 0.015 * Math.sin(clock * 11.7);
      shine(flicker);
      time.value = clock;
      dustPx.value = renderer.domElement.height / (2 * Math.tan(PI * (11 / 180)));
      for (const o of [halo, ledHalo, armCue]) facingCamera(o, camera);

      const pulseCue = draggingArm ? 0.85 : waitingCue ? 0.52 + 0.34 * Math.sin(clock * 3.4) : 0;
      armCueMat.uniforms.uK.value += (pulseCue - armCueMat.uniforms.uK.value) * (1 - Math.exp(-8 * dt));
      const ringGoal = draggingArm ? 1.0 : waitingCue ? 0.32 + 0.14 * Math.sin(clock * 2.6) : 0;
      grooveRingMat.uniforms.uK.value += (ringGoal - grooveRingMat.uniforms.uK.value) * (1 - Math.exp(-7 * dt));

      if (spinning) {
        discAngle -= dt * (calm ? 0.8 : needleOn ? 2.9 : 1.5);
        discMesh.rotation.z = discAngle;
        progress = clamp(trackRatio);
        if (!placing && !draggingArm && needleOn) {
          armState.yaw = lerp(dropYaw, PLAY_YAW_END, progress);
          armState.lift = 0;
          applyArm();
        }
      }
      if (draggingArm) {
        const k = 1 - Math.exp(-22 * dt);
        armState.yaw += (armState.yawGoal - armState.yaw) * k;
        armState.lift += (armState.liftGoal - armState.lift) * k;
        applyArm();
      }
      sleeves.forEach((s, i) => {
        const goal = (i === activeIdx ? 0.16 : 0) + (i === hoverIdx ? 0.11 : 0) + s.lift;
        s.hover += (goal - s.hover) * (1 - Math.exp(-10 * dt));
        s.holder.position.z = 0.026 + s.hover * (1 - s.nod) + 0.07 * s.nod;
        s.holder.rotation.x = s.baseRotX + (i === hoverIdx ? -0.06 : 0) + s.nod * (1.2 - i * 0.012); // nod: bìa ngả về phía trước như lật đĩa ngoài tiệm
      });
      // Bóng của cuốn sách theo đúng độ mở của bìa. Sách còn rơi thì bóng rơi theo.
      const { uBoxA, uBoxB, uTall } = book.tableUniforms, { x: low, y: high } = uTall.value, here = !book.away && book.group.visible, lift = book.group.position.z;
      boxed(lying, uBoxA.value, here ? low : 0, lift);
      boxed(flap, uBoxB.value, here ? high : 0, lift);
      group.updateMatrixWorld();
      shades.update(light);
    }
    // Tấm quầng sáng luôn quay mặt về máy quay, kể cả khi vật mẹ đang nghiêng.
    const turnBack = new T.Quaternion();
    function facingCamera(o, camera) {
      o.parent.getWorldQuaternion(turnBack).invert();
      o.quaternion.copy(camera.quaternion).premultiply(turnBack);
    }

    const corner = new T.Vector3();
    // Dựng lại phòng giữa chừng (xoay điện thoại): đặt đĩa và cần kim về đúng chỗ đang chơi dở.
    function restore(idx, needle) {
      if (idx < 0) return;
      const { uLabel, uBase } = discMesh.material.uniforms;
      activeIdx = idx;
      discLoaded = spinning = true;
      needleOn = needle;
      waitingCue = !needle;
      uLabel.value = getLabel(idx);
      uBase.value.set(records[idx].discTint || "#0b0908");
      discMesh.visible = true;
      dropYaw = PLAY_YAW_START;
      Object.assign(armState, needle ? { yaw: dropYaw, yawGoal: dropYaw, lift: 0, liftGoal: 0 } : { yaw: REST_YAW, yawGoal: REST_YAW, lift: 0.42, liftGoal: 0.42 });
      applyArm();
      ledGlowMat.uniforms.uOn.value = needle ? 1 : 0.48;
      ledMat.color.setHex(needle ? 0xffb454 : 0xd98a38);
    }
    function boxOf(kind, camera) {
      const box = { arm: armHit, player: playerHit, crate: crateHit, lamp: lampHit }[kind] ?? bookHit;
      box.updateMatrixWorld();
      const b = new T.Box3().setFromObject(box);
      let l = 1e9, r = -1e9, t = 1e9, d = -1e9;
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z]) {
            corner.set(x, y, z).project(camera);
            const sx = ((corner.x + 1) / 2) * innerWidth, sy = ((1 - corner.y) / 2) * innerHeight;
            l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); d = Math.max(d, sy);
          }
      return [l, t, r, d];
    }

    return {
      group,
      PLAYER,
      CRATE,
      LAMP,
      mood,
      tune,
      views,
      frame,
      restore,
      // Đồ nghề cho phần đi tìm sách (quest.js) và cột đèn nở hoa (signal.js).
      kit: { solid, add, keepTexture, keep, disposables, flat, glowMat, facingCamera, cast, desk, sleeves, crate, mark: markMat, lamp, lampHead, aimLamp, beam, BACK: CD / 2 - 0.013 - 0.011, FRONT: -CD / 2, FRONT_H },
      selectRecord,
      dropArmAt,
      startArmDrag,
      moveArmDrag,
      endArmDrag,
      pick,
      update,
      boxOf,
      setHover: (i) => (hoverIdx = i),
      get activeIdx() { return activeIdx; },
      get discLoaded() { return discLoaded; },
      get needleOn() { return needleOn; },
      get waitingCue() { return waitingCue; },
      get draggingArm() { return draggingArm; },
      get spinning() { return spinning; },
      get placing() { return placing; },
      armHeadPoint(camera) {
        armLift.updateMatrixWorld();
        const p = new T.Vector3(0.02, -ARM_LEN, 0.014).applyMatrix4(armLift.matrixWorld).project(camera);
        return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
      },
      platterPoint(camera, r = 0.24, angle = -0.55) {
        const p = new T.Vector3(PLAYER.x + PLATTER_X + Math.cos(angle) * r, PLAYER.y + PLATTER_Y + Math.sin(angle) * r, PLATTER_Z + DISC_T).project(camera);
        return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
      },
      setVisible(v) {
        group.visible = v;
        if (v) return;
        // Ra khỏi phòng thì nắng và đèn của phòng cũng tắt.
        tuning++;
        Object.assign(mood, { gold: 0, moon: 0, lamp: 0 });
        shine(1);
      },
      dispose() {
        disposables.forEach((d) => d.dispose?.());
        shades.dispose();
        dropPaint();
        group.clear();
      },
    };
  }

  return { create, PLAYER, CRATE, LAMP };
})();
