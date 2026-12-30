// Hành lang giữa trời (cảnh 7): những khung vòm trắng nối nhau dọc lối cỏ, ảnh treo trong vòm, dưới mỗi tấm là một mảnh giấy ghi chú.
// Đồng cỏ, hoa và bầu trời quanh đó ở land.js. Lối đi thẳng tắp, chỉ có bước tới, để không ai bị chóng mặt.
window.Hall = (() => {
  const T = THREE, K = Kit, { lerp, ease } = K, D = SACH_DATA;
  const BAND = 0.1, DEEP = 0.15; // khung vòm: bản rộng và bề dày
  const MAT = 0.06, RIM = 0.028, THICK = 0.036; // viền giấy, viền gỗ và bề dày khung ảnh

  /* Dãy cổng. Màn ngang: ba vòm liền nhau, vòm giữa để đi, hai vòm bên treo ảnh. Màn dọc: một vòm cao, ảnh treo phía trên, đi bên dưới. */
  function plan(portrait) {
    const arches = portrait ? [{ x: 0, r: 0.95, y: 3.4 }] : [{ x: 0, r: 0.95, y: 2.15 }, { x: -2.02, r: 0.97, y: 1.96 }, { x: 2.02, r: 0.97, y: 1.96 }]; // tâm, nửa lòng vòm, cao tới chân vòm
    const count = portrait ? D.walk.length : Math.ceil(D.walk.length / 2), gap = portrait ? 4.6 : 6.2, first = portrait ? 6.4 : 6.6, last = first + (count - 1) * gap;
    const wide = Math.max(...arches.map((a) => a.x + a.r + BAND)), posts = arches.flatMap(({ x, r }) => [x - r - BAND / 2, x + r + BAND / 2]);
    const F = (v) => v.toFixed(3), hang = portrait ? [[0, 3.06, 0.53, 0.68]] : [[2.02, 1.72, 0.7, 0.72]]; // ảnh coi như cùng một cỡ, chỉ để tính bóng
    // Dương: ánh sáng lọt qua. Âm: trúng khung vòm hay tấm ảnh.
    const SOLID = `
      float solidAt(vec2 q) {
        float d = 9.; vec2 a;
        ${arches.map(({ x, r, y }) => `a = q - vec2(${F(x)}, ${F(y)}); d = min(d, abs((a.y < 0. ? abs(a.x) : length(a)) - ${F(r + BAND / 2)}) - ${F(BAND / 2)});`).join(" ")}
        ${hang.map(([x, y, w, h]) => `a = abs(vec2(abs(q.x), q.y) - vec2(${F(x)}, ${F(y)})) - vec2(${F(w)}, ${F(h)}); d = min(d, max(a.x, a.y));`).join(" ")}
        return d;
      }`;
    return { portrait, arches, count, gap, first, last, end: last + 3.2, wide, posts, wall: portrait ? 9 : arches[0].r + BAND, clear: portrait ? 0.62 : 0.8, SOLID };
  }

  /* ---------- Khung vòm: một thanh vát cạnh uốn theo hình cổng ---------- */
  function arches(road) {
    const pos = [], nor = [], side = [], idx = [], STEPS = 44, c = 0.016;
    road.arches.forEach(({ x, r, y }, n) => {
      const path = [[-r - BAND / 2, -0.2, -1, 0], [-r - BAND / 2, y, -1, 0]], a = BAND / 2, b = (n ? DEEP - 0.02 : DEEP) / 2;
      for (let i = 1; i < STEPS; i++) {
        const t = Math.PI * (1 - i / STEPS), u = Math.cos(t), v = Math.sin(t);
        path.push([u * (r + BAND / 2), y + v * (r + BAND / 2), u, v]);
      }
      path.push([r + BAND / 2, y, 1, 0], [r + BAND / 2, -0.2, 1, 0]);
      // Mặt cắt: [ra ngoài, tới trước] của tám đỉnh, đi hết một vòng.
      const ring = [[-a, -b + c], [-a, b - c], [-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b]];
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % 8], l = Math.hypot(q[0] - p[0], q[1] - p[1]), na = -(q[1] - p[1]) / l, nb = (q[0] - p[0]) / l, base = pos.length / 3;
        path.forEach(([px, py, ux, uy], i) => {
          for (const [e, f] of [p, q]) {
            pos.push(x + px + ux * e, py + uy * e, f);
            nor.push(ux * na, uy * na, nb);
            side.push(na);
          }
          if (i) idx.push(base + i * 2 - 2, base + i * 2, base + i * 2 - 1, base + i * 2 - 1, base + i * 2, base + i * 2 + 1);
        });
      });
    });
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("aSide", new T.Float32BufferAttribute(side, 1)); // âm: mặt quay vào lòng vòm
    g.setIndex(idx);
    g.setAttribute("aS", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: road.count }, (_, i) => road.first + i * road.gap)), 1));
    g.instanceCount = road.count;
    return g;
  }

  /* ---------- Mảnh giấy ghi chú: giấy kem, chữ mực xanh đậm ---------- */
  function slip(text, size, width, seed) {
    const S = 460, px = size * S, rand = K.random(seed), [, probe] = K.canvas(8, 8);
    Pages.setFont(probe, "hand", px);
    const lines = Pages.wrap(probe, text, width * S), lead = 1.24, padX = px * 0.62, padY = px * 0.42, wide = Math.max(...lines.map((l) => probe.measureText(l).width));
    const w = wide + 2 * padX, h = px * (1.04 + (lines.length - 1) * lead) + 2 * padY, m = 6, [c, g] = K.canvas(w + 2 * m, h + 2 * m);
    g.translate(m, m);
    // Mép giấy xé tay hơi lượn.
    const edge = (x0, y0, x1, y1) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 26);
      for (let i = 0; i < n; i++) g.lineTo(lerp(x0, x1, i / n) + (rand() - 0.5) * 2.6, lerp(y0, y1, i / n) + (rand() - 0.5) * 2.6);
    };
    g.beginPath();
    edge(0, 0, w, 0), edge(w, 0, w, h), edge(w, h, 0, h), edge(0, h, 0, 0);
    g.closePath();
    g.fillStyle = "#f7efd9";
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 46; i++) {
      const x = rand() * w, y = rand() * h, r = px * (0.4 + rand() * 1.4), f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, i % 3 ? "rgb(214 190 140 / 0.10)" : "rgb(255 255 255 / 0.22)");
      f.addColorStop(1, "rgb(255 255 255 / 0)");
      g.fillStyle = f;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    g.shadowColor = "rgb(120 86 44 / 0.75)";
    g.shadowBlur = 12;
    g.strokeStyle = "rgb(150 112 62 / 0.5)";
    g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
    g.restore();
    // Nét chữ tô đậm thêm cho rõ từ xa.
    g.strokeStyle = "#17244a";
    g.lineWidth = px * 0.03;
    g.lineJoin = "round";
    Pages.setFont(g, "hand", px);
    lines.forEach((l, i) => g.strokeText(l.normalize("NFC"), (w - g.measureText(l.normalize("NFC")).width) / 2, padY + px * (0.8 + i * lead)));
    Pages.write(g, lines, { x: w / 2, y: padY + px * 0.8, px, lead, kind: "hand", color: "#17244a", align: "center" });
    return { canvas: c, w: c.width / S, h: c.height / S };
  }

  // field: đồng cỏ của Land.meadow(), để dùng chung ánh sáng và sương.
  function create(shared, photos, road, field) {
    const { portrait } = road, group = new T.Group(), open = new T.Group(), gate = { ...shared.gate, uMine: shared.other }, all = { ...field.air, ...gate }, veil = { value: 1 };
    group.add(open);
    const mesh = (geometry, vertexShader, fragmentShader, extra = {}, order = 0) => {
      const { uniforms, ...rest } = extra, m = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader, fragmentShader: `${Land.LIN} ${Land.GATE} ${field.light} ${fragmentShader}`, uniforms: { ...all, ...uniforms }, ...rest }));
      m.frustumCulled = false;
      m.renderOrder = order;
      return m;
    };
    const glass = { transparent: true, premultipliedAlpha: true, depthWrite: false };

    open.add(mesh(arches(road), `
      attribute float aSide, aS; varying vec3 vP, vN; varying float vIn; ${Land.GATE_V}
      void main() { vP = position - vec3(0., 0., aS); vN = normal; vIn = max(-aSide, 0.); vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
      varying vec3 vP, vN; varying float vIn; uniform vec3 uPaintC; uniform sampler2D uGrain;
      void main() {
        gate();
        vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float grain = texture2D(uGrain, vec2(vP.x + vP.z, vP.y) * .6).r - .45;
        vec3 c = uPaintC * (1. + .24 * N.y + .16 * N.z + grain * .10) + uSunC * (max(dot(N, uSunDir), 0.) * .55 + pow(max(dot(reflect(-V, N), uSunDir), 0.), 12.) * .5);
        c += uLampC * (vIn * .42 + max(N.z, 0.) * .05); // lòng vòm tự sáng như khe cửa
        c *= mix(.22, 1., smoothstep(-.03, .42, vP.y)); // chân cổng chìm trong cỏ
        gl_FragColor = show(srgb(haze(c, vP)));
      }`));

    /* ---------- Ảnh và mảnh giấy ghi chú treo trong vòm ---------- */
    const box = new T.BoxGeometry(1, 1, 1), hung = [], textures = [], pickable = [], cords = [], big = portrait ? 0.9 : 1, lean = portrait ? 0.2 : 0.035;
    const PLACE = `varying vec3 vP, vN, vO; varying vec2 vUv; ${Land.GATE_V} uniform vec3 uSize; void main() { vO = position * uSize; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * (normal / uSize)); vG = (uGate * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    D.walk.forEach((item, i) => {
      const image = photos[item.photo], ratio = image.width / image.height, h = Math.min(1.44, 1.46 / ratio, 1.24 / Math.sqrt(ratio)) * big, w = h * ratio, fw = w + 2 * (MAT + RIM), fh = h + 2 * (MAT + RIM);
      const side = portrait ? 0 : i % 2 ? 1 : -1, arch = road.arches[side < 0 ? 1 : side ? 2 : 0], s = road.first + (portrait ? i : i >> 1) * road.gap;
      // Tấm ngang thấp hơn tấm dọc thì treo nhích lên, khỏi hở một khoảng dưới đỉnh vòm.
      const note = slip(item.caption, portrait ? 0.112 : 0.136, portrait ? 1.42 : 1.72, 70 + i), y = (portrait ? 2.44 : 1.02) + fh / 2 + (1.62 * big - fh) * 0.3;
      const holder = new T.Group();
      holder.position.set(arch.x, y, -s);
      holder.rotation.x = lean;
      const map = new T.Texture(image);
      map.anisotropy = 8;
      map.needsUpdate = true;
      const photo = mesh(box, PLACE, `
        varying vec3 vP, vN, vO; varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uSize, uPaintC; uniform vec2 uHalf;
        void main() {
          gate();
          vec3 c, N = normalize(vN), V = normalize(cameraPosition - vP); vec2 q = abs(vO.xy) - uHalf; float d = max(q.x, q.y), px = fwidth(d), warm = clamp(uLampC.r, 0., 1.);
          if (vO.z > uSize.z * .499) {
            vec3 mat_ = vec3(.965, .945, .905) * (1. - .16 * (1. - smoothstep(.0035 - px, .0035 + px, abs(d - .004)))); // mép giấy bồi vát vào ảnh
            c = mix(texture2D(uMap, clamp(vO.xy / uHalf * .5 + .5, 0., 1.)).rgb, mat_, smoothstep(-px, px, d));
            float e = d - ${MAT.toFixed(3)}; vec3 wood = mix(vec3(.30, .20, .13), vec3(.52, .37, .24), smoothstep(0., ${RIM.toFixed(3)}, e) * .7);
            c = mix(c * (1. - .22 * smoothstep(.030, 0., -e) * step(e, 0.)), wood, smoothstep(-px, px, e));
          } else c = vec3(.26, .17, .11) * (.8 + .5 * max(N.y, 0.));
          c = lin(c * mix(vec3(1., .985, .97), vec3(1., .955, .885), warm)) * mix(1., .93, warm) + uSkyC * .16 * pow(1. - max(dot(N, V), 0.), 4.);
          gl_FragColor = show(srgb(haze(c, vP)));
        }`, { uniforms: { uMap: { value: map }, uSize: { value: new T.Vector3(fw, fh, THICK) }, uHalf: { value: new T.Vector2(w / 2, h / 2) } } });
      photo.frustumCulled = true;
      photo.scale.set(fw, fh, THICK);
      photo.userData.index = i;
      pickable.push(photo);
      const paper = K.texture(note.canvas, { premultiplyAlpha: true }), shown = `smoothstep(${portrait ? "7.4, 5.4" : "13., 10."}, distance(vP, cameraPosition))`; // shown: lại gần thì mảnh giấy mới hiện
      const slipU = { uMap: { value: paper }, uSize: { value: new T.Vector3(note.w, note.h, 1) } }, text = mesh(new T.PlaneGeometry(1, 1), PLACE, `
        varying vec3 vP, vN, vO; varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uSize;
        void main() {
          gate(); vec4 t = texture2D(uMap, vUv) * ${shown}; float warm = clamp(uLampC.r, 0., 1.);
          vec3 c = lin(t.rgb / max(t.a, .01) * mix(vec3(1.), vec3(1., .965, .90), warm)) * mix(1., .86, warm);
          gl_FragColor = vec4(show(srgb(haze(c, vP))).rgb * t.a, t.a);
        }`, { uniforms: slipU, ...glass }, 40);
      // Giấy hiện tới đâu thì che đèn và đom đóm phía sau tới đó: chỉ ghi độ sâu, không vẽ màu.
      text.add(mesh(text.geometry, PLACE, `
        varying vec3 vP, vN, vO; varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uSize;
        void main() { gate(); if (texture2D(uMap, vUv).a * ${shown} < .02 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; gl_FragColor = vec4(0.); }`, { uniforms: slipU, ...glass, colorWrite: false, depthWrite: true }, 41));
      text.scale.set(note.w, note.h, 1);
      text.position.set(0, -fh / 2 - 0.055 - note.h / 2, 0.012);
      text.rotation.z = (((i * 7) % 5) - 2) * 0.006;
      textures.push(map, paper);
      holder.add(photo, text);
      open.add(holder);
      // Dây treo: từ khung ảnh lên vòm, và từ khung ảnh xuống mảnh giấy.
      const up = Math.min(fw * 0.32, arch.r * 0.6), top = arch.y + Math.sqrt(arch.r ** 2 - up ** 2) + 0.01, low = Math.min(note.w * 0.36, fw * 0.36);
      for (const e of [-1, 1]) cords.push([arch.x + e * up, y + (fh / 2) * Math.cos(lean), -s + (fh / 2) * Math.sin(lean), top, -s], [arch.x + e * low, y - fh / 2 - 0.075, -s + 0.004 - lean * fh * 0.5, y - fh / 2 + 0.01, -s + 0.004 - lean * fh * 0.5]);
      hung.push({ s, w: fw, h: fh, span: Math.max(fw, note.w), holder, item }); // span: bề ngang tính cả mảnh giấy
    });
    {
      const P = [], ix = [];
      for (const [x, y0, z0, y1, z1] of cords) {
        const k = P.length / 3;
        P.push(x - 0.0035, y0, z0, x + 0.0035, y0, z0, x - 0.0035, y1, z1, x + 0.0035, y1, z1);
        ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setIndex(ix);
      open.add(mesh(g, `varying vec3 vP; ${Land.GATE_V} void main() { vP = position; vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
        varying vec3 vP; uniform vec3 uPaintC; void main() { gate(); gl_FragColor = show(srgb(haze(vec3(.62, .48, .30) * (uPaintC * .8 + uLampC * .25), vP))); }`, { side: T.DoubleSide }));
    }

    /* ---------- Hoa và lá leo trên khung vòm ---------- */
    {
      const rand = K.random(17), A = [], B = [], C = [], phase = Array.from({ length: road.count }, () => rand() * 6.28);
      // Bốc cổng ngẫu nhiên từng cành một, để máy yếu có cắt bớt đuôi danh sách thì cổng nào cũng thưa đều.
      for (let i = (portrait ? 620 : 1500) * road.count; i--; ) {
        const n = Math.floor(rand() * road.count), { x, r, y } = road.arches[Math.floor(rand() * road.arches.length)], R = r + BAND / 2, side = rand() < 0.5 ? -1 : 1, up = rand() * (y + Math.PI * R * 0.5), over = up > y, way = phase[n] + x * 3 + side;
        // Leo thành từng đám: dày ở chân cổng và hai vai vòm, thưa ở giữa cột và trên đỉnh.
        const thick = Math.max(ease(0.2 + 0.9 * (0.5 + 0.5 * Math.sin(way * 2.3)), 0, up), ease(0.62, 0.1, Math.abs(up - y - 0.3 - 0.3 * Math.sin(way * 1.7)))) * (0.65 + 0.35 * Math.sin(up * 9 + way));
        if (rand() > thick * 0.92) continue;
        const a = over ? (up - y) / R : 0, nx = side * Math.cos(a), ny = Math.sin(a), f = -0.2 + rand() * 3.5, o = Math.cos(f), z = Math.sin(f), leaf = rand() < 0.62, out = leaf ? 1 : 1.35, turn = (rand() - 0.5) * 1.9, c = Math.cos(turn), q = Math.sin(turn);
        A.push(x + nx * (R + o * 0.06 * out), (over ? y + ny * R : up) + ny * o * 0.06 * out, -road.first - n * road.gap + z * 0.085 * out, leaf ? 0.024 + rand() * 0.014 : 0.022 + rand() * 0.018);
        B.push(nx * o + (rand() - 0.5) * 0.6, ny * o + (rand() - 0.5) * 0.6 + (leaf ? 0 : 0.1), z + 0.3 + (rand() - 0.5) * 0.4, leaf ? -rand() - 0.01 : rand());
        C.push(-side * ny * c - Math.abs(nx) * q, Math.abs(nx) * c - side * ny * q); // hướng mọc: men theo khung lên phía đỉnh, lệch ngẫu nhiên
      }
      // Một lưới cho cả hai: năm cánh hoa xoè tròn, hoặc năm chiếc lá con mọc so le trên một nhánh.
      const P = [], J = [], ix = [];
      for (let j = 0; j < 5; j++) {
        const k = P.length / 3;
        P.push(0.03, 0, 0, 0.52, -0.4, 0.17, 0.52, 0.4, 0.17, 0.98, -0.17, 0.1, 0.98, 0.17, 0.1);
        J.push(j, j, j, j, j);
        ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 3, k + 2, k + 4);
      }
      const g = new T.InstancedBufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setAttribute("aJ", new T.Float32BufferAttribute(J, 1));
      g.setIndex(ix);
      g.setAttribute("aA", new T.InstancedBufferAttribute(new Float32Array(A), 4));
      g.setAttribute("aB", new T.InstancedBufferAttribute(new Float32Array(B), 4));
      g.setAttribute("aC", new T.InstancedBufferAttribute(new Float32Array(C), 2));
      g.instanceCount = A.length / 4;
      open.add(mesh(g, `
        attribute vec4 aA, aB; attribute vec2 aC; attribute float aJ; varying vec3 vP, vN, vK; uniform float uTime, uWind; ${Land.GATE_V}
        void main() {
          bool leaf = aB.w < 0.; float r = abs(aB.w), a = r * 40.; vec3 F = normalize(aB.xyz + .14 * uWind * vec3(sin(uTime * 1.3 + a), cos(uTime * 1.1 + a), 0.)), Y = vec3(aC, .001); Y = normalize(Y - F * dot(Y, F)); vec3 X = cross(Y, F);
          float t = leaf ? 1.5708 + (aJ < 3.5 ? (mod(aJ, 2.) < .5 ? -1. : 1.) * .92 : 0.) : aJ * 1.2566 + a; vec2 d = vec2(cos(t), sin(t)), q = d * position.x + vec2(-d.y, d.x) * position.y * (leaf ? .68 : 1.); if (leaf) q = q * (1.12 - .09 * aJ) + vec2(0., aJ * .62 - 1.4);
          vP = aA.xyz + (X * q.x + Y * q.y + F * position.z) * aA.w; vN = normalize(F + (X * d.x + Y * d.y) * .5); vK = vec3(position.x, aB.w, fract(r * 17.));
          vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
        }`, `
        varying vec3 vP, vN, vK; uniform float uLift;
        void main() {
          gate(); vec3 V = normalize(cameraPosition - vP), N = normalize(vN), c; if (dot(N, V) < 0.) N = -N; bool leaf = vK.y < 0.;
          if (leaf) c = mix(vec3(.020, .062, .018), vec3(.075, .150, .036), vK.z) * mix(.55, 1.15, vK.x);
          else { float white = step(.70, vK.z); vec3 deep = mix(vec3(.020, .060, .420), vec3(.46, .50, .66), white), pale = mix(vec3(.115, .270, .900), vec3(.88, .90, .97), white); c = mix(vec3(.96, .92, .74), mix(pale, deep, smoothstep(.45, 1.05, vK.x) * .6), smoothstep(.10, .24, vK.x)); }
          vec3 l = bright(vP, N, V, 1., leaf ? .7 : 1.) + uLampC * .10; gl_FragColor = show(srgb(haze(c * (leaf ? l * 1.3 : petal(l * 1.3) + uLift * .8), vP)));
        }`, { side: T.DoubleSide }));
    }

    /* ---------- Dây đèn mắc từ đỉnh vòm này sang đỉnh vòm kia ---------- */
    {
      const wire = [], bulbs = [], rand = K.random(91), lines = portrait ? [[-0.72, 4.05], [0.72, 4.05]] : [[-2.02, 3.02], [2.02, 3.02]];
      for (const [x, y] of lines)
        for (let i = 0; i < road.count - 1; i++) {
          const n = portrait ? 7 : 9, s0 = road.first + i * road.gap, sag = 0.4 + rand() * 0.12, at = (t) => [x, y - sag * 4 * t * (1 - t), -s0 - t * road.gap];
          for (let j = 0; j < 20; j++) wire.push(...at(j / 20), ...at((j + 1) / 20));
          for (let j = 0; j < n; j++) {
            const [bx, by, bz] = at((j + 0.5) / n);
            bulbs.push(bx, by - 0.035, bz, rand());
          }
        }
      const g = new T.BufferGeometry(), b = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(wire, 3));
      const LINE = `varying vec3 vP; ${Land.GATE_V} void main() { vP = position; vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
      const rope = new T.LineSegments(g, new T.ShaderMaterial({ vertexShader: LINE, fragmentShader: `${Land.LIN} ${Land.GATE} ${field.light} varying vec3 vP; void main() { gate(); gl_FragColor = show(srgb(haze(uSkyC * .34, vP))); }`, uniforms: all }));
      b.setAttribute("aA", new T.Float32BufferAttribute(bulbs, 4));
      b.setAttribute("position", new T.Float32BufferAttribute(new Float32Array((bulbs.length / 4) * 3), 3));
      const lamps = new T.Points(b, new T.ShaderMaterial({
        vertexShader: `attribute vec4 aA; uniform float uPixel, uTime; varying float vA; varying vec3 vP; ${Land.GATE_V}
          void main() { vP = aA.xyz; vec4 v = viewMatrix * vec4(vP, 1.); vG = (uGate * vec4(vP, 1.)).xyz; vA = .82 + .18 * sin(uTime * (1. + aA.w) + aA.w * 40.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(.30 / (uPixel * -v.z), 6., 200.); }`,
        fragmentShader: `${Land.LIN} ${Land.GATE} ${field.light} varying float vA; varying vec3 vP;
          void main() {
            gate(); float r = length(gl_PointCoord - .5) * 2., glow = clamp(uLampC.r / 1.5, 0., 1.), core = smoothstep(.155, .095, r), halo = (exp(-r * r * 13.) * .42 + exp(-r * 5.) * .16) * smoothstep(1., .5, r), near = exp(-pow(distance(vP, cameraPosition) * uFog, 1.6) * .6);
            vec3 c = mix(vec3(.94, .84, .70), vec3(1., .93, .74), glow) * core + vec3(1., .66, .32) * halo * glow; gl_FragColor = vec4(c * vA * near, core * near);
          }`,
        uniforms: all, ...glass,
      }));
      for (const m of [rope, lamps]) (m.frustumCulled = false), (m.renderOrder = 60), open.add(m);
    }

    /* ---------- Đom đóm trong đêm, tới sáng thì thành phấn hoa bay ---------- */
    {
      const n = portrait ? 50 : 110, A = new Float32Array(n * 4), rand = K.random(44), g = new T.BufferGeometry();
      for (let i = 0; i < n; i++) A.set([(rand() * 2 - 1) * (portrait ? 1.8 : 5) * rand() ** 0.4, 0.25 + rand() ** 1.6 * 2, rand() * 26, rand()], i * 4);
      g.setAttribute("aA", new T.BufferAttribute(A, 4));
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      const flies = new T.Points(g, new T.ShaderMaterial({
        vertexShader: `attribute vec4 aA; uniform float uPixel, uTime; uniform vec3 uBelt; varying float vA; ${Land.GATE_V}
          void main() {
            vec3 p = aA.xyz + vec3(.5 * sin(uTime * .23 + aA.w * 40.), .22 * sin(uTime * .31 + aA.w * 90.), .5 * cos(uTime * .19 + aA.w * 60.)); p.z = uBelt.x - 1. - mod(uBelt.x - 1. - p.z, 26.);
            vec4 v = viewMatrix * vec4(p, 1.); vG = (uGate * vec4(p, 1.)).xyz; vA = pow(.5 + .5 * sin(uTime * mix(.5, 1.3, fract(aA.w * 7.)) + aA.w * 70.), 2.) * smoothstep(.3, 1.2, -v.z) * smoothstep(24., 12., -v.z);
            gl_Position = projectionMatrix * v; gl_PointSize = clamp(.11 / (uPixel * -v.z), 3., 60.);
          }`,
        fragmentShader: `${Land.LIN} ${Land.GATE} ${field.light} varying float vA; void main() { gate(); float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .86, .62), vec3(.98, .92, .50), clamp(uLampC.r, 0., 1.)) * (smoothstep(.26, .10, r) + exp(-r * r * 9.) * .35 * smoothstep(1., .6, r)) * vA * .8, 0.); }`,
        uniforms: { ...all, uBelt: field.belt }, ...glass,
      }));
      flies.frustumCulled = false;
      flies.renderOrder = 61;
      open.add(flies);
    }

    /* ---------- Màn sáng sau cánh cửa: từ ngoài đồi chỉ thấy ánh sáng, tới gần mới lộ ra lối đi ---------- */
    const light = mesh(new T.PlaneGeometry(6, 5).translate(0, 1.6, -1.15), `varying vec3 vP; ${Land.GATE_V} void main() { vP = position; vG = (uGate * vec4(vP, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
      varying vec3 vP; uniform float uVeil;
      void main() { gate(); float a = smoothstep(0., 1., uVeil * 1.35 - .35 * length((vP.xy - vec2(0., 1.2)) * vec2(1., .62))); gl_FragColor = vec4(mix(vec3(1., .955, .85), vec3(1., .99, .95), smoothstep(-.2, 1.8, vP.y)) * a, a); }`, { uniforms: { uVeil: veil }, ...glass }, 80);
    group.add(light);

    return {
      group, hung, pickable, textures, veil,
      // z: đang đứng ở đâu, dương là còn ở ngoài đồi. lit: màn sáng sau cửa còn đục tới đâu.
      update(z, lit) {
        veil.value = lit;
        light.visible = lit > 0.002;
        open.visible = lit < 0.999;
        for (const p of hung) p.holder.visible = p.s > -z - 0.4 && p.s < Math.max(0, -z) + 34;
      },
    };
  }

  return { plan, create };
})();
