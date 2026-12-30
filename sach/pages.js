// Bố cục và chữ in trên từng cặp trang. Đơn vị là chiều cao trang, gốc ở giữa gáy, x âm là trang trái.
// Màn dọc (điện thoại) chỉ nhìn thấy trang phải nên mọi thứ dồn hết vào đó.
window.Pages = (() => {
  const K = Kit, D = SACH_DATA;
  const INK = "#2b1b11", PEN = "#25304d", PENCIL = "#7a5433"; // bút chì nâu: trang lành lại thì mờ mất
  const FONT = { book: '400 $px "Bona Nova"', italic: 'italic 400 $px "Bona Nova"', hand: '400 $px "Mynerve"' };

  const layout = (portrait) =>
    portrait
      ? {
          portrait,
          views: {
            cover: [0.31, 0, 0.74, 1.36, 0.3, 0.03], intro: [0.3, -0.02, 0.68, 1.2, 0.1, 0], torn: [0.3, -0.135, 0.67, 1.36, 0.08, 0],
            match: [0.3, -0.135, 0.67, 1.36, 0.08, 0], pairs: [0.3, -0.11, 0.67, 1.32, 0.08, 0], halves: [0.3, -0.05, 0.68, 1.26, 0.08, 0], end: [0.3, -0.02, 0.68, 1.2, 0.08, 0],
          },
          intro: { left: { x: 0.075, y: 0.33, size: 0.076, lines: ["Cuốn sách", "này đang", "quên dần."] }, right: { x: 0.075, y: -0.06, size: 0.076, lines: ["Đặt mọi thứ", "về đúng chỗ", "giúp nó", "nhớ lại."] }, },
          torn: {
            photo: { x: 0.3, y: 0.055, w: 0.42, h: 0.56 },
            note: { x: 0.06, y: 0.425, width: 0.5, size: 0.043 },
            done: { x: 0.31, y: -0.315, size: 0.043 },
            pile: [0.3, 0.0],
            area: [0.07, 0.53, -0.71, 0.42], // thả ra ngoài thì kéo vào trong khung này: trái, phải, dưới, trên
            homes: [[0.115, -0.44, -0.16], [0.325, -0.475, 0.1], [0.505, -0.43, 0.2], [0.12, -0.665, 0.14], [0.315, -0.69, -0.1], [0.505, -0.655, -0.2]],
          },
          match: {
            card: { w: 0.168, h: 0.194, side: 0.05, foot: 0.17 },
            slots: [[0.115, 0.205], [0.303, 0.198], [0.49, 0.207], [0.2, -0.105], [0.4, -0.11]],
            clue: { size: 0.0265, lead: 1.08 },
            note: { x: 0.04, y: 0.425, width: 0.54, size: 0.04 },
            done: { x: 0.07, y: -0.345, size: 0.046 },
            pile: [0.3, -0.25],
            area: [0.09, 0.51, -0.7, 0.4],
            homes: [[0.115, -0.405, -0.13], [0.305, -0.425, 0.08], [0.492, -0.4, 0.15], [0.205, -0.655, 0.11], [0.41, -0.665, -0.1]],
          },
          pairs: {
            card: { w: 0.165, h: 0.219 },
            gap: 0.024,
            rows: [[0.225, 0.232], [0.225, -0.008], [0.225, -0.248]],
            place: { size: 0.034, beside: 0.016, width: 0.15 },
            done: { x: 0.052, y: -0.405, size: 0.04 },
            note: { x: 0.045, y: 0.43, width: 0.53, size: 0.037 },
            pile: [0.3, -0.2],
            area: [0.09, 0.51, -0.68, 0.4],
            homes: [[0.108, -0.6, -0.09], [0.302, -0.615, 0.06], [0.494, -0.595, 0.11]],
          },
          halves: {
            photo: { x: 0.3, y: 0.0, w: 0.435, h: 0.58 },
            note: { x: 0.05, y: 0.42, width: 0.5, size: 0.042 },
            area: [0.1, 0.52, -0.42, 0.3],
            homes: [[0.168, 0.05, -0.05], [0.452, -0.3, 0.07]],
          },
          end: {
            photo: { x: 0.3, y: 0.15, w: 0.36, h: 0.48 },
            lines: [{ text: ["Và họ sống", "hạnh phúc", "mãi mãi."], x: 0.075, y: -0.2, size: 0.062 }, { text: ["Hết."], x: 0.395, y: -0.335, size: 0.084 }],
          },
          last: { year: { x: 0.12, y: 0.21, size: 0.2 }, note: { x: 0.315, y: 0.07, size: 0.082, lead: 0.102, width: 0.52 }, more: { x: 0.142, y: -0.345, size: 0.08 }, print: { x: -0.315, y: 0.02, h: 0.68, rot: 0.045 } },
        }
      : {
          views: {
            cover: [0.42, 0.0, 1.3, 1.24, 0.42, 0.05], intro: [0, -0.03, 1.72, 1.17, 0.13, 0], torn: [0.07, -0.03, 1.94, 1.17, 0.12, 0],
            match: [0.1, -0.03, 2.0, 1.17, 0.11, 0], pairs: [0.03, -0.03, 1.86, 1.17, 0.11, 0], halves: [0, -0.03, 1.74, 1.17, 0.11, 0], end: [0, -0.03, 1.72, 1.17, 0.11, 0],
          },
          intro: { left: { x: -0.64, y: 0.2, size: 0.104, lines: ["Cuốn sách", "này đang", "quên dần."] }, right: { x: 0.14, y: 0.2, size: 0.104, lines: ["Đặt mọi thứ", "về đúng chỗ", "giúp nó", "nhớ lại."] } },
          torn: {
            photo: { x: -0.425, y: 0.04, w: 0.54, h: 0.72 },
            note: { x: 0.12, y: 0.39, width: 0.6, size: 0.058 },
            done: { x: -0.425, y: -0.405, size: 0.056 },
            sprig: { x: 0.4, y: -0.1, h: 0.66, rot: -0.2, seed: 5, bend: -0.16, loose: 2 },
            pile: [0.38, -0.05],
            area: [-0.92, 0.98, -0.44, 0.44],
            homes: [[0.235, 0.1, -0.2], [0.535, 0.075, 0.13], [0.83, 0.13, -0.12], [0.22, -0.27, 0.16], [0.54, -0.285, -0.1], [0.845, -0.235, 0.22]],
          },
          // Ô ảnh trải cả hai trang, ảnh bong nằm dồn xuống góc phải và tràn ra mặt bàn.
          match: {
            card: { w: 0.262, h: 0.302, side: 0.05, foot: 0.17 },
            slots: [[-0.585, 0.14], [-0.24, 0.124], [-0.56, -0.298], [0.245, 0.262], [0.585, 0.245]],
            clue: { size: 0.043, lead: 1.12, side: 2 }, // ô thứ ba sát đáy trang nên lời gợi ý nằm bên phải
            note: { x: -0.735, y: 0.4, width: 0.66, size: 0.049 },
            done: { x: 0.295, y: -0.175, size: 0.05 },
            sprig: { x: 0.165, y: -0.25, h: 0.43, rot: 0.1, seed: 1 },
            pile: [0.42, -0.22],
            area: [-0.92, 1.0, -0.42, 0.42],
            homes: [[0.17, -0.265, -0.14], [0.405, -0.225, 0.09], [0.645, -0.28, -0.07], [0.905, -0.2, 0.16], [0.93, 0.175, -0.1]],
          },
          pairs: {
            card: { w: 0.225, h: 0.3 },
            gap: 0.05,
            rows: [[-0.41, 0.135], [-0.41, -0.255], [0.41, 0.245]],
            place: { size: 0.046, under: 0.048 },
            done: { x: 0.17, y: -0.078, size: 0.058 },
            sprig: { x: 0.37, y: -0.325, h: 0.58, rot: -1.14, seed: 9, bend: 0.16 },
            note: { x: -0.7, y: 0.41, width: 0.62, size: 0.048 },
            pile: [0.42, -0.2],
            area: [-0.92, 1.0, -0.42, 0.42],
            homes: [[0.185, -0.265, -0.1], [0.445, -0.285, 0.07], [0.71, -0.25, 0.13]],
          },
          halves: {
            photo: { x: 0, y: -0.02, w: 0.54, h: 0.72 },
            note: { x: 0.12, y: 0.405, width: 0.6, size: 0.056 },
            area: [-0.85, 0.85, -0.4, 0.4],
            homes: [[-0.43, -0.03, -0.045], [0.5, -0.1, 0.075]],
          },
          end: {
            photo: { x: -0.42, y: 0.02, w: 0.54, h: 0.72 },
            lines: [{ text: ["Và họ sống", "hạnh phúc", "mãi mãi."], x: 0.13, y: 0.2, size: 0.1 }, { text: ["Hết."], x: 0.52, y: -0.285, size: 0.118 }],
          },
          last: { year: { x: 0.176, y: 0.2, size: 0.25 }, note: { x: 0.43, y: 0.05, size: 0.09, lead: 0.112, width: 0.72 }, more: { x: 0.228, y: -0.36, size: 0.09 }, print: { x: -0.42, y: 0.015, h: 0.74, rot: 0.045 } },
        };

  const setFont = (g, kind, px) => (g.font = FONT[kind].replace("$px", `${px}px`));

  // Hai dòng thì ngắt ở dấu câu gần giữa nhất. Còn lại thì chia cho các dòng dài gần bằng nhau, không để rớt chữ lẻ.
  function wrap(g, text, width) {
    if (text.includes("\n")) return text.split("\n").flatMap((part) => wrap(g, part, width));
    const count = split(g, text, width).length;
    if (count === 2) {
      const cuts = [...text.matchAll(/[,.?!] /g)].map((m) => [text.slice(0, m.index + 1), text.slice(m.index + 2)]).filter((two) => two.every((l) => g.measureText(l).width <= width));
      const gap = ([a, b]) => Math.abs(a.length - b.length);
      if (cuts.length) return cuts.sort((a, b) => gap(a) - gap(b))[0];
    }
    let w = width;
    while (w > width * 0.4 && split(g, text, w * 0.97).length === count) w *= 0.97;
    return split(g, text, w);
  }
  function split(g, text, width) {
    const lines = [];
    let line = "";
    for (const word of text.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  }

  // Viết nhiều dòng. fade(k) trả về độ đậm của chữ thứ k (0 đến 1) để chữ nhạt dần.
  function write(g, lines, { x, y, px, lead = 1.16, kind, color, align = "left", fade }) {
    setFont(g, kind, px);
    g.fillStyle = color;
    g.textBaseline = "alphabetic";
    const total = lines.join("").length;
    let k = 0;
    lines.forEach((line, i) => {
      const text = line.normalize("NFC"), w = g.measureText(text).width, left = align === "center" ? x - w / 2 : x, base = y + i * px * lead;
      if (!fade) return g.fillText(text, left, base);
      [...text].forEach((c, n) => {
        g.globalAlpha = fade(k++ / total);
        g.fillText(c, left + g.measureText(text.slice(0, n)).width, base);
      });
      g.globalAlpha = 1;
    });
  }

  // Vệt giấy sáng hơn ở chỗ từng dán ảnh, còn dấu keo bốn góc.
  function ghost(g, S, X, Y, { x, y, w, h }, image) {
    const a = X(x - w / 2), b = Y(y + h / 2), pw = w * S, ph = h * S;
    g.save();
    g.shadowColor = "rgb(92 62 34 / 0.5)";
    g.shadowBlur = 0.022 * S;
    g.fillStyle = "rgb(238 226 199 / 0.62)";
    g.fillRect(a, b, pw, ph);
    g.restore();
    if (image) {
      // Ép lâu năm nên hình in mờ xuống giấy, vừa đủ để biết mảnh nào nằm đâu.
      const [c, f] = K.canvas(pw / 2, ph / 2), k = Math.max(c.width / image.width, c.height / image.height);
      f.fillStyle = "#7a5636";
      f.fillRect(0, 0, c.width, c.height);
      f.globalCompositeOperation = "luminosity";
      f.drawImage(image, (c.width - image.width * k) / 2, (c.height - image.height * k) / 2, image.width * k, image.height * k);
      g.save();
      g.globalAlpha = 0.17;
      g.globalCompositeOperation = "multiply";
      g.drawImage(c, a + 0.02 * S, b + 0.02 * S, pw - 0.04 * S, ph - 0.04 * S);
      g.restore();
    }
    g.strokeStyle = "rgb(110 78 46 / 0.38)";
    g.lineWidth = Math.max(1, 0.0016 * S);
    g.strokeRect(a, b, pw, ph);
    const rand = K.random(Math.round((x + 2) * 971));
    for (const [cx, cy] of [[a, b], [a + pw, b], [a, b + ph], [a + pw, b + ph]]) {
      const sx = cx > a ? -1 : 1, sy = cy > b ? -1 : 1;
      // Keo khô: một vệt loang méo, giữa nhạt, rìa đọng vàng.
      const r = Math.min(pw, ph) * (0.075 + rand() * 0.035), x0 = cx + sx * r * (1.5 + rand() * 0.5), y0 = cy + sy * r * (1.4 + rand() * 0.5), p = [rand() * 6, rand() * 6, rand() * 6], turn = rand() * 3, wide = 1 + rand() * 0.7;
      for (const [grow, alpha] of [[1.12, 0.05], [1, 0.1], [0.9, 0.05], [0.62, 0.035]]) {
        g.beginPath();
        for (let i = 0; i < 40; i++) {
          const t = (i / 40) * Math.PI * 2, q = r * grow * (1 + 0.16 * Math.sin(t * 2 + p[0]) + 0.1 * Math.sin(t * 3 + p[1]) + 0.05 * Math.sin(t * 7 + p[2])), u = Math.cos(t) * q * wide, v = Math.sin(t) * q;
          g.lineTo(x0 + u * Math.cos(turn) - v * Math.sin(turn), y0 + u * Math.sin(turn) + v * Math.cos(turn));
        }
        g.closePath();
        g.fillStyle = `rgb(146 98 44 / ${alpha})`;
        g.fill();
      }
    }
  }

  // paint(cặp trang, "L" | "R") trả về canvas trong suốt chỉ có mực, hoặc null nếu trang trống.
  function painter(portrait, W, S, images) {
    const L = layout(portrait);
    const blank = () => {
      const [c, g] = K.canvas(W * S, S);
      return [c, g];
    };
    const toX = (side) => (x) => (side === "L" ? x + W : x) * S, Y = (y) => (0.5 - y) * S;
    const jobs = {
      "0L": (g, X) => !portrait && say(g, X, "left"),
      "0R": (g, X) => {
        if (portrait) say(g, X, "left");
        say(g, X, "right");
      },
      "1L": (g, X) => !portrait && ghost(g, S, X, Y, L.torn.photo, images.torn),
      "1R": (g, X) => {
        if (portrait) ghost(g, S, X, Y, L.torn.photo, images.torn);
        note(g, X, D.torn.note, L.torn.note);
      },
      "2L": (g, X) => !portrait && (note(g, X, D.match.note, L.match.note), match(g, X, (x) => x < 0)),
      "2R": (g, X) => {
        if (portrait) note(g, X, D.match.note, L.match.note);
        match(g, X, (x) => x >= 0);
      },
      "3L": (g, X) => !portrait && (note(g, X, D.pairs.note, L.pairs.note), pairs(g, X, (x) => x < 0)),
      "3R": (g, X) => {
        if (portrait) note(g, X, D.pairs.note, L.pairs.note);
        pairs(g, X, (x) => x >= 0);
      },
      "4R": (g, X) => note(g, X, D.halves.note, L.halves.note),
    };
    // Năm chỗ trống, mỗi chỗ có một câu ẩn ý viết bên dưới hoặc bên cạnh.
    function match(g, X, here) {
      const { card, slots, clue } = L.match;
      slots.forEach(([x, y], i) => {
        if (!here(x)) return;
        ghost(g, S, X, Y, { x, y, w: card.w, h: card.h });
        const px = clue.size * S, beside = clue.side === i;
        setFont(g, "hand", px);
        const lines = wrap(g, D.match.slots[i].clue, (beside ? 0.3 : card.w * 1.12) * S);
        write(g, lines, { x: X(beside ? x + card.w / 2 + 0.03 : x), y: Y(beside ? y + 0.02 : y - card.h / 2 - clue.size * 0.98), px, lead: clue.lead, kind: "hand", color: PEN, align: beside ? "left" : "center" });
      });
    }
    // Chỗ trống cạnh từng tấm ảnh của anh.
    function pairs(g, X, here) {
      const { card, gap, rows } = L.pairs;
      for (const [x, y] of rows) if (here(x)) for (const s of [-1, 1]) ghost(g, S, X, Y, { x: x + (s * (card.w + gap)) / 2, y, ...card });
    }
    // "Cuốn sách này đang quên dần": câu chữ cũng quên dần theo nghĩa của nó.
    function say(g, X, which) {
      const o = L.intro[which];
      write(g, o.lines, { x: X(o.x), y: Y(o.y), px: o.size * S, lead: 1.14, kind: "book", color: INK, fade: which === "left" ? (k) => 1 - 0.74 * K.ease(0.3, 1, k) : null });
    }
    function note(g, X, text, o) {
      g.save();
      g.translate(X(o.x), Y(o.y));
      g.rotate(-0.012);
      setFont(g, "hand", o.size * S);
      write(g, wrap(g, text, o.width * S), { x: 0, y: 0, px: o.size * S, lead: 1.28, kind: "hand", color: PEN });
      g.restore();
    }
    return (k, side) => {
      const job = jobs[k + side];
      if (!job || (portrait && side === "L")) return null;
      const [c, g] = blank();
      job(g, toX(side));
      return c;
    };
  }

  // Một hay nhiều dòng chữ tay rời, để hiện dần như mực thấm. Trả về canvas và kích thước theo đơn vị trang.
  function line(text, size, S, { kind = "hand", color = PEN, width = 9, align = "left" } = {}) {
    const px = size * S, [, probe] = K.canvas(8, 8), lead = 1.12;
    setFont(probe, kind, px);
    const lines = wrap(probe, text, width * S), wide = Math.max(...lines.map((l) => probe.measureText(l).width));
    const w = wide + px * 0.4, h = px * (1.7 + (lines.length - 1) * lead), [c, g] = K.canvas(w, h);
    write(g, lines, { x: align === "center" ? w / 2 : px * 0.2, y: px * 1.12, px, lead, kind, color, align });
    return { canvas: c, w: w / S, h: h / S };
  }
  // Ngắt câu thành từng dòng: sau dấu phẩy là sang dòng mới, dòng nào còn dài quá width thì chia tiếp cho cân.
  function rows(text, size, S, width, kind = "hand") {
    const [, probe] = K.canvas(8, 8);
    setFont(probe, kind, size * S);
    return wrap(probe, text.replace(/, /g, ",\n"), width * S);
  }
  // Tách câu thành từng chữ rời, mỗi chữ biết chỗ đứng của mình: để viết ra lần lượt rồi bị hút đi lần lượt.
  function letters(lines, x, y, size, S, lead = 1.2) {
    const px = size * S, [, probe] = K.canvas(8, 8), out = [];
    setFont(probe, "book", px);
    lines.forEach((text, row) => {
      [...text.normalize("NFC")].forEach((char, i, all) => {
        if (char === " ") return;
        const left = probe.measureText(all.slice(0, i).join("")).width, own = probe.measureText(char).width, w = own + px * 0.5, h = px * 1.8, [c, g] = K.canvas(w, h);
        write(g, [char], { x: px * 0.25, y: px * 1.22, px, kind: "book", color: INK });
        out.push({ char, canvas: c, w: w / S, h: h / S, x: x + (left + own / 2) / S, y: y - row * size * lead + (1.22 - 0.9) * size });
      });
    });
    return out;
  }

  // Hình thu nhỏ của các trang đã lành, để loé qua lúc giấy lật nhanh. Trả về từng mặt giấy một.
  function* flash(portrait, W, images) {
    const S = 620, L = layout(portrait), page = (side, draw) => {
      const [c, g] = K.canvas(W * S, S);
      g.translate(side < 0 ? W * S : 0, 0.5 * S);
      draw((image, x, y, w, h, foot = 0.045) => {
        if (side * x < 0) return;
        const card = Tear.card(image, w * S, h * S, { side: 0.045, foot });
        g.drawImage(card, (x - w / 2) * S, (-y - h / 2) * S);
      });
      return c;
    };
    for (const side of portrait ? [1, 1] : [-1, 1]) {
      yield page(side, (put) => D.match.slots.forEach((s, i) => put(images[s.image], ...L.match.slots[i], L.match.card.w, L.match.card.h, 0.17)));
      yield page(side, (put) => D.pairs.slots.forEach((s, i) => [[-1, s.his], [1, s.hers]].forEach(([e, key]) => put(images[key], L.pairs.rows[i][0] + (e * L.pairs.card.w) / 2, L.pairs.rows[i][1], L.pairs.card.w, L.pairs.card.h))));
    }
    const { x, y, w, h } = L.torn.photo;
    yield page(portrait ? 1 : -1, (put) => put(images.torn, x, y, w, h));
  }

  // Bốn góc giấy sẫm giữ ảnh trong album cũ.
  function mounts(w, h, S, r = 0.052) {
    const pad = 0.012, [c, g] = K.canvas((w + 2 * pad) * S, (h + 2 * pad) * S);
    g.scale(S, S);
    g.translate(pad, pad);
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
      g.save();
      g.translate(x, y);
      g.scale(sx, sy);
      g.beginPath();
      g.moveTo(-0.006, -0.006);
      g.lineTo(r, -0.006);
      g.lineTo(-0.006, r);
      g.closePath();
      g.shadowColor = "rgb(30 18 8 / 0.7)";
      g.shadowBlur = 0.008 * S;
      g.fillStyle = "#3b2a1e";
      g.fill();
      g.shadowColor = "transparent";
      g.beginPath();
      g.moveTo(r - 0.008, -0.002);
      g.lineTo(-0.002, r - 0.008);
      g.lineWidth = 0.0014;
      g.strokeStyle = "rgb(214 180 128 / 0.35)";
      g.stroke();
      g.restore();
    }
    return { canvas: c, w: w + 2 * pad, h: h + 2 * pad };
  }

  return { layout, painter, line, rows, letters, flash, mounts, write, wrap, setFont, INK, PEN };
})();
