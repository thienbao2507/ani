// Cảnh 4 và 5: hai nửa ảnh chạm nhau làm mặt trời sáng lên, sách cũ hoá mới, "Hết." rồi cuốn sách hút tất cả vào trong.
// C là những thứ của main.js: cuốn sách, máy quay, đèn, hậu kỳ.
window.Magic = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, PI = Math.PI;

  const QUAD = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  const shine = (w, h, fragment, uniforms, order) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: `varying vec2 vUv; ${K.NOISE} ${fragment}`, uniforms, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false })
    );
    m.frustumCulled = false;
    m.renderOrder = order;
    m.visible = false;
    return m;
  };

  function create(C) {
    const { book, puzzles, mood, calm } = C, group = new T.Group(), time = { value: 0 };

    // Quầng, tia và vệt loé nghiêng của mặt trời, cùng hướng với vệt loé có sẵn trong ảnh.
    const sun = { value: 0 };
    const glare = shine(3.4, 3.4, `
      uniform float uK, uTime;
      void main() {
        vec2 p = vUv * 2. - 1.; float r = length(p); vec2 d = p / max(r, 1e-4);
        float rays = pow(vn(d * 5. + uTime * .10) * .6 + vn(d * 13. - uTime * .07) * .4, 3.) * 2.4;
        float a = exp(-r * r * 1100.) * 1.5 + exp(-r * 21.) * .85 + rays * exp(-r * 5.2) * .8 * uK + exp(-abs(p.y + p.x * .17) * 95.) * exp(-abs(p.x) * 4.5) * .75;
        a *= uK * smoothstep(1., .55, r);
        gl_FragColor = vec4(mix(vec3(1., .56, .18), vec3(1., .90, .66), clamp(a, 0., 1.)) * a, 0.);
      }`, { uK: sun, uTime: time }, 8000);

    // Khe sáng mở dọc gáy sách.
    const slit = { uOpen: { value: 0 }, uK: { value: 0 }, uTime: time };
    const crack = shine(2.4, 1.5, `
      uniform float uOpen, uK, uTime;
      void main() {
        vec2 p = (vUv - .5) * vec2(2.4, 1.5); float y = clamp(abs(p.y) / .505, 0., 1.), w = uOpen * sqrt(1. - y * y) * (1. + .16 * (vn(vec2(p.y * 9., uTime * 3.)) - .5));
        float d = abs(p.x) - w + .035 * smoothstep(.9, 1.2, abs(p.y) / .505), hot = smoothstep(.006, -.006, d);
        float rays = vn(vec2(p.y * 22. / (1. + abs(p.x) * 5.), uTime * 1.3 + step(0., p.x) * 9.)) * .8 + .4;
        float a = hot + (exp(-max(d, 0.) * 26.) * .8 + exp(-max(d, 0.) * 6.5) * .55 * rays) * smoothstep(.75, .42, abs(p.y));
        a *= uK; gl_FragColor = vec4(mix(vec3(1., .80, .50), vec3(1., .985, .94), clamp(a, 0., 1.)) * a, clamp(hot * uK, 0., 1.));
      }`, slit, 7000);
    group.add(glare, crack);

    // Những tờ giấy bay vụt qua hai bên rồi chui vào khe.
    const COUNT = calm ? 0 : 130, run = { value: 0 }, eye = { value: new T.Vector3() };
    const paper = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1.25, 8, 1)), seeds = new Float32Array(COUNT * 4), rand = K.random(12);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
    paper.setAttribute("aSeed", new T.InstancedBufferAttribute(seeds, 4));
    paper.instanceCount = COUNT;
    const sheets = new T.Mesh(paper, new T.ShaderMaterial({
      vertexShader: `
        attribute vec4 aSeed; uniform float uRun; uniform vec3 uHole; varying vec2 vUv; varying float vLit, vA, vKind;
        mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
        void main() {
          float t = clamp((uRun - aSeed.x * .62) / .38, 0., 1.), k = t * t * (1.2 - .2 * t), size = mix(.10, .24, aSeed.y);
          float r = mix(1.1 + 1.5 * aSeed.z, 0., k), a = aSeed.w * 6.283 + 3.4 * k * k, z = mix(.25 + 2.7 * fract(aSeed.x * 7.3 + aSeed.w), .02, pow(k, .75));
          vec3 p = vec3(position.xy * size, 0.); float bend = position.x * 2.4 + 1.2 * sin(aSeed.y * 40. + uRun * 16.);
          p.z = size * .30 * cos(bend); vec3 n = normalize(vec3(sin(bend) * .8, 0., 1.));
          float stretch = 1. + 2.2 * k; p.y *= stretch;
          vec3 w = vec3(aSeed.y * 9. + uRun * mix(4., 11., aSeed.z), aSeed.z * 7. + uRun * mix(3., 9., aSeed.x), 0.) * (1. - .7 * k);
          p.yz = spin(w.x) * p.yz; n.yz = spin(w.x) * n.yz; p.xz = spin(w.y) * p.xz; n.xz = spin(w.y) * n.xz;
          p.xy = spin(a - 1.57) * p.xy; n.xy = spin(a - 1.57) * n.xy; p *= mix(1., .12, smoothstep(.72, 1., k));
          vec3 q = uHole + vec3(cos(a) * r, sin(a) * r * .8, z) + p;
          vUv = uv; vKind = aSeed.z; vA = smoothstep(0., .10, t) * (1. - smoothstep(.93, 1., t)); vLit = .52 + .48 * abs(n.z) + .35 * smoothstep(1., .1, r);
          gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
        }`,
      fragmentShader: `
        varying vec2 vUv; varying float vLit, vA, vKind; ${K.NOISE} ${K.PRINT}
        void main() {
          vec3 c = mix(vec3(.985, .955, .885), vec3(.42, .33, .25), print(vUv, vKind) * .55) * mix(vec3(.86, .78, .68), vec3(1.), clamp(vLit, 0., 1.)) * mix(.86, 1.06, clamp(vLit, 0., 1.));
          gl_FragColor = vec4(min(c, 1.) * vA, vA);
        }`,
      uniforms: { uRun: run, uHole: eye }, side: T.DoubleSide, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    }));
    sheets.frustumCulled = false;
    sheets.renderOrder = 8500;
    sheets.visible = false;
    group.add(sheets);

    const gold = (n, x, y, z, spread, seconds = 2) => C.dust.puff(x, y, z, 0, 0, n, { spread, gold: 1, glow: 0.9, seconds });
    const fresh = () => [0, 1, 2, 3, 4, 5, 6, 7].forEach((k) => (book.wave(k).z = 0));
    // Viết lần lượt từng chữ.
    const pen = (list, step, each) => Promise.all(list.map((g, i) => wait(calm ? 0 : i * step).then(() => play(calm ? 0.3 : each, (k) => (g.u.uReveal.value = k), "line"))));

    /* ---------- Cảnh 4 ---------- */
    async function renew() {
      const p = puzzles.at(4), at = p.sun, z = puzzles.height(p.whole) + p.whole.lift, { look } = C.post, seam = book.seam.value;
      glare.position.set(at.x, at.y, z);
      glare.visible = true;
      Object.assign(mood, { x: at.x, y: at.y, z: z + 0.2 });
      C.post.on = true;
      // Mặt trời trong ảnh sáng lên, tràn ra ngoài khung.
      look.knee = 1.02; // trang giấy vốn đã sáng, chỉ để mặt trời toả quầng
      play(calm ? 0.5 : 1.7, (k) => ((mood.sun = k), (sun.value = k), (look.glow = 0.9 * k)));
      play(calm ? 0.6 : 2.1, (k) => (book.wave(4).z = 1 - k), "line").then(() => p.halves.forEach((h) => (h.hidden = true)));
      for (let i = 0; i < (calm ? 0 : 6); i++) wait(0.2 + i * 0.16).then(() => gold(14, at.x, at.y, z, 0.16));
      await wait(calm ? 0.5 : 1.05);
      // Lửa chạy dọc đường chỉ gáy, từ ngang mặt trời ra hai đầu.
      const cy = at.y + 0.5;
      play(calm ? 0.4 : 1.1, (k) => seam.set(0.95 * k, cy, 1.5 * ease(0, 0.25, k), 0), "line");
      await wait(calm ? 0.5 : 1.15);
      // Tấm ảnh tan thành ánh sáng.
      gold(60, at.x, at.y - 0.1, z, 0.3, 2.4);
      play(0.7, (k) => ((p.whole.alpha = 1 - k), (sun.value = 1 - 0.55 * k)));
      await wait(0.3);
      fresh();
      // Trang lật ngược về đầu sách, ảnh vừa sửa loé qua.
      C.phase("closing");
      C.look("cover", calm ? 0.6 : 2.6);
      if (!calm) {
        book.beginTurn(0, 4, 12, 0.16, C.flash());
        await play(1.55, (k) => book.setTurn(1 - k, 0.55 * Math.sin(PI * k)));
        book.endTurn();
      } else book.show(0);
      p.whole.hidden = true;
      play(calm ? 0.4 : 1.1, (k) => ((seam.z = 1.5 * (1 - k)), (sun.value = 0.45 * (1 - k)), (mood.sun = 1 - 0.75 * k)), "in");
      await play(calm ? 0.4 : 1.1, (k) => C.lid(PI * (1 - k), -0.12 * Math.sin(PI * k)), "in");
      glare.visible = false;
      for (let i = 0; i < 12; i++) gold(3, book.bw * (0.3 + Math.random() * 0.7), (Math.random() - 0.5) * book.bh, 0.15, 0.03, 1.6);
      // Làn sáng quét từ gáy ra mép: vết nứt liền lại, da bóng lên, vàng chảy về đúng nét chữ.
      const { oldness, gold: foil, gloss } = book.state;
      Sound.renew();
      play(calm ? 0.6 : 2.7, (k) => ((mood.warm = k), (mood.sun = 0.25 * (1 - k)), (look.glow = lerp(0.9, 0.5, k))));
      play(calm ? 0.6 : 2.5, (k) => (oldness.value = 1 - k), "line");
      wait(calm ? 0 : 0.5).then(() => play(calm ? 0.6 : 2.4, (k) => (gloss.value = k)));
      await wait(calm ? 0.3 : 0.8);
      for (let i = 0; i < (calm ? 0 : 8); i++) wait(i * 0.2).then(() => gold(5, book.bw * (0.2 + i * 0.08), (Math.random() - 0.5) * 0.7, 0.16, 0.06, 1.8));
      await play(calm ? 0.6 : 2.5, (k) => (foil.value = k), "line");
      // Máy quay lướt nhẹ cho chữ vàng bắt sáng.
      await play(calm ? 0.6 : 2, (k) => (C.eye.yaw = lerp(C.eye.yaw, -0.07, k * 0.12)));
      await finale();
    }

    // Mở ra trang cuối và viết câu kết.
    async function finale() {
      const e = puzzles.ending;
      C.look("end", calm ? 0.5 : 2.6);
      await play(calm ? 0.4 : 1.45, (k) => C.lid(PI * k, 0.12 * Math.sin(PI * k)));
      C.lid(PI, 0);
      e.print.hidden = e.corners.hidden = false;
      if (!calm) {
        book.beginTurn(0, 5, 12, 0.16, C.flash());
        await play(1.6, (k) => book.setTurn(k, -0.55 * Math.sin(PI * k)));
        book.endTurn();
      } else book.show(5);
      play(1.4, (k) => ((C.post.look.glow = lerp(0.5, 0.3, k)), (C.post.look.knee = 1)));
      await wait(0.6);
      for (const g of [...e.line, ...e.stop]) (g.hidden = false), (g.u.uReveal.value = 0);
      await pen(e.line, 0.092, 0.34);
      C.say(`${SACH_DATA.end.line} ${SACH_DATA.end.stop}`);
      await wait(0.6);
      Sound.theEnd();
      await pen(e.stop, 0.16, 0.42);
      await wait(0.7);
      C.phase("end");
    }
    // Dựng thẳng trang kết, dùng khi xoay màn hình giữa chừng hoặc nhảy cảnh.
    function settleEnd() {
      const e = puzzles.ending, s = book.state;
      fresh();
      Object.assign(mood, { sun: 0, warm: 1 });
      [s.oldness.value, s.gold.value, s.gloss.value] = [0, 1, 1];
      e.print.hidden = e.corners.hidden = false;
      for (const g of [...e.line, ...e.stop]) (g.hidden = false), (g.u.uReveal.value = 1);
      C.post.on = true;
      Object.assign(C.post.look, { glow: 0.3, knee: 1 });
      C.lid(PI, 0);
      book.show(5);
    }

    /* ---------- Cảnh 5 ---------- */
    async function swallow() {
      const e = puzzles.ending, { look } = C.post, cy = -0.03, [dot] = e.stop.slice(-1), word = e.stop.slice(0, -1), seam = book.seam.value;
      C.phase("swallow");
      Sound.swallow(calm);
      if (calm) return play(1.6, (k) => (look.white = k));
      const drawn = (it, seconds, { turn = 1, curve = "in", lift = 0.03 } = {}) => {
        // Trượt theo đường xoáy vào khe, càng gần càng dẹt và nhỏ.
        const x = it.x, y = it.y, r = it.rot, h = it.lift;
        return play(seconds, (k) => {
          it.x = x * (1 - k);
          it.y = lerp(y, cy + (y - cy) * 0.25, k) + Math.sin(PI * k) * 0.05 * turn;
          it.rot = r + turn * 1.7 * k * k;
          it.zoom = lerp(1, 0.16, k * k);
          it.lift = h + lift * Math.sin(PI * k);
          it.alpha = 1 - ease(0.88, 1, k);
        }, curve).then(() => (it.hidden = true));
      };
      // Chữ "Hết." run nhẹ. Dấu chấm rơi ra, nảy một cái rồi lăn về phía gáy.
      const home = e.stop.map((g) => ({ x: g.x, y: g.y }));
      play(1.5, (k) => word.forEach((g, i) => ((g.rot = 0.07 * k * Math.sin(k * 62 + i * 2)), (g.x = home[i].x + 0.0022 * k * Math.sin(k * 71 + i)))), "line");
      const from = home[home.length - 1];
      await wait(0.45);
      await play(0.3, (k) => (dot.y = from.y - 0.055 * k), "in");
      await play(0.2, (k) => ((dot.y = from.y - 0.055 + 0.018 * Math.sin(PI * k)), (dot.x = from.x - 0.03 * k)), "line");
      slit.uK.value = 1;
      crack.position.set(0, cy, puzzles.height({ away: false, spread: 5, x: 0.02, y: cy }) + 0.012);
      crack.visible = true;
      eye.value.set(0, cy, crack.position.z);
      const x0 = dot.x;
      play(1.2, (k) => ((slit.uOpen.value = 0.012 * k), seam.set(1.2, 0.5, 2.2 * k, 0)));
      await play(0.85, (k) => ((dot.x = x0 * (1 - k)), (dot.rot = -14 * k)), "in");
      dot.hidden = true;
      // Từng chữ trượt theo, chữ gần khe đi trước. Nút bấm cũng bị kéo tuột đi.
      const letters = [...word, ...e.line].sort((a, b) => a.x - b.x);
      letters.forEach((g, i) => wait(i * 0.036).then(() => drawn(g, 0.72, { turn: i % 2 ? 1 : -1 })));
      C.dragButton(0.55);
      wait(0.35).then(() => (drawn(e.corners, 0.8, { turn: -0.7 }), drawn(e.print, 1.05, { turn: 0.8, lift: 0.16 })));
      e.flock.forEach((it, i) => {
        // Các ảnh vừa sửa bong ra từ mép sách, xoáy vào khe.
        const a = i * 2.4, r = 0.75 + (i % 3) * 0.22;
        Object.assign(it, { x: Math.cos(a) * r * 1.25, y: Math.sin(a) * r * 0.8, rot: a, zoom: 0.9, alpha: 0 });
        wait(0.2 + i * 0.085).then(() => {
          it.hidden = false;
          return play(1.35, (k) => {
            const q = r * (1 - k * k), b = a + 3.1 * k * k;
            Object.assign(it, { x: Math.cos(b) * q * 1.25, y: cy + Math.sin(b) * q * 0.8, rot: a + 5 * k * k, lift: 0.34 * Math.sin(PI * (0.15 + 0.85 * k)), zoom: 0.9 * (1 - 0.86 * k * k), alpha: ease(0, 0.12, k) * (1 - ease(0.92, 1, k)), tx: 0.5 * Math.sin(k * 9 + i), ty: 0.5 * Math.cos(k * 8 + i) });
          }, "soft").then(() => (it.hidden = true));
        });
      });
      sheets.visible = true;
      play(3.05, (k) => (run.value = k), "line");
      play(2.0, (k) => ((slit.uOpen.value = 0.012 + 0.075 * k), seam.set(1.2, 0.5, 2.2 + 4 * k, k)), "in");
      play(2.1, (k) => ((look.pull = 0.42 * k), (look.twist = 0.55 * k), (look.glow = lerp(0.3, 0.9, k)), (look.knee = lerp(1, 0.86, k))), "in");
      C.stare(0, cy, crack.position.z); // tâm méo bám theo khe sách
      await wait(1.45);
      // Máy quay bị kéo tuột theo, càng lúc càng nhanh, tới khi chỉ còn màu trắng.
      const e0 = { ...C.eye };
      play(1.5, (k) => ((look.blur = 0.5 * k), (slit.uOpen.value = Math.max(slit.uOpen.value, 0.09 + 0.3 * k))), "in");
      wait(1.02).then(() => play(0.5, (k) => (look.white = k), "soft"));
      await play(1.55, (k) => {
        C.eye.x = lerp(e0.x, 0, Math.min(1, k * 2.2));
        C.eye.y = lerp(e0.y, cy, Math.min(1, k * 2.2));
        C.eye.d = lerp(e0.d, 0.32, k);
        C.eye.tilt = e0.tilt * (1 - k);
        look.pull = 0.42 + 0.3 * k;
      }, "in");
      look.white = 1;
    }
    // Trả mọi thứ về như chưa bị hút, dùng khi dựng lại sách cho cảnh cuối.
    function calmDown() {
      glare.visible = crack.visible = sheets.visible = false;
      book.seam.value.set(0, 0.5, 0, 0);
      Object.assign(C.post.look, { pull: 0, twist: 0, blur: 0 });
    }

    /* ---------- Cảnh 8: cũng cuốn sách đó, bìa mới, nằm trên cỏ ---------- */
    // opened: đã mở và viết xong rồi, dùng khi xoay màn hình ở cảnh cuối. noted: đã viết dòng cạnh clip bắn tim, ended: đã viết "Còn tiếp".
    function rest(opened, ended = false, noted = ended) {
      calmDown();
      const s = book.state, { uTorchC, uAmbient, uKeyDir, uKeyC, uUp } = book.light, tilt = 0.5;
      [s.oldness.value, s.gold.value, s.gloss.value] = [0, 1, 0.5];
      const { year, more, note, photo } = puzzles.coda;
      for (const it of puzzles.items) it.hidden = it.spread !== 6;
      photo.hidden = true;
      for (const g of year) g.u.uReveal.value = opened ? 1 : 0;
      for (const g of more) g.u.uReveal.value = ended ? 1 : 0;
      for (const g of note) g.u.uReveal.value = noted ? 1 : 0;
      fresh();
      book.prepare([6, 7]);
      C.lid(opened ? PI : 0, 0);
      book.show(opened ? 6 : 7);
      book.table.visible = C.dust.points.visible = glare.visible = false;
      // Ánh sáng ngoài trời: vòm trời sáng ở phía trên, nắng sớm rọi từ phía sau gáy tới.
      uTorchC.value.set(0, 0, 0, 1);
      uAmbient.value.setRGB(0.66, 0.6, 0.6);
      uKeyC.value.setRGB(0.62, 0.45, 0.27);
      uKeyDir.value.set(0.35, 0.8, 0.5).normalize();
      uUp.value.set(0, Math.sin(tilt), Math.cos(tilt));
    }
    async function reopen() {
      Sound.onward();
      await play(calm ? 0.4 : 1.9, (k) => C.lid(PI * k, 0.13 * Math.sin(PI * k)));
      C.lid(PI, 0);
      if (!calm) {
        book.beginTurn(7, 6, 12, 0.16);
        await play(2, (k) => book.setTurn(k, -0.55 * Math.sin(PI * k)));
        book.endTurn();
      } else book.show(6);
      await wait(0.3);
      await pen(puzzles.coda.year, 0.26, 0.8);
    }
    // Dòng viết tay cạnh clip bắn tim: mực thấm ra từng nét, hết dòng này mới tới dòng kia, câu dài thì viết lâu hơn.
    async function whisper() {
      for (const g of puzzles.coda.note) {
        await play(calm ? 0.4 : 0.5 + 2.1 * g.w, (k) => (g.u.uReveal.value = k), "line");
        await wait(calm ? 0 : 0.16);
      }
    }
    // Dòng "Còn tiếp", viết sau khi đoạn phim chiếu xong.
    async function unfinished() {
      Sound.unfinished();
      await pen(puzzles.coda.more, 0.1, 0.45);
    }

    return {
      group, renew, finale, settleEnd, swallow, calmDown, rest, reopen, whisper, unfinished,
      update(dt) {
        time.value += dt;
        if (glare.visible) glare.quaternion.copy(C.camera.quaternion);
      },
      dispose: () => group.children.forEach((m) => (m.geometry.dispose(), m.material.dispose())),
    };
  }
  return { create };
})();
