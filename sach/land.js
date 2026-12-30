// Đồi cỏ, hoa phi yến và bầu trời: ngọn đồi đêm có cánh cửa (cảnh 6), và đồng cỏ bên kia cửa chạy dọc lối đi
// từ đêm đầy sao tới bình minh (cảnh 7, 8). Đơn vị là mét. Cửa đứng ở gốc toạ độ, đi tới là đi về phía z âm.
window.Land = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease } = K;
  const DOOR = { w: 0.96, h: 2.16 }; // lòng cửa

  /* Lòng cửa nối hai thế giới. Điểm nào của thế giới bên kia thì chỉ hiện khi tia nhìn chui qua lòng cửa,
     điểm bên này thì ngược lại. Nhờ vậy cả hai vẽ chung một lượt, đi qua cửa không có chỗ nào giật. */
  const GATE_V = "uniform mat4 uGate; varying vec3 vG;";
  const GATE = `
    uniform vec3 uEyeG; uniform vec2 uHole; uniform float uMine; varying vec3 vG;
    void gate() {
      bool thru = false;
      if (uEyeG.z * vG.z < 0.) { vec2 q = mix(uEyeG.xy, vG.xy, uEyeG.z / (uEyeG.z - vG.z)); thru = abs(q.x) < uHole.x && q.y < uHole.y; }
      if (thru == (uMine > .5)) discard;
    }`;
  const LIN = `
    vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
    vec3 srgb(vec3 c) { return max(1.055 * pow(max(c, 0.), vec3(.4166667)) - .055, 0.); }
    vec4 show(vec3 c) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); return vec4(c + (n - .5) / 255., 1.); }`;
  const WIND = `
    uniform sampler2D uGrain; uniform float uTime, uWind, uPixel; uniform vec4 uBook;
    // Gió đi thành từng đợt trên mặt cỏ.
    vec2 wind(vec2 p) {
      float g = texture2D(uGrain, p * .024 - uTime * vec2(.011, .019)).r, f = texture2D(uGrain, p * .11 - uTime * vec2(.05, .07)).g;
      return vec2(.62, .34) * ((g - .40) * 1.7 + (f - .5) * .5) * uWind;
    }`;

  /* ---------- Trời ---------- */
  const SKY = `
    uniform float uTime, uDawn, uNight; uniform vec3 uSunDir; ${K.NOISE} // uDawn: âm là đồi đêm ngoài cửa, 0 vừa hửng, 1 mặt trời đã lên. uNight: bên kia cửa còn bao nhiêu đêm
    float stars(vec2 p, float n, float keep, float size, float px) {
      vec2 q = p * n, i = floor(q), r = h22(i + n); float e = px * n, d = length(fract(q) - .5 - (r - .5) * .4), m = h21(i + 3.1), R = size * mix(.45, 1.5, m * m * m), R1 = max(R, e * .75);
      float a = smoothstep(R1 + e * .7, max(R1 - e * .7, 0.), d) * min(1., R / e * 1.3) + exp(-d * d / (R * R * 14.)) * smoothstep(.30, .08, d) * .26 * m;
      return a * step(keep, h21(i * 1.7 + n)) * (.75 + .25 * sin(uTime * (1.4 + 3. * r.x) + r.y * 40.));
    }
    vec3 night(vec3 d) {
      vec3 c = mix(vec3(.060, .385, .650), vec3(.024, .215, .490), smoothstep(-.06, .20, d.y));
      c = mix(c, vec3(.012, .100, .290), smoothstep(.12, .56, d.y));
      c = mix(c, vec3(.006, .045, .155), smoothstep(.45, 1., d.y));
      vec2 p = d.xy / (1. - d.z); float px = fwidth(p.x) + fwidth(p.y) * .2;
      float band = dot(d, vec3(.66, -.60, .45)), way = exp(-band * band * 11.), cloud = fbm(p * 4.2 + 2.), dark = fbm(p * 7.5 + 9.);
      c += vec3(.050, .085, .150) * way * smoothstep(.34, .76, cloud) * (1. - .75 * smoothstep(.46, .66, dark) * smoothstep(.25, .0, abs(band)));
      float up = smoothstep(-.02, .20, d.y); // sát chân trời thì sao mờ đi và nhỏ lại, không thì thành cái đĩa tròn
      c += vec3(.80, .91, 1.) * up * (stars(p, 19., .80, .055 * mix(.3, 1., up), px) * 1.1 + stars(p, 43., .72 - .2 * way, .050, px) * .75 + stars(p, 96., .62 - .3 * way, .06, px) * .40);
      // Sao băng, cứ chín giây một lần.
      float n = floor(uTime / 9.), k = uTime - n * 9.;
      if (k < 1.2 && n > .5) {
        vec2 a = vec2(mix(-.42, .42, h21(vec2(n, 1.))), mix(.24, .46, h21(vec2(n, 2.)))), v = normalize(vec2(step(a.x, 0.) * 2. - 1., -.40)), q = p - a;
        float tail = k * .46 - dot(q, v), side = abs(dot(q, vec2(-v.y, v.x)));
        c += vec3(.88, .95, 1.) * smoothstep(px * 1.7, 0., side) * step(0., tail) * exp(-tail * 11.) * smoothstep(0., .15, k) * smoothstep(1.2, .5, k);
      }
      return c;
    }
    vec3 dawn(vec3 d, vec3 low) {
      float y = max(d.y, 0.), g = max(dot(d, uSunDir), 0.), r = uDawn;
      vec3 mid = mix(vec3(.56, .36, .60), vec3(.96, .72, .67), r), top = mix(vec3(.17, .17, .40), vec3(.44, .58, .83), r);
      vec3 c = mix(mix(low, mid, smoothstep(0., .22, y)), top, smoothstep(.10, .80, y));
      c += vec3(1., .60, .28) * (pow(g, 5.) * .20 + pow(g, 36.) * .34) * (.45 + .55 * r);
      vec2 q = d.xz / (y + .11) * vec2(.40, .80) + vec2(uTime * .005, 3.); q += 1.3 * (vec2(vn(q * .8 + 2.7), vn(q * .7 + 8.1)) - .5); float f = fbm(q), m = smoothstep(.44, .72, f) * smoothstep(.015, .11, y) * smoothstep(.95, .35, y);
      c = mix(c, mix(mix(vec3(.66, .42, .58), vec3(1., .84, .77), r), vec3(1., .93, .74), pow(g, 3.)), m * .72);
      c = min(c, .80) + .20 * (1. - exp(-max(c - .80, 0.) / .20)); // chỗ quá sáng thì dịu lại, không thì ngả vàng chanh
      return mix(c, vec3(1., .975, .90), max(smoothstep(.99915, .99945, g), .75 * pow(g, 420.) * r));
    }
    // Trời bên kia cửa: chân trời trước mặt hửng trước, đỉnh đầu còn sao lâu nhất.
    vec3 beyond(vec3 d) {
      float y = max(d.y, 0.), ahead = max(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz * vec2(1., 1.) * step(uSunDir.z, 0.) + vec2(.2, -1.) * step(0., uSunDir.z))), 0.), n = 1. - smoothstep(0., 1., (1. - uNight) * 1.9 - .72 * smoothstep(0., .75, y) * (1. - .5 * (1. - uNight)));
      vec3 low = mix(vec3(.90, .47, .50), vec3(1., .80, .53), uDawn), c = n < .997 ? dawn(d, low) : vec3(0.);
      if (n > .003) c = mix(c, night(d), n);
      float glow = pow(ahead, 7.) * exp(-y * 7.5) * uNight * (1. - .72 * smoothstep(.72, 1., uNight)); c = 1. - (1. - c) * (1. - vec3(.86, .40, .46) * glow * .72) * (1. - vec3(.95, .74, .55) * pow(ahead, 60.) * exp(-y * 15.) * uNight * .55);
      // Bốn dãy đồi xa, càng xa càng tan vào sương.
      float az = atan(d.x, -d.z); // độ lệch lẻ ở dưới để ngay chính giữa không rơi đúng mép ô nhiễu, không thì hiện một vạch dọc
      for (int i = 0; i < 4; i++) {
        float k = float(i), h = .058 - .021 * k + (vn(vec2(az * (3.2 + k * 2.1) + k * 17. + 4.37, k)) - .5) * (.052 - .007 * k) + (vn(vec2(az * (13. + k * 6.) + k * 7. + .61, 3.)) - .5) * .008;
        vec3 hill = mix(low * vec3(.97, .93, .97), mix(vec3(.26, .20, .38), vec3(.40, .47, .33), uDawn), .16 + .19 * k);
        hill = mix(hill, low, smoothstep(.0, .05, h - d.y) * .45);
        vec3 dark = mix(vec3(.100, .330, .600), vec3(.018, .110, .255), k / 3.) + vec3(.34, .10, .08) * pow(ahead, 9.) * (1. - k / 3.5) * (1. - .7 * smoothstep(.72, 1., uNight));
        c = mix(c, mix(hill, dark, n), smoothstep(.0012, -.0012, d.y - h));
      }
      return c;
    }`;
  function sky(env, gateU) {
    const m = new T.Mesh(
      K.FULL,
      new T.ShaderMaterial({
        vertexShader: `${GATE_V} varying vec3 vDir;
          void main() {
            vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vDir = mat3(inverse(viewMatrix)) * v.xyz;
            vG = (uGate * vec4(cameraPosition + normalize(vDir) * 90., 1.)).xyz; gl_Position = vec4(position.xy, 1., 1.);
          }`,
        fragmentShader: `varying vec3 vDir; ${LIN} ${GATE} ${SKY} void main() { gate(); vec3 d = normalize(vDir); gl_FragColor = show(uDawn < 0. ? night(d) : beyond(d)); }`,
        uniforms: { ...env, ...gateU }, depthWrite: false, depthFunc: T.LessEqualDepth,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 50; // vẽ sau cùng trong các thứ đặc, chỗ nào đã có cỏ thì khỏi tính
    return m;
  }

  /* ---------- Ánh sáng ngoài đồng ---------- */
  // bright: trời, trăng hoặc mặt trời, và ánh sáng hắt ra từ cửa. t: cao tới đâu trên ngọn cỏ. thin: sáng xuyên qua lá.
  // Bên kia cửa (AVENUE) thì thay ánh sáng của cửa bằng đèn ở các cổng vòm và bóng cổng đổ xuống cỏ. solid: GLSL của Hall.plan().
  const openAir = (solid = "") => `
    uniform vec3 uSunDir, uSunC, uSkyC, uSoilC, uFogC; uniform vec4 uBook; uniform float uFog; // uBook: chỗ cuốn sách nằm trên cỏ, tâm và nửa cạnh
    ${solid ? `
    uniform vec4 uGates; uniform vec3 uLampC, uHaloC; ${solid} // uGates: cổng đầu, khoảng cách, số cổng, nửa bề ngang cả cổng
    // Đi ngược tia sáng tới cổng gần nhất: trúng tường thì tối, lọt lòng cổng thì sáng.
    float open(vec3 p) {
      float s = -p.z, f = -uSunDir.z, k = (s - uGates.x) / uGates.y, n = f > 0. ? ceil(k) : floor(k); if (n < 0. || n > uGates.z - .5) return 1.;
      float t = (uGates.x + n * uGates.y - s) / f, b = .03 + .035 * t; return smoothstep(-b, b, solidAt(p.xy + uSunDir.xy * t));
    }
    // Đèn trên khung ảnh hắt xuống cỏ trước cổng, và lòng cổng tự sáng.
    vec3 lamps(vec3 p) {
      float s = -p.z, m = clamp(floor((s - uGates.x) / uGates.y + .5), 0., uGates.z - 1.), e = s - uGates.x - m * uGates.y, x = abs(p.x);
      return uLampC * (exp(-e * e * (e < 0. ? .62 : 2.6)) * smoothstep(uGates.w + .5, uGates.w - .7, x) * smoothstep(.2, 1.1, x) * .75 + exp(-e * e * 1.5 - x * x * 1.3) * .60);
    }` : `
    uniform vec3 uDoorC; uniform vec2 uGap;
    float spill(vec3 p) {
      if (p.z < 0.) return 0.;
      vec3 s = vec3(.1, 2.25, -1.6); vec2 q = mix(s.xy, p.xy, -s.z / (p.z - s.z)); float b = .02 + p.z * .045;
      return smoothstep(-b, b, q.x - uGap.x) * smoothstep(-b, b, uGap.y - q.x) / (1. + p.z * p.z * .06);
    }`}
    vec3 bright(vec3 p, vec3 N, vec3 V, float t, float thin) {
      vec3 c = mix(uSoilC, uSkyC, N.y * .5 + .5) * mix(.20, 1., t);
      c += uSunC ${solid ? "* open(p) " : ""}* (max(dot(N, uSunDir) * .62 + .38, 0.) * .6 + thin * pow(max(-dot(V, uSunDir), 0.), 3.) * 1.7) * mix(.12, 1., t * t);
      ${solid ? "c += lamps(p) * (.7 + thin * .5) * mix(.25, 1., t);" : `
      vec3 D = vec3(0., 1.1, .05) - p; float d2 = dot(D, D);
      c += uDoorC * smoothstep(-.4, .7, p.z) * (.55 + thin * 1.2 * pow(max(-dot(V, normalize(D)), 0.), 3.)) * mix(.25, 1., t) / (1. + d2 * .55) * (uGap.y - uGap.x);
      c += uDoorC * spill(p) * mix(.35, 1., t) * (.9 + thin * .5);`}
      // Bóng cuốn sách nằm trên cỏ.
      vec2 k = abs(p.xz - uBook.xy - vec2(-.02, .05)) - uBook.zw; return c * (1. - .72 * smoothstep(.17, -.03, length(max(k, 0.)) + min(max(k.x, k.y), 0.)));
    }
    // Cánh hoa hứng nắng gắt thì ghìm bớt sáng và bớt vàng, để lúc bình minh hoa vẫn xanh.
    vec3 petal(vec3 l) { float e = dot(l, vec3(.30, .45, .25)); return mix(l, vec3(e), .6 * smoothstep(.5, 1.3, e)) / (1. + max(e - .6, 0.) * 1.1); }
    vec3 haze(vec3 c, vec3 p) {
      vec3 v = p - cameraPosition; float d = length(v); vec3 f = uFogC; ${solid ? "f += uHaloC * pow(max(dot(v / d, normalize(vec3(.2, .02, -1.))), 0.), 10.);" : ""}
      return mix(c, f, 1. - exp(-pow(d * uFog, 1.6)));
    }`;
  const OPEN_AIR = openAir();

  // Thảm cây chạy theo bước chân: mỗi cây nhảy từ sau lưng lên phía trước đúng một quãng, nên vài mét cây đủ phủ cả con đường dài.
  const BELT = `
    #ifdef BELT
    uniform vec3 uBelt; // mép sau lưng, dài bao nhiêu, chỗ đồng cỏ cuối đường bắt đầu
    float belt(inout vec3 r) { r.z = uBelt.x - mod(uBelt.x - r.z, uBelt.y); return smoothstep(uBelt.y * .985, uBelt.y * .80, uBelt.x - r.z) * step(uBelt.z, r.z); }
    #else
    float belt(inout vec3 r) { return 1.; }
    #endif`;

  /* ---------- Cỏ: mỗi ngọn là một dải ba khúc, uốn theo gió ---------- */
  const blade = (() => {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.36, 0, 1, 0.36, 0, -1, 0.7, 0, 1, 0.7, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    return g;
  })();
  // list: mỗi cây [x, y, z, cao, hướng, ngả, rộng, ngẫu nhiên].
  function spread(base, list) {
    const n = list.length / 8, g = new T.InstancedBufferGeometry(), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) (A[i * 4 + j] = list[i * 8 + j]), (B[i * 4 + j] = list[i * 8 + 4 + j]);
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    g.setIndex(base.index);
    g.setAttribute("aA", new T.InstancedBufferAttribute(A, 4));
    g.setAttribute("aB", new T.InstancedBufferAttribute(B, 4));
    g.instanceCount = n;
    return g;
  }
  // place: { uniforms, light, belt }. light là đoạn GLSL của openAir(), belt là thảm cây chạy theo bước chân.
  function plant(geometry, vertex, fragment, { uniforms, light, belt }) {
    const m = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        vertexShader: `attribute vec4 aA, aB; varying vec3 vP, vN; varying vec4 vK; ${GATE_V} ${WIND} ${BELT} ${vertex}`,
        fragmentShader: `varying vec3 vP, vN; varying vec4 vK; uniform sampler2D uGrain; ${LIN} ${GATE} ${light} ${fragment}`,
        uniforms, side: T.DoubleSide, defines: belt ? { BELT: 1 } : {},
      })
    );
    m.frustumCulled = false;
    return m;
  }
  const grass = (list, place) =>
    plant(spread(blade, list), `
      void main() {
        float t = position.y; vec3 root = (modelMatrix * vec4(aA.xyz, 1.)).xyz; float H = aA.w * belt(root); vec3 eye = cameraPosition - root; float far = length(eye);
        vec2 d = vec2(cos(aB.x), sin(aB.x)), push = d * aB.y + wind(root.xz) * (.6 + .8 * aB.w), pressed = abs(root.xz - uBook.xy) - uBook.zw; float bend = min(dot(push, push), 1.2);
        H *= 1. - .97 * smoothstep(.015, -.03, max(pressed.x, pressed.y));
        vec3 p = root + vec3(push.x * t * t, t * (1. - .30 * bend * t), push.y * t * t) * H;
        vec3 side = vec3(-d.y, 0., d.x), across = normalize(vec3(eye.z, 0., -eye.x)); side = normalize(mix(side, across * (dot(side, across) < 0. ? -1. : 1.), .6)); // quay bản cỏ về phía mắt một phần cho đỡ mảnh như tóc
        p += side * position.x * max(aB.z, far * uPixel) * (1. - t * t * .8);
        vP = p; vN = normalize(vec3(push.x, 1.1, push.y) + side * position.x * .5); vK = vec4(t, aB.w, far, 0.);
        vG = (uGate * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, `
      void main() {
        gate();
        float t = vK.x, r = vK.y; vec4 n = texture2D(uGrain, vP.xz * .06);
        vec3 tip = mix(vec3(.105, .235, .030), vec3(.255, .330, .060), clamp(r * .75 + (n.r - .5) * 1.6, 0., 1.)), c = mix(vec3(.010, .034, .009), tip, t * (.45 + .55 * t));
        c = mix(c, vec3(.36, .33, .13), step(.93, r) * t * .6); // vài ngọn khô
        gl_FragColor = show(srgb(haze(c * bright(vP, normalize(vN), normalize(cameraPosition - vP), t, .8), vP)));
      }`, place);

  /* ---------- Hoa phi yến xanh dương (lưới dựng ở flower.js) ---------- */
  const near_ = Flower.plant(21, 7, true), far_ = Flower.plant(13, 3, false); // gần thì đủ cánh, xa thì ít bông mà to hơn
  const larkspur = (list, place, fine) =>
    plant(spread(fine ? near_ : far_, list), `
      attribute vec3 aNor; attribute vec4 aStem; attribute float aPart; varying float vT;
      void main() {
        vec3 root = (modelMatrix * vec4(aA.xyz, 1.)).xyz; float k = belt(root), H = aA.w * k, R = aB.z * k; vec3 eye = cameraPosition - root; float far = length(eye);
        vec2 lean = vec2(cos(aB.x), sin(aB.x)) * aB.y + wind(root.xz) * .34; float t = aStem.x, q = dot(lean, lean);
        vec3 p = root + vec3(lean.x * t * t, t * (1. - .3 * q * t), lean.y * t * t) * H, U = normalize(vec3(2. * lean.x * t, 1. - .6 * q * t, 2. * lean.y * t));
        if (aPart < .5) { p += normalize(vec3(eye.z, 0., -eye.x)) * position.x * k * max(.0036 * (1. - .55 * t), far * uPixel * .55); vN = normalize(vec3(eye.x, .6, eye.z)); }
        else {
          float a = aStem.y + aB.w * 40.; vec3 O = vec3(cos(a), 0., sin(a)); O = normalize(O - U * dot(O, U));
          if (aPart > 3.5) { vec3 X = cross(U, O); p += (X * position.x + U * position.y + O * position.z) * H * .062; vN = normalize(U + O * .4); }
          else {
            vec3 F = normalize(O + U * .22 + normalize(eye) * (aPart > 2.5 ? 0. : .42)), X = normalize(cross(U, F)), Y = cross(F, X); // bông ngoảnh về phía người xem một chút
            if (aPart > 2.5) { F = normalize(U + O * .7); X = normalize(cross(F, O)); Y = cross(F, X); }
            float z = aStem.w * R * (1. + far * .012); p += O * aStem.z * R + (X * position.x + Y * position.y + F * position.z) * z; vN = normalize(X * aNor.x + Y * aNor.y + F * aNor.z);
          }
        }
        vP = p; vT = t; vK = vec4(length(position.xy), fract(aB.w * 17.), aPart, fract(aStem.y * 3.7 + aB.w * 9.));
        vG = (uGate * vec4(p, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, `
      varying float vT; uniform float uLift;
      void main() {
        gate();
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN), c; if (dot(N, V) < 0.) N = -N;
        float kind = vK.z, r = vK.x, tone = vK.y, thin = .3;
        // Mỗi cây một sắc: phần lớn xanh dương, vài cây xanh trời nhạt, vài cây ngả tím.
        vec3 deep = mix(vec3(.016, .050, .400), vec3(.050, .040, .400), smoothstep(.84, .98, tone)), pale = mix(vec3(.105, .260, .900), vec3(.240, .230, .880), smoothstep(.84, .98, tone)); pale = mix(pale, vec3(.270, .500, .960), smoothstep(.26, .04, tone));
        if (kind < .5) c = vec3(.050, .125, .028);
        else if (kind < 1.5) { c = mix(pale * 1.15, deep, smoothstep(.15, 1.02, r) * .72); c = mix(c, pale, (vK.w - .5) * .5); thin = 1.; }
        else if (kind < 2.5) c = mix(vec3(.80, .83, .92), vec3(.95, .93, .80), smoothstep(.2, .0, r));
        else if (kind < 3.5) { c = mix(vec3(.050, .110, .100), deep * 1.3, smoothstep(.88, .97, vT)); }
        else { c = vec3(.040, .115, .026); thin = .8; }
        vec3 l = bright(vP, N, V, smoothstep(-.05, .55, vT), thin) * 1.35;
        gl_FragColor = show(srgb(haze(c * (kind > .5 && kind < 2.5 ? petal(l) + uLift : l), vP)));
      }`, { ...place, uniforms: { ...place.uniforms, uLift: place.uniforms.uLift ?? { value: 0.16 } } });

  /* ---------- Mặt đất: lưới theo hàm độ cao ---------- */
  function ground(height, [x0, x1, nx], [z0, z1, nz], { uniforms, light }) {
    const pos = [], nor = [], idx = [], e = 0.05;
    // Ô lưới dày ở giữa, thưa dần ra hai bên.
    const spreadX = (k) => lerp(x0, x1, 0.5 + 0.5 * Math.sign(k - 0.5) * Math.abs(2 * k - 1) ** 1.7);
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = spreadX(i / nx), z = lerp(z0, z1, j / nz), n = new T.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
        pos.push(x, height(x, z), z);
        nor.push(n.x, n.y, n.z);
        const a = j * (nx + 1) + i;
        if (i < nx && j < nz) idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        vertexShader: `${GATE_V} varying vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vG = (uGate * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec3 vP, vN; uniform sampler2D uGrain; uniform float uBlue; ${LIN} ${GATE} ${light}
          void main() {
            gate();
            vec3 V = normalize(cameraPosition - vP); float d = distance(vP, cameraPosition), far = smoothstep(4., 16., d); vec4 n = texture2D(uGrain, vP.xz * .06), f = texture2D(uGrain, vP.xz * vec2(.9, .35));
            vec3 c = mix(vec3(.012, .034, .010), mix(vec3(.060, .135, .020), vec3(.130, .185, .035), clamp((n.r - .2) * 1.4, 0., 1.)) * mix(.6, 1.2, f.b), .25 + .75 * far);
            // Xa quá không trồng hoa nữa thì điểm sắc xanh của hoa lên mặt cỏ.
            c = mix(c, vec3(.060, .140, .560), uBlue * smoothstep(14., 26., d) * smoothstep(.8, 2.4, abs(vP.x)) * smoothstep(.42, .72, texture2D(uGrain, vP.xz * vec2(.31, .16)).r + .25 * f.b));
            gl_FragColor = show(srgb(haze(c * bright(vP, normalize(vN), V, mix(.35, .95, far), far * .8), vP)));
          }`,
        uniforms: { uBlue: { value: 0 }, ...uniforms },
      })
    );
    m.frustumCulled = false;
    return m;
  }

  // Rải cây ngẫu nhiên: pick(rand) trả về [x, z, cỡ] hoặc null. height(x, z) cho biết độ cao mặt đất.
  function scatter(count, seed, pick, height, kind) {
    const rand = K.random(seed), out = [];
    for (let i = 0; i < count; i++) {
      const p = pick(rand);
      if (!p) continue;
      const [x, z, size = 1] = p, r = rand();
      kind === "flower"
        ? out.push(x, height(x, z) - 0.02, z, (0.52 + 0.3 * rand()) * size, rand() * 6.283, 0.04 + rand() * 0.2, (0.0255 + 0.007 * rand()) * (0.45 + 0.55 * size), r)
        : out.push(x, height(x, z) - 0.01, z, (0.12 + 0.17 * rand() ** 1.5) * size, rand() * 6.283, 0.15 + rand() * 0.6, (0.0034 + 0.0022 * rand()) * size, r);
    }
    return out;
  }

  /* ---------- Bên kia cửa: đồng cỏ từ đêm sao tới bình minh (cảnh 7, 8) ----------
     road: lối đi và dãy cổng của Hall.plan(). Dọc lối là thảm cây chạy theo bước chân, cuối lối là đồng cỏ trồng cố định,
     gốc toạ độ của nó ở cuối lối. book: chỗ cuốn sách nằm { x: gáy, z, y, tilt, open: bề ngang một trang, h }. */
  const HOURS = {
    // Đêm, trời hửng tím, hồng trước lúc mặt trời mọc, mặt trời đã lên.
    uSunC: [[0.1, 0.19, 0.36], [0, 0, 0], [0.62, 0.35, 0.28], [2.7, 1.7, 0.8]],
    uSkyC: [[0.05, 0.165, 0.35], [0.2, 0.2, 0.42], [0.5, 0.58, 0.66], [1.12, 1, 0.92]],
    uSoilC: [[0.012, 0.035, 0.055], [0.045, 0.05, 0.075], [0.1, 0.09, 0.09], [0.16, 0.1, 0.07]],
    uFogC: [[0.007, 0.055, 0.16], [0.1, 0.1, 0.27], [0.72, 0.28, 0.24], [0.98, 0.62, 0.32]],
    uHaloC: [[0.05, 0.035, 0.05], [0.38, 0.17, 0.12], [0.1, 0.06, 0], [0, 0, 0]],
    uLampC: [[1.5, 1.16, 0.78], [1.2, 0.86, 0.6], [0.3, 0.2, 0.14], [0, 0, 0]],
    uPaintC: [[0.19, 0.3, 0.45], [0.34, 0.34, 0.52], [0.7, 0.5, 0.56], [0.84, 0.7, 0.64]], // sơn trắng của khung vòm
  };
  // breathe: nghỉ một nhịp giữa các khúc nặng.
  async function meadow(shared, portrait, rich, road, book, breathe) {
    const group = new T.Group(), { grain, time, pixel, wind } = shared, gate = { ...shared.gate, uMine: shared.other };
    const START = 1.6, LONG = road.gap * (portrait ? 5 : 4), nest = book.open * 1.5; // START: qua cổng cuối chừng này thì hết thảm cây chạy
    const air = {
      uTime: time, uGrain: grain, uPixel: pixel, uWind: wind, uDawn: { value: 0 }, uNight: { value: 1 }, uSunDir: { value: new T.Vector3() }, uFog: { value: 0.026 }, uLift: { value: 0.16 }, uBlue: { value: 0.55 },
      uBook: { value: new T.Vector4() }, uGates: { value: new T.Vector4(road.first, road.gap, road.count, road.wide) }, ...Object.fromEntries(Object.keys(HOURS).map((key) => [key, { value: new T.Color() }])),
    };
    const all = { ...air, ...gate }, light = openAir(road.SOLID), belt = { value: new T.Vector3(1.5, LONG, START - road.end) };
    const still = { uniforms: all, light }, moving = { uniforms: { ...all, uBelt: belt }, light, belt: true };
    const height = (x, z) => {
      const d = -z, r = Math.abs(x), q = Math.min(0, z), base = -0.035 - 0.0085 * Math.max(0, d - 2) ** 1.5 + ease(4, 26, r) * 2.1 + ease(2, 7, Math.hypot(x, q)) * (0.08 * Math.sin(x * 0.6 + 2) * Math.cos(q * 0.45) + 0.04 * Math.sin(x * 1.7 - q * 1.1));
      // Gò cỏ nhỏ đỡ lưng cho cuốn sách nghiêng về phía mình.
      const far = Math.hypot(Math.max(0, r - nest), Math.max(0, Math.abs(z - book.z) - book.h));
      return lerp(book.y + (book.z - z + book.h) * Math.tan(book.tilt), base, ease(0, 0.95, far));
    };
    const flat = (x) => height(x, 9), wide = portrait ? 4.5 : 12.5, lane = (x) => lerp(0.4, 1, ease(0.25, 1.15, Math.abs(x)));
    const ahead = (z) => (((road.first + z) % road.gap) + road.gap) % road.gap; // còn mấy mét nữa thì tới cổng kế tiếp
    const inPost = (x, z) => Math.min(ahead(z), road.gap - ahead(z)) < 0.09 && road.posts.some((p) => Math.abs(x - p) < 0.065);
    const plants = new T.Group(), blades = (n) => Math.round((portrait ? n * 0.42 : n) * rich);

    group.add(sky(air, gate), ground(height, [-60, 60, 120], [-70, START, 104], still), ground(flat, [-60, 60, 120], [START, road.end + 4, 24], still), plants);

    /* Dọc lối đi */
    const along = new T.Group();
    along.position.z = road.end; // thảm cây tính theo toạ độ gốc của thế giới
    group.add(along);
    along.add(grass(scatter(blades(72000), 41, (rand) => {
      const z = LONG * rand(), x = (rand() * 2 - 1) * wide * rand() ** 0.75;
      return inPost(x, z) ? null : [x, z, lane(x) * (1 + Math.abs(x) * 0.05)];
    }, flat), moving));
    await breathe(true);
    // Cỏ cao mọc quanh từng chân cổng
    along.add(grass(scatter(road.posts.length * 4 * 46, 48, (rand) => {
      const p = road.posts[Math.floor(rand() * road.posts.length)], a = rand() * 6.283, d = 0.06 + 0.16 * rand(), n = Math.floor(rand() * Math.round(LONG / road.gap));
      return [p + Math.cos(a) * d, (((n * road.gap - road.first + Math.sin(a) * d * 1.3 + 0.03) % LONG) + LONG) % LONG, 1 + 0.6 * rand()];
    }, flat), moving));
    const turn = (2 * Math.PI) / LONG, rows = (count, seed, near) => scatter(Math.round(count * (0.35 + 0.65 * rich)), seed, (rand) => {
      const z = LONG * rand(), side = rand() < 0.5 ? -1 : 1, x = near ? side * (road.clear + (portrait ? 0.9 : 2.7) * rand() ** 1.5) : side * (3 + (wide - 3) * rand() ** 1.3), d = ahead(z), r = Math.abs(x);
      if (inPost(x, z) || Math.sin(x * 1.3 + 2) * Math.sin(z * turn * 5) + Math.sin(x * 0.7 - z * turn * 3) < rand() * 1.7 - 1.15) return null;
      // Ngay trước tấm ảnh thì hoa mọc thấp, đừng che mất lời chú.
      const low = !portrait && d < 2.8 && r > road.wall && r < road.wide + 0.1 ? 0.52 : 1;
      return [x, z, low * lerp(0.74, 1.12, ease(road.clear, 2.6, r)) * (0.85 + 0.3 * rand())];
    }, flat, "flower");
    // Từng khóm cao hai bên mép cổng
    const clumps = scatter(Math.round((portrait ? 90 : 150) * (0.5 + 0.5 * rich)), 47, (rand) => {
      const n = Math.floor(rand() * Math.round(LONG / road.gap)), side = rand() < 0.5 ? -1 : 1, z = (((n * road.gap - road.first + 0.2 + (rand() - 0.35) * 0.9) % LONG) + LONG) % LONG;
      return [side * (road.wide + 0.06 + 0.55 * rand() ** 1.4), z, 1.05 + 0.4 * rand()];
    }, flat, "flower");
    along.add(larkspur([...rows(portrait ? 210 : 380, 43, true), ...clumps], moving, true));
    if (!portrait) along.add(larkspur(rows(760, 44, false), moving, false));

    /* Đồng cỏ cuối lối */
    await breathe(true);
    const low = (x, z) => 1 - 0.5 * ease(0.5, 0.2, z - book.z - book.h) * ease(-0.12, 0, z - book.z - book.h) * ease(0.35, 0.05, Math.abs(x) - nest);
    plants.add(
      grass(scatter(blades(15000), 28, (rand) => {
        const x = (rand() * 2 - 1) * (nest + 1.15), z = book.z - book.h - 0.35 + rand() * (2 * book.h + 1.5), out = Math.hypot(Math.max(0, Math.abs(x) - nest), Math.max(0, Math.abs(z - book.z) - book.h));
        return out > 1.1 * rand() ** 0.5 ? null : [x, z, (0.8 + rand() * 0.3) * low(x, z)];
      }, height), still)
    );
    await breathe(true);
    plants.add(
      grass(scatter(blades(82000), 25, (rand) => {
        const z = START - 27 * rand() ** 0.85, x = (rand() * 2 - 1) * (wide + Math.max(0, -z) * 0.3) * rand() ** 0.55, on = ease(book.z + 1.6, book.z + 3, z);
        return [x, z, (1 + Math.abs(x) * 0.04 + Math.max(0, -z - 5) * 0.045) * low(x, z) * lerp(1, lane(x), on)];
      }, height), still)
    );
    await breathe(true);
    const bed = (count, seed, reach, from) => scatter(Math.round(count * (0.35 + 0.65 * rich)), seed, (rand) => {
      const z = START - 25 * rand() ** 0.9, r = from + (reach - from) * rand() ** 1.25, x = rand() < 0.5 ? -r : r, gap = Math.hypot(Math.max(0, r - nest), Math.max(0, z - book.z - book.h, book.z - book.h - z));
      if (r < lerp(0.55, 1, ease(book.z - 6, book.z, z)) || gap < 0.5 || (r < nest + 0.35 && z > book.z && z < book.z + 2.6)) return null;
      if (Math.sin(x * 1.1 + 1) * Math.sin(z * 0.9) + Math.sin(x * 0.6 - z * 0.8) < rand() * 1.7 - 1.15) return null;
      return [x, z, lerp(0.5, 1.12, ease(0.4, 2.6, gap)) * (0.85 + 0.3 * rand())];
    }, height, "flower");
    plants.add(larkspur(bed(portrait ? 260 : 460, 29, 3.4, 0.4), still, true), larkspur(bed(portrait ? 260 : 1000, 30, wide + 3, 3), still, false));

    return {
      group, plants, height, air, light, belt,
      // t: 0 đêm, 1 trời hồng, 2 mặt trời đã lên. here: đang đứng ở đâu theo trục z.
      pass(t, here) {
        const k = t < 1 ? t * 2 : t + 1, i = Math.min(2, Math.floor(k)), f = k - i;
        for (const key in HOURS) air[key].value.setRGB(...HOURS[key][i].map((v, c) => lerp(v, HOURS[key][i + 1][c], f)));
        air.uDawn.value = clamp(t - 1);
        air.uNight.value = 1 - clamp(t);
        // Trăng ở sau lưng, mặt trời ở trước mặt. Đổi chỗ đúng lúc cả hai đều tắt.
        if (k < 1) air.uSunDir.value.set(-0.5, 0.62, 0.6).normalize();
        else air.uSunDir.value.set(0.2, lerp(0.035, 0.135, clamp(t - 1)), -1).normalize();
        air.uFog.value = lerp(0.026, 0.021, clamp(t));
        air.uLift.value = lerp(0.16, 0.05, clamp(t));
        belt.value.x = Math.min(here, 0) + 1.5;
        along.visible = here > START - road.end - 1.5;
        plants.visible = here < 32 - road.end;
      },
    };
  }

  /* ---------- Cảnh 6: đồi đêm, khung cửa trắng ---------- */
  async function hill(shared, portrait, rich, breathe) {
    const group = new T.Group(), { gate, grain, time, pixel, wind } = shared, hw = DOOR.w / 2;
    const air = {
      uTime: time, uGrain: grain, uPixel: pixel, uWind: wind, uDawn: { value: -1 }, uNight: { value: 1 }, uSunDir: { value: new T.Vector3(-0.5, 0.62, 0.6).normalize() }, uSunC: { value: new T.Color(0.05, 0.1, 0.19) },
      uSkyC: { value: new T.Color(0.045, 0.15, 0.32) }, uSoilC: { value: new T.Color(0.01, 0.03, 0.05) }, uFogC: { value: new T.Color(0.012, 0.09, 0.24) }, uFog: { value: 0.03 },
      uDoorC: { value: new T.Color(2.6, 2.35, 1.95) }, uGap: { value: new T.Vector2(0.3, hw) }, uBook: { value: new T.Vector4(0, 99, 0, 0) },
    };
    const all = { ...air, ...gate }, place = { uniforms: all, light: OPEN_AIR };
    const height = (x, z) => {
      const r = Math.hypot(x, z);
      return -0.0108 * (x * x * 0.8 + z * z) + ease(1.2, 5, r) * (0.1 * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.55) + 0.05 * Math.sin(x * 1.9 + z * 1.3));
    };
    const wide = portrait ? 4 : 15;
    const clear = (x, z) => Math.abs(x) < hw + 0.16 && z < 0.1 && z > -0.13; // chừa chỗ chân cửa
    group.add(sky(air, gate), ground(height, [-26, 26, 90], [-14, 14, 90], place));
    group.add(grass(scatter(Math.round((portrait ? 34000 : 74000) * rich), 5, (rand) => {
      const z = 12.4 - 17.5 * rand(), x = (rand() * 2 - 1) * wide * rand() ** 0.6;
      return clear(x, z) ? null : [x, z, 1 + Math.abs(x) * 0.055 + Math.max(0, -z) * 0.05];
    }, height), place));
    await breathe(true);
    // Hoa mọc hai bên, chừa một lối ở giữa dẫn tới cửa. Sát ống kính thì để dành cho mấy cành mờ bên dưới.
    const bed = (count, seed, x0, x1, z0, z1) => scatter(Math.round(count * (0.35 + 0.65 * rich)), seed, (rand) => {
      const z = lerp(z0, z1, rand()), r = x0 + (x1 - x0) * rand() ** 1.35, x = rand() < 0.5 ? -r : r, n = Math.sin(x * 1.3 + 2) * Math.sin(z * 1.1) + Math.sin(x * 0.5 - z * 0.7);
      return r < 0.62 + 0.035 * Math.max(0, z) || n < rand() * 1.7 - 1.1 ? null : [x, z, lerp(0.62, 1.1, ease(0.6, 3, r)) * (0.85 + 0.3 * rand())];
    }, height, "flower");
    group.add(larkspur(bed(portrait ? 260 : 420, 9, 0.6, 3.6, 9.3, -1.6), place, true), larkspur(bed(portrait ? 240 : 900, 10, 3.2, wide, 11, -4), place, false));

    /* Hoa sát ống kính: chỉ là những cành mờ nhoè. */
    const near = [], rand = K.random(33);
    for (let i = portrait ? 7 : 0; i < 22; i++) {
      const front = i < 13, z = front ? 10.2 - rand() * 0.6 : 8.8 - rand() * 7.6, side = i % 2 ? -1 : 1, x = front ? side * (portrait ? 0.16 + 0.12 * rand() : 0.26 + 0.62 * rand()) : side * (0.5 + rand() * 0.6);
      near.push([x, height(0, z) + (front ? 0.36 + rand() * 0.2 : 0.4 + rand() * 0.25), z, 0.2 + rand() * 0.1, rand()]);
    }
    near.sort((a, b) => a[2] - b[2]);
    const [sharp, sg] = K.canvas(256, 256, true);
    for (const i of [0, 1]) {
      const cut = Flower.sprig(470, 3 + i, { bend: i ? 0.1 : -0.1 });
      sg.drawImage(cut, i * 128 + 3, 10, cut.width / 2, cut.height / 2);
    }
    // Làm nhoè bằng cách chồng chín bản xê dịch dần, ngang rồi dọc. Safari không có ctx.filter.
    const smear = (from, dx, dy) => {
      const [c, g] = K.canvas(256, 256, true);
      g.globalCompositeOperation = "lighter";
      for (let i = -4; i <= 4; i++) {
        g.globalAlpha = Math.exp((-i * i) / 8) / 4.898; // cộng cả chín bản lại vừa đúng 1
        g.drawImage(from, i * dx, i * dy);
      }
      return c;
    };
    const soft = smear(smear(sharp, 1.75, 0), 0, 1.75);
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
    g.setAttribute("aA", new T.InstancedBufferAttribute(new Float32Array(near.flatMap((n) => n.slice(0, 4))), 4));
    g.setAttribute("aR", new T.InstancedBufferAttribute(new Float32Array(near.map((n) => n[4])), 1));
    g.instanceCount = near.length;
    const blur = new T.Mesh(g, new T.ShaderMaterial({
      vertexShader: `attribute vec4 aA; attribute float aR; varying vec2 vQ; varying float vA; ${GATE_V} ${WIND}
        void main() {
          vec3 c = aA.xyz; c.xz += wind(c.xz) * .05; float far = distance(cameraPosition, c), a = (aR - .5) * .5; vec4 v = viewMatrix * vec4(c, 1.); vec2 q = position.xy * aA.w * vec2(.52, 1.);
          v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * q; vQ = vec2((position.x * (aR < .5 ? 1. : -1.) * .5 + .5) * .5 + step(.5, fract(aR * 7.)) * .5, position.y * .5 + .5); vA = smoothstep(.16, .5, far) * smoothstep(2.6, 1.7, far);
          vG = (uGate * vec4(c, 1.)).xyz; gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec2 vQ; varying float vA; uniform sampler2D uSoft; ${GATE} void main() { gate(); vec4 m = texture2D(uSoft, vQ); gl_FragColor = vec4(m.rgb * vec3(.72, .86, 1.12), m.a) * vA * .94; }`,
      uniforms: { ...all, uSoft: { value: K.texture(soft, { premultiplyAlpha: true }) } }, transparent: true, premultipliedAlpha: true, depthWrite: false,
    }));
    blur.frustumCulled = false;
    blur.renderOrder = 90;
    group.add(blur);

    /* Khung cửa và cánh cửa */
    const frame = new T.Group(), box = (w, h, d, x, y, z) => {
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), frameM);
      b.position.set(x, y, z);
      frame.add(b);
    };
    const PAINT_V = `${GATE_V} varying vec3 vP, vN, vL; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position; vN = mat3(modelMatrix) * normal; vG = (uGate * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const frameM = new T.ShaderMaterial({
      vertexShader: PAINT_V,
      fragmentShader: `varying vec3 vP, vN; ${LIN} ${GATE} uniform vec3 uSkyC, uDoorC; uniform vec2 uGap;
        void main() {
          vec3 N = normalize(vN); float open = uGap.y - uGap.x, inner = max(dot(N, normalize(vec3(-vP.x, .9 - vP.y * .75, .02))), 0.) * step(max(abs(vP.x) - ${hw.toFixed(3)}, vP.y - ${DOOR.h.toFixed(3)}), .002);
          vec3 c = uSkyC * (1.15 + .5 * N.y + .35 * N.z) + vec3(.20, .30, .42) * (.5 + .5 * smoothstep(.12, .0, max(abs(vP.x) - ${hw.toFixed(3)}, vP.y - ${DOOR.h.toFixed(3)}))) + uDoorC * inner * (.22 + .5 * open);
          c *= mix(.30, 1., smoothstep(-.02, .30, vP.y)); // chân cửa chìm trong cỏ
          gl_FragColor = show(srgb(c));
        }`,
      uniforms: all,
    });
    for (const s of [-1, 1]) box(0.13, DOOR.h + 0.13, 0.17, s * (hw + 0.065), (DOOR.h + 0.13) / 2 - 0.12, -0.015), box(0.03, DOOR.h + 0.16, 0.2, s * (hw + 0.135), (DOOR.h + 0.16) / 2 - 0.12, -0.015);
    box(DOOR.w + 0.26, 0.13, 0.17, 0, DOOR.h + 0.065, -0.015);
    box(DOOR.w + 0.36, 0.045, 0.23, 0, DOOR.h + 0.15, -0.015);
    group.add(frame);

    const leafW = DOOR.w - 0.012, leafH = DOOR.h - 0.012, [nc, ng] = K.canvas(512, 160);
    Pages.setFont(ng, "book", 150);
    ng.fillStyle = "#fff";
    ng.textAlign = "center";
    ng.fillText(SACH_DATA.door.number, 256, 124);
    const leafG = new T.BoxGeometry(leafW, leafH, 0.042).translate(leafW / 2, leafH / 2, -0.021);
    const leaf = new T.Mesh(leafG, new T.ShaderMaterial({
      vertexShader: PAINT_V,
      fragmentShader: `varying vec3 vP, vN, vL; ${LIN} ${GATE} uniform sampler2D uNumber; uniform vec3 uSkyC, uDoorC;
        float rect(vec2 p, vec2 c, vec2 h) { vec2 q = abs(p - c) - h; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
        void main() {
          gate();
          vec3 N = normalize(vN); vec2 p = vL.xy, e = vec2(1., 0.); vec3 c = uSkyC * (1.0 + .35 * N.z) + vec3(.055, .085, .13);
          // Hai ô vuông trên, hai ô dài dưới, soi chìm có gờ.
          vec2 q = vec2(abs(p.x - ${(leafW / 2).toFixed(4)}), p.y); float lower = step(p.y, 1.2), d = lower > .5 ? rect(q, vec2(.215, .60), vec2(.145, .44)) : rect(q, vec2(.215, 1.72), vec2(.145, .27));
          float bevel = smoothstep(.030, .012, abs(d + .012)), tone = lower > .5 ? sign(p.y - .60) : sign(p.y - 1.72), across = step(abs(q.x - .215) - .145, (lower > .5 ? abs(p.y - .60) - .44 : abs(p.y - 1.72) - .27));
          c *= 1. - bevel * mix(.20, .34 * tone * .5 + .17, across); c *= 1. - .10 * smoothstep(0., -.05, d);
          float num = vL.z > -.001 ? texture2D(uNumber, vec2((p.x - ${(leafW / 2).toFixed(4)}) / .56 + .5, (p.y - 1.245) / .175 + .5)).a * step(abs(p.x - ${(leafW / 2).toFixed(4)}), .28) * step(abs(p.y - 1.245), .087) : 0.;
          c = mix(c, vec3(.55, .40, .16) * (.35 + .5 * p.y / 1.3), num);
          // Mép và mặt trong của cánh cửa hứng sáng.
          c += uDoorC * (vL.z < -.0415 ? .34 : abs(vN.y) < .5 && vL.x > ${(leafW - 0.002).toFixed(4)} ? .40 : 0.);
          gl_FragColor = show(srgb(c));
        }`,
      uniforms: { ...all, ...gate, uMine: shared.other, uNumber: { value: K.texture(nc) } },
    }));
    const hinge = new T.Group();
    hinge.position.set(-hw + 0.006, 0.006, -0.02);
    const knobM = new T.ShaderMaterial({
      vertexShader: PAINT_V,
      fragmentShader: `varying vec3 vP, vN; ${LIN} ${GATE} void main() { gate(); vec3 V = normalize(cameraPosition - vP), N = normalize(vN), R = reflect(-V, N); gl_FragColor = show(srgb(vec3(.62, .42, .15) * (.10 + .5 * pow(max(R.y, 0.), 2.) + 1.3 * pow(max(dot(R, normalize(vec3(.7, .3, .5))), 0.), 14.)))); }`,
      uniforms: { ...gate, uMine: shared.other },
    });
    const knob = new T.Mesh(new T.SphereGeometry(0.03, 20, 14), knobM), neck = new T.Mesh(new T.CylinderGeometry(0.012, 0.022, 0.04, 16).rotateX(Math.PI / 2), knobM);
    knob.position.set(leafW - 0.075, 1.02, 0.05);
    neck.position.set(leafW - 0.075, 1.02, 0.02);
    hinge.add(leaf, knob, neck);
    group.add(hinge);

    /* Mấy trang giấy bay theo ra ngoài, còn rơi lả tả */
    const COUNT = 15, pg = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(0.15, 0.21, 6, 1)), seeds = new Float32Array(COUNT * 4), r2 = K.random(71);
    for (let i = 0; i < seeds.length; i++) seeds[i] = r2();
    pg.setAttribute("aSeed", new T.InstancedBufferAttribute(seeds, 4));
    pg.instanceCount = COUNT;
    const fall = { value: 0 }, papers = new T.Mesh(pg, new T.ShaderMaterial({
      vertexShader: `attribute vec4 aSeed; uniform float uFall; varying vec2 vUv; varying vec3 vP, vN; varying float vKind; ${GATE_V}
        mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
        void main() {
          float t = uFall * mix(.20, .34, aSeed.y), y = 3.6 + aSeed.x * 3.4 - t, a = uFall * mix(.7, 1.5, aSeed.z) + aSeed.w * 6.283, z = mix(.8, 8.4, aSeed.w), x = (aSeed.z - .5) * ${portrait ? "2.8" : "7.5"} + .32 * sin(a * 1.3);
          float ground = -.0108 * (x * x * .8 + z * z) + .16, down = smoothstep(ground + .5, ground, y); y = max(y, ground);
          vec3 p = position; p.z = .035 * sin(p.x * 16. + a) * (1. - .5 * down); vec3 n = normalize(vec3(-.5 * cos(p.x * 16. + a), 0., 1.));
          vec2 w = vec2(1.1 + .7 * sin(a * 1.1), .6 * cos(a * .8)) * (1. - down) + vec2(-1.45, .3) * down;
          p.yz = spin(w.x) * p.yz; n.yz = spin(w.x) * n.yz; p.xy = spin(w.y) * p.xy; n.xy = spin(w.y) * n.xy; p.xz = spin(aSeed.x * 6.) * p.xz; n.xz = spin(aSeed.x * 6.) * n.xz;
          vP = p + vec3(x + .16 * cos(a), y, z); vN = n; vUv = uv; vKind = aSeed.y; vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
        }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vP, vN; varying float vKind; ${LIN} ${GATE} ${K.NOISE} ${K.PRINT} ${OPEN_AIR}
        void main() {
          gate(); vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
          gl_FragColor = show(srgb(mix(vec3(.93, .90, .80), vec3(.20, .15, .11), print(vUv, .3 + .7 * vKind) * .7) * (bright(vP, N, V, 1., .9) + vec3(.03, .05, .09))));
        }`,
      uniforms: { ...all, uFall: fall }, side: T.DoubleSide,
    }));
    papers.frustumCulled = false;
    group.add(papers);

    return {
      group, height, fall,
      // k: 0 hé, 1 mở toang. glow: ánh sáng sau cửa còn mạnh tới đâu.
      open(k, glow) {
        const a = lerp(0.62, 1.85, k);
        hinge.rotation.y = a;
        air.uGap.value.x = -hw + DOOR.w * Math.max(0, Math.cos(a)) * 0.93;
        air.uDoorC.value.setRGB(2.6, 2.35, 1.95).multiplyScalar(lerp(1.25, 0.8, k) * glow);
      },
    };
  }

  return { DOOR, GATE_V, GATE, LIN, hill, meadow };
})();
