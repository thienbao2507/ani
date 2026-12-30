// Đoạn phim chữ chạy ở cảnh cuối: chiếu lên trang trái còn trắng của cuốn sách nằm trên cỏ, tới lúc Bảo bắn tim thì trái tim
// nở phủ kín màn hình, rồi thu lại thành tấm ảnh biết cử động dán trên trang đó.
// Vẽ bằng canvas 2D phủ lên cảnh 3D. draw() vẽ được đúng khung hình của bất kỳ giây nào nên tua tới đâu cũng được.
// Lời, ảnh và clip ở mục "film" trong data.js. Ảnh nhúng sẵn trong film-textures.js, chỉ tải khi sắp tới đoạn này.
window.Film = (() => {
  const K = Kit, { clamp, lerp } = K, D = SACH_DATA.film, PI = Math.PI, $ = (s) => document.querySelector(s);
  const PAPER = "#f2e3cc", INK = [43, 27, 17], RED = [178, 36, 44], CREAM = [255, 247, 232], BLUE = "#3a5fc4", ROSE = "#d64f66";
  const MOUNT = { side: 0.072, foot: 0.2 }; // viền trắng quanh tấm ảnh, tính theo bề ngang ảnh

  /* ---------- Nhịp phim: mỗi mốc là giây thứ mấy ---------- */
  const T = {
    empty: 0.4, fly: 1.95, // "Trang này còn trống", bốn chữ bay về bốn phía thành một căn phòng
    need: 3.1, swap: 1, // "Chỉ cần ...": mỗi thứ hiện chừng này giây rồi tới "em"
    dive: 6.6, open: 7.85, // lao xuyên qua nét chữ "em"
    part: 9.05, // tường ảnh tách đôi nhường chỗ cho câu chữ
    find: 11.2, count: 12.7, grid: 13.4, click: 15.1, // ô tìm kiếm
    aim: 16.45, lock: 17.6, // khung ngắm bắt nét
    trips: 19.15, // dải ảnh những chuyến đi
    keep: 23.3, button: 24.55, press: 26.15, // nút "Giữ", hai con trỏ cùng bấm
    gather: 27, shut: 29.75, missing: 30.85, // màu đỏ gom lại thành bìa sách
    pull: 32.35, clip: 33, // mở sách lấy ra tấm còn thiếu, clip bắt đầu chạy
    land: 40.6, end: 42.6,
  };
  const BEAT = T.clip + D.clip.heart; // đúng lúc ngón tay chụm thành trái tim

  const E = {
    line: (k) => k,
    soft: (k) => k * k * (3 - 2 * k),
    io: (k) => (k < 0.5 ? 8 * k ** 4 : 1 - (2 - 2 * k) ** 4 / 2),
    in: (k) => k ** 3,
    out: (k) => 1 - (1 - k) ** 4,
    back: (k) => 1 + 2.5 * (k - 1) ** 3 + 1.5 * (k - 1) ** 2,
  };
  const seg = (t, a, b, e = E.soft) => e(clamp((t - a) / (b - a)));
  const css = (c, a = 1) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})`;
  const mix = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));

  /* ---------- Tải ảnh ---------- */
  const script = (src) =>
    new Promise((done, fail) => {
      const s = document.createElement("script");
      Object.assign(s, { src, onload: done, onerror: fail });
      document.head.append(s);
    });
  let loading = null;
  const load = () =>
    (loading ??= (async () => {
      await script("sach/film-textures.js");
      const { photos, hero, live, cut } = SACH_FILM, pics = {}, names = Object.keys(photos);
      const frames = [], heroes = {};
      // Ảnh lớn thì giữ sẵn bản đã giải nén, không thì lần vẽ đầu tiên trình duyệt phải dừng lại giải nén.
      const flat = async (uri) => {
        const image = await K.picture(uri);
        return window.createImageBitmap ? createImageBitmap(image).catch(() => image) : image;
      };
      // Giải nén từng nhóm nhỏ để cảnh đang đi bộ không khựng.
      for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(async (n) => (pics[n] = await K.picture(photos[n]))));
      for (const side in hero) heroes[side] = await flat(hero[side]);
      for (const uri of cut.frames) frames.push(await flat(uri));
      return { pics, heroes, frames, cut, live: { ...live, sheet: await flat(live.uri) } };
    })().catch((error) => {
      loading = null; // lần gọi sau tải lại từ đầu
      throw error;
    }));

  /* ---------- Hình vẽ nhỏ ---------- */
  function heart(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.92);
    g.bezierCurveTo(x - s * 0.3, y + s * 0.62, x - s, y + s * 0.26, x - s, y - s * 0.26);
    g.bezierCurveTo(x - s, y - s * 0.64, x - s * 0.72, y - s * 0.86, x - s * 0.45, y - s * 0.86);
    g.bezierCurveTo(x - s * 0.22, y - s * 0.86, x - s * 0.07, y - s * 0.72, x, y - s * 0.5);
    g.bezierCurveTo(x + s * 0.07, y - s * 0.72, x + s * 0.22, y - s * 0.86, x + s * 0.45, y - s * 0.86);
    g.bezierCurveTo(x + s * 0.72, y - s * 0.86, x + s, y - s * 0.64, x + s, y - s * 0.26);
    g.bezierCurveTo(x + s, y + s * 0.26, x + s * 0.3, y + s * 0.62, x, y + s * 0.92);
    g.closePath();
  }
  const [, probe] = K.canvas(8, 8);
  const font = (px, weight = 700) => `${weight} ${px}px "Bona Nova"`;
  // Chỗ đứng của từng chữ trong câu, đo một lần ở cỡ 100 rồi nhân lên.
  const measured = new Map();
  function glyphs(text) {
    let m = measured.get(text);
    if (!m) {
      const list = [...text.normalize("NFC")];
      probe.font = font(100);
      m = { list, at: list.map((_, i) => probe.measureText(list.slice(0, i).join("")).width / 100), w: probe.measureText(text).width / 100 };
      measured.set(text, m);
    }
    return m;
  }
  // Câu dài quá khổ thì ngắt làm hai dòng gần bằng nhau.
  function fold(text, px, width) {
    if (glyphs(text).w * px <= width) return [text];
    const words = text.split(" "), cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    const long = (two) => Math.max(...two.map((l) => glyphs(l).w));
    return cuts.sort((a, b) => long(a) - long(b))[0];
  }
  // Chỗ dày nhất trong nét chữ: lao vào đúng điểm đó thì nét chữ phủ kín màn hình. Tính theo cỡ chữ, gốc ở đầu dòng kẻ.
  function deepest(text) {
    const px = 150, pad = 12, base = Math.round(px * 1.1), [c, q] = K.canvas(glyphs(text).w * px + 2 * pad, px * 1.5, true), w = c.width, h = c.height;
    q.font = font(px);
    q.fillText(text, pad, base);
    const ink = q.getImageData(0, 0, w, h).data, d = new Float32Array(w * h);
    let best = 0;
    for (let i = w; i < w * h; i++) d[i] = ink[i * 4 + 3] > 128 ? Math.min(d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + 1.41, d[i - w + 1] + 1.41) : 0;
    for (let i = w * (h - 1) - 2; i > 0; i--) {
      d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + 1.41, d[i + w - 1] + 1.41);
      if (d[i] > d[best]) best = i;
    }
    return { x: ((best % w) - pad) / px, y: (Math.floor(best / w) - base) / px, r: d[best] / px };
  }

  /* ---------- Tấm ảnh biết cử động dán trên trang sách ----------
     Vẽ vào một canvas nhỏ để puzzles.js làm vân bề mặt. Khung hình nhúng sẵn vì WebGL không đọc được video rời. */
  function print() {
    const w = 270, h = 480, side = Math.round(MOUNT.side * w), foot = Math.round(MOUNT.foot * w), [canvas, g] = K.canvas(w + 2 * side, h + side + foot);
    let store = null, time = 0, shown = -1;
    const still = D.clip.heart + 0.5, long = 3.6, rest = 2.1; // chạy hết clip, giữ nguyên trái tim một lúc rồi chạy lại
    function draw(at) {
      const i = clamp(Math.floor(at * store.live.fps), 0, store.live.count - 1), back = seg(at, long + rest - 0.3, long + rest);
      const put = (n) => g.drawImage(store.live.sheet, (n % store.live.cols) * w, Math.floor(n / store.live.cols) * h, w, h, side, side, w, h);
      g.fillStyle = "#fbf5e8";
      g.fillRect(0, 0, canvas.width, canvas.height);
      put(i);
      if (back) (g.globalAlpha = back), put(0), (g.globalAlpha = 1);
      // Trái tim nhỏ bật lên từ đầu ngón tay rồi bay ra khỏi khung.
      for (const late of [0, 0.75, 1.5]) {
        const age = at - D.clip.heart - 0.12 - late;
        if (age <= 0 || age > 1.5) continue;
        g.save();
        g.beginPath();
        g.rect(side, side, w, h);
        g.clip();
        g.globalAlpha = 1 - seg(age, 0.9, 1.5);
        heart(g, side + D.clip.tip[0] * w + 8 * Math.sin(age * 3 + late), side + (D.clip.tip[1] - 0.07) * h - age * 80, 21 * E.back(clamp(age / 0.3)));
        g.fillStyle = css(RED);
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = "#fffaf0";
        g.stroke();
        g.restore();
      }
      g.strokeStyle = "rgb(60 44 26 / 0.3)";
      g.lineWidth = 1;
      g.strokeRect(side, side, w, h);
    }
    g.fillStyle = "#fbf5e8";
    g.fillRect(0, 0, canvas.width, canvas.height);
    return {
      canvas, ratio: canvas.width / canvas.height,
      frame: { x: side / canvas.width, y: side / canvas.height, w: w / canvas.width, h: h / canvas.height },
      ready: (s) => ((store = s), draw((time = still))),
      // Trả về true nếu vừa vẽ khung mới.
      update(dt, calm) {
        if (!store || calm) return false;
        time = (time + dt) % (long + rest);
        const now = Math.floor(time * (time > D.clip.heart ? 30 : store.live.fps));
        if (now === shown) return false;
        shown = now;
        draw(time);
        return true;
      },
      set time(at) {
        time = at;
      },
    };
  }

  /* ---------- Bộ phim ----------
     store: ảnh từ load(). size(): bề rộng và bề cao khung vẽ. target(): khung ảnh trên trang sách đang nằm đâu trên
     màn hình { x, y, w, h, rot }. bind(): khuôn mạ vàng của bìa sách. cue(tên): phát tiếng. */
  function create({ store, calm, size, target, bind, cue }) {
    const box = $("#film"), canvas = box.querySelector("canvas"), g = canvas.getContext("2d"), { pics, heroes, frames, cut, live } = store;
    let W = 1, H = 1, R = 1, P = false, U = 1, B = 1; // P: màn dọc, U: một ô lưới, B: cỡ chữ câu chính
    let t = 0, age = 0, on = false, over = null, done = null, shelf = new Map(), scene = {}, veil, vg, leaving = null;

    const video = document.createElement("video");
    Object.assign(video, { muted: true, playsInline: true, preload: "auto", src: `media/videos/${D.clip.video}.mp4`, tabIndex: -1 });
    video.setAttribute("aria-hidden", "true");
    box.append(video);
    let rolling = false, stall = 0; // rolling: clip đang chạy thật, không thì vẽ bằng khung hình nhúng

    /* ----- Đo màn hình ----- */
    function measure() {
      const [w, h] = size();
      if (!w || (w === W && h === H)) return false;
      [W, H] = [w, h];
      R = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.4e6 / (W * H)));
      canvas.width = Math.round(W * R);
      canvas.height = Math.round(H * R);
      P = W / H < 0.85;
      U = P ? Math.min(W / 9, H / 17) : Math.min(W / 16, H / 9);
      B = U * (P ? 0.9 : 0.72);
      shelf = new Map();
      [veil, vg] = K.canvas(canvas.width, canvas.height);
      scene = { wall: wallPlan(), hero: heroes[P ? "tall" : "wide"], face: D.hero[P ? "tall" : "wide"].face, core: deepest(D.need.you) };
      return true;
    }
    const at = (kind, make) => shelf.get(kind) ?? (shelf.set(kind, make()), shelf.get(kind));

    /* ----- Nướng sẵn những hình hay dùng ----- */
    const blob = (color) =>
      at(`blob${color}`, () => {
        const [c, q] = K.canvas(256, 256), f = q.createRadialGradient(128, 128, 0, 128, 128, 128);
        for (let i = 0; i <= 8; i++) f.addColorStop(i / 8, `rgb(${color} / ${(Math.cos((i / 8) * PI) + 1) / 2})`);
        q.fillStyle = f;
        q.fillRect(0, 0, 256, 256);
        return c;
      });
    // Ảnh bo góc đúng cỡ sẽ vẽ. kind: "red" đơn sắc đỏ, "lift" có bóng đổ.
    function card(id, w, h, kind = "") {
      return at(`${id},${Math.round(w)},${Math.round(h)},${kind}`, () => {
        const pad = kind === "lift" ? h * 0.12 : 0, k = R * (kind === "lift" ? 1 : 1.04), [c, q] = K.canvas((w + 2 * pad) * k, (h + 2 * pad) * k), img = pics[id];
        q.scale(k, k);
        q.translate(pad, pad);
        q.imageSmoothingQuality = "high";
        const shape = () => (q.beginPath(), q.roundRect(0, 0, w, h, Math.min(w, h) * 0.075));
        if (pad) {
          q.save();
          q.shadowColor = "rgb(74 30 18 / 0.42)";
          q.shadowBlur = pad * 0.62 * k;
          q.shadowOffsetY = pad * 0.26 * k;
          shape();
          q.fillStyle = "#a06a50";
          q.fill();
          q.restore();
        }
        shape();
        q.clip();
        const f = Math.max(w / img.width, h / img.height), sw = w / f, sh = h / f;
        if (kind === "red") {
          q.fillStyle = css(RED);
          q.fillRect(0, 0, w, h);
          q.globalCompositeOperation = "luminosity";
        }
        q.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
        if (kind === "red") {
          q.globalCompositeOperation = "soft-light";
          q.fillStyle = "rgb(255 236 220 / 0.5)";
          q.fillRect(0, 0, w, h);
        }
        return Object.assign(c, { half: [w / 2 + pad, h / 2 + pad] });
      });
    }
    // Bóng đổ của một tấm giấy, nướng một lần rồi kéo giãn theo mọi cỡ: nhẹ hơn nhiều so với để canvas làm nhoè lại từng khung hình.
    const shade = () =>
      at("shade", () => {
        const [c, q] = K.canvas(240, 240);
        Object.assign(q, { shadowColor: "#4a1c0e", shadowBlur: 46, shadowOffsetX: 500 });
        q.fillRect(-456, 44, 152, 152);
        return c;
      });
    function drop(x, y, w, h, a) {
      if (a <= 0.003) return;
      const [sw, sh] = [(w * 240) / 152, (h * 240) / 152];
      g.globalAlpha = a;
      g.drawImage(shade(), x - sw / 2, y - sh / 2, sw, sh);
      g.globalAlpha = 1;
    }
    // Dán một hình đã nướng, tính từ tâm.
    function stick(c, x, y, { s = 1, rot = 0, a = 1 } = {}) {
      if (a <= 0.003 || s <= 0) return;
      const [hw, hh] = c.half;
      g.globalAlpha = a;
      if (rot) {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.drawImage(c, -hw * s, -hh * s, 2 * hw * s, 2 * hh * s);
        g.restore();
      } else g.drawImage(c, x - hw * s, y - hh * s, 2 * hw * s, 2 * hh * s);
      g.globalAlpha = 1;
    }
    // Hình thang chia lát, dùng cho những thứ dán trên tường nhìn nghiêng. Mỗi cạnh song song là [chỗ, đầu, cuối].
    function warp(src, [p0, a0, b0], [p1, a1, b1], upright, alpha = 1, n = 80) {
      if (alpha <= 0.003) return;
      const r0 = b0 - a0, r1 = b1 - a1, on = (k) => (k * r1) / lerp(r0, r1, k), w = src.width, h = src.height; // on: gần thì to, xa thì nhỏ
      const edge = (i) => clamp((Math.round(lerp(p0, p1, i / n) * R) / R - p0) / (p1 - p0)); // mép lát trùng điểm ảnh thì không hở sọc
      g.globalAlpha = alpha;
      for (let i = 0; i < n; i++) {
        const u = edge(i), v = edge(i + 1), m = (u + v) / 2, a = lerp(a0, a1, m), b = lerp(b0, b1, m), p = lerp(p0, p1, u), q = lerp(p0, p1, v), s = on(u), e = on(v);
        if (q - p < 0.01) continue;
        if (upright) g.drawImage(src, s * w, 0, (e - s) * w, h, p, a, q - p, b - a);
        else g.drawImage(src, 0, s * h, w, (e - s) * h, a, p, b - a, q - p);
      }
      g.globalAlpha = 1;
    }
    // Phủ kín khung chữ nhật bằng một tấm ảnh, giữ điểm (fx, fy) của ảnh gần giữa khung nhất có thể. Trả về cách đổi toạ độ ảnh ra màn hình.
    function cover(img, iw, ih, x, y, w, h, fx, fy, zoom = 1, alpha = 1) {
      const k = Math.max(w / iw, h / ih) * zoom, sw = w / k, sh = h / k, sx = clamp(fx * iw - sw / 2, 0, iw - sw), sy = clamp(fy * ih - sh * 0.42, 0, ih - sh);
      if (alpha > 0) {
        const f = img.width / iw;
        g.globalAlpha = alpha;
        g.drawImage(img, sx * f, sy * f, sw * f, sh * f, x, y, w, h);
        g.globalAlpha = 1;
      }
      return (u, v) => [x + (u * iw - sx) * k, y + (v * ih - sy) * k];
    }

    /* ----- Nền ----- */
    // Sớ giấy rất mịn phủ lên nền, nhờ nó các vệt chuyển màu không lộ bậc.
    const grain = () =>
      at("grain", () => {
        const [c, q] = K.canvas(256, 256), tile = q.createImageData(256, 256), d = tile.data, rand = K.random(8);
        for (let i = 0; i < d.length; i += 4) {
          const n = rand() * 2 - 1;
          d[i] = d[i + 1] = d[i + 2] = n < 0 ? 50 : 255;
          d[i + 3] = Math.abs(n) * 13;
        }
        q.putImageData(tile, 0, 0);
        return q.createPattern(c, "repeat");
      });
    function paper(c, a = 1) {
      const s = Math.max(W, H), show = a * seg(t, 0.2, 1.4) * (1 - seg(t, T.land + 0.3, T.land + 1));
      c.globalAlpha = a;
      c.fillStyle = PAPER;
      c.fillRect(0, 0, W, H);
      for (const [color, x, y, r, k, q] of [["255 158 116", 0.1, 0.08, 0.95, 0.42, 0], ["236 122 138", 0.95, 0.34, 0.85, 0.34, 2], ["255 206 138", 0.48, 1.05, 1.15, 0.5, 4]]) {
        c.globalAlpha = k * show;
        c.drawImage(blob(color), (x + 0.05 * Math.sin(t * 0.36 + q)) * W - (r * s) / 2, (y + 0.05 * Math.cos(t * 0.3 + q)) * H - (r * s) / 2, r * s, r * s);
      }
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = a;
      c.fillStyle = grain();
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.restore();
      c.globalAlpha = 1;
    }
    const wine = () =>
      at("wine", () => {
        const w = canvas.width, h = canvas.height, [c, q] = K.canvas(w, h), f = q.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.68);
        f.addColorStop(0, "#c5323a");
        f.addColorStop(0.55, css(RED));
        f.addColorStop(1, "#93191f");
        q.fillStyle = f;
        q.fillRect(0, 0, w, h);
        q.fillStyle = grain();
        q.fillRect(0, 0, w, h);
        return c;
      });

    /* ----- Chữ -----
       Hiện từng chữ từ trái sang, vừa hiện vừa đổi từ đỏ sang mực. "accent": đuôi câu giữ màu nhấn. */
    function say(text, x, y, px, { from = 0, step = 0.032, each = 0.42, out = Infinity, color = INK, start = RED, align = 0.5, accent = "", tone = RED, pop = 0, a = 1 } = {}) {
      const lines = [text].flat(), lead = px * 1.18;
      let n = 0;
      g.font = font(px);
      g.textBaseline = "alphabetic";
      lines.forEach((line, row) => {
        const m = glyphs(line), left = x - m.w * px * align, base = y + (row - (lines.length - 1) / 2) * lead + px * 0.28, last = row === lines.length - 1 ? m.list.length - [...accent].length : Infinity;
        const settled = t > from + (n + m.list.length) * step + each && t < out && !accent;
        if (settled) {
          g.globalAlpha = a;
          g.fillStyle = css(color);
          g.fillText(line, left, base);
          n += m.list.length;
          g.globalAlpha = 1;
          return;
        }
        m.list.forEach((c, i) => {
          const k = clamp((t - from - n++ * step) / each), gone = out < 99 ? seg(t, out + n * 0.008, out + n * 0.008 + 0.28) : 0, end = i >= last ? tone : color;
          if (k <= 0 || gone >= 1 || c === " ") return;
          const s = 1 + pop * (1 - E.out(k)), cx = left + m.at[i] * px, cy = base + (1 - E.out(k)) * px * 0.2 - E.in(gone) * px * 0.3;
          g.globalAlpha = Math.min(1, k * 2) * (1 - gone) * a;
          g.fillStyle = css(k < 1 ? mix(start, end, E.soft(clamp(k * 1.5 - 0.5))) : end);
          if (s === 1) return g.fillText(c, cx, cy);
          const half = ((m.at[i + 1] ?? m.w) - m.at[i]) * px * 0.5;
          g.save();
          g.translate(cx + half, cy - px * 0.3);
          g.scale(s, s);
          g.fillText(c, -half, px * 0.3);
          g.restore();
        });
      });
      g.globalAlpha = 1;
    }
    // Một chữ vẽ sẵn ra hình riêng, để kéo giãn theo phối cảnh.
    const word = (text, px) =>
      at(`word${text}${Math.round(px)}`, () => {
        const w = glyphs(text).w * px, pad = px * 0.12, k = R * 1.6, [c, q] = K.canvas((w + 2 * pad) * k, px * 1.36 * k);
        q.scale(k, k);
        q.font = font(px);
        q.fillStyle = css(INK);
        q.fillText(text, pad, px * 1.0);
        return Object.assign(c, { box: [-pad, -px, w + pad, px * 0.36] });
      });

    /* ----- 1. Trang trống hoá thành căn phòng trống ----- */
    const goneAt = () => T.dive - 0.6; // căn phòng tan đi, chỉ còn chữ "em"
    function room() {
      const k = seg(t, T.fly, T.fly + 1, E.io), out = seg(t, goneAt(), goneAt() + 0.7, E.in), grow = lerp(1, 2.4, out);
      const bw = W * (P ? 0.72 : 0.5) * grow, bh = H * (P ? 0.36 : 0.46) * grow, x0 = (W - bw) / 2, x1 = x0 + bw, y0 = (H - bh) / 2, y1 = y0 + bh;
      if (k > 0) {
        const face = (a, ...p) => {
          g.beginPath();
          for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
          g.fillStyle = `rgb(122 66 30 / ${a * k * (1 - out)})`;
          g.fill();
        };
        face(0.1, 0, H, W, H, x1, y1, x0, y1);
        face(0.055, 0, 0, x0, y0, x0, y1, 0, H);
        face(0.035, W, 0, x1, y0, x1, y1, W, H);
        g.strokeStyle = css(INK, 0.55 * (1 - out));
        g.lineWidth = Math.max(1.2, U * 0.016);
        g.beginPath();
        for (const [x, y, cx, cy] of [[x0, y0, 0, 0], [x1, y0, W, 0], [x0, y1, 0, H], [x1, y1, W, H]]) g.moveTo(x, y), g.lineTo(lerp(x, cx, k), lerp(y, cy, k));
        for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x0, y1, x1, y1], [x0, y0, x0, y1], [x1, y0, x1, y1]]) {
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          g.moveTo(lerp(mx, ax, k), lerp(my, ay, k));
          g.lineTo(lerp(mx, bx, k), lerp(my, by, k));
        }
        g.stroke();
        // Hai tấm ảnh treo lên hai vách theo từng câu
        shots(x0, x1, bh, out);
      }
      // Bốn chữ: đang là một câu thì bay về bốn bức tường
      const px = B * 1.12, rows = P ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]], fade = 1 - seg(t, T.need - 0.05, T.need + 0.45);
      if (fade <= 0) return;
      const [s0, s1] = P ? [0.3, 0.74] : [0.2, 0.8], tall = P ? 0.052 : 0.13, wide = P ? 0.24 : 0.105, wallAt = (s) => lerp(H, bh, s) * tall, floorAt = (s) => lerp(W, bw, s) * wide;
      const walls = [
        [[lerp(0, x0, 0.16), H / 2 - wallAt(0.16), H / 2 + wallAt(0.16)], [lerp(0, x0, 0.84), H / 2 - wallAt(0.84), H / 2 + wallAt(0.84)], true],
        [[lerp(0, y0, s0), W / 2 - floorAt(s0), W / 2 + floorAt(s0)], [lerp(0, y0, s1), W / 2 - floorAt(s1), W / 2 + floorAt(s1)], false],
        [[lerp(H, y1, s1), W / 2 - floorAt(s1), W / 2 + floorAt(s1)], [lerp(H, y1, s0), W / 2 - floorAt(s0), W / 2 + floorAt(s0)], false],
        [[lerp(W, x1, 0.84), H / 2 - wallAt(0.84), H / 2 + wallAt(0.84)], [lerp(W, x1, 0.16), H / 2 - wallAt(0.16), H / 2 + wallAt(0.16)], true],
      ];
      let n = 0;
      rows.forEach((row, r) => {
        const line = row.map((i) => D.empty[i]).join(" "), m = glyphs(line), left = W / 2 - (m.w * px) / 2, base = H / 2 + (r - (rows.length - 1) / 2) * px * 1.18 + px * 0.28;
        let skip = 0;
        for (const i of row) {
          const text = D.empty[i], x = left + m.at[skip] * px, go = seg(t, T.fly + i * 0.05, T.fly + 0.85 + i * 0.05, E.io);
          if (go <= 0) say(text, x, base - px * 0.28, px, { from: T.empty + n * 0.04, step: 0.04, align: 0 });
          else {
            const c = word(text, px), [l, u, e, b] = c.box, [end0, end1, upright] = walls[i];
            const flat0 = upright ? [x + l, base + u, base + b] : [base + u, x + l, x + e], flat1 = upright ? [x + e, base + u, base + b] : [base + b, x + l, x + e];
            const blend = (a, z) => a.map((v, j) => lerp(v, z[j], go));
            warp(c, blend(flat0, end0), blend(flat1, end1), upright, fade);
          }
          skip += [...text].length + 1;
          n += [...text].length + 1;
        }
      });
    }
    const swapAt = (i) => T.need + 0.42 + i * T.swap;
    function shots(x0, x1, bh, out) {
      D.need.shots.forEach((id, i) => {
        const k = seg(t, swapAt(i) + 0.12, swapAt(i) + 0.75, E.out), side = i ? 1 : -1, a = Math.min(1, k * 2) * (1 - seg(out, 0.1, 0.7));
        if (k <= 0) return;
        if (P) {
          const h = H * 0.235, c = card(id, h * 0.75, h, "lift");
          return stick(c, W / 2 + side * W * 0.16, H / 2 + side * (H * 0.325 + (1 - k) * H * 0.05), { s: lerp(0.82, 1, k) * lerp(1, 1.5, out), rot: side * 0.05, a });
        }
        const X = (s) => (i ? lerp(W, x1, s) : lerp(0, x0, s)), Y = (s) => lerp(H, bh, s) * 0.29 * lerp(0.86, 1, k), h = H * 0.6, c = card(id, h * 0.75, h), near = 0.22 - (1 - k) * 0.12, far = 0.8 - (1 - k) * 0.12;
        const e = [near, far].map((s) => [X(s), H / 2 - Y(s), H / 2 + Y(s)]);
        warp(c, i ? e[1] : e[0], i ? e[0] : e[1], true, a, 110);
      });
    }

    /* ----- 2. "Chỉ cần ..." ----- */
    const NEED = 0.94, YOU = 1.42; // cỡ chữ của câu này; riêng "em" phóng to tới cỡ YOU rồi mới lao vào
    function need() {
      const list = [...D.need.swap, D.need.you], px = B * NEED, head = D.need.say, hw = glyphs(`${head} `).w * px, wide = (i) => glyphs(list[i]).w * px, last = list.length - 1;
      const y = H / 2 - (P ? px * 0.62 : 0), y2 = P ? y + px * 1.24 : y, solo = seg(t, goneAt(), T.dive, E.io);
      let left = W / 2 - (hw + wide(0)) / 2;
      for (let i = 1; i <= last; i++) left = lerp(left, W / 2 - (hw + wide(i)) / 2, seg(t, swapAt(i), swapAt(i) + 0.42, E.io));
      say(head, P ? W / 2 : left, y, px, { from: T.need, align: P ? 0.5 : 0, out: goneAt() });
      list.forEach((text, i) => {
        const end = i < last ? swapAt(i + 1) - 0.06 : Infinity, cx = P ? W / 2 : left + hw + wide(i) / 2;
        if (i < last) return say(text, cx, y2, px, { from: swapAt(i), step: 0.022, each: 0.36, out: end });
        const big = B * lerp(NEED, YOU, solo);
        say(text, lerp(cx, W / 2, solo), lerp(y2, H / 2, solo), big, { from: swapAt(i), each: 0.4, color: RED });
      });
    }

    /* ----- 3. Lao xuyên qua chữ "em" vào bức tường ảnh ----- */
    function wallPlan() {
      const cols = P ? 4 : W / H > 1.5 ? 8 : 7, gap = U * (P ? 0.16 : 0.15), w = (W * (P ? 1.16 : 1.1) - gap * (cols - 1)) / cols, rowsUp = Math.ceil((H * 0.68) / (w * 1.34)), rand = K.random(6), spots = [];
      // Ảnh đầu danh sách nằm gần giữa nhất.
      const order = [];
      for (let r = -rowsUp; r <= rowsUp; r++) for (let c = 0; c < cols; c++) order.push({ r, c, far: Math.hypot((c - (cols - 1) / 2) * w, r * w * 1.33) });
      order.sort((a, b) => a.far - b.far);
      order.forEach((s, i) => (s.id = D.wall[i % D.wall.length]));
      for (let c = 0; c < cols; c++) {
        const mine = order.filter((s) => s.c === c).sort((a, b) => a.r - b.r), tall = (s) => (w * pics[s.id].height) / pics[s.id].width, mid = mine.findIndex((s) => s.r === 0), x = (c - (cols - 1) / 2) * (w + gap), slide = (rand() - 0.5) * w * 0.9;
        let y = slide;
        for (let i = mid; i < mine.length; i++) (mine[i].y = y + (i === mid ? 0 : tall(mine[i]) / 2)), (y = mine[i].y + tall(mine[i]) / 2 + gap);
        y = slide - tall(mine[mid]) / 2 - gap;
        for (let i = mid - 1; i >= 0; i--) (mine[i].y = y - tall(mine[i]) / 2), (y = mine[i].y - tall(mine[i]) / 2 - gap);
        for (const s of mine) spots.push(Object.assign(s, { x, w, h: tall(s), side: s.y < 0 ? -1 : 1, near: Math.hypot(x / W, s.y / H) }));
      }
      // Cần dời bao nhiêu để hở ra một khoảng cho câu chữ
      const lines = fold(D.look, B * 1.2, W * 0.86), room = (lines.length * 1.18 + 1.15) * B * 1.2;
      for (const s of spots) {
        const group = spots.filter((o) => o.c === s.c && o.side === s.side), edge = Math.min(...group.map((o) => o.side * o.y - o.h / 2));
        s.shift = s.side * Math.max(0, room / 2 - edge + (s.c % 2) * U * 0.22);
      }
      return { spots, lines };
    }
    function wall() {
      if (t < T.open) paper(g);
      g.globalAlpha = 1 - seg(t, T.open + 0.05, T.open + 1);
      g.fillStyle = "#7c171d";
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      const z = lerp(0.7, 1, seg(t, T.dive + 0.1, T.open + 0.7, E.out));
      for (const s of scene.wall.spots) {
        const tint = seg(t, T.open + 0.05 + s.near * 0.85, T.open + 0.5 + s.near * 0.85), late = Math.abs(s.x / W) * 0.22;
        const part = seg(t, T.part + late, T.part + 0.8 + late, E.io), leave = seg(t, T.find + late * 0.5, T.find + 0.75 + late * 0.5, E.in);
        const drift = (s.c % 2 ? 1 : -1) * U * 0.14 * (t - T.open - 1) * (1 - part), x = W / 2 + s.x * z, y = H / 2 + (s.y + drift + s.shift * part + s.side * H * 0.75 * leave) * z, h = (s.h * z) / 2;
        if (y + h < 0 || y - h > H || leave >= 1) continue;
        const pop = 1 + 0.05 * Math.sin(PI * tint);
        if (tint < 1) stick(card(s.id, s.w, s.h, "red"), x, y, { s: z * pop });
        if (tint > 0) stick(card(s.id, s.w, s.h), x, y, { s: z * pop, a: tint });
      }
      say(scene.wall.lines, W / 2, H / 2, B * 1.2, { from: T.part + 0.42, step: 0.034, out: T.find, accent: D.need.you });
    }
    function dive() {
      const k = clamp((t - T.dive) / (T.open - T.dive));
      if (k >= 1) return;
      const px = B * YOU, { core } = scene, m = glyphs(D.need.you), far = (1.12 * Math.hypot(W, H)) / 2 / (core.r * px), s = Math.exp(Math.log(far) * k ** 1.5), go = E.out(k);
      const fx = lerp(W / 2 + (core.x - m.w / 2) * px, W / 2, go), fy = lerp(H / 2 + (0.28 + core.y) * px, H / 2, go), x = fx - core.x * px * s, y = fy - core.y * px * s;
      // Tấm giấy khoét thủng hình chữ, qua lỗ thủng thấy bức tường ảnh.
      vg.setTransform(R, 0, 0, R, 0, 0);
      paper(vg);
      const cutOut = (c, how, fill) => {
        c.save();
        c.globalCompositeOperation = how;
        c.fillStyle = fill;
        c.translate(x, y);
        c.scale(s, s);
        c.font = font(px);
        c.fillText(D.need.you, 0, 0);
        c.restore();
      };
      cutOut(vg, "destination-out", "#000");
      g.drawImage(veil, 0, 0, W, H);
      const still = 1 - seg(k, 0.02, 0.5);
      if (still > 0) cutOut(g, "source-over", css(RED, still));
    }

    /* ----- 4. Ô tìm kiếm ----- */
    function pill(x, y, w, h, fill, r = h / 2) {
      g.beginPath();
      g.roundRect(x - w / 2, y - h / 2, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
      if (fill) (g.fillStyle = fill), g.fill();
    }
    const grid = () =>
      at("grid", () => {
        const pick = D.smile, me = D.hero[P ? "tall" : "wide"].id;
        const h = P ? H * 0.262 : Math.min(H * 0.43, W * 0.235), w = h * 0.75, gap = U * (P ? 0.28 : 0.3), ids = P ? [pick[0], me, pick[1], pick[2]] : [pick[0], pick[1], me, pick[2], pick[3]], cols = P ? 2 : 5;
        return ids.map((id, i) => ({ id, w, h, me: id === me && i === (P ? 1 : 2), x: W / 2 + ((i % cols) - (cols - 1) / 2) * (w + gap), y: H * (P ? 0.465 : 0.63) + Math.floor(i / cols) * (h + gap) }));
      });
    const chosen = () => grid().find((s) => s.me);
    function find() {
      const q = D.find.query, px = Math.min(B * 0.86, (W * 0.92) / (glyphs(q).w + 2.85)), w = (glyphs(q).w + 2.85) * px, h = px * 2.05, open = seg(t, T.find + 0.35, T.find + 0.95, E.out), up = seg(t, T.count - 0.15, T.grid + 0.15, E.io), go = seg(t, T.click + 0.05, T.click + 0.5);
      if (open <= 0) return;
      const y = lerp(H * 0.5, H * (P ? 0.13 : 0.16), up) - go * H * 0.05, a = 1 - go;
      g.globalAlpha = Math.min(1, open * 2) * a;
      g.save();
      g.shadowColor = "rgb(110 52 28 / 0.22)";
      g.shadowBlur = px * 0.8 * R;
      g.shadowOffsetY = px * 0.2 * R;
      pill(W / 2, y, lerp(h, w, open), h, "#fffaf0");
      g.restore();
      g.lineWidth = Math.max(1.5, U * 0.028);
      g.strokeStyle = css(INK, 0.9);
      g.stroke();
      // Kính lúp
      const ix = W / 2 - lerp(h, w, open) / 2 + h * 0.52, r = px * 0.27;
      g.beginPath();
      g.arc(ix, y - r * 0.2, r, 0, 7);
      g.moveTo(ix + r * 0.75, y + r * 0.55);
      g.lineTo(ix + r * 1.6, y + r * 1.4);
      g.lineWidth = px * 0.085;
      g.lineCap = "round";
      g.strokeStyle = css(RED);
      g.stroke();
      // Gõ từng chữ
      const m = glyphs(q), n = clamp(Math.floor((t - T.find - 0.75) / 0.06), 0, m.list.length), left = ix + px * 0.78;
      g.font = font(px);
      g.fillStyle = css(INK);
      g.fillText(m.list.slice(0, n).join(""), left, y + px * 0.29);
      if (t > T.find + 0.65 && (n < m.list.length || (t * 1.9) % 1 < 0.5)) g.fillStyle = css(RED), g.fillRect(left + (m.at[n] ?? m.w) * px + px * 0.05, y - px * 0.46, Math.max(2, px * 0.06), px * 0.92);
      g.globalAlpha = 1;
      // Tám tỷ người rút dần còn một
      const from = T.find + 0.7, k = seg(t, from + 0.35, T.grid, E.line), many = Math.exp(lerp(Math.log(D.find.many), 0, k ** 1.25)), unit = Math.min(3, Math.floor(Math.log10(many * 1.0001) / 3)), hit = seg(t, T.grid, T.grid + 0.35, E.line);
      if (t > from) {
        const size = px * 0.94 * (1 + 0.14 * Math.sin(PI * hit)), label = k < 1 ? `${Math.max(2, Math.floor((many * 1.0001) / 1000 ** unit))} ${D.find.units[unit]}` : D.find.one;
        g.font = font(size);
        g.textAlign = "center";
        g.globalAlpha = seg(t, from, from + 0.2) * a;
        g.fillStyle = css(mix(INK, RED, hit ? 1 : 0));
        g.fillText(label, W / 2, y + h / 2 + px * 1.32);
        g.textAlign = "left";
        g.globalAlpha = 1;
      }
      grid().forEach((s, i) => {
        const k = seg(t, T.grid + 0.2 + i * 0.08, T.grid + 0.72 + i * 0.08, E.line);
        if (k <= 0 || (s.me && t > T.click)) return;
        const press = s.me ? 0.05 * seg(t, T.click - 0.12, T.click, E.soft) : 0;
        stick(card(s.id, s.w, s.h, "lift"), s.x + Math.sign(s.x - chosen().x) * go * W * 0.12, s.y + (1 - E.out(k)) * U * 0.7, { s: lerp(0.8, 1, E.back(k)) - press, a: Math.min(1, k * 2.4) * (1 - go) });
      });
      const s = chosen();
      pointer(0, [W * 1.04, H * 1.04], [s.x + s.w * 0.12, s.y + s.h * 0.16], T.click - 1.15, T.click - 0.16, T.click, T.click + 0.3);
    }
    // Con trỏ có tên: đi từ a tới b, bấm lúc "press", rồi mờ đi lúc "gone".
    function pointer(who, a, b, from, to, press, gone) {
      const k = seg(t, from, to, E.io), fade = seg(t, from, from + 0.2) * (1 - seg(t, gone, gone + 0.25)), s = U * (P ? 0.72 : 0.6) * (1 - 0.2 * Math.sin(PI * seg(t, press - 0.14, press + 0.16, E.line))), color = who ? ROSE : BLUE;
      if (fade <= 0) return;
      g.save();
      g.globalAlpha = fade;
      g.translate(lerp(a[0], b[0], k), lerp(a[1], b[1], k));
      g.scale(s, s);
      g.beginPath();
      for (const [x, y] of [[0, 0], [0.05, 1.02], [0.3, 0.78], [0.72, 0.74]]) g.lineTo(x, y);
      g.closePath();
      g.lineJoin = "round";
      g.shadowColor = "rgb(40 16 10 / 0.35)";
      g.shadowBlur = 0.3 * s * R;
      g.shadowOffsetY = 0.1 * s * R;
      g.lineWidth = 0.2;
      g.strokeStyle = "#fff";
      g.stroke();
      g.shadowColor = "transparent";
      g.fillStyle = color;
      g.fill();
      const name = D.names[who], w = glyphs(name).w * 0.56 + 0.62;
      g.beginPath();
      g.roundRect(0.56, 0.86, w, 0.86, 0.43);
      g.strokeStyle = "#fff";
      g.lineWidth = 0.09;
      g.stroke();
      g.fill();
      g.font = font(0.56 * 100);
      g.scale(0.01, 0.01);
      g.fillStyle = "#fff";
      g.fillText(name, 87, 148);
      g.restore();
    }

    /* ----- 5. Khung ngắm ----- */
    const haze = () =>
      at("haze", () => {
        // Thu nhỏ từng nấc rồi phóng lại: nhoè mịn mà không cần bộ lọc.
        let from = scene.hero, w = from.width, h = from.height;
        const steps = [2, 4, 8, 16, 28, 14, 7, 4];
        for (const f of steps) {
          const [c, q] = K.canvas(w / f, h / f);
          q.imageSmoothingQuality = "high";
          for (const [dx, dy, a] of [[0, 0, 1], [1, 0, 0.5], [0, 1, 0.33]]) (q.globalAlpha = a), q.drawImage(from, dx * 0.7, dy * 0.7, c.width, c.height);
          from = c;
        }
        return from;
      });
    // Tấm được bấm vào: nở ra đầy màn hình, về sau thu lại thành một tấm trong dải ảnh.
    function hero() {
      const s = chosen(), k = seg(t, T.click, T.click + 0.95, E.io), [fx, fy, fw, fh] = scene.face, img = scene.hero, cx = fx + fw / 2, cy = fy + fh / 2;
      const back = seg(t, T.trips, T.trips + 0.85, E.io), r = ribbon(), x = lerp(lerp(s.x, W / 2, k), r.x, back), y = lerp(lerp(s.y, H / 2, k), r.y, back), w = lerp(lerp(s.w * 0.95, W, k), r.w, back), h = lerp(lerp(s.h * 0.95, H, k), r.h, back), round = Math.min(s.w, s.h) * 0.075 * Math.max(1 - k, back);
      const blur = seg(t, T.click + 0.2, T.click + 0.85) * (1 - seg(t, T.lock - 0.04, T.lock + 0.5)), zoom = 1 + 0.07 * seg(t, T.click + 0.4, T.trips, E.line) * (1 - back);
      g.save();
      g.translate(x, y);
      g.rotate(r.rot * back);
      if (round > 0.5) pill(0, 0, w, h, null, round), g.clip();
      const to = cover(img, img.width, img.height, -w / 2, -h / 2, w, h, cx, cy, zoom, blur < 1 ? 1 : 0);
      if (blur > 0) cover(haze(), img.width, img.height, -w / 2, -h / 2, w, h, cx, cy, zoom, blur);
      const dark = (0.16 + 0.2 * blur) * k * (1 - back);
      if (dark > 0.004) {
        const f = P ? g.createLinearGradient(0, h * 0.02, 0, h * 0.42) : g.createLinearGradient(-w * 0.12, 0, -w * 0.46, 0);
        f.addColorStop(0, "rgb(26 10 6 / 0)");
        f.addColorStop(1, `rgb(26 10 6 / ${dark * 2.2})`);
        g.fillStyle = `rgb(26 10 6 / ${0.2 * blur * k})`;
        g.fillRect(-w / 2, -h / 2, w, h);
        g.fillStyle = f;
        g.fillRect(-w / 2, -h / 2, w, h);
      }
      g.restore();
      if (t > T.aim - 0.75 && back < 1) {
        const map = (u, v) => ((p) => [p[0] + W / 2, p[1] + H / 2])(to(u, v)), a = map(fx, fy), b = map(fx + fw, fy + fh);
        aim([a[0], a[1], b[0], b[1]], 1 - seg(t, T.trips - 0.2, T.trips + 0.05));
      }
    }
    function aim(face, a) {
      const px = B * 1.12, [head, you] = D.focus, hw = glyphs(`${head} `).w * px + px * 0.34, ew = glyphs(you).w * px, left = P ? W / 2 - (hw + ew) / 2 : W * 0.075, y = H * (P ? 0.8 : 0.52);
      const hop = seg(t, T.lock - 0.62, T.lock, E.io), show = seg(t, T.aim, T.aim + 0.3, E.out), fit = 1 + 0.55 * (1 - show) + 0.05 * Math.sin(PI * seg(t, T.lock, T.lock + 0.25, E.line)), pad = px * 0.36, warm = [255, 170, 160];
      say(head, P ? lerp(left, (W - glyphs(head).w * px) / 2, hop) : left, y, px, { from: T.aim - 0.7, color: CREAM, start: warm, align: 0, a });
      const home = [left + hw - pad, y - px * 0.62, left + hw + ew + pad, y + px * 0.62], now = home.map((v, i) => lerp(v, face[i], hop)), cx = (now[0] + now[2]) / 2, cy = (now[1] + now[3]) / 2, w = (now[2] - now[0]) * fit, h = (now[3] - now[1]) * fit;
      const drop = seg(hop, 0.5, 1), ey = lerp(cy, cy + (now[3] - now[1]) / 2 + px * 0.86, drop), tag = seg(t, T.lock - 0.1, T.lock + 0.3, E.line);
      if (tag > 0) {
        g.globalAlpha = Math.min(1, tag * 3) * a;
        pill(cx, ey, (ew + px * 0.9) * E.back(tag), px * 1.18 * E.back(tag), css(RED));
        g.globalAlpha = 1;
      }
      say(you, cx, ey, px * lerp(1, 0.9, hop), { from: T.aim - 0.35, color: CREAM, start: warm, a });
      if (show <= 0) return;
      const l = Math.min(w, h) * 0.24, lit = seg(t, T.lock, T.lock + 0.12);
      g.globalAlpha = Math.min(1, show * 1.5) * a * (t > T.lock && t < T.lock + 0.34 && Math.floor((t - T.lock) / 0.085) % 2 ? 0.25 : 1);
      g.strokeStyle = css(mix([255, 255, 255], [255, 214, 96], lit));
      g.lineWidth = Math.max(2.5, U * 0.05);
      g.lineCap = g.lineJoin = "round";
      g.shadowColor = "rgb(20 8 4 / 0.45)";
      g.shadowBlur = U * 0.12 * R;
      g.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = cx + (sx * w) / 2, y0 = cy + (sy * h) / 2;
        g.moveTo(x - sx * l, y0);
        g.lineTo(x, y0);
        g.lineTo(x, y0 - sy * l);
      }
      g.stroke();
      g.shadowColor = "transparent";
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }

    /* ----- 6. Dải ảnh những chuyến đi ----- */
    const belt = () =>
      at("belt", () => {
        const h = P ? H * 0.255 : H * 0.42, gap = U * (P ? 0.26 : 0.28), rot = P ? -0.42 : -0.235, first = h * 0.75;
        let s = 0, before = first;
        const cards = D.road.map((id) => {
          const w = (h * pics[id].width) / pics[id].height;
          s -= before / 2 + gap + w / 2;
          before = w;
          return { id, w, h, s };
        });
        return { h, rot, first, cards };
      });
    const flow = () => {
      const a = Math.max(0, t - T.trips - 0.35);
      return (P ? 1.02 : 0.42) * W * (a - 0.45 * (1 - Math.exp(-a / 0.45))) + W * (P ? 3 : 1.7) * seg(t, T.keep - 0.62, T.keep + 0.12, E.in);
    };
    // Tấm đi đầu dải ảnh, chính là tấm vừa lấy nét xong.
    function ribbon() {
      const { h, rot, first } = belt(), d = flow();
      return { x: W / 2 + d * Math.cos(rot), y: H / 2 + d * Math.sin(rot), w: first, h, rot };
    }
    function trips() {
      const { rot, cards } = belt(), d = flow(), near = 1 - seg(t, T.trips + 0.1, T.trips + 1.1, E.out), px = B * 1.2, out = T.keep - 0.5;
      say(D.trips[0], W * (P ? 0.09 : 0.075), H * 0.17, px, { from: T.trips + 0.7, align: 0, out });
      say(D.trips[1], W * (P ? 0.91 : 0.925), H * (P ? 0.85 : 0.86), px, { from: T.trips + 1.15, align: 1, out: out + 0.05 });
      for (const c of cards) {
        const s = c.s + d - near * W * 0.5, x = W / 2 + s * Math.cos(rot), y = H / 2 + s * Math.sin(rot);
        if (x < -c.h || x > W + c.h) continue;
        stick(card(c.id, c.w, c.h, "lift"), x, y, { rot });
      }
    }

    /* ----- 7. Nút "Giữ" ----- */
    function keep() {
      const [head, rest] = D.keep, all = glyphs(`${head} ${rest}`).w, lone = all * B * 1.2 > W * 0.86, px = Math.min(B * 1.2, (W * 0.86) / (lone ? glyphs(rest).w : all)), w0 = glyphs(head).w * px, line = all * px, from = T.keep + 0.05;
      const x0 = lone ? W / 2 : W / 2 - line / 2 + w0 / 2, y0 = H / 2 - (lone ? px * 0.62 : 0), grow = seg(t, T.button, T.button + 0.42, E.line), mid = seg(t, T.button + 0.4, T.button + 1.05, E.io), x = lerp(x0, W / 2, mid), y = lerp(y0, H / 2, mid);
      const push = Math.sin(PI * 0.5 * seg(t, T.press - 0.13, T.press, E.soft)) * (1 - seg(t, T.press, T.press + 0.12)), s = lerp(1, 1.75, mid) * (1 - 0.1 * push), flood = seg(t, T.press + 0.06, T.press + 0.72, E.io);
      if (flood >= 1) return;
      if (lone) say(rest, W / 2, y0 + px * 1.24, px, { from: from + 0.16, out: T.button - 0.14 });
      else say(rest, W / 2 - line / 2 + glyphs(`${head} `).w * px, y0, px, { from: from + 0.16, align: 0, out: T.button - 0.14 });
      const bw = (w0 + px * 1.35) * s, bh = px * 1.75 * s;
      if (grow > 0) {
        const k = E.back(grow), w = lerp(lerp(w0 * 0.8, bw, k), W * 1.3, flood), h = lerp(lerp(px * 0.5, bh, k), H * 1.3, flood);
        g.save();
        g.globalAlpha = Math.min(1, grow * 5);
        g.shadowColor = `rgb(130 20 24 / ${0.4 * (1 - push) * (1 - flood)})`;
        g.shadowBlur = px * 0.9 * R;
        g.shadowOffsetY = px * 0.28 * R;
        pill(x, y, w, h, css(RED), lerp(bh / 2, U, flood));
        g.restore();
      }
      say(head, x, y, px * s, { from, color: mix(INK, CREAM, clamp(grow * 5)), a: 1 - seg(flood, 0.05, 0.4) });
      const come = T.button + 0.5, land = T.press - 0.16, gone = T.press + 0.14, B2 = [(w0 + px * 1.35) * 1.75, px * 1.75 * 1.75];
      pointer(0, [-W * 0.08, H * 0.92], [W / 2 - B2[0] * 0.3, H / 2 + B2[1] * 0.18], come, land, T.press, gone);
      pointer(1, [W * 1.04, H * (P ? 0.86 : 0.98)], [W / 2 + B2[0] * 0.24, H / 2 + B2[1] * 0.22], come + 0.08, land, T.press, gone);
    }

    /* ----- 8. Màu đỏ gom lại thành bìa sách ----- */
    const RING = {
      wide: [[0.105, 0.23], [0.3, 0.165], [0.505, 0.15], [0.71, 0.165], [0.9, 0.24], [0.915, 0.66], [0.72, 0.84], [0.5, 0.86], [0.285, 0.84], [0.09, 0.67]],
      tall: [[0.2, 0.12], [0.56, 0.1], [0.88, 0.15], [0.13, 0.305], [0.85, 0.33], [0.15, 0.66], [0.87, 0.7], [0.25, 0.87], [0.6, 0.895], [0.92, 0.88]],
    };
    const tome = () =>
      at("tome", () => {
        // Bìa y như cuốn sách 3D: da đỏ, khung và chữ mạ vàng lấy từ đúng cái khuôn đó.
        const stamp = bind(), h = H * (P ? 0.4 : 0.52), w = (h * stamp.width) / stamp.height, k = R * 1.05, [c, q] = K.canvas(w * k, h * k, true), n = c.width, m = c.height;
        q.drawImage(stamp, 0, 0, n, m);
        const pixels = q.getImageData(0, 0, n, m), d = pixels.data, rand = K.random(3);
        for (let i = 0; i < d.length; i += 4) {
          const x = ((i / 4) % n) / n, y = Math.floor(i / 4 / n) / m, gold = d[i] / 255, press = d[i + 2] / 255, edge = Math.min(x, 1 - x, y, 1 - y), grit = (rand() - 0.5) * 10;
          const shade = (0.86 + 0.2 * (1 - y) + 0.1 * Math.sin(x * 3)) * (0.82 + 0.18 * clamp(edge / 0.05)) * (1 - 0.22 * press) * (Math.abs(x - 0.075) < 0.006 ? 0.72 : 1), glow = 0.86 + 0.2 * Math.sin((x * 1.4 + y) * 5 + 0.6);
          for (const [j, leather, foil] of [[0, 166, 240], [1, 33, 205], [2, 40, 126]]) d[i + j] = clamp(lerp(leather * shade + grit, foil * glow, gold), 0, 255);
          d[i + 3] = 255;
        }
        q.putImageData(pixels, 0, 0);
        return Object.assign(c, { half: [w / 2, h / 2], at: [W / 2, H * (P ? 0.42 : 0.43)] });
      });
    function gather() {
      const book = tome(), [hw, hh] = book.half, [bx, by] = book.at, k = seg(t, T.shut + 0.3, T.shut + 1.02, E.io), art = seg(t, T.shut + 0.72, T.shut + 1.05), pop = 1 + 0.045 * Math.sin(PI * seg(t, T.shut + 1.02, T.shut + 1.3, E.line));
      const flip = seg(t, T.pull, T.pull + 0.62, E.io);
      if (k > 0 && t < T.pull + 1.1) {
        // Nền đỏ co từ kín màn hình về đúng khổ cuốn sách.
        const w = lerp(W * 1.02, 2 * hw, k) * pop, h = lerp(H * 1.02, 2 * hh, k) * pop, x = lerp(W / 2, bx, k), y = lerp(H / 2, by, k), away = seg(t, T.pull + 0.55, T.pull + 1);
        drop(x, y + U * 0.16, w * 1.02, h, 0.62 * seg(k, 0.6, 1) * (1 - away));
        g.globalAlpha = 1 - away;
        pill(x, y, w, h, flip > 0 ? "#f7ecd8" : css(RED), U * 0.08 * k);
        if (flip > 0) {
          // Bìa mở sang trái quanh gáy, bên dưới là trang giấy có tấm còn thiếu.
          const c = Math.cos(PI * flip), rise = Math.sin(PI * flip) * h * 0.13, edge = x - w / 2 + w * c, e0 = [x - w / 2, y - h / 2, y + h / 2], e1 = [edge, y - h / 2 - rise, y + h / 2 + rise];
          const cover = () => {
            if (c > 0.01) return warp(book, e0, e1, true, 1 - away, 60);
            g.globalAlpha = 1 - away;
            g.beginPath();
            g.moveTo(e0[0], e0[1]), g.lineTo(e1[0], e1[1]), g.lineTo(e1[0], e1[2]), g.lineTo(e0[0], e0[2]);
            g.fillStyle = "#e9d8ba";
            g.fill();
          };
          g.globalAlpha = 1;
          if (c > 0) clipCard(), cover();
          else cover(), (g.globalAlpha = 1), clipCard();
        } else {
          stick(Object.assign(wine(), { half: [w / 2, h / 2] }), x, y, { a: 1 - art });
          if (art > 0) stick(book, x, y, { s: pop, a: art });
        }
        g.globalAlpha = 1;
      } else if (k <= 0) g.drawImage(wine(), 0, 0, W, H);

      const h = P ? H * 0.17 : H * 0.295;
      D.around.forEach((id, i) => {
        const [px, py] = RING[P ? "tall" : "wide"][i % 10], from = T.gather + 0.3 + ((i * 7) % 10) * 0.075, k = seg(t, from, from + 0.55, E.line), suck = seg(t, T.shut + ((i * 3) % 10) * 0.035, T.shut + 0.62 + ((i * 3) % 10) * 0.035, E.in);
        if (k <= 0 || suck >= 1) return;
        const away = 1 + 0.016 * (t - from), x = W / 2 + (px - 0.5) * W * away, y = H / 2 + (py - 0.5) * H * away, rot = (((i * 5) % 7) - 3) * 0.035;
        stick(card(id, h * 0.75, h, "lift"), lerp(x, bx, suck), lerp(y, by, suck), { s: E.back(k) * lerp(1, 0.22, suck), rot: rot * (1 - suck), a: Math.min(1, k * 3) * (1 - seg(suck, 0.85, 1)) });
      });
      const px = B * 1.2;
      say(fold(D.gather, px, W * 0.84), W / 2, H / 2, px, { from: T.gather + 0.02, color: CREAM, start: [255, 150, 140], out: T.shut - 0.1 });
      say(D.missing, W / 2, P ? by + hh + B * 1.7 : H * 0.86, Math.min(B * 1.1, (W * 0.86) / glyphs(D.missing).w), { from: T.missing, out: T.pull + 0.1 });
    }

    /* ----- 9. Bảo bắn tim -----
       Khung hình của clip (F) đi qua bốn chỗ: nằm trong sách, giữa màn hình, phóng to sát mép, rồi về trang giấy. */
    const SPOT = {
      get book() {
        const { half, at: [x, y] } = tome(), h = half[1] * 1.36;
        return { x, y: y - half[1] * 0.05, w: (h * 9) / 16, h, rot: 0 };
      },
      get mid() {
        const h = P ? Math.min(H * 0.56, W * 1.24) : H * 0.74;
        return P ? { x: W / 2, y: H * 0.6, w: (h * 9) / 16, h, rot: 0 } : { x: W * 0.72, y: H * 0.485, w: (h * 9) / 16, h, rot: 0.022 };
      },
      get big() {
        const h = P ? (W * 1.03 * 16) / 9 : H * 1.22, w = (h * 9) / 16;
        return { x: P ? W / 2 : W - w / 2 + 2, y: H - h / 2 + (P ? 3 : H * 0.03), w, h, rot: 0 };
      },
    };
    const blend = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k), rot: lerp(a.rot, b.rot, k) });
    let goal = null; // chỗ của tấm ảnh trên trang sách, nhớ lại lần đo gần nhất
    function frameSpot() {
      if (t < BEAT + 0.1) return blend(SPOT.book, SPOT.mid, seg(t, T.pull + 0.42, T.clip + 0.4, E.io));
      if (t < T.land) return blend(SPOT.mid, SPOT.big, E.back(clamp((t - BEAT - 0.1) / 0.8)));
      return blend(SPOT.big, (goal = target() ?? goal ?? SPOT.mid), seg(t, T.land + 0.12, T.land + 1.08, E.io));
    }
    // Vẽ clip vào khung chữ nhật quanh gốc toạ độ, nâng sáng lên cho hợp với phần còn lại.
    function picture(w, h) {
      const now = clamp(t - T.clip, 0, 3.58);
      if (rolling || (video.readyState > 1 && Math.abs(video.currentTime - now) < 0.05)) {
        g.drawImage(video, -w / 2, -h / 2, w, h);
        g.globalCompositeOperation = "color-dodge";
        g.fillStyle = "rgb(76 68 58)";
        g.fillRect(-w / 2, -h / 2, w, h);
        g.globalCompositeOperation = "source-over";
      } else {
        const i = clamp(Math.floor(now * live.fps), 0, live.count - 1);
        g.drawImage(live.sheet, (i % live.cols) * live.w, Math.floor(i / live.cols) * live.h, live.w, live.h, -w / 2, -h / 2, w, h);
      }
    }
    function clipCard(shadow = 1) {
      const F = frameSpot(), side = MOUNT.side * F.w, foot = MOUNT.foot * F.w;
      g.save();
      g.translate(F.x, F.y);
      g.rotate(F.rot);
      drop(0, (foot - side) / 2 + F.w * 0.035, F.w + 2 * side, F.h + side + foot, 0.55 * shadow);
      g.fillStyle = "#fbf5e8";
      g.fillRect(-F.w / 2 - side, -F.h / 2 - side, F.w + 2 * side, F.h + side + foot);
      picture(F.w, F.h);
      g.restore();
      return F;
    }
    // Trái tim nằm đâu trên màn hình khi khung hình đang ở F.
    function tipOf(F) {
      const x = (D.clip.tip[0] - 0.5) * F.w, y = (D.clip.tip[1] - 0.5) * F.h, c = Math.cos(F.rot), s = Math.sin(F.rot);
      return [F.x + x * c - y * s, F.y + x * s + y * c];
    }
    function person(F, a = 1) {
      const [bx, by, bw, bh] = cut.box, last = frames.length - 1, n = Math.max(0, (t - T.clip) * cut.fps - cut.first);
      // Hết clip thì đi tới đi lui trong mấy khung cuối, để người vẫn còn cử động.
      const loop = 14, over = (n - last) * 0.55, i = n <= last ? n : last - (loop - Math.abs((over % (2 * loop)) - loop));
      g.save();
      g.globalAlpha = a;
      g.translate(F.x, F.y);
      g.rotate(F.rot);
      g.drawImage(frames[clamp(Math.round(i), 0, last)], (bx - 0.5) * F.w, (by - 0.5) * F.h, bw * F.w, bh * F.h);
      g.restore();
    }
    const rand = K.random(27), sparks = Array.from({ length: 54 }, (_, i) => ({ a: rand() * 2 * PI, v: 0.35 + 0.75 * rand(), s: 0.1 + 0.16 * rand(), late: rand() * 0.22, petal: i % 4 === 3, tone: i % 3, spin: (rand() - 0.5) * 3, sway: rand() * 6 }));
    const petal = () =>
      at("petal", () => {
        const [c, q] = K.canvas(96, 96), f = q.createRadialGradient(48, 84, 4, 48, 40, 62);
        f.addColorStop(0, "#dbe6ff");
        f.addColorStop(0.35, "#86a6f2");
        f.addColorStop(1, "#3454b8");
        q.beginPath();
        q.moveTo(48, 92);
        q.bezierCurveTo(8, 64, 12, 10, 46, 5);
        q.bezierCurveTo(82, 6, 90, 62, 48, 92);
        q.fillStyle = f;
        q.fill();
        q.strokeStyle = "rgb(32 48 128 / 0.35)";
        q.lineWidth = 1.5;
        for (const d of [-13, 0, 13]) q.beginPath(), q.moveTo(48, 88), q.quadraticCurveTo(48 + d, 52, 48 + d * 0.9, 18), q.stroke();
        return Object.assign(c, { half: [48, 48] });
      });
    // Tim và cánh phi yến bắn ra từ đầu ngón tay. words: khung của hai câu chữ [trái, trên, phải, dưới], bay ngang qua đó thì nhạt đi.
    function burst(F, a, words) {
      const [x, y] = tipOf(F), reach = Math.max(W, H) * 0.62, colors = [css(CREAM), "#ff9aa2", "#ffd3cf"];
      for (const s of sparks) {
        const age = t - BEAT - 0.3 - s.late, k = 1 - Math.exp(-2.1 * age), show = Math.min(1, age * 7) * (1 - seg(age, 2.6, 4.2)) * a;
        if (age <= 0 || show <= 0) continue;
        const px = x + Math.cos(s.a) * s.v * reach * k + Math.sin(age * 1.3 + s.sway) * U * 0.16, py = y + Math.sin(s.a) * s.v * reach * 0.8 * k + (s.petal ? 0.34 : -0.3) * U * age, size = s.s * U * (P ? 1.25 : 1) * E.back(clamp(age / 0.4));
        const near = Math.max(words[0] - px, px - words[2], words[1] - py, py - words[3], 0) / U, clear = show * lerp(0.16, 1, E.soft(clamp(near / 0.7)));
        if (s.petal) stick(petal(), px, py, { s: (size / 48) * 1.5, rot: s.sway + s.spin * age, a: clear });
        else (g.globalAlpha = clear), heart(g, px, py, size), (g.fillStyle = colors[s.tone]), g.fill();
      }
      g.globalAlpha = 1;
    }
    // Rồi cứ một chốc lại có một trái tim nhỏ bay lên.
    function puffs(F, a) {
      const [x, y] = tipOf(F);
      for (let n = 0; n < 9; n++) {
        const age = t - BEAT - 1.05 - n * 0.44;
        if (age <= 0 || age > 2.3) continue;
        g.globalAlpha = (1 - seg(age, 1.4, 2.3)) * a;
        heart(g, x + Math.sin(n * 2.3) * U * 0.42 * age, y - F.h * 0.045 - age * U * 1.15, U * (0.2 + 0.07 * (n % 3)) * E.back(clamp(age / 0.35)));
        g.fillStyle = n % 2 ? "#ffb3b3" : css(CREAM);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    function talk() {
      const F = clipCard(1 - 0.75 * seg(t, T.land + 0.6, T.land + 1.1)), free = P ? W : W - SPOT.big.w * 0.97;
      const px = B * (P ? 0.92 : 1.05), big = Math.min(B * (P ? 1.42 : 1.72), (free * (P ? 0.9 : 0.88)) / glyphs(D.hand).w), cx = P ? W / 2 : free / 2 + W * 0.012, y1 = H * (P ? 0.115 : 0.4), y2 = y1 + (P ? px * 0.72 + big * 0.86 : px * 0.8 + big * 0.95), out = T.land - 0.2;
      if (t > BEAT) {
        const [x, y] = tipOf(F), reach = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) / 0.52;
        // Bật ra một trái tim nhỏ trước, khựng một nhịp, rồi mới nở tràn. Lúc về thì thu lại đúng chỗ đó.
        const small = U * (P ? 1 : 0.95) * E.back(clamp((t - BEAT) / 0.22)), wide = seg(t, BEAT + 0.3, BEAT + 1.05, E.in), shrink = seg(t, T.land - 0.1, T.land + 0.8, E.io), s = lerp(lerp(small, reach, wide), 0, shrink);
        const inside = wide >= 1 && shrink <= 0;
        if (inside) g.drawImage(wine(), 0, 0, W, H);
        else if (s > 0.5) {
          g.save();
          heart(g, x, y - s * 0.55 * (1 - wide * (1 - shrink)) - F.h * 0.02 * (1 - wide), s);
          g.clip();
          g.drawImage(wine(), 0, 0, W, H);
          g.restore();
        }
        const a = 1 - seg(t, T.land - 0.15, T.land + 0.25);
        burst(F, a, [cx - (glyphs(D.hand).w * big) / 2, y1 - px * 0.5, cx + (glyphs(D.hand).w * big) / 2, y2 + big * 0.5]);
        const turn = seg(t, BEAT + 0.7, BEAT + 0.92);
        say(D.talk, cx, y1, px, { from: T.clip + 0.45, step: 0.05, color: mix(INK, CREAM, turn), out });
        say(D.hand, cx, y2, big, { from: BEAT + 0.95, step: 0.05, each: 0.5, color: CREAM, start: [255, 130, 130], pop: 0.7, out: out + 0.05 });
        person(F, 1 - seg(t, T.land + 0.78, T.land + 1.02));
        puffs(F, a);
      } else say(D.talk, cx, y1, px, { from: T.clip + 0.45, step: 0.05 });
    }

    /* ----- Ghép các cảnh ----- */
    function compose() {
      g.setTransform(R, 0, 0, R, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, W, H);
      if (t < T.dive || t >= T.open) paper(g, 1 - seg(t, T.land + 1.02, T.land + 1.55));
      if (t < T.dive) room();
      if (t >= T.need && t < T.dive) need();
      if (t >= T.dive && t < T.find + 1.1) wall(), dive();
      if (t >= T.find && t < T.click + 0.6) find();
      if (t >= T.trips && t < T.keep + 0.15) trips();
      if (t >= T.click && t < T.keep + 0.1) hero();
      if (t >= T.keep && t < T.press + 0.8) keep();
      if (t >= T.press + 0.72 && t < T.clip + 0.4) gather();
      if (t >= T.pull + 0.9) talk();
    }

    /* ----- Bản cho người bật "giảm chuyển động": vài hình đứng yên mờ dần sang nhau, clip vẫn chạy ----- */
    const STILLS = [[1.8, 2.2], [swapAt(2) + 0.42, 2], [T.find - 0.25, 2.8], [T.click - 0.05, 2.6], [T.trips - 0.3, 2.6], [T.keep - 1.15, 2.6], [T.shut - 0.3, 2.6], [T.pull - 0.15, 2.2]];
    let slide = 0, wait = 0, stills = calm; // stills: đang chiếu bản này. Bấm bỏ qua thì tắt, để đoạn đáp xuống chạy như thường.
    function calmStep(dt) {
      wait += dt;
      if (slide < STILLS.length) {
        t = STILLS[slide][0];
        if (wait > STILLS[slide][1]) (wait = 0), ++slide === STILLS.length && cue("page");
        return clamp(Math.min(wait, STILLS[slide]?.[1] - wait || 0) / 0.35);
      }
      // Clip chạy thật tới lúc bắn tim, rồi hiện luôn hình cuối.
      const real = T.clip + 0.45 + wait;
      if (real < BEAT + 0.05) return (t = real), clamp(wait / 0.35);
      const after = real - BEAT - 0.05;
      if (after - dt < 0) cue("heart");
      if (after < 4.4) return (t = BEAT + 2.4 + (after % 1) * 0.001), clamp(Math.min(after, 4.4 - after) / 0.4);
      t = T.land + 1.3 + after - 4.4;
      return 1;
    }

    /* ----- Tiếng -----
       Tiếng vút to nhất sau khi phát chừng nửa giây, nên phát sớm hơn hình một chút cho trúng lúc bay nhanh nhất. */
    const CUES = [
      [T.fly - 0.1, "fly"], [swapAt(0), "tick"], [swapAt(1), "tick"], [swapAt(2), "tick"], [T.dive + 0.35, "dive"], [T.part - 0.15, "fly"], [T.find + 0.4, "slide"], [T.grid + 0.1, "found"], [T.click, "click"],
      [T.lock, "lock"], [T.trips - 0.2, "fly"], [T.press, "press"], [T.shut, "fly"], [T.shut + 1.02, "shut"], [T.pull, "page"], [BEAT - 0.1, "heart"], [T.land + 0.3, "slide"], [T.land + 1, "stuck"],
    ];

    /* ----- Chạy phim ----- */
    let mood = "";
    // Nút bỏ qua và nút loa đổi màu theo nền phía sau.
    function tone() {
      const next = (t > T.open - 0.15 && t < T.find + 0.4) || (t > T.click + 0.5 && t < T.trips + 0.4) ? "photo" : (t > T.press + 0.4 && t < T.shut + 0.55) || (t > BEAT + 0.12 && t < T.land + 0.4) ? "red" : "paper";
      if (next !== mood) document.documentElement.dataset.film = mood = next;
    }
    function roll(now) {
      rolling = false;
      stall = 0;
      if (now === undefined) return video.pause();
      try {
        video.currentTime = now;
      } catch {}
      video.play().then(() => (rolling = on && t >= T.clip - 0.1 && t < BEAT + 1.2), () => {});
    }
    function step(dt) {
      const was = t;
      let next = t + dt;
      if (rolling && t >= T.clip && t < BEAT + 0.6) {
        // Clip giữ nhịp: phim đợi clip, để trái tim nở đúng lúc ngón tay chụm lại.
        const want = T.clip + video.currentTime;
        stall = want < t + dt * 0.25 ? stall + dt : 0;
        if (stall > 0.7 || Math.abs(want - t) > 0.8) rolling = false;
        else next = clamp(want, t, t + dt * 2);
      }
      t = next;
      if (was < T.clip && t >= T.clip) roll(0);
      if (rolling && t > BEAT + 1.2) roll();
      for (const [at_, name] of CUES) if (was < at_ && t >= at_) cue(name);
    }
    function paint(alpha) {
      compose();
      if (alpha < 1) {
        const a = t < T.press + 0.4 || t > T.shut + 0.7 ? 1 - alpha : 0;
        if (t > BEAT) (g.globalAlpha = 1 - alpha), g.drawImage(wine(), 0, 0, W, H);
        else if (a) paper(g, a);
        g.globalAlpha = 1;
      }
      // Bỏ qua giữa chừng: hình đang xem mờ dần lên trên chỗ đáp.
      if (leaving) {
        g.globalAlpha = leaving.a;
        g.drawImage(leaving.c, 0, 0, W, H);
        g.globalAlpha = 1;
      }
      canvas.style.opacity = Math.min(seg(age, 0, 0.4), 1 - seg(t, T.end - 0.4, T.end));
    }

    return {
      T, BEAT,
      get on() {
        return on;
      },
      get t() {
        return t;
      },
      // Phim đang che kín màn hình thì khỏi vẽ cảnh 3D phía sau.
      get covered() {
        return on && age > 0.45 && t < T.land + 1;
      },
      // Lời hứa của lượt chiếu gần nhất, xong khi phim hết.
      get over() {
        return over;
      },
      // Nướng sẵn mọi hình sẽ dùng, từng chút một. nap(): nhường khung hình cho cảnh đang chạy.
      async prepare(nap) {
        measure();
        const jobs = [
          ...scene.wall.spots.flatMap((s) => ["red", ""].map((kind) => () => card(s.id, s.w, s.h, kind))),
          ...grid().filter((s) => !s.me).map((s) => () => card(s.id, s.w, s.h, "lift")), () => card(chosen().id, chosen().w, chosen().h, "lift"),
          ...belt().cards.map((c) => () => card(c.id, c.w, c.h, "lift")), haze, wine, tome, petal, shade,
          ...D.around.map((id) => () => card(id, (P ? H * 0.17 : H * 0.295) * 0.75, P ? H * 0.17 : H * 0.295, "lift")),
          ...D.empty.map((text) => () => word(text, B * 1.12)),
        ];
        const mine = shelf;
        for (const job of jobs) {
          if (mine !== shelf) return; // vừa xoay màn hình, bên kia lo nướng lại
          job();
          await nap?.();
        }
      },
      start() {
        t = age = slide = wait = 0;
        stills = calm;
        on = true;
        leaving = null;
        measure();
        tone();
        try {
          video.currentTime = 0;
        } catch {}
        over = new Promise((ok) => (done = ok));
      },
      update(dt) {
        if (!on) return;
        age += dt;
        box.classList.toggle("ready", age > 0.5 && t < T.land);
        const alpha = stills ? calmStep(dt) : (step(dt), 1);
        if (leaving && (leaving.a -= dt / 0.5) <= 0) leaving = null;
        if (t >= T.end) return this.stop();
        tone();
        paint(alpha);
      },
      stop() {
        on = false;
        roll();
        canvas.style.opacity = 0;
        box.classList.remove("ready");
        delete document.documentElement.dataset.film;
        mood = "";
        cue("rest");
        done?.();
      },
      skip() {
        if (!on || age < 0.5 || t > T.land + 0.6) return;
        const [c, q] = K.canvas(canvas.width, canvas.height);
        q.drawImage(canvas, 0, 0);
        leaving = { c, a: 1 };
        stills = false;
        roll();
        t = T.land + 1.04;
      },
      // Đổi cỡ màn hình giữa chừng: đo lại, hình nào chưa có thì nướng ngay lúc cần.
      resize: () => on && measure() && paint(1),
      // Để thử: vẽ đúng khung hình của giây thứ s, clip cũng tua tới đúng chỗ.
      async still(s) {
        on = true;
        age = 9;
        measure();
        t = s;
        rolling = false;
        const now = clamp(s - T.clip, 0, 3.58);
        if (s > T.pull && video.readyState && Math.abs(video.currentTime - now) > 0.01) {
          video.currentTime = now;
          await new Promise((ok) => (video.addEventListener("seeked", ok, { once: true }), setTimeout(ok, 1500)));
        }
        paint(1);
        tone();
      },
      dispose() {
        shelf = new Map();
        veil = vg = null;
        W = H = 1;
      },
    };
  }

  return { load, create, print, T, MOUNT };
})();
