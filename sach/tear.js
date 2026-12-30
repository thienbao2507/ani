// Xé ảnh: cắt một tấm ảnh in thành các mảnh có mép giấy trắng xơ, kèm bóng nhoè của từng mảnh.
window.Tear = (() => {
  const K = Kit;

  // Tấm ảnh in có viền trắng.
  function print(image, w, h, border) {
    const [c, g] = K.canvas(w, h), iw = w - 2 * border, ih = h - 2 * border;
    g.fillStyle = "#f3ede0";
    g.fillRect(0, 0, w, h);
    const k = Math.max(iw / image.width, ih / image.height), sw = iw / k, sh = ih / k;
    g.imageSmoothingQuality = "high";
    g.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, border, border, iw, ih);
    return c;
  }

  // Đường xé gồ ghề đi qua các điểm cho trước.
  function ragged(rand, points, sway) {
    const out = [];
    for (let k = 1; k < points.length; k++) {
      const [ax, ay] = points[k - 1], [bx, by] = points[k], l = Math.hypot(bx - ax, by - ay), n = Math.ceil(l / 6);
      const nx = -(by - ay) / l, ny = (bx - ax) / l, p = [rand() * 6, rand() * 6, rand() * 6];
      for (let i = k > 1 ? 1 : 0; i <= n; i++) {
        const t = i / n, hold = Math.min(1, 7 * Math.min(t, 1 - t)), d = t * l;
        const off = hold * (sway * (Math.sin(d / 62 + p[0]) * 0.55 + Math.sin(d / 27 + p[1]) * 0.3 + Math.sin(d / 11 + p[2]) * 0.14) + (rand() - 0.5) * 3.4);
        out.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
      }
    }
    return out;
  }
  const torn = (line) => line.map(([x, y]) => [x, y, 1]);
  const back = (line) => [...line].reverse();

  // Sáu mảnh: một đường dọc, mỗi bên hai đường ngang lệch nhau.
  function six(w, h, seed) {
    const rand = K.random(seed), X = (v) => v * w, Y = (v) => v * h;
    const knots = [[X(0.53), 0], [X(0.47), Y(0.27)], [X(0.52), Y(0.34)], [X(0.55), Y(0.6)], [X(0.49), Y(0.69)], [X(0.46), h]];
    const V = [0, 1, 2, 3, 4].map((i) => ragged(rand, [knots[i], knots[i + 1]], 9));
    const L1 = ragged(rand, [[0, Y(0.3)], [X(0.26), Y(0.37)], knots[2]], 10), L2 = ragged(rand, [[0, Y(0.7)], [X(0.24), Y(0.63)], knots[4]], 10);
    const R1 = ragged(rand, [knots[1], [X(0.76), Y(0.33)], [w, Y(0.29)]], 10), R2 = ragged(rand, [knots[3], [X(0.74), Y(0.63)], [w, Y(0.68)]], 10);
    const pieces = [
      [[0, 0, 0], ...torn([...V[0], ...V[1]]), ...torn(back(L1))],
      [...torn(L1), ...torn([...V[2], ...V[3]]), ...torn(back(L2))],
      [...torn(L2), ...torn(V[4]), [0, h, 0]],
      [...torn(back(V[0])), [w, 0, 0], ...torn(back(R1))],
      [...torn(R1), ...torn(back(R2)), ...torn(back([...V[1], ...V[2]]))],
      [...torn(R2), [w, h, 0], ...torn(back([...V[3], ...V[4]]))],
    ];
    return { pieces, lines: [V.flat(), L1, L2, R1, R2] };
  }

  // Xé đôi: đường rách đi giữa hai khuôn mặt và xuyên đúng qua mặt trời.
  function two(w, h, seed) {
    const rand = K.random(seed), X = (v) => v * w, Y = (v) => v * h;
    const line = ragged(rand, [[0.64, 0], [0.627, 0.12], [0.592, 0.24], [0.583, 0.33], [0.604, 0.43], [0.607, 0.6], [0.588, 0.76], [0.6, 0.88], [0.594, 1]].map(([x, y]) => [X(x), Y(y)]), 7);
    return { pieces: [[[0, 0, 0], ...torn(line), [0, h, 0]], [...torn(back(line)), [w, 0, 0], [w, h, 0]]], line };
  }

  // Ảnh rửa lành lặn. foot: viền dưới dày để ghi ngày (tính theo bề ngang ảnh).
  function card(image, w, h, { side = 0.045, foot = side } = {}) {
    const [c, g] = K.canvas(w, h), b = side * w, iw = w - 2 * b, ih = h - b - foot * w, rand = K.random(Math.round(w + image.width + h * 3));
    g.fillStyle = "#f4eee1";
    g.beginPath();
    g.roundRect(0.5, 0.5, w - 1, h - 1, w * 0.008);
    g.fill();
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rand() < 0.5 ? "rgb(255 255 250 / 0.35)" : "rgb(150 128 96 / 0.07)";
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 9, 1);
    }
    const k = Math.max(iw / image.width, ih / image.height), sw = iw / k, sh = ih / k;
    g.imageSmoothingQuality = "high";
    g.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, b, b, iw, ih);
    g.strokeStyle = "rgb(60 44 26 / 0.35)";
    g.lineWidth = Math.max(1, w * 0.003);
    g.strokeRect(b, b, iw, ih);
    return c;
  }
  const BOX = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

  const path = (g, points) => {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };

  // Lùi mép ảnh vào trong một đoạn thất thường ở các cạnh bị xé, để lộ lõi giấy trắng.
  function core(points, rand) {
    let area = 0;
    points.forEach(([x, y], i) => {
      const [a, b] = points[(i + 1) % points.length];
      area += x * b - a * y;
    });
    const sign = area > 0 ? 1 : -1, wide = Array.from({ length: 64 }, () => rand() ** 2.2);
    let run = rand() * 40;
    return points.map(([x, y, cut], i) => {
      const [px, py] = points[(i + points.length - 1) % points.length], [qx, qy] = points[(i + 1) % points.length];
      const dx = qx - px, dy = qy - py, l = Math.hypot(dx, dy) || 1;
      run += Math.hypot(x - px, y - py) / 34;
      const k = Math.floor(run), f = run - k, w = cut ? 1.6 + 13 * (wide[k % 64] * (1 - f) + wide[(k + 1) % 64] * f) + rand() * 1.4 : 0;
      return [x - ((sign * dy) / l) * w, y + ((sign * dx) / l) * w];
    });
  }

  // Bóng nhoè: vẽ hình ở ngoài khung rồi chỉ giữ phần bóng của nó, cách này trình duyệt nào cũng chạy.
  // Chừa lề bốn phía bằng nhau (pad lần cạnh dài) để bóng của mảnh hẹp không bị cắt cạnh.
  function shade(source, pad, size = 128) {
    const long = Math.max(source.width, source.height), k = size / (long * (1 + 2 * pad)), w = (source.width + 2 * pad * long) * k, h = (source.height + 2 * pad * long) * k;
    const [c, g] = K.canvas(w, h);
    g.shadowColor = "#000";
    g.shadowBlur = size * 0.09;
    g.shadowOffsetX = 4 * size;
    g.drawImage(source, (w - source.width * k) / 2 - 4 * size, (h - source.height * k) / 2, source.width * k, source.height * k);
    return c;
  }

  function cut(sheet, points, seed) {
    const rand = K.random(seed), xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), pad = 6;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0;
    const [c, g] = K.canvas(w, h);
    g.translate(-x0, -y0);
    path(g, points);
    g.fillStyle = "#efe7d6";
    g.fill();
    g.save();
    path(g, points);
    g.clip();
    // Xơ giấy ở mép xé
    for (let i = 0; i < points.length; i += 2) {
      if (!points[i][2]) continue;
      g.fillStyle = rand() < 0.5 ? "rgb(255 252 244 / 0.7)" : "rgb(176 158 128 / 0.35)";
      g.fillRect(points[i][0] - 4 + rand() * 6, points[i][1] - 4 + rand() * 6, 2 + rand() * 4, 1 + rand() * 2);
    }
    path(g, core(points, rand));
    g.shadowColor = "rgb(60 40 20 / 0.55)";
    g.shadowBlur = 5;
    g.fillStyle = "#8a7a62";
    g.fill();
    g.shadowColor = "transparent";
    g.clip();
    g.drawImage(sheet, 0, 0);
    g.restore();
    return { canvas: c, x: x0 + w / 2, y: y0 + h / 2, w, h, poly: points.map(([x, y]) => [(x - x0) / w - 0.5, 0.5 - (y - y0) / h]) };
  }

  // Bản đồ vết xé: sáng ở đường rách, để ánh sáng chạy theo khi vết rách liền lại.
  function scar(lines, w, h) {
    const k = 0.4, [c, g] = K.canvas(w * k, h * k);
    g.fillStyle = "#000";
    g.fillRect(0, 0, c.width, c.height);
    g.scale(k, k);
    g.strokeStyle = "#fff";
    g.lineJoin = "round";
    for (const [width, alpha] of [[70, 0.12], [40, 0.2], [18, 0.4], [6, 1]]) {
      g.globalAlpha = alpha;
      g.lineWidth = width;
      for (const line of lines) {
        g.beginPath();
        line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    }
    return c;
  }

  const inside = (poly, x, y) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  };

  return { print, six, two, card, cut, shade, scar, inside, BOX };
})();
