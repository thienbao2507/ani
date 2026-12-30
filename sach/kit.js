// Đồ nghề chung: toán, bộ hẹn giờ chuyển động, nhiễu và ánh sáng GLSL, "nướng" vân bề mặt lên GPU.
window.Kit = (() => {
  const T = THREE;
  // Màu ảnh giữ nguyên như file gốc, phần tính sáng tự đổi sang tuyến tính trong shader.
  T.ColorManagement.enabled = false;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- Chuyển động: play(giây, k => ..., kiểu) trả về Promise ---------- */
  const EASE = {
    line: (t) => t,
    soft: (t) => t * t * (3 - 2 * t),
    in: (t) => t * t * t,
    out: (t) => 1 - (1 - t) ** 3,
    back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
  };
  const running = new Set();
  function play(seconds, draw, curve = "soft") {
    return new Promise((done) => {
      draw(EASE[curve](0));
      running.add({ t: 0, seconds: Math.max(seconds, 0.001), draw, curve: EASE[curve], done });
    });
  }
  const wait = (seconds) => play(seconds, () => {}, "line");
  const busy = () => running.size > 0;
  // Bỏ hết chuyển động đang chạy dở, dùng khi dựng lại cả cuốn sách.
  const halt = () => running.clear();
  function step(dt) {
    for (const a of [...running]) {
      a.t = Math.min(1, a.t + dt / a.seconds);
      a.draw(a.curve(a.t));
      if (a.t >= 1) {
        running.delete(a);
        a.done();
      }
    }
  }

  /* ---------- GLSL ---------- */
  const NOISE = `
    float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float vn(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float a = .5, s = 0.;
      for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; }
      return s;
    }
    // Khoảng cách tới hai hạt gần nhất và mã của hạt.
    vec3 cells(vec2 p) {
      vec2 i = floor(p), f = fract(p); vec3 r = vec3(9., 9., 0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), o = h22(i + g), d = g + o - f; float l = dot(d, d);
        if (l < r.x) r = vec3(l, r.x, h21(i + g + 5.)); else if (l < r.y) r.y = l;
      }
      return vec3(sqrt(r.xy), r.z);
    }`;

  // Tấm nhiễu gốc lặp được: R, G loang hai kiểu, B hạt vừa, A hạt mịn.
  const GRAIN = `
    float h(vec2 p, float n) { return h21(mod(p, n) + 17.); }
    float tn(vec2 p, float n) {
      p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h(i, n), h(i + vec2(1., 0.), n), f.x), mix(h(i + vec2(0., 1.), n), h(i + vec2(1., 1.), n), f.x), f.y);
    }
    vec4 bake(vec2 uv) {
      float a = 0., b = 0., k = .5, n = 8.;
      for (int i = 0; i < 6; i++) { a += k * tn(uv + .13 * k, n); b += k * tn(uv.yx + .37 + .11 * k, n); k *= .5; n *= 2.; }
      return vec4(a, b, tn(uv, 128.), tn(uv + .5, 256.));
    }`;
  // Trang sách nhìn từ xa: hàng chữ mảnh, đứt thành từng tiếng, dòng cuối đoạn thì ngắn. Trả về độ đậm của mực.
  const PRINT = `
    float print(vec2 uv, float kind) {
      float n = uv.y * 20., row = fract(n), id = floor(n) + floor(kind * 90.) * 31., w = uv.x * 26. + h21(vec2(id, 3.)) * 9.;
      return smoothstep(.30, .42, row) * smoothstep(.68, .56, row) * smoothstep(.20, .34, vn(vec2(w * .9, id * 7.3))) * step(.11, uv.x) * step(uv.x, mix(.89, .3 + .5 * h21(vec2(id, 8.)), step(.72, h21(vec2(id, 5.))))) * step(.08, uv.y) * step(uv.y, .92) * step(.3, kind);
    }`;

  // Đèn soi theo tay, một nguồn sáng rộng và ánh sáng nền. Tính trong không gian tuyến tính.
  // Trong căn phòng còn có cửa sổ treo mành sáo (nắng chiều, hoặc trăng khi đêm xuống) và chiếc đèn bàn. Ra khỏi phòng thì hai màu uSunC, uLampC bằng 0.
  const RAYS = `
    uniform vec3 uSunC, uSunD, uSunX, uSunY, uLampC, uLampP, uLampA;
    uniform vec4 uSlat, uPane, uLampK; // uSlat: bước nan, phần hở, độ mềm, xê dịch. uLampK: cos mép trong, cos mép ngoài, phần sáng qua vải chao
    // Nắng lọt qua mành: 1 là khe hở, 0 là bóng nan. uSunX, uSunY đi ngược tia nắng về tấm mành nên vệt nắng vắt đúng qua mọi vật.
    float sunAt(vec3 P) {
      vec2 q = vec2(dot(P, uSunX), dot(P, uSunY) + uSlat.w);
      q.y += .010 * sin(q.x * 2.3 + 1.) + .006 * sin(q.x * 5.1); // nan mành cũ, hơi võng
      float f = abs(fract(q.y / uSlat.x) - .5) * 2., a = smoothstep(uSlat.y + uSlat.z, uSlat.y - uSlat.z, f);
      vec2 e = smoothstep(vec2(-.07), vec2(.07), q - uPane.xy) * smoothstep(vec2(-.07), vec2(.07), uPane.zw - q);
      float cord = min(abs(q.x - mix(uPane.x, uPane.z, .22)), abs(q.x - mix(uPane.x, uPane.z, .80)));
      return a * e.x * e.y * (1. - .55 * smoothstep(.016, .004, cord)) * smoothstep(.030, .065, abs(q.x - mix(uPane.x, uPane.z, .52)));
    }
    // Ánh đèn bàn ra khỏi miệng chao theo hình nón. M: từ chỗ nhận sáng nhìn về bóng đèn.
    float coneAt(vec3 M) { return smoothstep(uLampK.y, uLampK.x, dot(-M, uLampA)); }`;
  const LIGHT = `${RAYS}
    uniform vec3 uTorch, uAmbient, uKeyDir, uKeyC, uUp;
    uniform vec4 uTorchC;
    uniform vec2 uShare; uniform float uDim; // uShare: cuốn sách nhận bao nhiêu nắng trăng, bao nhiêu đèn bàn. uDim: ánh sáng đọc sách còn lại bao nhiêu khi rơi xuống bàn và đồ đạc
    vec3 gVis = vec3(1.); // bóng do vật khác che: nắng, đèn bàn, khe khuất. Mặt nào có bóng thì đặt trước khi gọi lit()
    vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
    vec3 srgb(vec3 c) { return max(1.055 * pow(max(c, 0.), vec3(.4166667)) - .055, 0.); }
    float ggx(vec3 N, vec3 V, vec3 L, float rough) {
      vec3 H = normalize(L + V);
      float a = rough * rough, a2 = a * a, nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), .05);
      float d = nh * nh * (a2 - 1.) + 1., k = (rough + 1.) * (rough + 1.) / 8.;
      return a2 / (3.1416 * d * d) * nl * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    }
    float torchAt(vec3 P) { vec3 d = uTorch - P; float q = clamp(1. - dot(d, d) / (uTorchC.w * uTorchC.w), 0., 1.); return q * q; }
    // Trong hộc tủ thì mép bàn (y = -1.2) che bớt ánh sáng tới từ phía sau. k: tia sáng lùi bao nhiêu trên mỗi đơn vị cao.
    float underDesk(vec3 P, float k) { return P.z > -.004 ? 1. : smoothstep(-1.17, -1.27, P.y - P.z * k); }
    // xyz: sáng khuếch tán. spec: phần bóng.
    vec3 lit(vec3 P, vec3 N, vec3 V, float rough, float f0, float torchK, float keyK, out vec3 spec) {
      vec3 L = normalize(uTorch - P), K = normalize(uKeyDir);
      float nl = max(dot(N, L) * .92 + .08, 0.), a = torchAt(P) * torchK, kl = max(dot(N, K), 0.) * keyK;
      float fr = f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.);
      spec = uTorchC.rgb * a * ggx(N, V, L, rough) * fr * 3.1416 + uKeyC * keyK * ggx(N, V, K, rough) * fr * 3.1416 + uAmbient * gVis.z * fr * .5;
      vec3 d = uAmbient * gVis.z * (.65 + .35 * dot(N, uUp)) + uTorchC.rgb * a * nl + uKeyC * kl;
      if (uSunC.b > .0004) {
        vec3 s = uSunC * sunAt(P) * gVis.x * underDesk(P, uSunD.y / uSunD.z);
        spec += s * ggx(N, V, uSunD, max(rough, .10)) * fr * 3.1416;
        d += s * max(dot(N, uSunD), 0.) + uSunC * gVis.z * vec3(.030, .023, .019) * (1. - N.z); // kèm nắng hắt lên từ mặt bàn
      }
      if (uLampC.b > .0004) {
        vec3 M = uLampP - P; float l2 = dot(M, M); M /= sqrt(l2);
        float c = coneAt(M) * gVis.y * underDesk(P, M.y / max(M.z, .01)) / (.35 + l2), nm = dot(N, M);
        spec += uLampC * c * ggx(N, V, M, min(rough + .10, 1.)) * fr * 3.1416;
        d += uLampC * (c * max(nm, 0.) + (uLampK.z * (.5 + .5 * nm) + .05 * (1. - N.z)) * gVis.z / (.3 + l2));
      }
      return d;
    }
    // Thứ mà kim loại và mặt bóng soi thấy: cửa sổ có mành, quầng đèn bàn, trần nhà tối dần về phía xa.
    vec3 roomEnv(vec3 P, vec3 R, float rough) {
      vec3 c = uAmbient * (1.5 + 1.3 * R.z); float z = dot(R, uSunD);
      if (z > .05 && uSunC.b > .0004) {
        vec2 q = vec2(dot(R, uSunX), dot(R, uSunY)) / z; float s = .03 + rough * .9;
        float w = smoothstep(.70 + s, .70 - s, abs(q.x)) * smoothstep(.52 + s, .52 - s, abs(q.y)), n = mix(smoothstep(-.35, .35, sin(q.y * 36.)), .55, smoothstep(.08, .34, rough));
        c += uSunC * w * n * .5;
      }
      vec3 M = uLampP - P; float t = dot(M, R);
      if (t > 0. && uLampC.b > .0004) { float r = .15 + rough * (.12 + .55 * t); vec3 o = M - R * t; c += uLampC * exp(-dot(o, o) / (r * r)) * min(.030 / (r * r), 1.4); }
      return c;
    }
    // Đổi về màu màn hình: chỗ quá sáng thì ép lại êm như phim mà vẫn giữ sắc, sáng nữa mới ngả trắng. Thêm chút nhiễu để vùng tối không bị sọc.
    vec4 show(vec3 c, float a) {
      float m = max(c.r, max(c.g, c.b));
      if (m > .74) { float t = .74 + .26 * (1. - exp(-(m - .74) / .26)); c = mix(c * (t / m), vec3(t), .38 * smoothstep(.95, 4., m)); }
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      return vec4(srgb(c) + (n - .5) / 255., a);
    }`;

  const flatCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const FULL = new T.PlaneGeometry(2, 2);
  // Vẽ một lần lên texture: body phải có hàm vec4 bake(vec2 uv). repeat: true là lát gạch, "mirror" là lát kiểu soi gương.
  function bake(renderer, w, h, body, { repeat = false, raw = false, uniforms = {} } = {}) {
    const wrap = repeat === "mirror" ? T.MirroredRepeatWrapping : repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    const target = new T.WebGLRenderTarget(w, h, {
      depthBuffer: false,
      generateMipmaps: !raw,
      minFilter: raw ? T.NearestFilter : T.LinearMipmapLinearFilter,
      magFilter: raw ? T.NearestFilter : T.LinearFilter,
      wrapS: wrap,
      wrapT: wrap,
      anisotropy: 8,
    });
    const material = new T.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `varying vec2 vUv; ${NOISE} ${body} void main() { gl_FragColor = bake(vUv); }`,
      depthTest: false,
      uniforms,
    });
    const mesh = new T.Mesh(FULL, material);
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(mesh, flatCamera);
    renderer.setRenderTarget(before);
    material.dispose();
    return target.texture;
  }

  // cpu: vẽ bằng bộ xử lý thay vì card đồ hoạ. Hợp với hình nhỏ mà nhiều nét, vì card phải chuẩn bị lâu ở lần vẽ đầu.
  function canvas(w, h, cpu = false) {
    const c = document.createElement("canvas");
    c.width = Math.round(w);
    c.height = Math.round(h);
    return [c, c.getContext("2d", { willReadFrequently: cpu })];
  }
  async function picture(uri) {
    const i = new Image();
    i.src = uri;
    await i.decode();
    return i;
  }
  function texture(source, options = {}) {
    const t = new T.CanvasTexture(source);
    t.anisotropy = 8;
    return Object.assign(t, options);
  }

  // Cáo và mèo theo hình trong ảnh ghép của hai người, khung 200 x 200. Mỗi lớp: [có mạ vàng, nét vẽ].
  const FOX = [
    [1, "M36 84C27 46 31 21 43 19C59 21 82 42 90 60ZM164 84C173 46 169 21 157 19C141 21 118 42 110 60Z"],
    [0, "M47 62C44 46 45 36 49 34C57 37 67 47 72 55ZM153 62C156 46 155 36 151 34C143 37 133 47 128 55Z"],
    [1, "M100 40C146 40 178 68 178 104C178 146 138 178 100 178C62 178 22 146 22 104C22 68 54 40 100 40Z"],
    [0, "M22 106C36 82 64 82 78 100C85 110 92 114 100 114C108 114 115 110 122 100C136 82 164 82 178 106C177 148 138 178 100 178C62 178 23 148 22 106Z"],
    [2, "M70 84A8 8 0 1 1 69.9 84ZM130 84A8 8 0 1 1 129.9 84ZM100 108C110 108 116 113 116 119C116 126 108 130 100 130C92 130 84 126 84 119C84 113 90 108 100 108Z"],
  ];
  const CAT = [
    [1, "M30 96C22 54 25 23 37 19C53 21 80 45 88 62ZM170 96C178 54 175 23 163 19C147 21 120 45 112 62Z"],
    [0, "M42 70C38 50 39 38 44 35C53 38 65 51 70 60ZM158 70C162 50 161 38 156 35C147 38 135 51 130 60Z"],
    [1, "M100 46C150 46 183 76 183 113C183 152 145 178 100 178C55 178 17 152 17 113C17 76 50 46 100 46Z"],
    [0, "M64 85A25 25 0 1 1 63.9 85ZM136 85A25 25 0 1 1 135.9 85Z"],
    [1, "M60 93A11 11 0 1 1 59.9 93ZM132 93A11 11 0 1 1 131.9 93Z"],
    [0, "M94 137H106L100 145Z"],
  ];

  return { clamp, lerp, ease, random, play, wait, step, busy, halt, picture, NOISE, GRAIN, PRINT, RAYS, LIGHT, FULL, flatCamera, bake, canvas, texture, FOX, CAT };
})();
