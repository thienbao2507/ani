// Bóng đổ thật cho căn phòng: mỗi mặt phẳng nhận bóng (mặt bàn, mặt máy đĩa, mặt đĩa than) có ba tấm bóng
// là bóng nắng, bóng đèn bàn và chỗ khuất ánh trời. Mỗi tấm chiếu hết các vật xuống mặt phẳng từ vài chục
// điểm sáng lệch nhau một chút rồi cộng dồn, nên sát chân vật thì bóng gắt, ra xa thì nhoè dần như ngoài đời.
// Vật nào nhúc nhích thì mới vẽ lại những tấm có nó: đang chuyển động thì vẽ nhanh bằng một phần ba số tia,
// đứng yên rồi mới vẽ kỹ, và mỗi khung hình chỉ vẽ vài tấm để khung nào cũng nhẹ như nhau.
window.Shade = (() => {
  const T = THREE, K = Kit;

  // Gộp nhiều khối nhỏ thành một, mỗi điểm nhớ mình thuộc vật nào để lấy đúng ma trận của vật đó.
  function merge(list) {
    const P = [], id = [], idx = [];
    list.forEach(({ parts, slot }) => {
      for (const g of parts) {
        const at = g.attributes.position, base = P.length / 3;
        for (let i = 0; i < at.count; i++) P.push(at.getX(i), at.getY(i), at.getZ(i)), id.push(slot);
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
        else for (let i = 0; i < at.count; i++) idx.push(base + i);
      }
    });
    return { P, id, idx };
  }

  const FAN = 2.39996;
  // lite: máy yếu thì ít tia hơn, tấm nhỏ hơn.
  function create(renderer, lite) {
    const N = lite ? 33 : 51, FEW = N / 3, times = 255 / (5 * N); // 51 tia, mỗi tia 5 nấc là vừa đủ một kênh 8 bit. Vẽ nhanh thì 17 tia, mỗi tia 15 nấc
    const STILL = 0.0022; // vật nhích ít hơn chừng này thì bóng chưa lệch nổi một điểm ảnh
    const things = [], planes = [];
    let tick = 0;
    const soft = new Float32Array(N * 4), sky = new Float32Array(N * 4);
    for (let n = 0; n < N; n++) {
      // Lệch trong hình cầu cho nguồn sáng nhỏ, và rải khắp vòm trời cho chỗ khuất. Xếp cách ba một, để một phần ba đầu cũng đã rải đều.
      const i = (n % FEW) * 3 + Math.floor(n / FEW), f = (i + 0.5) / N, r = Math.sqrt(f), a = i * FAN, cut = 1 - (n + 1) / (N + 1);
      soft.set([Math.cos(a) * r, Math.sin(a) * r, ((i * 0.618034) % 1) * 2 - 1, cut], n * 4);
      const up = Math.sqrt(1 - f * 0.965), out = Math.sqrt(1 - up * up);
      sky.set([Math.cos(a) * out, Math.sin(a) * out, up, cut], n * 4);
    }

    const vertexShader = `
      attribute float aId; attribute vec4 aRay; uniform mat4 uObj[SLOTS]; uniform vec4 uRect, uFrom, uSpread; uniform float uZ; flat varying float vCut;
      void main() {
        vCut = aRay.w;
        vec3 p = (uObj[int(aId + .5)] * vec4(position, 1.)).xyz; p.z = max(p.z - uZ, 0.);
        vec3 s = uFrom.xyz * uSpread.w + aRay.xyz * uSpread.xyz; vec3 q; // w: 1 là đèn ở gần, 0 là nắng từ xa
        if (uFrom.w > .5) { s.z -= uZ; q = vec3(p.xy * s.z - s.xy * p.z, s.z - p.z); } // tia từ đèn qua vật chạm mặt phẳng ở đâu
        else q = vec3(p.xy - s.xy / s.z * p.z, 1.);
        gl_Position = vec4((q.xy - uRect.xy * q.z) * uRect.zw, (aRay.w * 2. - 1.) * q.z, q.z);
      }`;
    const u = {
      uObj: { value: [] }, uRect: { value: new T.Vector4() }, uFrom: { value: new T.Vector4() }, uSpread: { value: new T.Vector4() }, uZ: { value: 0 }, uGain: { value: 0 },
    };
    let material = null;
    const scene = new T.Scene();
    const blurU = { uMap: { value: null }, uStep: { value: new T.Vector2() }, uTimes: { value: times } };
    const blur = new T.Mesh(K.FULL, new T.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; uniform float uTimes;
        void main() {
          float s = texture2D(uMap, vUv).r * .2, k = .2;
          for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., a = float(i) * 2.39996, w = 1. - f * .8; s += texture2D(uMap, vUv + vec2(cos(a), sin(a)) * sqrt(f) * uStep).r * w * .1; k += w * .1; }
          gl_FragColor = vec4(min(s / k * uTimes, 1.), 0., 0., 1.);
        }`,
      uniforms: blurU, depthTest: false, depthWrite: false,
    }));
    const flat = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, format: T.RedFormat, type: T.UnsignedByteType };
    const work = new Map(), clear = new T.Color();
    const desk = (w, h) => {
      const key = `${w}x${h}`;
      if (!work.has(key)) work.set(key, new T.WebGLRenderTarget(w, h, flat));
      return work.get(key);
    };

    return {
      // node: vật thật trong cảnh, parts: khối thô thay cho nó khi tính bóng. lamp: false là vật không chắn đèn bàn (chính cái chao đèn).
      cast(node, parts, { lamp = true, sun = true } = {}) {
        const slot = things.length;
        things.push({ node, parts, slot, lamp, sun, last: new Float32Array(16).fill(9), fresh: true });
        u.uObj.value.push(new T.Matrix4());
        return things[slot];
      },
      // Mặt phẳng nhận bóng ở độ cao z, ôm khung [x0, y0, x1, y1]. of: những vật in bóng lên nó.
      plane(z, [x0, y0, x1, y1], width, of) {
        const w = Math.round(lite ? width * 0.55 : width), h = Math.round((w * (y1 - y0)) / (x1 - x0));
        const maps = ["sun", "lamp", "sky"].map((kind) => ({ kind, owed: 2, target: new T.WebGLRenderTarget(kind === "sky" ? w >> 1 : w, kind === "sky" ? h >> 1 : h, { ...flat, depthBuffer: false }) }));
        const plane = {
          // hit: khung gần nhất có vật nhúc nhích, run: nhúc nhích liền mấy khung rồi
          hit: -99, run: 0, z, w, h, of, maps, mesh: null, zone: new T.Vector4((x0 + x1) / 2, (y0 + y1) / 2, 2 / (x1 - x0), 2 / (y1 - y0)), scale: w / (x1 - x0),
          // Những uniform để vật liệu đọc bóng, xem Shade.READ.
          uniforms: { uVisS: { value: maps[0].target.texture }, uVisL: { value: maps[1].target.texture }, uVisA: { value: maps[2].target.texture }, uVisR: { value: new T.Vector4(x0, y0, 1 / (x1 - x0), 1 / (y1 - y0)) }, uVisK: { value: new T.Vector2(1, z) } },
        };
        planes.push(plane);
        return plane;
      },
      // Gọi mỗi nhịp trước khi vẽ cảnh. Trả về số tấm vừa vẽ lại.
      update(light) {
        const first = !material;
        tick++;
        if (first) {
          material = new T.ShaderMaterial({
            vertexShader: vertexShader.replace("SLOTS", String(things.length)), fragmentShader: "uniform float uGain; flat varying float vCut; void main() { gl_FragDepth = vCut; gl_FragColor = vec4(uGain, 0., 0., 1.); }", uniforms: u, // mọi mảnh của một tia cùng đúng một độ sâu, không thì chỗ chồng nhau bị cộng hai lần
            side: T.DoubleSide, transparent: true, depthFunc: T.LessDepth, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
          });
          // Vật không chắn đèn xếp sau cùng, lúc tính bóng đèn thì dừng trước chúng.
          for (const p of planes) {
            const order = [...p.of].sort((a, b) => b.lamp - a.lamp), all = merge(order), lit = merge(order.filter((t) => t.lamp)).idx.length, g = new T.InstancedBufferGeometry();
            g.setAttribute("position", new T.Float32BufferAttribute(all.P, 3));
            g.setAttribute("aId", new T.Float32BufferAttribute(all.id, 1));
            g.setIndex(all.idx);
            p.rays = { soft: new T.InstancedBufferAttribute(soft, 4), sky: new T.InstancedBufferAttribute(sky, 4) };
            g.setAttribute("aRay", p.rays.soft);
            Object.assign(p, { mesh: new T.Mesh(g, material), lit, all: all.idx.length });
            p.mesh.frustumCulled = false;
          }
        }
        const moved = new Set();
        for (const t of things) {
          const e = t.node.matrixWorld.elements, seen = visible(t.node) ? 1 : 0;
          let same = t.seen === seen;
          for (let i = 0; same && i < 16; i++) if (Math.abs(e[i] - t.last[i]) > STILL) same = false;
          if (same && !t.fresh) continue;
          t.last.set(e);
          t.seen = seen;
          t.fresh = false;
          seen ? u.uObj.value[t.slot].copy(t.node.matrixWorld) : u.uObj.value[t.slot].makeScale(0, 0, 0);
          moved.add(t);
        }
        const { uSunD, uLampP } = light, key = [uSunD.value.x, uSunD.value.y, uSunD.value.z], bulb = [uLampP.value.x, uLampP.value.y, uLampP.value.z];
        const shift = (a, b) => !a || a.some((v, i) => Math.abs(v - b[i]) > 1e-4), sunMoved = shift(this.key, key), bulbMoved = shift(this.bulb, bulb);
        if (sunMoved) this.key = key;
        if (bulbMoved) this.bulb = bulb;
        // owed 2: bóng đã cũ. owed 1: mới vẽ nhanh, còn nợ một lượt vẽ kỹ. 0: xong.
        for (const p of planes) {
          const hit = p.of.filter((t) => moved.has(t)), lampHit = hit.some((t) => t.lamp), sunHit = hit.some((t) => t.sun);
          let any = false;
          for (const m of p.maps) if (m.kind === "sun" ? sunMoved || sunHit : m.kind === "lamp" ? bulbMoved || lampHit : hit.length) (m.owed = 2), (any = true);
          if (any) (p.run = tick - p.hit < 3 ? p.run + 1 : 0), (p.hit = tick);
        }
        const wait = planes.flatMap((p) => p.maps.filter((m) => m.owed === 2 || (m.owed && tick - p.hit > 5)).map((m) => ({ p, m, quick: !first && m.owed === 2 && p.run > 0 })));
        wait.sort((a, b) => b.m.owed - a.m.owed || (a.m.at ?? 0) - (b.m.at ?? 0));
        let room = first ? 1e9 : 3, drawn = 0; // sức của một khung: ba tấm vẽ nhanh, hoặc một tấm vẽ kỹ
        if (!wait.length) return 0;
        const before = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha();
        renderer.getClearColor(clear);
        for (const { p, m, quick } of wait) {
          if (room <= 0) break;
          room -= quick ? 1 : 3;
          m.owed = quick ? 1 : 0;
          m.at = tick;
          drawn++;
          p.mesh.geometry.instanceCount = quick ? FEW : N;
          u.uGain.value = (quick ? 15 : 5) / 255;
          const target = desk(m.target.width, m.target.height), near = m.kind === "lamp";
          u.uRect.value.copy(p.zone);
          u.uZ.value = p.z;
          u.uFrom.value.set(...(near ? bulb : key), near ? 1 : 0);
          m.kind === "sky" ? u.uSpread.value.set(1, 1, 1, 0) : near ? u.uSpread.value.set(0.055, 0.055, 0.03, 1) : u.uSpread.value.set(0.03, 0.03, 0.02, 1);
          p.mesh.geometry.setAttribute("aRay", m.kind === "sky" ? p.rays.sky : p.rays.soft);
          p.mesh.geometry.setDrawRange(0, near ? p.lit : p.all);
          scene.children = [p.mesh];
          renderer.setClearColor(0x000000, 0);
          renderer.setRenderTarget(target);
          renderer.autoClear = true;
          renderer.render(scene, K.flatCamera);
          blurU.uMap.value = target.texture;
          const spread = m.kind === "sky" ? 5 : 1.6;
          blurU.uStep.value.set(spread / target.width, spread / target.height);
          renderer.setRenderTarget(m.target);
          renderer.render(blur, K.flatCamera);
        }
        scene.children = [];
        renderer.setRenderTarget(before);
        renderer.autoClear = auto;
        renderer.setClearColor(clear, alpha);
        return drawn;
      },
      dispose() {
        for (const p of planes) p.maps.forEach((m) => m.target.dispose()), p.mesh?.geometry.dispose();
        for (const t of work.values()) t.dispose();
        material?.dispose();
        blur.material.dispose();
      },
    };
  }
  function visible(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  // Đọc bóng trong shader: visAt() cho mặt nằm đúng độ cao đã nướng, visOn() cho chỗ cao thấp hơn một chút.
  // Trả về phần sáng còn lại của nắng, đèn bàn và ánh trời.
  const READ = `
    uniform sampler2D uVisS, uVisL, uVisA; uniform vec4 uVisR; uniform vec2 uVisK; // uVisK: có dùng hay không, độ cao của mặt phẳng
    float visMask(vec2 v) { vec2 e = smoothstep(vec2(0.), vec2(.015), v) * smoothstep(vec2(0.), vec2(.015), 1. - v); return e.x * e.y * uVisK.x; }
    vec3 visAt(vec2 p) {
      vec2 v = (p - uVisR.xy) * uVisR.zw;
      return 1. - visMask(v) * vec3(texture2D(uVisS, v).r, texture2D(uVisL, v).r, texture2D(uVisA, v).r);
    }
    vec3 visOn(vec3 P) {
      float h = P.z - uVisK.y; vec2 s = (P.xy - uSunD.xy / uSunD.z * h - uVisR.xy) * uVisR.zw, a = (P.xy - uVisR.xy) * uVisR.zw;
      vec2 l = (uLampP.xy + (P.xy - uLampP.xy) * (uLampP.z - uVisK.y) / max(uLampP.z - P.z, .06) - uVisR.xy) * uVisR.zw;
      return 1. - vec3(visMask(s) * texture2D(uVisS, s).r, visMask(l) * texture2D(uVisL, l).r, visMask(a) * texture2D(uVisA, a).r);
    }`;

  return { create, READ };
})();
