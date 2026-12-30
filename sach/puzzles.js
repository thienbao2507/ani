// Bốn câu đố và trang kết: ảnh rời, mảnh rách, kéo thả. Mỗi món là một tấm lưới ôm theo mặt giấy nên lật trang thì nó đi theo.
// Toạ độ x, y tính theo cặp trang đang mở (xem pages.js). Món nằm hẳn ngoài mép sách thì nằm trên mặt bàn.
window.Puzzles = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play } = K, D = SACH_DATA;
  const LIFT = 0.085; // cầm lên cao chừng này
  const HOVER = 0.09; // hai nửa ảnh khớp nhau rồi thì lơ lửng trên khe sách
  const OUT = 0.05; // tâm ra khỏi mép trang quá chừng này thì coi như nằm trên bàn

  const VERT = `
    attribute vec2 aAt; varying vec2 vUv, vAt; varying vec3 vP, vN;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.);
      vUv = uv; vAt = aAt; vP = w.xyz; vN = mat3(modelMatrix) * normal;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    uniform sampler2D uMap, uPaper, uScar; uniform vec4 uWave, uShade; uniform float uAlpha, uGloss, uWhole, uInk, uReveal, uGlint, uWarmth, uHigh;
    varying vec2 vUv, vAt; varying vec3 vP, vN;
    ${K.NOISE} ${K.LIGHT} ${Book.WAVE}
    void main() {
      vec4 m = texture2D(uMap, vUv);
      float n = texture2D(uPaper, paperUv(vAt, uWave.w)).a, d = distance(vAt, uWave.xy), band, old = wave(d, uWave.z, n, band);
      float a = m.a * uAlpha;
      // Ảnh lành hiện ra đúng lúc làn sáng đi qua, vết rách cháy sáng rồi tắt sau lưng nó.
      a *= mix(1., 1. - old, uWhole);
      float behind = reach(uWave.z) - d - (n - .5) * .26;
      float heat = uWhole * texture2D(uScar, vUv).r * (band * 1.2 + smoothstep(0., .02, behind) * exp(-max(behind, 0.) * 3.4)) * step(.0001, uWave.z);
      // Mực thấm dần từ trái qua phải.
      a *= mix(1., smoothstep(0., .22, uReveal * 1.4 - vUv.x * .8 - n * .36), uInk);
      if (a + heat < .004) discard;

      gVis.xy = uShare;
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN), spec, dif = lit(vP, N, V, mix(.40, .85, uInk), .04, 1., 1., spec);
      float side = vAt.x >= 0. ? 1. : -1., ao = mix(.34, 1., max(uHigh, smoothstep(-.01, .085, abs(vAt.x)))); // cầm lên khỏi khe giữa thì hết tối
      ao *= 1. - uShade.z * (1. - smoothstep(uShade.x - uShade.y, uShade.x + uShade.y, vP.x * side)) * step(.5, side > 0. ? uShade.w : 1. - uShade.w);
      vec3 o = (lin(faded(m.rgb / max(m.a, .004), old * (1. - uInk))) * dif + spec * uGloss) * ao;
      float g = (vUv.x + vUv.y * .35 - uGlint) * 5.;
      o += vec3(1., .72, .38) * (exp(-g * g) * .42 + uWarmth * .30);
      gl_FragColor = vec4(show(o, 1.).rgb * a + vec3(1., .72, .34) * heat, a);
    }`;
  // Bóng vẽ hai lượt: phần rơi trên giấy cắt đúng ở mép trang, phần rơi xuống mặt bàn thì nằm dưới cuốn sách.
  const SHADE = `
    uniform sampler2D uMap; uniform float uAlpha, uEdge; varying vec2 vUv, vAt;
    void main() {
      if (uEdge > 0. && (abs(vAt.x) > uEdge || abs(vAt.y) > .5)) discard;
      float a = texture2D(uMap, vUv).a * uAlpha; gl_FragColor = vec4(vec3(.055, .028, .012) * a, a);
    }`;
  const PAD = 0.3; // lề quanh bóng, tính theo cạnh dài của món

  function create({ book, images, layout, S, calm, done = new Set(), placed = new Set(), onPlace, onSolved, onStuck }) {
    const group = new T.Group(), items = [], P = new T.Vector3(), N = new T.Vector3();
    const paper = book.still.left.material.uniforms.uPaper;
    book.group.add(group);
    let top = 20, spread = 0;

    /* ---------- Một món ---------- */
    function grid(w, h, cell) {
      const nx = Math.max(3, Math.ceil(w / cell)), ny = Math.max(3, Math.ceil(h / cell)), n = (nx + 1) * (ny + 1), g = new T.BufferGeometry(), uv = [], idx = [];
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          uv.push(i / nx, j / ny);
          const a = j * (nx + 1) + i;
          if (i < nx && j < ny) idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
        }
      const buffer = (size) => new T.BufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage);
      g.setAttribute("position", buffer(3));
      g.setAttribute("normal", buffer(3));
      g.setAttribute("aAt", buffer(2));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    }
    function mesh(geometry, fragment, uniforms, near = 400) {
      const m = new T.Mesh(
        geometry,
        new T.ShaderMaterial({
          vertexShader: VERT, fragmentShader: fragment, uniforms,
          transparent: true, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -near, // nhích về phía mắt để giấy cong không che mất
        })
      );
      m.frustumCulled = false;
      group.add(m);
      return m;
    }
    function add(o) {
      // zoom: phóng to thu nhỏ quanh tâm. grow: cầm lên thì to ra chừng này, để ảnh nhỏ trên điện thoại vẫn nhìn rõ.
      const it = { rot: 0, lift: 0, curl: 0, bow: 0, tx: 0, ty: 0, zoom: 1, grow: 1, alpha: 1, off: 0.0012, order: 0, loose: false, held: false, hidden: false, away: false, ...o };
      it.u = {
        ...book.light, uPaper: paper, uWave: { value: book.wave(it.spread) }, uShade: book.shade,
        uMap: { value: o.map ?? K.texture(o.canvas, { premultiplyAlpha: true }) }, uScar: { value: o.scar ? K.texture(o.scar) : null },
        uAlpha: { value: 1 }, uGloss: { value: o.gloss ?? 0.3 }, uWhole: { value: o.whole ? 1 : 0 }, uInk: { value: o.ink ? 1 : 0 }, uReveal: { value: 0 }, uGlint: { value: -9 }, uWarmth: { value: 0 }, uHigh: { value: 0 },
      };
      it.mesh = mesh(grid(it.w, it.h, o.ink ? 0.016 : 0.022), FRAG, it.u); // gần gáy giấy cong gắt nên lưới phải mịn
      if (o.shaded) {
        const map = { value: K.texture(Tear.shade(o.canvas, PAD), { premultiplyAlpha: true }) }, dark = { value: 1 }, rim = 2 * PAD * Math.max(it.w, it.h);
        Object.assign(it, { sw: it.w + rim, sh: it.h + rim });
        it.shade = mesh(grid(it.sw, it.sh, 0.034), SHADE, { uMap: map, uAlpha: dark, uEdge: { value: book.W } }, 1900);
        it.cast = mesh(grid(it.sw, it.sh, 1), SHADE, { uMap: map, uAlpha: dark, uEdge: { value: 0 } });
      }
      items.push(it);
      return it;
    }
    function remove(it) {
      for (const m of [it.mesh, it.shade, it.cast])
        if (m) {
          it.map || m.material.uniforms.uMap.value.dispose(); // ảnh dùng chung thì để món gốc tự dọn
          m.material.uniforms.uScar?.value?.dispose();
          m.geometry.dispose();
          m.material.dispose();
          group.remove(m);
        }
      items.splice(items.indexOf(it), 1);
    }

    /* ---------- Trải món lên mặt giấy ---------- */
    const outside = (x, y) => Math.hypot(Math.max(0, Math.abs(x) - book.W), Math.max(0, Math.abs(y) - 0.5));
    // Phần thò ra khỏi trang rũ xuống mặt bàn, trừ khi đang bay theo tờ giấy.
    function lay(k, x, y, off, stiff) {
      book.surface(k, x, y, off, P, N);
      const d = outside(x, y);
      if (d) P.z -= (P.z - 0.003 - off) * ease(0, 0.15, d) * (1 - stiff);
    }
    function shape(it, g, w, h, { x, y, off, shadow, table }) {
      const A = g.attributes.position.array, M = g.attributes.normal.array, at = g.attributes.aAt.array, uv = g.attributes.uv.array;
      const c = Math.cos(it.rot), s = Math.sin(it.rot), k = it.away ? -1 : it.spread, stiff = it.away ? 0 : ease(0, 0.06, book.flying(it.spread, it.x >= 0));
      const high = shadow ? 0 : ease(0, 0.03, it.lift), base = high ? height(it) : 0, bc = Math.cos(it.bow), bs = Math.sin(it.bow);
      for (let i = 0, n = uv.length / 2; i < n; i++) {
        const lx = uv[i * 2] - 0.5, ly = uv[i * 2 + 1] - 0.5, dx = lx * w * c - ly * h * s, dy = lx * w * s + ly * h * c, X = x + dx, Y = y + dy;
        if (table) P.set(X, Y, off);
        else if (shadow) book.surface(k, X, Y, off, P, N);
        else {
          lay(k, X, Y, off, stiff);
          if (high) {
            P.x = lerp(P.x, X, high);
            P.y = lerp(P.y, Y, high);
            P.z = lerp(P.z, base + it.lift + dx * it.tx + dy * it.ty, high);
            N.set(lerp(N.x, -it.tx, high), lerp(N.y, -it.ty, high), lerp(N.z, 1, high));
          }
          if (it.curl) {
            // Giấy rời hơi cong một chiều, nhờ vậy mép bắt sáng khác nhau.
            const t = 2 * (lx * bc + ly * bs), slope = 4 * it.curl * t, gx = (slope * bc) / w, gy = (slope * bs) / h;
            P.addScaledVector(N, it.curl * t * t);
            N.x -= gx * c - gy * s;
            N.y -= gx * s + gy * c;
          }
          N.normalize();
          N.toArray(M, i * 3);
        }
        P.toArray(A, i * 3);
        at[i * 2] = X;
        at[i * 2 + 1] = Y;
      }
      for (const key of ["position", "normal", "aAt"]) g.attributes[key].needsUpdate = true;
    }
    // Độ cao mặt giấy ngay dưới một món.
    function height(it) {
      lay(it.away ? -1 : it.spread, it.x, it.y, 0, 0);
      return P.z;
    }
    function seen(it) {
      if (it.hidden) return false;
      if (it.away) return true;
      const t = book.turn, right = it.x >= 0;
      if (!t) return it.spread === book.spread;
      // Nằm sát dưới tờ giấy sắp chạm trang thì ẩn đi, không thì ảnh lấp ló xuyên qua giấy.
      if (it.spread === t.a) return right ? true : book.leafT(0) < 0.93;
      if (it.spread === t.b) return right ? book.leafT(t.n - 1) > 0.05 : true;
      return false;
    }

    function update(dt) {
      current?.pull?.(dt);
      for (const it of items) {
        if (it.held) follow(it, dt);
        else if (it.lift > 0) (it.tx *= Math.exp(-14 * dt)), (it.ty *= Math.exp(-14 * dt));
        const on = seen(it);
        it.mesh.visible = on;
        if (it.shade) it.shade.visible = it.cast.visible = on;
        if (!on) continue;
        it.u.uAlpha.value = it.alpha;
        it.u.uHigh.value = ease(0, 0.05, it.lift);
        it.mesh.renderOrder = it.order * 2 + 1;
        const size = it.zoom * lerp(1, it.grow, ease(0, LIFT, it.lift));
        shape(it, it.mesh.geometry, it.w * size, it.h * size, { x: it.x, y: it.y, off: it.off });
        if (it.shade) {
          const h = it.lift + 0.012, grow = size * (1 + it.lift * 1.6), w = it.sw * grow, t = it.sh * grow, down = h + (it.away ? 0 : book.BOARD + 0.08);
          it.shade.renderOrder = it.cast.renderOrder = it.order * 2;
          it.shade.material.uniforms.uAlpha.value = it.alpha * (it.fixed ? 0.42 : 0.72) * Math.max(0, 1 - it.lift * 3.4);
          shape(it, it.shade.geometry, w, t, { x: it.x + h * 0.25, y: it.y - h * 0.45, off: 0.0006, shadow: true });
          it.cast.visible = outside(Math.abs(it.x) + w * 0.6, Math.abs(it.y) + t * 0.6) > 0;
          if (it.cast.visible) shape(it, it.cast.geometry, w, t, { x: it.x + down * 0.25, y: it.y - down * 0.45, off: 0.003, shadow: true, table: true });
        }
      }
    }
    // Lâu không tiến triển thì một mảnh lóe sáng, lâu hơn nữa thì báo để hiện nút tự ghép.
    function tick(dt) {
      if (!current || current.over || hand.it) return;
      current.idle += dt;
      if (current.idle > current.nudge) {
        current.nudge += 5;
        const next = loose()[0];
        next && glint(next);
      }
      if (current.idle > 45 && !current.told) (current.told = true), onStuck?.();
    }
    const glint = (it) => play(1.1, (k) => (it.u.uGlint.value = lerp(-0.6, 2, k)), "line");

    /* ---------- Cầm, kéo, thả ---------- */
    const hand = { it: null, gx: 0, gy: 0, at: null, raise: 0 };
    const loose = () => (current ? items.filter((it) => it.loose && !it.held && it.spread === spread).sort((a, b) => b.order - a.order) : []);
    // Tìm món dưới ngón tay. at(z) trả về điểm tay chỉ ở độ cao z; slop nới vùng bắt cho ngón tay to.
    function pick(at, slop = 0) {
      for (const r of slop ? [0, slop * 0.5, slop] : [0]) {
        for (const it of loose()) {
          const p = at(height(it)), c = Math.cos(it.rot), s = Math.sin(it.rot);
          for (let i = 0; i < (r ? 8 : 1); i++) {
            const dx = p.x + r * Math.cos(i * 0.785) - it.x, dy = p.y + r * Math.sin(i * 0.785) - it.y;
            if (Tear.inside(it.poly, (dx * c + dy * s) / it.w, (dy * c - dx * s) / it.h)) return it;
          }
        }
      }
      return null;
    }
    function grab(it, at, raise = 0) {
      it.held = true;
      it.run = null;
      it.back = { x: it.x, y: it.y, rot: it.rot };
      it.order = ++top;
      if (current) current.idle = 0;
      const p = at(height(it)), c = Math.cos(it.rot), s = Math.sin(it.rot), dx = p.x - it.x, dy = p.y - it.y;
      Object.assign(hand, { it, at, raise, gx: dx * c + dy * s, gy: dy * c - dx * s });
      const from = { lift: it.lift, rot: it.rot, curl: it.curl };
      play(0.2, (k) => {
        if (!it.held) return;
        it.lift = lerp(from.lift, LIFT, k);
        it.rot = lerp(from.rot, 0, k);
        it.curl = lerp(from.curl, 0.004, k);
      });
    }
    function follow(it, dt) {
      const p = hand.at(height(it) + it.lift), c = Math.cos(it.rot), s = Math.sin(it.rot), up = clamp(it.lift / LIFT);
      const x = p.x - (hand.gx * c - hand.gy * s) + (it.lean_?.x ?? 0), y = p.y - (hand.gx * s + hand.gy * c) + hand.raise * up + (it.lean_?.y ?? 0), k = 1 - Math.exp(-26 * dt), soft = 1 - Math.exp(-12 * dt);
      const vx = x - it.x, vy = y - it.y;
      it.x += vx * k;
      it.y += vy * k;
      it.away = outside(it.x, it.y) > OUT;
      it.tx += (clamp(-vx * 3.2, -0.42, 0.42) - it.tx) * soft;
      it.ty += (clamp(-vy * 3.2, -0.42, 0.42) - it.ty) * soft;
    }
    // Đưa một món tới chỗ (x, y). hop: nhấc lên khi bay ngang.
    async function send(it, to, seconds, hop = 0, curve = "out") {
      const from = { x: it.x, y: it.y, rot: it.rot, lift: it.lift, curl: it.curl }, me = (it.run = {});
      await play(seconds, (k) => {
        if (it.run !== me) return;
        it.x = lerp(from.x, to.x, k);
        it.y = lerp(from.y, to.y, k);
        it.rot = lerp(from.rot, to.rot, k);
        it.lift = lerp(from.lift, 0, k) + hop * Math.sin(Math.PI * k);
        it.curl = lerp(from.curl, to.curl ?? it.rest, k);
        it.away = outside(it.x, it.y) > OUT;
      }, curve);
      if (it.run === me) it.tx = it.ty = 0;
    }
    async function drop() {
      const { it } = hand;
      if (!it) return;
      hand.it = null;
      it.held = false;
      if (current.drop) return current.drop(it);
      const right = Math.hypot(it.x - it.goal.x, it.y - it.goal.y) < current.snap;
      if (right) return fix(it, 0.24);
      const wrong = current.boxes.some((b) => Math.abs(it.x - b.x) < b.w * 0.62 && Math.abs(it.y - b.y) < b.h * 0.62);
      const { area } = current, x = clamp(it.x, area[0], area[1]), y = clamp(it.y, area[2], area[3]);
      // Nhầm chỗ thì tự trượt về, để ở chỗ trống thì nằm yên đó.
      await (wrong ? send(it, it.back, 0.5, 0.02, "soft") : send(it, { x, y, rot: it.lean * 0.35 }, 0.24));
    }
    async function fix(it, seconds, hop) {
      it.loose = false;
      it.fixed = true;
      placed.add(it.name);
      await send(it, { ...it.goal, rot: 0, curl: 0 }, seconds, hop);
      it.order = 1;
      it.settled = true;
      if (current) Object.assign(current, { idle: 0, nudge: 20 });
      play(0.7, (k) => (it.u.uWarmth.value = Math.sin(Math.PI * k) * 0.6), "line");
      onPlace?.(it, items.filter((o) => o.loose && o.spread === it.spread).length);
      if (current && !current.over && items.every((o) => o.spread !== it.spread || !o.goal || o.settled)) finish(it);
    }

    // Cành hoa ép có sẵn trên trang, nằm dưới mọi thứ: sách còn cũ thì khô nâu, trang lành lại thì xanh.
    function sprig(k, o) {
      if (!o) return;
      const canvas = Flower.pressed(o.h * S, o);
      add({ spread: k, canvas, shaded: true, fixed: true, gloss: 0.12, x: o.x, y: o.y, rot: o.rot, w: canvas.width / S, h: canvas.height / S, off: 0.001 });
    }
    // Câu viết tay hiện ra sau khi giải xong, mỗi dòng một món để viết lần lượt.
    const written = (k, lines, { x, y, size }) =>
      lines.map((text, i) => {
        const t = Pages.line(text, size, S);
        return add({ spread: k, canvas: t.canvas, ink: true, gloss: 0, x: x + t.w / 2, y: y - i * size * 1.28, w: t.w, h: t.h, order: 2, off: 0.0014 });
      });
    async function pen(lines) {
      for (const l of lines) await play(calm ? 0.3 : 0.9, (k) => (l.u.uReveal.value = k), "line");
    }

    /* ---------- Câu 1: ảnh rách ---------- */
    let current = null;
    const setups = {
      1: () => {
        const L = layout.torn, { photo } = L, w = 960, h = 1280, sheet = Tear.print(images.torn, w, h, 32), { pieces, lines } = Tear.six(w, h, 11);
        const rand = K.random(5), whole = add({ spread: 1, canvas: sheet, scar: Tear.scar(lines, w, h), whole: true, x: photo.x, y: photo.y, w: photo.w, h: photo.h, order: 3, fixed: true, off: 0.0014 });
        const m = Pages.mounts(photo.w, photo.h, 1100), t = Pages.line(D.torn.done, L.done.size, S);
        const mounts = add({ spread: 1, canvas: m.canvas, whole: true, gloss: 0.2, x: photo.x, y: photo.y, w: m.w, h: m.h, order: 4, off: 0.0016 });
        const date = add({ spread: 1, canvas: t.canvas, ink: true, gloss: 0, x: L.done.x, y: L.done.y, w: t.w, h: t.h, order: 2, off: 0.0012 });
        sprig(1, L.sprig);
        const wave = book.wave(1), scraps = [], puzzle = { boxes: [photo], snap: photo.w * 0.23, area: L.area, idle: 0, nudge: 20, over: false, unit: "mảnh" };

        if (pieces.every((_, i) => placed.has(`torn${i}`))) done.add(1); // đã ghép đủ nhưng chưa kịp xem hết phép thuật
        if (done.has(1)) {
          wave.z = 0;
          date.u.uReveal.value = 1;
          return { ...puzzle, over: true };
        }
        whole.hidden = mounts.hidden = true;
        const nest = [4, 2, 1, 3, 5, 0]; // xáo để không mảnh nào nằm sẵn đúng thứ tự
        pieces.forEach((points, i) => {
          const c = Tear.cut(sheet, points, 40 + i), [hx, hy, lean] = L.homes[nest[i]], name = `torn${i}`;
          const goal = { x: photo.x + (c.x / w - 0.5) * photo.w, y: photo.y + (0.5 - c.y / h) * photo.h };
          const it = add({
            spread: 1, name, label: `${D.torn.piece} ${i + 1}`, canvas: c.canvas, poly: c.poly, shaded: true, goal, w: (c.w / w) * photo.w, h: (c.h / h) * photo.h,
            nest: { x: L.pile[0] + (rand() - 0.5) * 0.07, y: L.pile[1] + (rand() - 0.5) * 0.1, rot: (rand() - 0.5) * 1.6 }, rest: 0.008 + rand() * 0.007, bow: rand() * 3, lean, order: 10 + i,
          });
          Object.assign(it, it.nest, { curl: it.rest });
          it.home = { x: hx, y: hy, rot: lean };
          if (placed.has(name)) Object.assign(it, goal, { rot: 0, curl: 0, fixed: true, settled: true, order: 1 });
          else it.loose = true;
          scraps.push(it);
        });
        return {
          ...puzzle,
          ...spill(scraps),
          async heal(lastPiece) {
            whole.hidden = mounts.hidden = false;
            wave.x = lastPiece.x;
            wave.y = lastPiece.y;
            await play(calm ? 0.6 : 2.6, (k) => (wave.z = 1 - k), "line");
            scraps.forEach(remove);
            await play(calm ? 0.3 : 1.5, (k) => (date.u.uReveal.value = k), "line");
          },
        };
      },

      /* ---------- Câu 2: câu nào của tấm nào ---------- */
      2: () => {
        const L = layout.match, { card, slots } = L, wave = book.wave(2), rand = K.random(8), px = Math.round(card.w * S);
        const nest = [2, 4, 0, 3, 1], cards = [], solved = done.has(2) || slots.every((_, i) => placed.has(`match${i}`));
        const puzzle = { boxes: slots.map(([x, y]) => ({ x, y, ...card })), snap: card.w * 0.55, area: L.area, idle: 0, nudge: 20, over: false, unit: "tấm" };
        const words = written(2, D.match.done, L.done);
        sprig(2, L.sprig);
        D.match.slots.forEach((slot, i) => {
          const [x, y] = slots[i], canvas = Tear.card(images[slot.image], px, (px * card.h) / card.w, card), [hx, hy, lean] = L.homes[nest[i]];
          const it = add({
            spread: 2, name: `match${i}`, label: `ảnh ${slot.alt}`, canvas, poly: Tear.BOX, shaded: true, goal: { x, y, clue: slot.clue }, w: card.w, h: card.h, grow: layout.portrait ? 1.4 : 1.1,
            nest: { x: L.pile[0] + (rand() - 0.5) * 0.05, y: L.pile[1] + (rand() - 0.5) * 0.06, rot: (rand() - 0.5) * 1.2 }, rest: 0.006 + rand() * 0.006, bow: rand() * 3, lean, order: 10 + nest[i],
          });
          settle(it, { x: hx, y: hy, rot: lean }, solved);
          cards.push(it);
        });
        if (solved) {
          done.add(2);
          wave.z = 0;
          words.forEach((w) => (w.u.uReveal.value = 1));
          return { ...puzzle, over: true };
        }
        return {
          ...puzzle,
          ...spill(cards),
          async heal(last) {
            wave.x = last.x;
            wave.y = last.y;
            play(calm ? 0.6 : 2.4, (k) => (wave.z = 1 - k), "line");
            await K.wait(calm ? 0.2 : 1);
            await pen(words);
          },
        };
      },

      /* ---------- Câu 3: cùng một chỗ ---------- */
      3: () => {
        const L = layout.pairs, { card, gap, rows, place } = L, wave = book.wave(3), rand = K.random(21), px = Math.round(card.w * S), far = (card.w + gap) / 2, near = card.w / 2 + 0.002;
        const nest = [1, 2, 0], hers = [], couples = [], solved = done.has(3) || D.pairs.slots.every((_, i) => placed.has(`pair${i}`));
        const puzzle = { boxes: rows.flatMap(([x, y]) => [-1, 1].map((s) => ({ x: x + s * far, y, ...card }))), snap: card.w * 0.58, area: L.area, idle: 0, nudge: 20, over: false, unit: "tấm" };
        const words = written(3, D.pairs.done, L.done);
        sprig(3, L.sprig);
        D.pairs.slots.forEach((slot, i) => {
          const [x, y] = rows[i], print = (key) => Tear.card(images[key], px, (px * card.h) / card.w, { side: 0.05 }), name = `pair${i}`, [hx, hy, lean] = L.homes[nest[i]];
          const his = add({ spread: 3, canvas: print(slot.his), shaded: true, fixed: true, x: x - far, y, w: card.w, h: card.h, order: 1 });
          const it = add({
            spread: 3, name, label: `ảnh ${slot.alt}`, canvas: print(slot.hers), poly: Tear.BOX, shaded: true, goal: { x: x + far, y }, w: card.w, h: card.h, grow: layout.portrait ? 1.4 : 1.1,
            nest: { x: L.pile[0] + (rand() - 0.5) * 0.05, y: L.pile[1] + (rand() - 0.5) * 0.05, rot: (rand() - 0.5) * 1.2 }, rest: 0.006 + rand() * 0.006, bow: rand() * 3, lean, order: 10 + i,
          });
          const t = Pages.line(slot.place, place.size, S, place.under ? { align: "center" } : { width: place.width });
          const word = add({ spread: 3, canvas: t.canvas, ink: true, gloss: 0, ...(place.under ? { x, y: y - card.h / 2 - place.under } : { x: x + far + card.w / 2 + place.beside + t.w / 2, y }), w: t.w, h: t.h, order: 2 });
          settle(it, { x: hx, y: hy, rot: lean }, solved);
          hers.push(it);
          couples.push({ his, it, word, x });
        });
        const close = ({ his, it, x }, k) => ((his.x = x - lerp(far, near, k)), (it.x = x + lerp(far, near, k)));
        if (solved) {
          done.add(3);
          wave.z = 0;
          couples.forEach((c) => (close(c, 1), (c.word.u.uReveal.value = 1)));
          words.forEach((w) => (w.u.uReveal.value = 1));
          return { ...puzzle, over: true };
        }
        return {
          ...puzzle,
          ...spill(hers),
          async heal(last) {
            wave.x = last.x;
            wave.y = last.y;
            play(calm ? 0.6 : 2.4, (k) => (wave.z = 1 - k), "line");
            await K.wait(calm ? 0.1 : 0.7);
            // Hai tấm trong mỗi cặp nhích sát vào nhau rồi mới hiện tên chỗ đó.
            await Promise.all(couples.map(async (c, i) => {
              await K.wait(calm ? 0 : i * 0.28);
              await play(calm ? 0.01 : 0.6, (k) => close(c, k), "back");
              await play(calm ? 0.2 : 0.9, (k) => (c.word.u.uReveal.value = k), "line");
            }));
            await pen(words);
          },
        };
      },

      /* ---------- Câu 4: hai nửa ---------- */
      4: () => {
        if (done.has(4)) return { over: true };
        const L = layout.halves, { photo } = L, w = 900, h = 1200, sheet = Tear.print(images.sunset, w, h, 26), { pieces, line } = Tear.two(w, h, 7), REACH = 0.3;
        const whole = add({ spread: 4, canvas: sheet, scar: Tear.scar([line], w, h), whole: true, x: photo.x, y: photo.y, w: photo.w, h: photo.h, order: 60, fixed: true, lift: HOVER, hidden: true });
        const wave = book.wave(4), sun = { x: photo.x + (0.623 - 0.5) * photo.w, y: photo.y + (0.5 - 0.128) * photo.h };
        const halves = pieces.map((points, i) => {
          const c = Tear.cut(sheet, points, 60 + i), at = { x: (c.x / w - 0.5) * photo.w, y: (0.5 - c.y / h) * photo.h }, [hx, hy, lean] = L.homes[i];
          const it = add({
            spread: 4, name: `half${i}`, label: i ? D.halves.right : D.halves.left, canvas: c.canvas, poly: c.poly, shaded: true, w: (c.w / w) * photo.w, h: (c.h / h) * photo.h,
            at, goal: { x: photo.x + at.x, y: photo.y + at.y }, nest: { x: hx, y: hy, rot: lean * 0.4 }, rest: 0.007, bow: i, lean, order: 10 + i,
          });
          settle(it, { x: hx, y: hy, rot: lean }, false);
          return it;
        });
        const [his, hers] = halves, meet = { x: hers.at.x - his.at.x, y: hers.at.y - his.at.y };
        // Vector còn thiếu để hai mép rách khớp nhau.
        const miss = () => ({ x: hers.x - his.x - meet.x, y: hers.y - his.y - meet.y });
        let shiver = 0;
        const puzzle = { boxes: [], snap: 0, area: L.area, idle: 0, nudge: 20, over: false, unit: "nửa", sun };
        async function join() {
          if (puzzle.over || !his.loose) return;
          hand.it = null;
          for (const it of halves) Object.assign(it, { loose: false, held: false, fixed: true, lean_: null });
          const from = halves.map((it) => ({ x: it.x, y: it.y, rot: it.rot, lift: it.lift, curl: it.curl })), far = Math.hypot(miss().x, miss().y);
          halves.forEach((it) => (it.run = null));
          // Trôi về giữa trang rồi dập vào nhau.
          await play(calm ? 0.05 : 0.42 + far * 0.5, (k) => halves.forEach((it, i) => {
            const f = from[i];
            Object.assign(it, { x: lerp(f.x, it.goal.x, k), y: lerp(f.y, it.goal.y, k), rot: f.rot * (1 - k), lift: lerp(f.lift, HOVER, k), curl: f.curl * (1 - k), tx: it.tx * (1 - k), ty: it.ty * (1 - k), away: false });
          }), "in");
          Sound.snap();
          finish(his);
        }
        return Object.assign(puzzle, {
          ...spill(halves),
          whole, halves, join,
          // Càng gần càng hút như nam châm: nửa đang cầm chồm tới, nửa kia rung rồi trượt lại.
          pull(dt) {
            if (!his.loose || puzzle.over) return;
            const e = miss(), gap = Math.hypot(e.x, e.y), k = clamp(1 - gap / REACH), held = halves.find((it) => it.held);
            for (const it of halves) it.lean_ = null;
            if (!held || !k) return;
            shiver += dt * (26 + 40 * k);
            const free = held === his ? hers : his, sign = held === his ? 1 : -1, pull = k * k;
            held.lean_ = { x: sign * e.x * pull * 0.55, y: sign * e.y * pull * 0.55 };
            free.x -= sign * e.x * pull * 5 * dt;
            free.y -= sign * e.y * pull * 5 * dt;
            free.lift += (0.03 * k - free.lift) * (1 - Math.exp(-10 * dt));
            free.rot += (0.022 * k * Math.sin(shiver) - free.rot * k) * (1 - Math.exp(-22 * dt));
            held.rot = 0.012 * pull * Math.sin(shiver * 1.13 + 1);
            free.order = held.order - 1;
            if (gap < 0.05) join();
          },
          drop(it) {
            const e = miss(), other = it === his ? hers : his;
            if (Math.hypot(e.x, e.y) < REACH * 0.72) return join();
            send(other, { x: other.x, y: other.y, rot: other.lean * 0.5 }, 0.3);
            return send(it, { x: clamp(it.x, L.area[0], L.area[1]), y: clamp(it.y, L.area[2], L.area[3]), rot: it.lean * 0.4 }, 0.24);
          },
          recall: join,
          // Bàn phím: chỉ có một chỗ để đặt, là sát bên nửa kia.
          spots: (it) => [it === his ? { x: hers.x - meet.x, y: hers.y - meet.y } : { x: his.x + meet.x, y: his.y + meet.y }],
          async heal() {
            whole.hidden = false;
            wave.x = sun.x;
            wave.y = sun.y;
          },
        });
      },
    };
    // Đặt một món vào chỗ ban đầu của nó: đã xếp đúng thì nằm yên ở đích, chưa thì kẹp trong trang chờ trượt ra.
    function settle(it, home, solved) {
      it.home = home;
      if (solved || placed.has(it.name)) return Object.assign(it, it.goal, { rot: 0, curl: 0, fixed: true, settled: true, order: 1 });
      Object.assign(it, it.nest, { curl: it.rest, loose: true });
    }
    // Trang vừa mở, các món kẹp bên trong trượt ra. Gập trang lại thì chúng lại nằm gọn vào trong.
    const spill = (list) => ({
      enter: () => Promise.all(list.filter((it) => it.loose).map((it, i) => K.wait(calm ? 0 : i * 0.05).then(() => it.loose && !it.held && send(it, it.home, calm ? 0.01 : 0.75, 0.03)))),
      leave: () => list.filter((it) => it.loose).forEach((it) => send(it, it.nest, calm ? 0.01 : 0.4, 0, "soft")),
    });
    const puzzles = {};
    for (const k in setups) puzzles[k] = setups[k]();

    /* ---------- Trang kết: ảnh đã lành và câu cuối, mỗi chữ một món ---------- */
    let ending = null;
    function makeEnding() {
      const L = layout.end, { photo } = L, w = 900, h = 1200, m = Pages.mounts(photo.w, photo.h, 1100);
      const print = add({ spread: 5, canvas: Tear.print(images.sunset, w, h, 26), shaded: true, ...photo, order: 2, fixed: true, hidden: true });
      const corners = add({ spread: 5, canvas: m.canvas, gloss: 0.2, x: photo.x, y: photo.y, w: m.w, h: m.h, order: 3, off: 0.0016, hidden: true });
      const write = ({ text, x, y, size }) => Pages.letters(text, x, y, size, S).map((g) => add({ spread: 5, ...g, ink: true, gloss: 0, order: 5, hidden: true }));
      // Những tấm ảnh vừa sửa, để dành cho lúc bị hút đi.
      const flock = items.filter((it) => it.goal && it.spread < 4 && it.mesh).map((it) => add({ spread: 5, map: it.u.uMap.value, w: it.w, h: it.h, x: 0, y: 0, order: 30, hidden: true, away: true, gloss: 0.3 }));
      return (ending = { print, corners, line: write(L.lines[0]), stop: write(L.lines[1]), flock });
    }
    // Cặp trang trong cuốn sách nằm trên cỏ ở cảnh cuối: bên phải là số năm và "Còn tiếp", bên trái để trống,
    // chiếu xong đoạn phim thì có thêm tấm ảnh biết cử động (print vẽ từng khung hình, photo là món nằm trên trang).
    let coda = null;
    function makeCoda() {
      const write = (text, { x, y, size }) => Pages.letters([text], x, y, size, S).map((g) => add({ spread: 6, ...g, ink: true, gloss: 0, order: 5 }));
      const print = Film.print(), { x, y, h, rot } = layout.last.print;
      const photo = add({ spread: 6, canvas: print.canvas, shaded: true, fixed: true, gloss: 0.2, x, y, rot, w: h * print.ratio, h, off: 0.0016, order: 2, hidden: true });
      // Dòng viết tay cạnh clip bắn tim: mỗi dòng một mảnh để viết ra lần lượt.
      const n = layout.last.note, note = Pages.rows(D.last.note, n.size, S, n.width).map((text, i) => {
        const t = Pages.line(text, n.size, S, { align: "center", width: 9 });
        return add({ spread: 6, canvas: t.canvas, ink: true, gloss: 0, x: n.x, y: n.y - i * n.lead, w: t.w, h: t.h, rot: 0.014, order: 5, off: 0.0014 });
      });
      return (coda = { year: write(D.last.year, layout.last.year), more: write(D.last.more, layout.last.more), note, photo, print });
    }

    async function finish(lastPiece) {
      const p = current, k = spread;
      p.over = true;
      await K.wait(0.25);
      await p.heal(lastPiece);
      done.add(k);
      onSolved?.(k);
    }

    return {
      group, items, hand, update, tick, pick, grab, drop, loose, glint, height, at: (k) => puzzles[k],
      get unit() {
        return current?.unit ?? "mảnh";
      },
      get ending() {
        return ending ?? makeEnding();
      },
      get coda() {
        return coda ?? makeCoda();
      },
      has: (k) => !!puzzles[k],
      over: (k) => !puzzles[k] || puzzles[k].over,
      // Vào một cặp trang: câu đố ở đó bắt đầu tính giờ gợi ý.
      enter(k) {
        spread = k;
        current = puzzles[k] ?? null;
        if (current && !current.over) {
          Object.assign(current, { idle: 0, nudge: 20 });
          return current.enter();
        }
      },
      leave() {
        if (current && !current.over) current.leave();
        current = null;
      },
      get stuck() {
        return !!current?.told && !current.over;
      },
      // "Để sách tự nhớ": từng mảnh tự bay về chỗ.
      async recall() {
        if (!current || current.over) return;
        if (hand.it) await drop();
        if (current.recall) return current.recall();
        for (const it of loose().reverse()) {
          it.order = ++top;
          fix(it, calm ? 0.05 : 0.8, 0.07);
          await K.wait(calm ? 0.05 : 0.28);
        }
      },
      // Chơi bằng bàn phím: nhấc lên, đi giữa các ô trống, thả.
      lift(it) {
        const spots = current.spots?.(it) ?? items.filter((o) => o.goal && o.spread === spread && !o.fixed).map((o) => o.goal).sort((a, b) => b.y - a.y || a.x - b.x);
        let i = -1, goal = { x: it.x, y: it.y };
        grab(it, () => goal);
        hand.gx = hand.gy = 0;
        return {
          step(n) {
            i = (i + n + spots.length + (i < 0 && n < 0 ? 1 : 0)) % spots.length;
            goal = spots[i];
            return `Chỗ ${i + 1} trên ${spots.length}${goal.clue ? `: ${goal.clue}` : ""}`;
          },
          cancel() {
            hand.it = null;
            it.held = false;
            return send(it, it.back, 0.3);
          },
        };
      },
      dispose() {
        for (const it of [...items]) remove(it);
      },
    };
  }
  return { create };
})();
