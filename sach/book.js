// Cuốn sách 3D: bìa da, xấp giấy, tờ giấy cong khi lật, mặt bàn và bụi.
// Hệ toạ độ: trang cao 1 đơn vị, gáy ở x = 0, sách nằm trên mặt bàn z = 0, z hướng về phía người xem.
window.Book = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease } = K;
  const BOARD = 0.022, OVER = 0.02, THICK = 0.1, NU = 30, NV = 18;
  // Mặt bàn: x từ -4.6 tới 5.4, mép trước ở y = -1.2 (dưới đó là hộc tủ), mép sau chạm tường ở y = 2.4. Vân gỗ nướng tới x = 2, bên phải nữa thì soi gương lại.
  const DESK = { x: -4.6, front: -1.2, w: 6.6, d: 3.6 }, PAD = { x: 0.16, y: 0, w: 1.16, h: 0.72 };

  /* ---------- Vân nướng sẵn ----------
     Nướng hai tấm nhiễu gốc trước, các vân sau chỉ đọc lại hai tấm đó. Viết gộp một lượt thì
     trình duyệt trên Windows mất hơn chục giây để biên dịch shader. */
  const BASE_CELLS = `
    vec4 bake(vec2 uv) {
      const float n = 20.; vec2 p = uv * n, i = floor(p), f = fract(p); vec3 r = vec3(9., 9., 0.);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), c = mod(i + g, n), d = g + h22(c) - f; float l = dot(d, d);
        if (l < r.x) r = vec3(l, r.x, h21(c + 5.)); else if (l < r.y) r.y = l;
      }
      return vec4(sqrt(r.x), clamp((sqrt(r.y) - sqrt(r.x)) * 1.5, 0., 1.), r.z, 1.);
    }`;
  // Đọc nhiễu gốc: loang() biến đổi chậm, hat() là hạt da, mang() là lưới vết nứt.
  const READ = `
    uniform sampler2D uNoise, uCells;
    vec2 loang(vec2 p) { return texture2D(uNoise, p / 8.).rg; }
    float min_(vec2 p) { return texture2D(uNoise, p / 128.).b; }
    vec3 mang(vec2 p) { return texture2D(uCells, p / 20.).xyz; }`;
  const size = (bw, bh) => `const vec2 S = vec2(${bw.toFixed(4)}, ${bh.toFixed(4)});`;
  // Lượt một ghi độ cao (hai kênh cho mịn) cùng hai mặt nạ, lượt hai đổi độ cao thành pháp tuyến.
  const PACK = "vec4 pack(float v, float b, float a) { v = clamp(v, 0., .9999) * 255.; return vec4(floor(v) / 255., fract(v), b, a); }";
  const NORMAL = (strength) => `
    uniform sampler2D uHeight; uniform vec2 uTexel;
    float hh(vec2 uv) { vec4 t = texture2D(uHeight, uv); return t.r * 255. + t.g; }
    vec4 bake(vec2 uv) {
      vec4 t = texture2D(uHeight, uv); vec2 e = uTexel;
      vec2 n = vec2(hh(uv - vec2(e.x, 0.)) - hh(uv + vec2(e.x, 0.)), hh(uv - vec2(0., e.y)) - hh(uv + vec2(0., e.y))) * ${(strength / 255).toFixed(6)} / (e.y * 2.);
      return vec4(.5 + .5 * clamp(n, -1., 1.), t.ba);
    }`;
  const leatherOld = (bw, bh) => `${size(bw, bh)} ${READ} ${PACK}
    float lineAt(vec2 p, vec4 l) { vec2 d = vec2(cos(l.z), sin(l.z)), q = p - l.xy; q += d.yx * vec2(-1., 1.) * .012 * sin(dot(q, d) * 14.); return max(1. - abs(q.x * d.y - q.y * d.x) / .0013, 0.) * (1. - smoothstep(l.w * .6, l.w, abs(dot(q, d)))); }
    vec4 bake(vec2 uv) {
      vec2 p = uv * S, w = loang(p * 6.), z = loang(p * 2.7 + 4.);
      vec3 a = mang(p * vec2(13., 9.) + w * 3.), b = mang(p * vec2(33., 27.) + w * 4.), c = mang(p * 74. + w * 7.);
      float la = 1. - smoothstep(0., .05 + .10 * min_(p * 37.), a.y), lb = 1. - smoothstep(0., .10, b.y);
      float hinge = smoothstep(.13, .02, p.x) * (1. - smoothstep(0., .10, abs(loang(vec2(p.x * 40. + w.x * 4., p.y * 4.)).x - .5)));
      float crack = clamp(max(la * smoothstep(.44, .60, z.x), max(lb * smoothstep(.50, .64, z.y) * .85, hinge)), 0., 1.);
      float cut = lineAt(p, vec4(.30, .72, .5, .12)) + lineAt(p, vec4(.62, .28, 2.4, .10)) + lineAt(p, vec4(.24, .22, 1.1, .07)) + lineAt(p, vec4(.55, .88, .15, .14)) + lineAt(p, vec4(.70, .58, 1.9, .08));
      cut *= smoothstep(.3, .5, min_(p * 90.));
      float edge = min(S.x - p.x, min(p.y, S.y - p.y));
      float rub = smoothstep(.055, .0, edge - .05 * (loang(p * 15.).x - .4)) + smoothstep(.54, .68, loang(p * 4.3 + 2.).y) * smoothstep(.40, .58, loang(p * 26.).x) * .75;
      float h = smoothstep(0., .8, c.y) * .5 + min_(p * 240.) * .16 + texture2D(uNoise, p * 2.).a * .1 + .55 * smoothstep(0., .22, abs(loang(p * vec2(8., 13.) + w * 3.).y - .5));
      return pack((h - 1.7 * crack - .5 * cut + 2.2) / 3.6, 1. - crack, clamp(max(rub, cut * .9), 0., 1.));
    }`;
  // R: vàng bám chắc tới đâu, G: chỗ dễ đọng bụi, B: vết xước mảnh, A: hạt bụi.
  const WEAR = (bw, bh) => `${size(bw, bh)} ${READ}
    vec4 bake(vec2 uv) {
      vec2 p = uv * S, w = loang(p * 6.); vec3 c = mang(p * 74. + w * 7.);
      float grain = smoothstep(.04, .7, c.y), dot_ = texture2D(uNoise, p * 2.).a, mid = min_(p * 230.), part = loang(p * 19. + 3.).y;
      float lines = texture2D(uNoise, vec2(p.x * .5 + p.y * .16, p.y * 5. - p.x * 1.6)).b, cross_ = texture2D(uNoise, vec2(p.x * 4.2 + p.y * 3.1, p.y * .4 - p.x * .5) + .3).b;
      float scratch = max(smoothstep(.76, .93, lines) * smoothstep(.45, .6, loang(p * 5.).x), smoothstep(.80, .95, cross_) * smoothstep(.48, .62, loang(p * 4. + 7.).y));
      float keep = .5 + (loang(p * 2.9 + 9.).x - .5) * .95 + (part - .5) * .75 + (mid - .5) * .30 + (dot_ - .5) * .26 - .20 * (1. - grain) - .34 * scratch;
      float pot = .80 + (loang(p * 1.6 + 6.).x - .5) * .9 + (part - .5) * .5 + .14 * (1. - grain);
      return vec4(clamp(keep, 0., 1.), clamp(pot * .7, 0., 1.), scratch, clamp(h21(floor(p * 860.)) * .5 + dot_ * .32 + mid * .18, 0., 1.));
    }`;
  // Chữ và khung ép chìm: làm nhoè hình dập cho sườn dốc tròn lại, rồi đổi thành hướng nghiêng.
  // Lượt một và hai: R nhoè hẹp, G nhoè rộng. Lượt cuối: RG hướng nghiêng, B độ sâu, A chỗ có vàng.
  const PRESS = (first) => `
    uniform sampler2D uMap; uniform vec2 uStep;
    vec4 bake(vec2 uv) {
      vec2 s = vec2(0.), n = vec2(0.);
      for (int i = -9; i <= 9; i++) {
        float x = float(i); vec2 k = exp(-x * x / vec2(5.5, 46.)); vec4 t = texture2D(uMap, uv + uStep * x);
        s += k * ${first ? "max(t.r, t.b)" : "t.rg"}; n += k;
      }
      return vec4(s / n, 0., 1.);
    }`;
  const PRESSED = `
    uniform sampler2D uMap, uShape; uniform vec2 uStep;
    float hh(vec2 uv) { vec2 t = texture2D(uMap, uv).rg; return smoothstep(.04, .96, t.r) * .72 + t.g * .28; }
    vec4 bake(vec2 uv) {
      vec2 n = vec2(hh(uv + vec2(uStep.x, 0.)) - hh(uv - vec2(uStep.x, 0.)), hh(uv + vec2(0., uStep.y)) - hh(uv - vec2(0., uStep.y)));
      return vec4(.5 + .5 * clamp(n * 1.9, -1., 1.), smoothstep(.04, .96, texture2D(uMap, uv).r), texture2D(uShape, uv).r);
    }`;
  const leatherNew = (bw, bh) => `${size(bw, bh)} ${READ} ${PACK}
    vec4 bake(vec2 uv) {
      vec2 p = uv * S, w = loang(p * 9.); vec3 c = mang(p * 118. + w * 6.);
      return pack(.2 + (smoothstep(0., .75, c.y) * .5 + texture2D(uNoise, p * 1.6).a * .12) / 1.2, loang(p * 5. + 3.).x, loang(p * 13. + 4.).y);
    }`;
  // Giấy: R loang, G đốm ố (nhiều hạt li ti, ít hạt to, tâm đậm rìa nhoè), B sợi giấy, A nhiễu mịn để làn màu lan không thẳng.
  const PAPER = `${READ}
    float fox(vec2 q, float few, float r) {
      vec3 c = mang(q); float k = fract(c.z * 57.3), d = c.x + .10 * (loang(q * 2.3).x - .5), R = r * (.25 + k * k);
      return step(few, c.z) * (smoothstep(R, R * .25, d) * .75 + smoothstep(R * 2.6, 0., d) * .25);
    }
    vec4 bake(vec2 uv) {
      vec2 p = uv * 3., z = loang(p * 1.3 + 5.); float patch_ = smoothstep(.47, .64, z.x);
      float spot = max(fox(p * 5., .90, .16) * .8, max(fox(p * 15. + 9., .80, .20) * (.25 + patch_), max(fox(p * 38. + 3., .72, .22), fox(p * 76. + 18., .80, .26)) * patch_));
      float fibre = texture2D(uNoise, uv * vec2(5.5, 1.3)).b * .4 + texture2D(uNoise, uv * vec2(1.2, 6.2)).b * .3 + texture2D(uNoise, uv * 4.).a * .3;
      return vec4(clamp(loang(p * 1.1).y * .6 + loang(p * 6.3 + 2.).x * .4, 0., 1.), clamp(spot, 0., 1.), fibre, loang(p * 5.5 + 12.).x);
    }`;
  // Gỗ óc chó: ván rộng xẻ dọc thân cây nên vòng năm kéo thành những đường cong dài. R sáng tối, G khe ghép ván, B vân tối, A ánh lụa.
  const WOOD = `${READ}
    vec4 bake(vec2 uv) {
      vec2 p = uv * vec2(${DESK.w.toFixed(1)}, ${DESK.d.toFixed(1)}); float k = p.y / .74 + .18, row = floor(k), f = fract(k), id = h21(vec2(row, 2.));
      vec2 q = p + vec2(row * 3.71, row * 1.9), w = loang(q * vec2(.55, 1.5)) - .5, v = loang(q * vec2(1.7, 6.) + 3.) - .5;
      float y = (f - mix(.25, .75, h21(vec2(row, 7.)))) * .74 + w.x * .30 + v.x * .035, deep = .10 + .34 * h21(vec2(row, 5.)) + .11 * (q.x - 2.) * (id - .5) + w.y * .22;
      float r = sqrt(y * y + deep * deep) * 21. + v.y * .7, ring = fract(r), late = smoothstep(.15, .92, ring) * smoothstep(1., .94, ring);
      float silk = texture2D(uNoise, q * vec2(.045, 1.7)).g, streak = texture2D(uNoise, q * vec2(.022, .75) + .3).r;
      float tone = .52 + (silk - .5) * .95 + (streak - .5) * 1.0 - late * .30 + (id - .5) * .22;
      float line = smoothstep(.0022, .0008, abs(f - .5 - .5 * sign(f - .5)) * .74);
      return vec4(clamp(tone, 0., 1.), 1. - line, late * smoothstep(.35, .7, streak + .2), loang(q * vec2(2.2, 5.)).x);
    }`;

  /* ---------- Mạ vàng trên bìa ---------- */
  function stampCanvas(bw, bh, words) {
    const S = 1280, [c, g] = K.canvas(bw * S, bh * S);
    const wide = bw > 0.7, x0 = 0.105, x1 = bw - 0.05, y0 = 0.055, y1 = bh - 0.055, cx = (x0 + x1) / 2, cy = bh / 2;
    g.scale(S, S);
    g.fillStyle = "#000";
    g.fillRect(0, 0, bw, bh);
    const gold = "#f00", blind = "#00f";

    // Khung: nét ngoài dày, nét trong mảnh, góc lõm chừa chỗ cho bông cúc.
    const frame = (inset, notch, width, style) => {
      const a = x0 + inset, b = x1 - inset, t = y0 + inset, d = y1 - inset;
      g.beginPath();
      g.moveTo(a + notch, t);
      g.lineTo(b - notch, t);
      g.arc(b, t, notch, Math.PI, Math.PI / 2, true);
      g.lineTo(b, d - notch);
      g.arc(b, d, notch, -Math.PI / 2, Math.PI, true);
      g.lineTo(a + notch, d);
      g.arc(a, d, notch, 0, -Math.PI / 2, true);
      g.lineTo(a, t + notch);
      g.arc(a, t, notch, Math.PI / 2, 0, true);
      g.closePath();
      g.lineWidth = width;
      g.strokeStyle = style;
      g.stroke();
    };
    const n = wide ? 0.088 : 0.07;
    frame(0, n, 0.0062, gold);
    frame(0.0125, n, 0.0022, gold);
    frame(0.03, n, 0.007, blind);

    const daisy = (x, y, r, turn, style) => {
      for (let i = 0; i < 11; i++) {
        g.save();
        g.translate(x, y);
        g.rotate(turn + (i * Math.PI * 2) / 11);
        g.beginPath();
        g.ellipse(0, -r * 0.62, r * 0.155, r * 0.38, 0, 0, 7);
        g.fillStyle = style;
        g.fill();
        g.restore();
      }
      g.beginPath();
      g.arc(x, y, r * 0.17, 0, 7);
      g.fill();
    };
    const k = n * 0.42;
    [[x0 + k, y0 + k], [x1 - k, y0 + k], [x0 + k, y1 - k], [x1 - k, y1 - k]].forEach(([x, y], i) => daisy(x, y, n * 0.62, i * 0.4, gold));

    // Tên hai người, cáo và mèo ngồi hai bên dấu "&".
    const probe = 100;
    g.font = `700 ${probe}px "Bona Nova"`;
    const width = Math.max(g.measureText(words[0]).width, g.measureText(words[2]).width) / probe;
    const size = Math.min(((x1 - x0) * (wide ? 0.74 : 0.8)) / width, 0.3);
    const text = (s, x, y, px, style = gold) => {
      // Chữ rất nhỏ theo đơn vị sách nên vẽ ở cỡ pixel thật rồi thu lại.
      g.save();
      g.translate(x, y);
      g.scale(1 / S, 1 / S);
      g.font = `700 ${px * S}px "Bona Nova"`;
      g.textAlign = "center";
      g.fillStyle = style;
      g.fillText(s, 0, 0);
      g.restore();
    };
    const gap = size * (wide ? 1.13 : 1.2);
    text(words[0], cx, cy - gap + size * 0.36, size);
    text(words[1], cx, cy + size * 0.21, size * 0.72);
    text(words[2], cx, cy + gap + size * 0.27, size);
    const animal = (layers, x, y, d) => {
      g.save();
      g.translate(x - d / 2, y - d / 2);
      g.scale(d / 200, d / 200);
      for (const [mode, path] of layers) {
        const shape = new Path2D(path);
        if (mode === 2) {
          g.lineWidth = 9;
          g.strokeStyle = "#000";
          g.stroke(shape);
        }
        g.fillStyle = mode ? gold : "#000";
        g.fill(shape);
      }
      g.lineWidth = 7;
      g.strokeStyle = gold;
      g.stroke(new Path2D(layers[2][1]));
      g.restore();
    };
    const d = size * 0.62, off = (x1 - x0) * (wide ? 0.27 : 0.285);
    animal(K.FOX, cx - off, cy, d);
    animal(K.CAT, cx + off, cy, d);
    return c;
  }

  const FLAT_VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  // Xơ vải, sợi tóc và hạt sạn lẫn trong bụi.
  function lintCanvas(bw, bh) {
    const S = 900, [c, g] = K.canvas(bw * S, bh * S), rand = K.random(91);
    g.fillStyle = "#000";
    g.fillRect(0, 0, c.width, c.height);
    g.lineCap = "round";
    for (let i = 0; i < 150; i++) {
      const long = i < 9, l = long ? 60 + rand() * 90 : 7 + rand() ** 2 * 34, turn = (rand() - 0.5) * (long ? 1.1 : 2.6), n = 14;
      let x = rand() * c.width, y = rand() * c.height, a = rand() * 6.3, bend = turn / n;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < n; k++) {
        bend += (rand() - 0.5) * 0.12;
        a += bend;
        x += (Math.cos(a) * l) / n;
        y += (Math.sin(a) * l) / n;
        g.lineTo(x, y);
      }
      g.lineWidth = long ? 0.9 : 0.7 + rand() * 0.9;
      g.strokeStyle = `rgb(255 255 255 / ${(long ? 0.5 : 0.25 + rand() * 0.5).toFixed(2)})`;
      g.stroke();
    }
    g.fillStyle = "#fff";
    for (let i = 0; i < 420; i++) {
      g.globalAlpha = 0.25 + rand() * 0.6;
      g.beginPath();
      g.arc(rand() * c.width, rand() * c.height, 0.5 + rand() ** 4 * 2.2, 0, 7);
      g.fill();
    }
    return c;
  }

  /* ---------- Tấm bìa: hình chữ nhật bo hai góc ngoài, mép tròn, chia cột để uốn được ---------- */
  function boardGeometry(w, h, t, r, b) {
    const columns = [];
    for (let i = 0; i <= 20; i++) columns.push([((w - r) * i) / 20, h / 2, 0, 1]);
    for (let a = 1; a <= 8; a++) {
      const q = (a / 8) * (Math.PI / 2);
      columns.push([w - r + r * Math.sin(q), h / 2 - r + r * Math.cos(q), Math.sin(q), Math.cos(q)]);
    }
    const pos = [], nor = [], face = [], idx = [];
    const put = (x, y, z, nx, ny, nz, f) => (pos.push(x, y, z), nor.push(nx, ny, nz), face.push(f), pos.length / 3 - 1);
    for (const up of [1, -1]) {
      let last = null;
      for (const [x, y, nx, ny] of columns) {
        const ix = x - nx * b, iy = y - ny * b, z = up > 0 ? t : 0;
        const now = [put(ix, -iy, z, 0, 0, up, up), put(ix, iy, z, 0, 0, up, up)];
        if (last) up > 0 ? idx.push(last[0], now[0], last[1], last[1], now[0], now[1]) : idx.push(last[0], last[1], now[0], now[0], last[1], now[1]);
        last = now;
      }
    }
    const rim = [...columns, ...[...columns].reverse().map(([x, y, nx, ny]) => [x, -y, nx, -ny])];
    let last = null;
    for (const [x, y, nx, ny] of rim) {
      const now = [
        put(x - nx * b, y - ny * b, t, 0, 0, 1, 0),
        put(x, y, t - b, nx, ny, 0, 0),
        put(x, y, b, nx, ny, 0, 0),
        put(x - nx * b, y - ny * b, 0, nx * 0.86, ny * 0.86, -0.5, 0),
      ];
      if (last) for (let i = 0; i < 3; i++) idx.push(last[i], now[i], now[i + 1], last[i], now[i + 1], last[i + 1]);
      last = now;
    }
    const q = [put(0, -h / 2, 0, -1, 0, 0, 0), put(0, h / 2, 0, -1, 0, 0, 0), put(0, -h / 2, t, -1, 0, 0, 0), put(0, h / 2, t, -1, 0, 0, 0)];
    idx.push(q[0], q[2], q[1], q[1], q[2], q[3]);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("aFace", new T.Float32BufferAttribute(face, 1));
    g.setIndex(idx);
    return g;
  }

  /* ---------- Shader ---------- */
  // Làn "nhớ lại" lan từ một điểm: 1 là cũ, 0 là mới. band là vệt sáng ở mép làn.
  const WAVE = `
    vec2 paperUv(vec2 p, float k) {
      vec2 f = vec2(mod(k, 2.), mod(floor(k * .5), 2.)) * 2. - 1.;
      return p * f * vec2(.52, .8) + .5 + vec2(.07, .08) * sin(vec2(k * 2.4 + 1., k * 1.7));
    }
    float reach(float old) { return (1. - old) * 2.3 - .15; }
    float wave(float dist, float old, float noise, out float band) {
      band = 0.;
      if (old >= 1.) return 1.;
      if (old <= 0.) return 0.;
      float r = reach(old), d = dist + (noise - .5) * .26, k = (d - r) / .07;
      band = exp(-k * k * (k > 0. ? 6. : 1.1)) * smoothstep(0., .08, old);
      return smoothstep(r - .035, r + .012, d);
    }
    vec3 faded(vec3 c, float k) {
      float l = dot(c, vec3(.3, .59, .11));
      return mix(c, mix(c, mix(vec3(.27, .20, .14), vec3(.90, .81, .63), smoothstep(0., 1., l)), .72), k);
    }`;
  const COVER_VERT = `
    attribute float aFace; uniform float uPhi, uBend, uHinge, uW;
    varying vec3 vP, vN, vT, vL; varying float vFace;
    void main() {
      float t = position.x / uW, a = uPhi + uBend * t; vec2 c;
      if (abs(uBend) < .002) c = position.x * vec2(cos(uPhi), sin(uPhi));
      else c = uW / uBend * vec2(sin(a) - sin(uPhi), cos(uPhi) - cos(a));
      vec3 n = vec3(-sin(a), 0., cos(a)), tx = vec3(cos(a), 0., sin(a));
      vec4 w = modelMatrix * vec4(vec3(c.x, position.y, c.y + uHinge) + n * position.z, 1.);
      vP = w.xyz; vL = position; vFace = aFace;
      vT = normalize(mat3(modelMatrix) * tx);
      vN = normalize(mat3(modelMatrix) * (tx * normal.x + vec3(0., normal.y, 0.) + n * normal.z));
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const COVER_FRAG = `
    uniform sampler2D uOldT, uNewT, uStampT, uWearT, uDustT;
    uniform float uStamp, uOldness, uGold, uDust, uGloss; uniform vec2 uSize;
    varying vec3 vP, vN, vT, vL; varying float vFace;
    ${K.NOISE} ${K.LIGHT} ${WAVE}
    // Một hàng mũi chỉ dọc gáy: x là độ phủ, yz là hướng nghiêng của sợi.
    vec3 stitch(vec2 p, float x, float old) {
      float k = p.y / .0365, id = floor(k), f = fract(k) - .5, miss = step(h21(vec2(id, 4.)), .42) * old;
      vec2 q = vec2((p.x - x + f * .0035 + (h21(vec2(id, 9.)) - .5) * .004 * old) / .0036, max(abs(f) - .24, 0.) * .0365 / .0036);
      float d = length(q);
      return vec3((1. - smoothstep(.82, 1., d)) * (1. - miss), q * .9);
    }
    // Vàng lá không có màu riêng, nó chỉ phản chiếu: đèn nhoè theo hai cỡ, căn phòng tối và phần sáng phía trên.
    vec3 foil(vec3 P, vec3 N, vec3 V, float old) {
      vec3 R = reflect(-V, N), L = normalize(uTorch - P), K = normalize(uKeyDir); float t = max(dot(R, L), 0.), a = torchAt(P);
      vec3 room = uTorchC.rgb * a * (.10 + .55 * pow(t, 5.) + 1.7 * pow(t, 34.)) + uKeyC * (.10 + .35 * pow(max(dot(R, K), 0.), 5.) + 1.1 * pow(max(dot(R, K), 0.), 26.)) + uAmbient * (.55 + .45 * dot(R, uUp));
      float sheen = pow(clamp(R.z * .5 + .5 + R.y * .25, 0., 1.), 3.);
      return mix(vec3(1., .70, .27), vec3(.80, .52, .19), old) * (room + uGloss * (.03 + .42 * sheen * sheen));
    }
    void main() {
      vec2 p = vL.xy + vec2(0., uSize.y * .5) + vL.z * vec2(.7, 1.) * step(abs(vFace), .5), uv = clamp(p / uSize, .001, .999); // da quấn qua cạnh bìa
      vec3 V = normalize(cameraPosition - vP), N0 = normalize(vN), Tx = normalize(vT), Ty = normalize(cross(N0, Tx));
      vec4 o = texture2D(uOldT, uv), w = texture2D(uNewT, uv), k = texture2D(uWearT, uv);
      float band, old = wave(uv.x * .95 + abs(uv.y - .5) * .5, uOldness, w.a * .8 + w.b * .2, band);
      // Góc bìa cũ sờn hết da, lộ lớp bìa cứng bên trong.
      float corner = (uSize.x - vL.x) + (uSize.y * .5 - abs(vL.y)), worn = old * (1. - smoothstep(-.0025, .0025, corner - .026 - .085 * (w.a - .25)));

      float outside = step(.5, vFace) * uStamp, flat_ = step(.5, abs(vFace));
      vec4 st = texture2D(uStampT, uv); float dip = st.z * outside, cut = smoothstep(.35, .65, st.w) * outside, wall = dip * (1. - dip) * 4.;
      float groove = smoothstep(.018, .0, abs(p.x - .036)) * flat_;
      vec3 th = stitch(p, .066, old); th.x *= outside;

      // Vàng lá mòn theo thớ da: bong ở vết nứt và chỗ hay cọ, bám lâu nhất ở sườn nét chữ. Khi lành thì chảy về đúng nét.
      float keep = k.r + .20 * wall - (1. - o.b) * .42 - o.a * .16 - (1. - w.a) * .06, g0 = smoothstep(.415, .455, keep) * step(uGold, .999);
      float flow = (k.r * .5 + w.a * .5) * .7 + .3 * (1. - uv.y), lim = mix(1.05, -.05, uGold);
      float g1 = smoothstep(lim, lim + .05, flow), wet = smoothstep(lim - .02, lim + .03, flow) * (1. - smoothstep(lim + .03, lim + .16, flow)) * step(.001, uGold) * step(uGold, .999);
      float gold = cut * max(g0, g1), trace = cut * (1. - gold) * smoothstep(.28, .43, keep) * .45;

      // Chỗ bị ép thì thớ da bẹt xuống.
      vec2 skin = mix((w.xy - .5) * .85, (o.xy - .5) * 2.6, old) * mix(.35, 1., flat_) * (1. - .55 * dip) * (1. - worn * .75);
      vec2 press = (st.xy - .5) * 2. * outside * mix(1.05, .95, old), bump = skin * (1. - gold * .45) + press;
      bump.x += groove * sign(p.x - .036) * smoothstep(0., .012, abs(p.x - .036)) * -.8;
      bump = mix(bump, vec2(th.y, th.z), th.x);
      vec3 N = normalize(N0 + Tx * bump.x + Ty * bump.y);

      // Da gấp vào mặt trong thì không bị cọ mòn, cạnh bìa chỉ mòn nhẹ.
      float tucked = 1. - outside, tone = w.b * .7 + w.a * .3, rub = mix(o.a * .35 + .10, o.a * mix(1., .10, tucked), flat_);
      vec3 cOld = mix(vec3(.128, .076, .050), vec3(.300, .186, .116), smoothstep(.34, .66, tone));
      cOld = mix(cOld, vec3(.52, .365, .235), clamp(rub, 0., 1.) * .66);
      cOld = mix(cOld, vec3(.42, .29, .19), k.b * .35 * outside);
      cOld *= mix(mix(.72, .30, flat_ * (1. - tucked)), 1., o.b) * (1. - .28 * tucked) * (1. - .30 * dip);
      cOld = mix(cOld, vec3(.56, .46, .34) * (.72 + .5 * w.a), worn);
      vec3 cNew = mix(vec3(.40, .035, .035), vec3(.57, .062, .048), smoothstep(.3, .7, tone)) * (1. - .22 * dip);
      vec3 base = lin(mix(cNew, cOld, old)) * (1. - .45 * groove) * (1. - .38 * wall * (1. - gold));
      base = mix(base, lin(mix(vec3(.93, .74, .38), vec3(.55, .43, .29), old)), th.x);
      float rough = mix(mix(.50, mix(.58, .44, dip), old), .62, th.x), f0 = mix(.026, .040, old);

      gVis.xy = uShare;
      vec3 spec, dif = lit(vP, N, V, rough, f0, 1., 1., spec);
      vec3 R = reflect(-V, N);
      float sheen = pow(clamp(R.z * .5 + .5 + R.y * .25, 0., 1.), 3.);
      vec3 c = base * dif + spec * mix(1., .8, old) * mix(.25, 1. - .75 * tucked, flat_) + uGloss * (1. - old) * sheen * vec3(.022, .012, .010);

      if (gold + trace > .001) {
        // Lá vàng nhăn theo mặt da nên mỗi mẩu bắt sáng một kiểu.
        vec2 crease = (vec2(vn(p * 420.), vn(p * 420. + 31.)) - .5) * mix(.22, .42, old);
        vec3 m = foil(vP, normalize(N + Tx * crease.x + Ty * crease.y), V, old) * (1. - .35 * wall * old);
        c = mix(c, m, gold);
        c = mix(c, m * .55 + base * dif * .4, trace);
      }
      c += vec3(1., .62, .22) * wet * cut * 1.6;

      // Bụi là lớp phấn mỏng nhìn xuyên được: dày ở khe rãnh, thưa dần thành từng hạt ở vệt tay quét.
      float up = smoothstep(.2, .9, N0.z) * outside * old * uDust;
      if (up > .001) {
        vec4 d = texture2D(uDustT, uv); vec2 e = vec2(1.5 / 900.) / uSize;
        vec3 dx = texture2D(uDustT, uv + vec2(e.x, 0.)).rgb - texture2D(uDustT, uv - vec2(e.x, 0.)).rgb, dy = texture2D(uDustT, uv + vec2(0., e.y)).rgb - texture2D(uDustT, uv - vec2(0., e.y)).rgb;
        float hollow = clamp((1. - o.b) * .8 + wall * .55 + dip * .22 + groove * .6, 0., 1.);
        float thick = up * (k.g * (.80 + .75 * hollow) * (1. - o.a * .45) * d.r + hollow * .26 * (1. - d.r)) * (1. - th.x * .3);
        float cover = max(smoothstep(.70 - thick, 1.02 - thick * .45, k.a) * mix(.55, .96, thick), d.b * up * .75);
        vec3 Nd = normalize(N0 + Tx * bump.x * .6 + Ty * bump.y * .6 - (Tx * dot(dx, vec3(.30, .34, .4)) + Ty * dot(dy, vec3(.30, .34, .4))) * up), none, dd = lit(vP, Nd, V, .9, .02, 1., 1., none);
        vec3 powder = mix(mix(vec3(.40, .385, .37), vec3(.60, .58, .555), k.a) * (.86 + .30 * w.b), vec3(.76, .75, .73), d.b * .8);
        c = mix(c * (1. - .25 * smoothstep(0., .5, thick)), lin(powder) * dd * (1. + .5 * pow(1. - max(dot(N0, V), 0.), 2.)), cover);
      }
      c += vec3(1., .50, .16) * band * (.7 + 1.1 * step(.80, vn(p * 210.)) * vn(p * 640.));
      if (!gl_FrontFacing) c *= .1;
      gl_FragColor = show(c, 1.);
    }`;

  // Một nét tay quét bụi từ A tới B, vệt để lại sọc mờ theo đường đi. Chỉ bớt bụi, không bao giờ thêm.
  const SWIPE = `
    uniform vec2 uA, uB, uSize; uniform vec4 uRun; varying vec2 vUv; ${K.NOISE} // uRun: quãng đã đi, mã nét, lực tay, nửa bề rộng vệt
    void main() {
      float R = uRun.w; vec2 p = vUv * uSize, e = uB - uA; float l = max(length(e), 1e-4); vec2 d = e / l, n = vec2(-d.y, d.x), q = p - uA;
      float t = clamp(dot(q, d), 0., l), side = dot(q, n), far = length(q - d * t);
      if (far > R * 1.4) discard;
      float along = uRun.x + dot(q, d), ridge = vn(vec2(side * 300. + uRun.y, along * 7.)) * .55 + vn(vec2(side * 820. + uRun.y, along * 16.)) * .45;
      float edge = far / R + (vn(vec2(side * 60. + uRun.y, along * 26.)) - .5) * .30 + (h21(floor(p * 700.)) - .5) * .22;
      // Tay đi càng xa càng sạch, nên tính theo quãng đường chứ không theo số lần vẽ.
      float take = smoothstep(1.02, .40, edge) * mix(.42, .99, smoothstep(.16, .60, ridge)) * uRun.z, clean = 1. - pow(1. - take, l / R * 1.5);
      gl_FragColor = vec4(0., 0., 0., clean);
    }`;

  const SHEET_VERT = `
    varying vec2 vPage; varying vec3 vP, vN;
    void main() { vPage = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SHEET_FRAG = `
    uniform sampler2D uPaper, uFront, uBack;
    uniform vec4 uWaveF, uWaveB, uShade, uSeam; uniform vec2 uPrint; uniform float uW; // uPrint: mặt trước, mặt sau là hình in sẵn chứ không phải mực
    varying vec2 vPage; varying vec3 vP, vN;
    ${K.NOISE} ${K.LIGHT} ${WAVE}
    // Vết nước cũ ở góc trang: trong nhạt, rìa ngoài đọng thành viền.
    float tide(vec2 sp, float id, vec2 n) {
      vec2 c = vec2(mix(.10, 1., h21(vec2(id, 3.))) * uW * sign(sp.x), (step(.5, h21(vec2(id, 7.))) * 2. - 1.) * mix(.36, .56, h21(vec2(id, 11.))));
      float d = length((sp - c) * vec2(1., .85)) / mix(.15, .27, h21(vec2(id, 5.))) + (n.x - .5) * 1.1 + (n.y - .5) * .5;
      return smoothstep(1.03, .55, d) * .26 + smoothstep(1.035, 1.0, d) * smoothstep(.86, 1.01, d) * .6;
    }
    void main() {
      bool front = gl_FrontFacing;
      float side = front ? 1. : -1., u = vPage.x;
      vec2 uv = vec2(front ? u : 1. - u, vPage.y), sp = vec2(u * uW * side, vPage.y - .5);
      vec4 wv = front ? uWaveF : uWaveB, t = texture2D(uPaper, paperUv(sp, wv.w));
      float band, old = wave(distance(sp, wv.xy), wv.z, t.a, band);
      // Mực thấm theo sợi giấy: mép chữ xơ nhẹ, chỗ đậm chỗ nhạt, rìa nét đọng mực sẫm hơn.
      vec4 f = texture2D(uPaper, paperUv(sp, wv.w) * 4.7); vec2 uvI = uv + (vec2(f.b, f.a) - .5) * vec2(1. / uW, 1.) * mix(.0010, .0030, old);
      vec4 ink = front ? texture2D(uFront, uvI) : texture2D(uBack, uvI); float round_ = front ? texture2D(uFront, uvI, 2.6).a : texture2D(uBack, uvI, 2.6).a;

      // Giấy cũ: ố, đốm, mép ngả nâu. Giấy mới: kem sáng.
      float rim = min(min(vPage.y, 1. - vPage.y), (1. - u) * uW);
      float burn = smoothstep(.15, .0, rim + (t.a - .5) * .15 + (f.a - .5) * .03);
      vec3 a = mix(vec3(.850, .782, .650), vec3(.752, .660, .512), smoothstep(.25, .80, t.r));
      a *= mix(vec3(1.), vec3(.80, .67, .48), tide(sp, wv.w * 2. + side, vec2(t.a, f.r)));
      a = mix(a, vec3(.50, .335, .19), t.g * .50);
      a = mix(a, vec3(.52, .395, .26), burn * (.35 + .4 * burn));
      vec3 b = vec3(.985, .955, .885) - .02 * t.r;
      vec3 paper = mix(b, a, old) + (t.b - .5) * mix(.018, .055, old) + (f.b - .5) * mix(.010, .035, old);
      vec3 tint = faded(ink.rgb, old * .55); float dark = 1. - smoothstep(.22, .55, dot(ink.rgb, vec3(.3, .59, .11)));
      float soak = ink.a * mix(1., clamp(.58 + .60 * f.r + (f.b - .5) * .9 + (ink.a - round_) * .55, 0., 1.), old * dark) * mix(1., mix(.86, .97, dark), old);
      soak *= mix(1. - smoothstep(.21, .30, dot(ink.rgb, vec3(.3, .59, .11))), 1., old); // trang lành thì vết ố của chỗ dán cũ cũng mất, chỉ còn mực
      vec3 c = mix(mix(paper, mix(tint, paper * (tint * 1.05 + .015), dark), soak), mix(paper, ink.rgb, ink.a), front ? uPrint.x : uPrint.y);

      vec3 N = normalize(vN) * side, V = normalize(cameraPosition - vP);
      N = normalize(N + vec3((t.b - .5) * .10, (t.a - .5) * .12, 0.) * old);
      gVis.xy = uShare;
      vec3 spec, dif = lit(vP, N, V, .8, .03, 1., 1., spec);
      dif += (uTorchC.rgb * torchAt(vP) + uKeyC * .5) * max(dot(-N, normalize(uTorch - vP)), 0.) * vec3(.30, .20, .10); // ánh sáng xuyên qua giấy
      float ao = mix(.34, 1., smoothstep(-.01, .085, u * uW)) * mix(.93, 1., smoothstep(0., .03, rim));
      float sx = vP.x * side;
      ao *= 1. - uShade.z * (1. - smoothstep(uShade.x - uShade.y, uShade.x + uShade.y, sx)) * step(.5, front ? uShade.w : 1. - uShade.w);
      vec3 o = lin(c) * dif * ao + spec * .5 * ao;

      // Mũi chỉ khâu lộ ở khe giữa, và ánh sáng chạy dọc theo nó.
      float k = vPage.y * 13., knot = (1. - smoothstep(.0035, .0055, u * uW)) * (1. - smoothstep(.26, .30, abs(fract(k) - .5)));
      o = mix(o, lin(mix(vec3(.93, .87, .74), vec3(.62, .50, .34), old)) * dif * mix(.44, .8, old), knot);
      float run = exp(-abs(abs(vPage.y - uSeam.y) - uSeam.x * .9) * 16.) + .5 * smoothstep(uSeam.x * .9, uSeam.x * .9 - .25, abs(vPage.y - uSeam.y));
      o += mix(vec3(1., .66, .28), vec3(1., .86, .64), uSeam.w) * uSeam.z * run * (exp(-u * uW * mix(26., 5., uSeam.w)) * 1.6 + knot * 4.); // w: sáng loang rộng ra trang
      o = mix(o, vec3(1.25, .74, .24), band * .62) + vec3(1., .55, .16) * band * (.22 + .5 * ink.a);
      gl_FragColor = show(o, 1.);
    }`;

  const EDGE_FRAG = `
    uniform float uOldness; varying vec2 vPage; varying vec3 vP, vN;
    ${K.NOISE} ${K.LIGHT}
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float line = vn(vec2(vPage.y * 150., vPage.x * 5.)) * .6 + vn(vec2(vPage.y * 420., vPage.x * 13.)) * .4, blot = fbm(vec2(vPage.x * 6., vPage.y * 2.));
      vec3 a = mix(vec3(.36, .25, .15), vec3(.70, .56, .37), line) * mix(.65, 1.05, blot), b = mix(vec3(.66, .43, .15), vec3(.98, .76, .38), line);
      gVis.xy = uShare;
      vec3 spec, dif = lit(vP, N, V, mix(.32, .85, uOldness), mix(.55, .03, uOldness), 1., 1., spec);
      dif += uTorchC.rgb * torchAt(vP) * .16 + uKeyC * .2;
      gl_FragColor = show(lin(mix(b, a, uOldness)) * dif * mix(.55, 1., smoothstep(0., .35, vPage.y)) + spec * .5, 1.);
    }`;

  const TABLE_FRAG = `
    uniform sampler2D uWood, uNoise, uLeather; uniform vec4 uBoxA, uBoxB, uPool; uniform vec2 uTall, uSkin; uniform float uWarm, uNear; // uNear: 1 là sách đang nằm trên bàn, 0 là còn lơ lửng, chưa in bóng
    varying vec3 vP;
    ${K.NOISE} ${K.LIGHT} ${Shade.READ}
    float box(vec2 p, vec4 b, float s) { vec2 a = smoothstep(-s, s, p - b.xy) * smoothstep(-s, s, b.zw - p); return a.x * a.y; }
    float shade(vec2 p, vec2 slope, float s) {
      return max(max(box(p + slope * uTall.x * .5, uBoxA, s * .6), box(p + slope * uTall.x, uBoxA, s)), max(box(p + slope * uTall.y * .5, uBoxB, s * .8), box(p + slope * uTall.y, uBoxB, s * 1.4)) * step(.001, uTall.y));
    }
    // Tấm lót da: x là khoảng cách tới mép (âm là bên trong), yz là hướng ra ngoài.
    const vec2 PC = vec2(${PAD.x.toFixed(2)}, ${PAD.y.toFixed(2)}), PH = vec2(${PAD.w.toFixed(2)}, ${PAD.h.toFixed(2)});
    vec3 pad(vec2 p) {
      vec2 e = p - PC, d = abs(e) - PH + .06, o = max(d, 0.); float l = length(o);
      return vec3(l + min(max(d.x, d.y), 0.) - .06, (l > 1e-4 ? o / l : (d.x > d.y ? vec2(1., 0.) : vec2(0., 1.))) * sign(e));
    }
    void main() {
      vec2 p = vP.xy; vec3 V = normalize(cameraPosition - vP), N, c, e = pad(p); float rough, f0 = .045, ao = 1., gloss = 1.;
      vec2 L = (uTorch.xy - p) / max(uTorch.z, .05), D = uKeyDir.xy / max(uKeyDir.z, .05);
      if (e.x > 0.) {
        vec4 w = texture2D(uWood, (p - vec2(${DESK.x.toFixed(1)}, ${DESK.front.toFixed(1)})) / vec2(${DESK.w.toFixed(1)}, ${DESK.d.toFixed(1)}));
        // Tôm gỗ: những sợi ngắn li ti chạy dọc thớ, nhìn gần mới thấy.
        float pore = smoothstep(.56, .84, texture2D(uNoise, p * vec2(.42, 4.6)).b) * (.55 + .45 * w.b), silk = texture2D(uNoise, p * vec2(.13, 3.1)).a;
        c = mix(vec3(.150, .088, .058), vec3(.395, .250, .160), w.r) * (.93 + .14 * silk);
        c = mix(c, vec3(.075, .043, .029), clamp(pore * .55 + w.b * .22, 0., 1.)) * mix(.30, 1., w.g);
        N = normalize(vec3((w.a - .5) * .05, (w.r - .5) * .07 + (silk - .5) * .05 + (w.g - 1.) * .3, 1.));
        rough = .34 + .16 * w.a + .20 * pore;
        // Bóng của tấm lót: sát mép thì tối, bên khuất nắng thì đổ dài hơn một chút.
        ao = mix(.40, 1., smoothstep(-.002, .030, e.x)); gVis = visAt(p);
        gVis.x *= smoothstep(-.004, .008, pad(p + uSunD.xy / uSunD.z * .016).x);
      } else {
        vec4 l = texture2D(uLeather, p * .60 / uSkin); vec2 q = p - PC; float worn = texture2D(uNoise, p * .31).r;
        c = mix(vec3(.086, .104, .138), vec3(.140, .164, .206), clamp(l.b * .7 + worn * .5 - .1, 0., 1.));
        float rim = smoothstep(-.016, 0., e.x), s = e.x + .036; bool upright = PH.x - abs(q.x) < PH.y - abs(q.y);
        // Đường chỉ may chạy quanh, mỗi mũi hơi xéo và nằm lõm xuống da.
        float k = (upright ? q.y : q.x) / .0315, f = fract(k) - .5, y = (s + f * .0045) / .0050, x = max(abs(f) - .30, 0.) * .0315 / .0050, r = length(vec2(x, y)), th = 1. - smoothstep(.80, 1., r);
        float dent = smoothstep(.014, .003, abs(s)) * .8;
        c = mix(c * (1. - .42 * dent) * (1. + .35 * smoothstep(-.024, -.012, e.x) * (1. - rim)), vec3(.62, .54, .43) * (.80 + .25 * vn(p * 900.)), th);
        N = normalize(vec3((l.xy - .5) * mix(1.5, .5, dent) * (1. - th) + e.yz * (rim * .9 + th * y * .75 - dent * sign(s) * .25 * (1. - th)), 1.));
        rough = mix(.50 + .12 * worn, .8, th); gloss = mix(.9, .3, th);
        gVis = visAt(p) * vec3(1., 1., mix(.8, 1., smoothstep(0., .02, -e.x)));
        // Lớp bụi mỏng, chừa lại đúng một ô sạch bằng cuốn sách.
        float clean = box(p, vec4(.0, -.52, .82, .52), .010), dust = (.35 + .65 * smoothstep(.30, .72, texture2D(uNoise, p * .9 + .4).g)) * (.75 + .5 * h21(floor(p * 620.))) * (1. - clean) * (1. - th);
        c = mix(c, vec3(.50, .485, .46), .13 * dust); rough += .2 * dust;
      }
      float st = 1. - .96 * uNear * shade(p, L, .03 + .055 * length(L)), sk = (1. - .88 * uNear * shade(p, D, .05)) * uDim;
      gVis.z *= uDim;
      ao *= 1. - .62 * uNear * box(p, uBoxA, .10);
      sk *= mix(.03, 1., 1. - smoothstep(uPool.z * .45, uPool.z, length((p - uPool.xy) * vec2(.82, 1.) / uPool.w)));
      vec3 spec, dif = lit(vP, N, V, rough, f0, st, sk, spec);
      spec += roomEnv(vP, reflect(-V, N), rough) * (f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.)) * gVis.z;
      gl_FragColor = show((lin(c) * dif + spec * gloss * .62 * mix(vec3(1.), vec3(1., .8, .6), uWarm)) * ao, 1.);
    }`;

  /* ---------- Dựng ---------- */
  function create(renderer, words, portrait) {
    const W = portrait ? 0.6 : 0.8, bw = W + OVER, bh = 1 + 2 * OVER;
    const group = new T.Group(), table = new T.Group();
    const light = {
      uTorch: { value: new T.Vector3(0, 0, 0.5) },
      uTorchC: { value: new T.Vector4(1, 1, 1, 1) },
      uAmbient: { value: new T.Color(0, 0, 0) },
      uKeyDir: { value: new T.Vector3(-0.25, 0.45, 1).normalize() },
      uKeyC: { value: new T.Color(0, 0, 0) },
      uUp: { value: new T.Vector3(0, 0, 1) }, uShare: { value: new T.Vector2(1, 1) }, uDim: { value: 1 },
      // Cửa sổ và đèn bàn của căn phòng, room.js chỉnh theo giờ. Để tối sẵn: ra ngoài đồng cỏ thì không có hai thứ này.
      uSunC: { value: new T.Color(0, 0, 0) }, uSunD: { value: new T.Vector3(0, 0, 1) }, uSunX: { value: new T.Vector3(1, 0, 0) }, uSunY: { value: new T.Vector3(0, 1, 0) }, uSlat: { value: new T.Vector4(0.14, 0.5, 0.16, 0) }, uPane: { value: new T.Vector4(-3, -2, 3, 2) },
      uLampC: { value: new T.Color(0, 0, 0) }, uLampP: { value: new T.Vector3(-0.8, 1, 0.6) }, uLampA: { value: new T.Vector3(0, 0, -1) }, uLampK: { value: new T.Vector4(0.46, 0.32, 0.08, 0) },
    };
    const big = Math.min(2048, Math.max(1024, Math.round((innerHeight * Math.min(devicePixelRatio, 2) * 1.15) / 256) * 256));
    const noiseT = K.bake(renderer, 1024, 1024, K.GRAIN, { repeat: true }), cellsT = K.bake(renderer, 1024, 1024, BASE_CELLS, { repeat: true });
    const from = { uNoise: { value: noiseT }, uCells: { value: cellsT } };
    const leather = (body, strength, repeat) => {
      const w = Math.round(big * bw), h = Math.round(big * bh);
      const height = K.bake(renderer, w, h, body, { uniforms: from, raw: true });
      const out = K.bake(renderer, w, h, NORMAL(strength), { repeat, uniforms: { uHeight: { value: height }, uTexel: { value: new T.Vector2(1 / w, 1 / h) } } });
      height.dispose();
      return out;
    };
    const oldT = leather(leatherOld(bw, bh), 0.0036), newT = leather(leatherNew(bw, bh), 0.0011, "mirror"); // da mới còn dùng cho tấm lót bàn nên phải lát được
    const paperT = K.bake(renderer, 1024, 1024, PAPER, { uniforms: from, repeat: true }), woodT = K.bake(renderer, portrait ? 2048 : 2816, portrait ? 1117 : 1536, WOOD, { uniforms: from, repeat: "mirror" });
    const cw = Math.round(big * bw), ch = Math.round(big * bh), wearT = K.bake(renderer, cw, ch, WEAR(bw, bh), { uniforms: from });
    // Hình dập trên bìa: nhoè ngang, nhoè dọc, rồi lấy độ nghiêng. Bước nhoè tính theo cỡ sách nên màn nét hay không đều sâu như nhau.
    const shapeT = K.texture(stampCanvas(bw, bh, words)), step = 1 / 1024;
    const press = (body, map, x, y) => K.bake(renderer, cw, ch, body, { uniforms: { uMap: { value: map }, uShape: { value: shapeT }, uStep: { value: new T.Vector2(x / bw, y / bh) } } });
    const across = press(PRESS(true), shapeT, step, 0), both = press(PRESS(false), across, 0, step), stampT = press(PRESSED, both, step, step);
    for (const t of [shapeT, across, both]) t.dispose();

    /* ----- Lớp bụi: một tấm vẽ được, tay quét tới đâu bớt bụi tới đó -----
       R bụi còn lại, B xơ vải và sợi tóc nằm lẫn trong bụi. */
    const dustW = Math.round(900 * bw), dustH = Math.round(900 * bh);
    const dustRT = new T.WebGLRenderTarget(dustW, dustH, { depthBuffer: false, minFilter: T.LinearFilter });
    const lintT = K.texture(lintCanvas(bw, bh), { minFilter: T.LinearFilter, generateMipmaps: false });
    const fill = new T.Mesh(K.FULL, new T.ShaderMaterial({
      vertexShader: FLAT_VERT, fragmentShader: "uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = vec4(1., 0., texture2D(uMap, vUv).r, 1.); }",
      uniforms: { uMap: { value: lintT } }, depthTest: false,
    }));
    const swipe = new T.Mesh(K.FULL, new T.ShaderMaterial({
      vertexShader: FLAT_VERT, fragmentShader: SWIPE, depthTest: false, transparent: true,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      uniforms: { uA: { value: new T.Vector2() }, uB: { value: new T.Vector2() }, uSize: { value: new T.Vector2(bw, bh) }, uRun: { value: new T.Vector4() } },
    }));
    function paintDust(mesh) {
      const before = renderer.getRenderTarget(), clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(dustRT);
      renderer.render(mesh, K.flatCamera);
      renderer.setRenderTarget(before);
      renderer.autoClear = clear;
    }
    // Quét một đoạn trên bìa, toạ độ tính từ gáy và mép dưới. run: tay đã đi bao xa trong nét này.
    function wipe(ax, ay, bx, by, run, seed, force = 1, wide = 0.034) {
      const u = swipe.material.uniforms;
      u.uA.value.set(ax, ay);
      u.uB.value.set(bx, by);
      u.uRun.value.set(run, seed, force, wide);
      paintDust(swipe);
    }
    paintDust(fill);
    // Vài vệt tay cũ quanh tên sách, nhờ vậy vàng đã lấp ló sẵn.
    for (const [k, points] of [[0.34, [[0.24, 0.72], [0.38, 0.755], [0.56, 0.74], [0.70, 0.76]]], [0.26, [[0.62, 0.30], [0.50, 0.275], [0.34, 0.29]]]])
      for (let i = 1, run = 0; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]].map(([x, y]) => [x * bw / 0.82, y * bh]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.02);
        for (let j = 0; j < n; j++, run += l / n) wipe(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n), lerp(a[0], b[0], (j + 1) / n), lerp(a[1], b[1], (j + 1) / n), run, k * 90, k * 0.45);
      }

    const state = { oldness: { value: 1 }, gold: { value: 0 }, dust: { value: 1 }, gloss: { value: 0 } };
    const coverMaterial = (stamp) =>
      new T.ShaderMaterial({
        vertexShader: COVER_VERT,
        fragmentShader: COVER_FRAG,
        uniforms: {
          ...light, uOldT: { value: oldT }, uNewT: { value: newT }, uStampT: { value: stampT }, uWearT: { value: wearT }, uDustT: { value: dustRT.texture },
          uStamp: { value: stamp }, uOldness: state.oldness, uGold: state.gold, uDust: state.dust, uGloss: state.gloss,
          uSize: { value: new T.Vector2(bw, bh) }, uW: { value: bw }, uPhi: { value: 0 }, uBend: { value: 0 }, uHinge: { value: 0 },
        },
      });
    const boardG = boardGeometry(bw, bh, BOARD, 0.022, 0.006);
    const front = new T.Mesh(boardG, coverMaterial(1)), rear = new T.Mesh(boardG, coverMaterial(0));
    front.frustumCulled = rear.frustumCulled = false;
    group.add(rear, front);

    // Gáy sách: dải da nối hai bìa.
    const spineG = new T.PlaneGeometry(1, bh, 14, 1);
    spineG.setAttribute("aFace", new T.Float32BufferAttribute(new Float32Array(30).fill(-1), 1));
    const spineLocal = spineG.attributes.position.array.slice();
    const spine = new T.Mesh(spineG, coverMaterial(0));
    spine.material.vertexShader = `
      attribute float aFace; varying vec3 vP, vN, vT, vL; varying float vFace;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vP = w.xyz; vL = vec3(uv.x * .12 + .1, position.y, 0.); vFace = aFace;
        vT = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    spine.material.side = T.DoubleSide;
    spine.frustumCulled = false;
    group.add(spine);

    /* ----- Mặt giấy ----- */
    const book = { group, table, light, state, W, bw, bh, portrait, BOARD, THICK, phi: 0, bend: 0, split: 0, spread: 0, turn: null };
    const du = 1 / NU, zR = new Float32Array(NU + 1), zL = new Float32Array(NU + 1);
    let gutter = 0, open = 0;
    const hump = (u, thick) => {
      const x = u * W;
      return gutter + (thick - gutter) * (1 - Math.exp(-x / 0.042)) + 0.014 * open * Math.sin(Math.PI * Math.min(1, u * 1.08)) * Math.min(1, thick / 0.035);
    };
    function measureStacks() {
      const right = THICK * (1 - book.split), left = Math.max(0.0015, THICK * book.split);
      gutter = lerp(right, 0.55 * Math.min(left, right), open);
      for (let i = 0; i <= NU; i++) {
        zR[i] = hump(i * du, right);
        zL[i] = book.leftOnCover ? 0 : hump(i * du, left);
      }
    }
    const blank = new T.DataTexture(new Uint8Array(4), 1, 1);
    blank.needsUpdate = true;
    const sheetIndex = [];
    for (let j = 0; j < NV; j++)
      for (let i = 0; i < NU; i++) {
        const a = j * (NU + 1) + i;
        sheetIndex.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1);
      }
    const sheetUv = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) sheetUv.push(i / NU, j / NV);

    function sheet() {
      const g = new T.BufferGeometry();
      const P = new Float32Array((NU + 1) * (NV + 1) * 3), N = new Float32Array(P.length);
      g.setAttribute("position", new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute("normal", new T.BufferAttribute(N, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute("uv", new T.Float32BufferAttribute(sheetUv, 2));
      g.setIndex(sheetIndex);
      const m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          vertexShader: SHEET_VERT,
          fragmentShader: SHEET_FRAG,
          side: T.DoubleSide,
          uniforms: {
            ...light, uPaper: { value: paperT }, uW: { value: W }, uFront: { value: blank }, uBack: { value: blank },
            uWaveF: { value: new T.Vector4(0, 0, 1, 0) }, uWaveB: { value: new T.Vector4(0, 0, 1, 0) }, uShade: book.shade, uSeam: book.seam, uPrint: { value: new T.Vector2() },
          },
        })
      );
      m.frustumCulled = false;
      m.userData = { P, N };
      group.add(m);
      return m;
    }
    book.shade = { value: new T.Vector4(0, 0.1, 0, 1) };
    book.seam = { value: new T.Vector4(0, 0.5, 0, 0) };

    // Độ lật của từng điểm trên tờ giấy. lead: mép ngoài đi trước (dương) hay theo sau (âm); peel: góc dưới vểnh lên.
    const part = (t, u, v, lead, skew, peel) => {
      const bump = 4 * t * (1 - t), corner = clamp((u + (0.5 - v) * 0.8 - 1.02) / 0.38);
      const x = clamp(t + bump * (lead * (u - 0.5) + skew * (0.5 - v) * u) + peel * corner * (2 - corner));
      return x * x * (3 - 2 * x);
    };
    // Đi dọc tờ giấy từ gáy ra mép ở hàng v, trả về [x, z] từng nút.
    const line = new Float32Array((NU + 1) * 3);
    function walk(t, v, lead, skew, peel) {
      let x = 0, z = BOARD + gutter;
      const dx = W * du;
      line[0] = 0;
      line[1] = z;
      for (let i = 0; i < NU; i++) {
        const s = part(t, (i + 0.5) * du, v, lead, skew, peel), r = zR[i + 1] - zR[i], l = zL[i + 1] - zL[i];
        const a0 = Math.atan2(r, dx), a1 = Math.PI - Math.atan2(l, dx), a = a0 + (a1 - a0) * s, d = lerp(Math.hypot(dx, r), Math.hypot(dx, l), s);
        x += Math.cos(a) * d;
        z += Math.sin(a) * d;
        line[i * 3 + 2] = a;
        line[i * 3 + 3] = x;
        line[i * 3 + 4] = z;
      }
      line[NU * 3 + 2] = line[NU * 3 - 1];
      return line;
    }
    function shape(mesh, t, lead = 0, skew = 0, peel = 0, lift = 0) {
      const { P, N } = mesh.userData, still = t <= 0 && !peel ? 0 : t >= 1 ? 1 : -1;
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        if (j === 0 || still < 0) walk(t, v, lead, skew, peel);
        for (let i = 0; i <= NU; i++) {
          const k = (j * (NU + 1) + i) * 3, a = i ? (line[i * 3 - 1] + line[i * 3 + 2]) / 2 : line[2], nx = -Math.sin(a), nz = Math.cos(a);
          P[k] = line[i * 3] + nx * lift;
          P[k + 1] = v - 0.5;
          P[k + 2] = line[i * 3 + 1] + nz * lift;
          N[k] = nx;
          N[k + 1] = 0;
          N[k + 2] = nz;
        }
      }
      if (still < 0)
        for (let j = 0; j <= NV; j++)
          for (let i = 1; i <= NU; i++) {
            // Nghiêng pháp tuyến theo chiều dọc khi góc giấy vểnh lệch.
            const k = (j * (NU + 1) + i) * 3, up = (Math.min(j + 1, NV) * (NU + 1) + i) * 3, down = (Math.max(j - 1, 0) * (NU + 1) + i) * 3, dy = P[up + 1] - P[down + 1];
            const slope = ((P[up] - P[down]) * N[k] + (P[up + 2] - P[down + 2]) * N[k + 2]) / dy, l = Math.hypot(1, slope);
            N[k] /= l;
            N[k + 1] = -slope / l;
            N[k + 2] /= l;
          }
      mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.normal.needsUpdate = true;
    }
    // Khi bìa chưa mở hết, mặt trái là tờ lót dán bên trong bìa.
    function shapeOnCover(mesh) {
      const { P, N } = mesh.userData;
      for (let j = 0; j <= NV; j++)
        for (let i = 0; i <= NU; i++) {
          const k = (j * (NU + 1) + i) * 3;
          coverPoint((i / NU) * W, -0.0012, P, k);
          P[k + 1] = j / NV - 0.5;
          const a = book.phi + (book.bend * (i / NU) * W) / bw;
          N[k] = -Math.sin(a);
          N[k + 1] = 0;
          N[k + 2] = Math.cos(a);
        }
      mesh.geometry.attributes.position.needsUpdate = mesh.geometry.attributes.normal.needsUpdate = true;
    }
    const hinge = () => lerp(BOARD + THICK * (1 - book.split) + 0.003, BOARD, ease(0.1, 1, book.phi / Math.PI));
    function coverPoint(x, off, out, at = 0) {
      const f = book.phi, b = book.bend, a = f + (b * x) / bw;
      const cx = Math.abs(b) < 0.002 ? x * Math.cos(f) : (bw / b) * (Math.sin(a) - Math.sin(f)), cz = Math.abs(b) < 0.002 ? x * Math.sin(f) : (bw / b) * (Math.cos(f) - Math.cos(a));
      out[at] = cx - Math.sin(a) * off;
      out[at + 2] = hinge() + cz + Math.cos(a) * off;
      return out;
    }

    const still = { left: sheet(), right: sheet() };
    const pool = Array.from({ length: 12 }, sheet);
    pool.forEach((m) => (m.visible = false));

    /* ----- Cạnh xấp giấy ----- */
    const edgeMaterial = new T.ShaderMaterial({ vertexShader: SHEET_VERT, fragmentShader: EDGE_FRAG, side: T.DoubleSide, uniforms: { ...light, uOldness: state.oldness } });
    const edges = [1, -1].map((side) => {
      const count = (NU + 1) * 4 + 4, P = new Float32Array(count * 3), N = new Float32Array(count * 3), U = new Float32Array(count * 2), idx = [];
      for (let q = 0; q < 2; q++)
        for (let i = 0; i <= NU; i++)
          for (let l = 0; l < 2; l++) {
            const k = q * (NU + 1) * 2 + i * 2 + l;
            P[k * 3 + 1] = q ? 0.499 : -0.499;
            N[k * 3 + 1] = q ? 1 : -1;
            U[k * 2] = i / NU;
            U[k * 2 + 1] = l;
            if (i && l) idx.push(k - 3, k - 1, k - 2, k - 2, k - 1, k);
          }
      const f = (NU + 1) * 4;
      for (let l = 0; l < 4; l++) {
        P[(f + l) * 3 + 1] = l & 1 ? 0.499 : -0.499;
        N[(f + l) * 3] = side;
        U[(f + l) * 2] = l & 1;
        U[(f + l) * 2 + 1] = l >> 1;
      }
      idx.push(f, f + 1, f + 2, f + 2, f + 1, f + 3);
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute("normal", new T.BufferAttribute(N, 3));
      g.setAttribute("uv", new T.BufferAttribute(U, 2));
      g.setIndex(idx);
      const m = new T.Mesh(g, edgeMaterial);
      m.frustumCulled = false;
      group.add(m);
      return { m, side, P, f };
    });
    function shapeEdges() {
      for (const { m, side, P, f } of edges) {
        const z = side > 0 ? zR : zL;
        m.visible = z[NU] > 0.002;
        for (let q = 0; q < 2; q++)
          for (let i = 0; i <= NU; i++)
            for (let l = 0; l < 2; l++) {
              const k = (q * (NU + 1) * 2 + i * 2 + l) * 3;
              P[k] = side * (i / NU) * (W - 0.001);
              P[k + 2] = BOARD + (l ? z[i] - 0.0006 : 0);
            }
        for (let l = 0; l < 4; l++) {
          P[(f + l) * 3] = side * (W - 0.001);
          P[(f + l) * 3 + 2] = BOARD + (l >> 1 ? z[NU] - 0.0006 : 0);
        }
        m.geometry.attributes.position.needsUpdate = true;
      }
    }

    /* ----- Mặt bàn ----- */
    const none = new T.DataTexture(new Uint8Array(4), 1, 1); // chưa có vật nào in bóng lên bàn, room.js sẽ thay bằng tấm bóng thật
    none.needsUpdate = true;
    const unseen = { uVisS: { value: none }, uVisL: { value: none }, uVisA: { value: none }, uVisR: { value: new T.Vector4(0, 0, 1, 1) }, uVisK: { value: new T.Vector2(0, 0) } };
    const tableUniforms = { ...light, ...unseen, uWood: { value: woodT }, uNoise: { value: noiseT }, uLeather: { value: newT }, uSkin: { value: new T.Vector2(bw, bh) }, uNear: { value: 1 }, uBoxA: { value: new T.Vector4() }, uBoxB: { value: new T.Vector4() }, uTall: { value: new T.Vector2() }, uWarm: { value: 0 }, uPool: { value: new T.Vector4(0, 0, 1.2, 1) } };
    const top = new T.Mesh(
      new T.PlaneGeometry(10, DESK.d).translate(0.4, DESK.front + DESK.d / 2, 0),
      new T.ShaderMaterial({ vertexShader: "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: TABLE_FRAG, uniforms: tableUniforms })
    );
    table.add(top);

    /* ----- Trang: chữ in lấy từ paint(spread, side) ----- */
    const inks = new Map(), waves = new Map();
    book.paint = () => null;
    const wave = (k) => {
      if (!waves.has(k)) waves.set(k, new T.Vector4(0, 0, 1, k));
      return waves.get(k);
    };
    const ink = (k, side) => {
      const key = `${k}${side}`;
      if (!inks.has(key)) {
        const c = book.paint(k, side);
        inks.set(key, c ? K.texture(c) : blank);
      }
      return inks.get(key);
    };
    function dress(mesh, frontOf, backOf) {
      const u = mesh.material.uniforms;
      u.uFront.value = frontOf === null ? blank : ink(frontOf, "R");
      u.uBack.value = backOf === null ? blank : ink(backOf, "L");
      if (frontOf !== null) u.uWaveF.value = wave(frontOf);
      if (backOf !== null) u.uWaveB.value = wave(backOf);
    }
    const SPLIT = [0, 0.2, 0.36, 0.52, 0.68, 0.9, 0.5, 0]; // 5 trang kết, 6 và 7 là trang trắng của cuốn sách mới

    Object.assign(book, {
      wave, ink, still, front, rear, NU, NV, SPLIT, coverPoint, hinge, wipe,
      // Vẽ sẵn chữ của các trang sắp tới, bỏ trang đã xa.
      prepare(keep) {
        for (const [key, t] of inks)
          if (!keep.includes(parseInt(key))) {
            t !== blank && t.dispose();
            inks.delete(key);
          }
        for (const k of keep) for (const s of ["L", "R"]) if (ink(k, s) !== blank) renderer.initTexture(ink(k, s));
      },
      refresh(k) {
        for (const s of ["L", "R"]) {
          const key = `${k}${s}`, t = inks.get(key);
          t && t !== blank && t.dispose();
          inks.delete(key);
        }
        book.show(book.spread);
      },
      show(k) {
        book.spread = k;
        book.split = SPLIT[k];
        dress(still.left, null, k);
        dress(still.right, k, null);
        book.update();
      },
      // Lật từ cặp trang a sang b (a < b) bằng n tờ đi so le nhau. q: 0 đang ở a, 1 đã sang b.
      // flash: các mặt giấy có hình để loé qua ở những tờ giữa.
      beginTurn(a, b, n = 3, stagger = 0.16, flash = null) {
        const leaves = pool.slice(0, n);
        leaves.forEach((m, j) => {
          dress(m, j ? null : a, j === n - 1 ? b : null);
          const u = m.material.uniforms;
          u.uPrint.value.set(flash && j ? 1 : 0, flash && j < n - 1 ? 1 : 0);
          if (j) u.uWaveF.value = wave(b);
          if (j < n - 1) u.uWaveB.value = wave(a);
          if (u.uPrint.value.x) u.uFront.value = flash[(j * 2) % flash.length];
          if (u.uPrint.value.y) u.uBack.value = flash[(j * 2 + 1) % flash.length];
          m.visible = true;
        });
        dress(still.left, null, a);
        dress(still.right, b, null);
        book.turn = { a, b, n, stagger, leaves, q: 0, lead: 0, peel: 0, skew: 0.3 };
      },
      setTurn(q, lead = 0, peel = 0) {
        Object.assign(book.turn, { q, lead, peel });
        book.split = lerp(SPLIT[book.turn.a], SPLIT[book.turn.b], q);
        book.update();
      },
      endTurn() {
        const { a, b, q, leaves } = book.turn;
        leaves.forEach((m) => (m.visible = false));
        book.turn = null;
        book.show(q > 0.5 ? b : a);
      },
      leafT: (j, { q, n, stagger } = book.turn) => clamp(q * (1 + (n - 1) * stagger) - j * stagger),
      // Vị trí góc giấy đang cầm ứng với một độ lật q, để dò theo con trỏ.
      gripAt(q, lead, peel, j, v, out) {
        const { a, b } = book.turn, keep = book.split;
        book.split = lerp(SPLIT[a], SPLIT[b], q);
        measureStacks();
        walk(book.leafT(j, { ...book.turn, q }), v, lead, book.turn.skew, peel);
        out.set(line[NU * 3], v - 0.5, line[NU * 3 + 1]);
        book.split = keep;
        return out;
      },
      update() {
        const f = book.phi / Math.PI;
        open = ease(0.15, 1, f);
        book.leftOnCover = f < 0.999 || (book.split === 0 && !book.turn);
        measureStacks();
        const lid = front.material.uniforms;
        lid.uPhi.value = book.phi;
        lid.uBend.value = book.bend;
        lid.uHinge.value = hinge();
        shape(still.right, 0);
        book.leftOnCover ? shapeOnCover(still.left) : shape(still.left, 1);
        shapeEdges();
        if (book.turn) {
          const { n, leaves, lead, peel, skew, q } = book.turn;
          let cover = 0, reach = -1;
          leaves.forEach((m, j) => {
            const t = book.leafT(j), k = j === 0 ? peel : 0;
            shape(m, t, lead, skew, k, (t < 0.5 ? n - j : -(j + 1)) * 0.0007);
            const { P } = m.userData, mid = ((NU + 1) * (NV >> 1) + NU) * 3, x = P[mid], z = P[mid + 2];
            if (t > 0.002 && t < 0.998 && z - BOARD > cover) (cover = z - BOARD), (reach = x);
          });
          const side = reach >= 0 ? 1 : 0;
          book.shade.value.set(Math.abs(reach) * 1.02, 0.05 + cover * 0.35, 0.55 * Math.exp(-cover * 1.6) * ease(0.02, 0.12, q) * ease(0.02, 0.12, 1 - q), side);
        } else book.shade.value.z = 0;

        // Gáy
        const P = spineG.attributes.position.array, N = spineG.attributes.normal.array, h = hinge() + BOARD * Math.cos(book.phi), bulge = lerp(-0.075, -0.02, ease(0, 0.7, f));
        for (let i = 0; i < P.length / 3; i++) {
          const t = spineLocal[i * 3] + 0.5, m = 1 - t;
          P[i * 3] = 2 * m * t * bulge;
          P[i * 3 + 1] = spineLocal[i * 3 + 1];
          P[i * 3 + 2] = t * h;
          const tx = 2 * (1 - 2 * t) * bulge, tz = h, l = Math.hypot(tx, tz);
          N[i * 3] = -tz / l;
          N[i * 3 + 1] = 0;
          N[i * 3 + 2] = tx / l;
        }
        spine.visible = f < 0.8;
        spineG.attributes.position.needsUpdate = spineG.attributes.normal.needsUpdate = true;

        const flap = Math.cos(book.phi) * bw, tall = hinge() + Math.sin(book.phi) * bw * 0.6;
        tableUniforms.uBoxA.value.set(f >= 0.97 ? -bw : 0, -bh / 2, bw, bh / 2);
        tableUniforms.uBoxB.value.set(Math.min(0, flap), -bh / 2, Math.max(0, flap), bh / 2);
        tableUniforms.uTall.value.set(BOARD + THICK * lerp(1, 0.6, open), f > 0.01 && f < 0.97 ? tall : 0);
        if (book.away) for (const b of [tableUniforms.uBoxA, tableUniforms.uBoxB]) b.value.set(99, 99, 99, 99); // sách đang cất trong hộc tủ thì trên bàn không có bóng của nó
      },
      tableUniforms, unseen, noise: noiseT, blank,
      // Mặt giấy này đang nằm trên tờ bay thì trả về độ rời khỏi chỗ nằm (0 đến 1), nằm yên thì 0.
      flying(k, right) {
        const tn = book.turn;
        if (!tn) return 0;
        return right && k === tn.a ? book.leafT(0) : !right && k === tn.b ? 1 - book.leafT(tn.n - 1) : 0;
      },
      // Điểm trên mặt giấy: spread, x (âm là trang trái), y, cao hơn mặt giấy off.
      surface(k, x, y, off, P, N) {
        const right = x >= 0, u = clamp(Math.abs(x) / W), over = Math.max(0, Math.abs(x) - W), tn = book.turn;
        let mesh = right ? still.right : still.left;
        if (tn && right && k === tn.a) mesh = tn.leaves[0];
        if (tn && !right && k === tn.b) mesh = tn.leaves[tn.n - 1];
        const { P: A, N: M } = mesh.userData, side = right ? 1 : -1;
        const fu = u * NU, fv = clamp(y + 0.5) * NV, i = Math.min(NU - 1, fu | 0), j = Math.min(NV - 1, fv | 0), a = fu - i, b = fv - j;
        const p = (j * (NU + 1) + i) * 3, q = p + 3, r = p + (NU + 1) * 3, s = r + 3, wp = (1 - a) * (1 - b), wq = a * (1 - b), wr = (1 - a) * b, ws = a * b;
        P.set(A[p] * wp + A[q] * wq + A[r] * wr + A[s] * ws, A[p + 1] * wp + A[q + 1] * wq + A[r + 1] * wr + A[s + 1] * ws, A[p + 2] * wp + A[q + 2] * wq + A[r + 2] * wr + A[s + 2] * ws);
        N.set(M[p] * wp + M[q] * wq + M[r] * wr + M[s] * ws, M[p + 1] * wp + M[q + 1] * wq + M[r + 1] * wr + M[s + 1] * ws, M[p + 2] * wp + M[q + 2] * wq + M[r + 2] * wr + M[s + 2] * ws).multiplyScalar(side);
        N.normalize();
        P.addScaledVector(N, off);
        if (over) {
          const e = (j * (NU + 1) + NU) * 3, dx = A[e] - A[e - 3], dz = A[e + 2] - A[e - 1], l = Math.hypot(dx, dz);
          P.x += (dx / l) * over;
          P.z += (dz / l) * over;
        }
        P.y += y - clamp(y, -0.5, 0.5);
      },
      dispose() {
        [noiseT, cellsT, oldT, newT, paperT, woodT, none, stampT, wearT, lintT, dustRT, fill.material, swipe.material].forEach((t) => t.dispose());
        for (const t of inks.values()) t.dispose();
        for (const o of [group, table]) o.traverse((m) => m.geometry && (m.geometry.dispose(), m.material.dispose()));
      },
    });
    return book;
  }

  return { create, stamp: stampCanvas, WAVE, DESK, PAD };
})();
