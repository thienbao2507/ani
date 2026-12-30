// Hoa phi yến xanh dương (delphinium): một cành thẳng, hoa năm cánh mọc xoắn quanh cành, càng lên ngọn càng nhỏ rồi thành nụ.
// plant(): lưới 3D để rải khắp đồng cỏ. sprig(): cành hoa ép vẽ phẳng. pressed(): cành ép đó dán vào trang sách.
window.Flower = (() => {
  const T = THREE, K = Kit, { lerp, clamp } = K, TURN = 2.39996; // góc vàng: hoa sau không che hoa trước

  /* ---------- Cành hoa 3D ----------
     Mỗi điểm biết mình thuộc bông nào trên cành (aStem: cao tới đâu, mọc về hướng nào, cách cành bao xa, cỡ bông),
     vị trí trong bông (position) và phần nào của cây (aPart: 0 cành, 1 cánh, 2 nhuỵ, 3 nụ, 4 lá). */
  function plant(blooms, buds, fine) {
    const pos = [], nor = [], stem = [], part = [], idx = [];
    const put = (x, y, z, n, s, p) => (pos.push(x, y, z), nor.push(...n), stem.push(...s), part.push(p), part.length - 1);
    for (let i = 0; i <= 5; i++) {
      const a = put(-1, 0, 0, [0, 0, 1], [i / 5, 0, 0, 0], 0), b = put(1, 0, 0, [0, 0, 1], [i / 5, 0, 0, 0], 0);
      if (i) idx.push(a - 2, a - 1, a, a, a - 1, b);
    }
    const rand = K.random(blooms * 7 + 3);
    for (let k = 0; k < blooms; k++) {
      const f = k / (blooms - 1), at = lerp(0.4, 0.9, f ** 0.92), size = lerp(1, 0.5, f ** 1.5) * (0.9 + 0.2 * rand()) * (fine ? 1 : 1.3), S = [at, k * TURN + rand() * 0.5, lerp(0.95, 0.34, f), size], tip = rand() * 6.28;
      for (let j = 0; j < 5; j++) {
        // Năm cánh: hai cánh dưới xoè rộng, ba cánh trên khum hơn. Cánh sau nằm gối lên cánh trước.
        const a = tip + (j / 5) * 6.2832, c = Math.cos(a), s = Math.sin(a), up = 0.05 * (j % 2), long = 0.94 + 0.12 * rand();
        const spot = (r, w, z) => put(c * r * long - s * w, s * r * long + c * w, z + up, [c * (0.55 - z * 0.8) - s * w * 0.5, s * (0.55 - z * 0.8) + c * w * 0.5, 0.9], S, 1);
        const root = spot(0.06, 0, 0), l1 = spot(0.52, -0.33, 0.16), r1 = spot(0.52, 0.33, 0.16), top = spot(1, 0, 0.1);
        if (fine) {
          const m = spot(0.56, 0, 0.1), l2 = spot(0.86, -0.25, 0.17), r2 = spot(0.86, 0.25, 0.17);
          idx.push(root, m, l1, root, r1, m, l1, m, l2, r1, r2, m, l2, m, top, r2, top, m);
        } else idx.push(root, r1, l1, l1, r1, top);
      }
      // "Con ong" trắng giữa bông
      const mid = put(0, 0, 0.3, [0, 0, 1], S, 2), n = fine ? 5 : 3;
      for (let j = 0; j < n; j++) put(Math.cos((j / n) * 6.2832 + tip) * 0.24, Math.sin((j / n) * 6.2832 + tip) * 0.24, 0.08, [Math.cos((j / n) * 6.2832 + tip) * 0.6, Math.sin((j / n) * 6.2832 + tip) * 0.6, 0.7], S, 2);
      for (let j = 0; j < n; j++) idx.push(mid, mid + 1 + j, mid + 1 + ((j + 1) % n));
    }
    for (let k = 0; k < buds; k++) {
      const f = k / Math.max(1, buds - 1), S = [lerp(0.885, 1, f), (blooms + k) * TURN, lerp(0.34, 0.03, f), lerp(0.42, 0.17, f)], tip = put(0, 0, 1.5, [0, 0, 1], S, 3), base = put(0, 0, -0.5, [0, 0, -1], S, 3);
      for (let j = 0; j < 4; j++) put(Math.cos(j * 1.5708) * 0.55, Math.sin(j * 1.5708) * 0.55, 0.3, [Math.cos(j * 1.5708), Math.sin(j * 1.5708), 0.2], S, 3);
      for (let j = 0; j < 4; j++) idx.push(tip, base + 1 + j, base + 1 + ((j + 1) % 4), base, base + 1 + ((j + 1) % 4), base + 1 + j);
    }
    // Lá xẻ như bàn tay ở nửa dưới cành
    for (let k = 0; k < (fine ? 5 : 3); k++) {
      const S = [0.1 + k * 0.062, k * TURN + 1, 0.9, 1];
      for (let j = -1; j <= 1; j++) {
        const c = Math.cos(j * 0.75), s = Math.sin(j * 0.75), long = j ? 2.2 : 2.9, w = 0.34, n = [0, 1, 0.3];
        const a = put(0, 0, 0, n, S, 4), b = put(s * long * 0.5 - c * w, 0.32, c * long * 0.5 + s * w, n, S, 4), d = put(s * long * 0.5 + c * w, 0.32, c * long * 0.5 - s * w, n, S, 4), e = put(s * long, 0.05, c * long, n, S, 4);
        idx.push(a, d, b, b, d, e);
      }
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("aNor", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("aStem", new T.Float32BufferAttribute(stem, 4));
    g.setAttribute("aPart", new T.Float32BufferAttribute(part, 1));
    g.setIndex(idx);
    return g;
  }

  /* ---------- Cành hoa ép ----------
     Vẽ như hoa thật bị ép phẳng: cánh mỏng nhìn xuyên thấy cánh dưới, gân sẫm, rìa hơi quăn. h: cao bao nhiêu điểm ảnh. */
  function sprig(h, seed = 1, { blooms = 17, bend = 0.12, loose = 0 } = {}) {
    const rand = K.random(seed), w = h * 0.52, [c, g] = K.canvas(w, h, true), cx = w * 0.5, at = (t) => [cx + bend * h * (t - 0.35) * Math.abs(t - 0.35) * 1.6, h * (0.975 - 0.93 * t)];
    const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t))), css = (v, a = 1) => `rgb(${v[0]} ${v[1]} ${v[2]} / ${a})`;
    const GREEN = [92, 118, 62], DEEP = [38, 58, 158], MID = [70, 104, 212], PALE = [150, 182, 244], PLUM = [104, 84, 190];
    g.lineCap = g.lineJoin = "round";
    function stalk(x0, y0, x1, y1, w0, w1, color) {
      const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), mx = (x0 + x1) / 2 + dx * (w0 + w1) * 0.8, my = (y0 + y1) / 2 + dy * (w0 + w1) * 0.8;
      g.beginPath();
      g.moveTo(x0 - dx * w0, y0 - dy * w0);
      g.quadraticCurveTo(mx - dx * w0, my - dy * w0, x1 - dx * w1, y1 - dy * w1);
      g.lineTo(x1 + dx * w1, y1 + dy * w1);
      g.quadraticCurveTo(mx + dx * w0, my + dy * w0, x0 + dx * w0, y0 + dy * w0);
      g.fillStyle = color;
      g.fill();
    }
    // Cành chính: thon dần lên ngọn, một bên hứng sáng.
    for (const [shift, wide, color] of [[0, 1, css(GREEN)], [0.45, 0.35, css([58, 80, 44], 0.6)], [-0.45, 0.3, css([158, 180, 116], 0.6)]]) {
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = (i < 41 ? i : 81 - i) / 40, [x, y] = at(t), k = h * lerp(0.0066, 0.0024, t);
        g.lineTo(x + k * (shift + (i < 41 ? -wide : wide)), y);
      }
      g.fillStyle = color;
      g.fill();
    }
    // Lá xẻ
    for (const [t, side, big] of [[0.07, 1, 1], [0.15, -1, 1.12], [0.25, 1, 0.72]]) {
      const [x, y] = at(t), px = x + side * h * 0.05 * big, py = y - h * 0.035 * big, base = side > 0 ? -0.5 : -Math.PI + 0.5;
      stalk(x, y, px, py, h * 0.0028, h * 0.002, css(GREEN));
      for (let j = -2; j <= 2; j++) {
        const a = base + j * 0.52, long = h * 0.105 * big * (1 - Math.abs(j) * 0.16) * (0.9 + 0.2 * rand()), wide = long * 0.17, tint = mix(GREEN, [66, 96, 58], rand());
        for (const [da, dl] of [[0, 1], [0.32, 0.66], [-0.32, 0.66]]) {
          const b = a + da, ex = px + Math.cos(b) * long * dl, ey = py + Math.sin(b) * long * dl, nx = -Math.sin(b) * wide * dl, ny = Math.cos(b) * wide * dl, mx = lerp(px, ex, 0.55), my = lerp(py, ey, 0.55);
          g.beginPath();
          g.moveTo(px, py);
          g.quadraticCurveTo(mx + nx * 1.6, my + ny * 1.6, ex, ey);
          g.quadraticCurveTo(mx - nx * 1.6, my - ny * 1.6, px, py);
          g.fillStyle = css(tint, 0.9);
          g.fill();
          g.strokeStyle = css([52, 74, 44], 0.55);
          g.lineWidth = Math.max(0.6, h * 0.0011);
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(lerp(px, ex, 0.92), lerp(py, ey, 0.92));
          g.stroke();
        }
      }
    }
    // Một cánh hoa: hình trứng hơi lượn, gốc nhạt, rìa sẫm, vài đường gân.
    function petal(x, y, a, R, tone, squash) {
      g.save();
      g.translate(x, y);
      g.scale(1, squash);
      g.rotate(a);
      const wob = [rand(), rand(), rand()], wide = R * (0.46 + 0.08 * wob[0]);
      g.beginPath();
      g.moveTo(R * 0.06, 0);
      g.bezierCurveTo(R * 0.25, -wide * 0.95, R * 0.75, -wide * (1.15 + 0.15 * wob[1]), R * 0.98, -wide * 0.28);
      g.quadraticCurveTo(R * (1.05 + 0.05 * wob[2]), 0, R * 0.97, wide * 0.3);
      g.bezierCurveTo(R * 0.72, wide * (1.15 + 0.15 * wob[2]), R * 0.24, wide * 0.95, R * 0.06, 0);
      const f = g.createRadialGradient(0, 0, R * 0.05, R * 0.2, 0, R * 1.05), body = mix(mix(DEEP, MID, tone), PLUM, wob[1] * 0.35);
      f.addColorStop(0, css(mix(body, PALE, 0.75), 0.93));
      f.addColorStop(0.42, css(mix(body, PALE, 0.28), 0.9));
      f.addColorStop(1, css(body, 0.9));
      g.fillStyle = f;
      g.fill();
      g.strokeStyle = css(mix(DEEP, [20, 28, 96], 0.5), 0.42);
      g.lineWidth = Math.max(0.5, R * 0.02);
      g.stroke();
      g.save();
      g.clip();
      g.lineWidth = Math.max(0.5, R * 0.018);
      for (let v = -3; v <= 3; v++) {
        g.strokeStyle = css(mix(DEEP, [24, 32, 104], 0.4), v ? 0.2 : 0.34);
        g.beginPath();
        g.moveTo(R * 0.1, 0);
        g.quadraticCurveTo(R * 0.55, v * wide * 0.36, R * 0.99, v * wide * 0.24);
        g.stroke();
      }
      // Nếp gấp do ép: một mảng sáng, một mảng sậm.
      g.fillStyle = css([255, 255, 255], 0.1);
      g.fillRect(R * 0.1, -wide * 1.2, R, wide * (0.7 + wob[0] * 0.5));
      g.restore();
      g.restore();
    }
    function bloom(x, y, R, face) {
      const tone = 0.25 + 0.75 * rand(), spin = rand() * 6.28, squash = 0.74 + 0.26 * rand();
      // Cựa hoa: cái đuôi dài phía sau, dáng chim én bay nên mới gọi là phi yến.
      const back = face + Math.PI + (rand() - 0.5) * 0.5;
      stalk(x, y, x + Math.cos(back) * R * 1.35, y + Math.sin(back) * R * 1.05, R * 0.15, R * 0.045, css(mix(DEEP, PLUM, 0.4), 0.85));
      for (const j of [0, 2, 4, 1, 3]) petal(x, y, spin + (j / 5) * 6.2832 + (rand() - 0.5) * 0.16, R * (0.93 + 0.14 * rand()), tone, squash);
      for (let j = 0; j < 5; j++) {
        const a = spin + 0.6 + j * 1.2566, q = R * 0.15;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q * squash, R * 0.17, R * 0.105, a, 0, 6.2832);
        g.fillStyle = css(mix([250, 250, 244], [214, 222, 246], rand()), 0.96);
        g.fill();
        g.strokeStyle = css([120, 130, 190], 0.45);
        g.lineWidth = Math.max(0.4, R * 0.014);
        g.stroke();
      }
      for (let j = 0; j < 9; j++) {
        const a = rand() * 6.28, q = R * 0.1 * rand();
        g.beginPath();
        g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, R * 0.028, 0, 6.2832);
        g.fillStyle = css(j % 3 ? [226, 196, 92] : [84, 66, 60]);
        g.fill();
      }
    }
    // Nụ trên ngọn trước, rồi hoa từ ngoài vào giữa.
    for (let k = 0; k < 9; k++) {
      const f = k / 8, [x, y] = at(lerp(0.86, 1, f)), side = k % 2 ? 1 : -1, r = h * lerp(0.015, 0.006, f), a = -Math.PI / 2 + side * lerp(1.0, 0.25, f), px = x + Math.cos(a) * r * 2.4, py = y + Math.sin(a) * r * 2.4;
      stalk(x, y, px, py, h * 0.0016, h * 0.0014, css(GREEN));
      g.save();
      g.translate(px, py);
      g.rotate(a);
      g.beginPath();
      g.ellipse(r * 0.6, 0, r * 1.25, r * 0.72, 0, 0, 6.2832);
      const f2 = g.createLinearGradient(-r, 0, r * 2, 0);
      f2.addColorStop(0, css(mix(GREEN, MID, 0.25)));
      f2.addColorStop(1, css(mix(MID, DEEP, 0.4 + 0.5 * rand())));
      g.fillStyle = f2;
      g.fill();
      g.restore();
    }
    const list = [];
    for (let k = 0; k < blooms; k++) {
      const f = k / (blooms - 1), [x, y] = at(lerp(0.34, 0.87, f)), side = k % 3 === 2 ? 0 : k % 3 ? 1 : -1, R = h * lerp(0.078, 0.036, f ** 1.2) * (0.92 + 0.16 * rand());
      list.push([x + side * R * (0.95 + 0.3 * rand()), y + (rand() - 0.5) * R * 0.5 - R * 0.2, R, side ? (side > 0 ? -0.3 : Math.PI + 0.3) : -Math.PI / 2, x, y, side]);
    }
    for (const [x, y, , , sx, sy] of list) stalk(sx, sy + h * 0.02, x, y, h * 0.0018, h * 0.0014, css(GREEN));
    for (const [x, y, R, face] of list.sort((a, b) => Math.abs(b[6]) - Math.abs(a[6]) || a[1] - b[1])) bloom(x, y, R, face);
    // Vài cánh rụng ra bên cạnh
    for (let k = 0; k < loose; k++) petal(w * (0.12 + 0.76 * rand()), h * (0.8 + 0.15 * rand()), rand() * 6.28, h * 0.055, rand(), 0.8);
    return c;
  }

  // Cành hoa ép dán vào trang bằng một mẩu băng giấy ngang thân.
  function pressed(h, { seed = 1, tape = 0.2, tilt = -0.3, ...shape } = {}) {
    const c = sprig(h, seed, shape), g = c.getContext("2d"), rand = K.random(seed + 50), w = h * 0.17, t = h * 0.043;
    g.translate(c.width * 0.5 + (shape.bend ?? 0.12) * h * (tape - 0.35) * Math.abs(tape - 0.35) * 1.6, h * (0.975 - 0.93 * tape));
    g.rotate(tilt);
    g.beginPath();
    for (let i = 0; i <= 8; i++) g.lineTo(-w / 2 + (i % 2) * h * 0.005 + rand() * h * 0.002, -t / 2 + (t * i) / 8); // hai đầu xé răng cưa
    for (let i = 8; i >= 0; i--) g.lineTo(w / 2 - (i % 2) * h * 0.005 - rand() * h * 0.002, -t / 2 + (t * i) / 8);
    g.closePath();
    g.shadowColor = "rgb(70 50 24 / 0.35)";
    g.shadowBlur = h * 0.006;
    g.shadowOffsetY = h * 0.002;
    g.fillStyle = "rgb(238 222 182 / 0.86)";
    g.fill();
    g.shadowColor = "transparent";
    g.save();
    g.clip();
    for (let i = 0; i < 26; i++) {
      g.fillStyle = i % 2 ? "rgb(255 250 232 / 0.16)" : "rgb(168 134 82 / 0.07)";
      g.fillRect(-w / 2 + rand() * w, -t / 2, h * (0.001 + rand() * 0.006), t);
    }
    g.fillStyle = "rgb(120 90 48 / 0.16)";
    g.fillRect(-w / 2, -t / 2, w, h * 0.0022);
    g.fillRect(-w / 2, t / 2 - h * 0.0022, w, h * 0.0022);
    g.restore();
    return c;
  }

  return { plant, sprig, pressed };
})();
