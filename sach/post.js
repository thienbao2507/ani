// Hậu kỳ: quầng sáng mơ quanh chỗ sáng, màn hình bị kéo méo vào một điểm, và loá trắng.
// Cảnh vẽ vào một tấm ảnh trước, thu nhỏ rồi làm nhoè thành quầng, sau đó ghép lại lên màn hình.
// Trong căn phòng còn có chất phim (film: tối góc, hạt mịn), nhoè theo độ sâu như ống kính thật (lens, focus), mí mắt khép (lids) và bụi mờ (haze).
window.Post = (() => {
  const T = THREE, K = Kit;
  const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

  function create(renderer) {
    const plain = { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    const full = new T.WebGLRenderTarget(4, 4, { ...plain, depthBuffer: true, samples: 4 });
    // Ba cỡ quầng: sát, vừa, rộng. Mỗi cỡ hai tấm để nhoè ngang rồi dọc.
    const rings = [4, 8, 16].map((part) => ({ part, a: new T.WebGLRenderTarget(4, 4, plain), b: new T.WebGLRenderTarget(4, 4, plain) }));
    const material = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 vUv; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false });
    const shrink = material(
      `uniform sampler2D uMap; uniform vec2 uTexel; uniform float uKnee;
       void main() {
         vec3 c = (texture2D(uMap, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(uMap, vUv + uTexel * vec2(1., -1.)).rgb + texture2D(uMap, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(uMap, vUv + uTexel * vec2(1., 1.)).rgb) * .25;
         gl_FragColor = vec4(c * smoothstep(uKnee - .22, uKnee + .22, max(c.r, max(c.g, c.b))), 1.);
       }`,
      { uMap: { value: null }, uTexel: { value: new T.Vector2() }, uKnee: { value: -1 } }
    );
    const soften = material(
      `uniform sampler2D uMap; uniform vec2 uStep;
       void main() {
         vec3 c = texture2D(uMap, vUv).rgb * .1965;
         c += (texture2D(uMap, vUv + uStep * 1.41).rgb + texture2D(uMap, vUv - uStep * 1.41).rgb) * .2969;
         c += (texture2D(uMap, vUv + uStep * 3.29).rgb + texture2D(uMap, vUv - uStep * 3.29).rgb) * .0945;
         c += (texture2D(uMap, vUv + uStep * 5.18).rgb + texture2D(uMap, vUv - uStep * 5.18).rgb) * .0104;
         gl_FragColor = vec4(c, 1.);
       }`,
      { uMap: { value: null }, uStep: { value: new T.Vector2() } }
    );
    /* ----- Nhoè theo độ sâu: thu nhỏ một nửa kèm cỡ nhoè của từng điểm, rồi gom theo hình tròn như khẩu độ ống kính. ----- */
    const DEPTH = `
      uniform sampler2D uDepth; uniform vec4 uLens; // khẩu độ, chỗ lấy nét, gần nhất, xa nhất
      // Âm là gần hơn chỗ lấy nét, dương là xa hơn. Tính theo phần của cỡ nhoè lớn nhất.
      float spread(vec2 uv) { float d = texture2D(uDepth, uv).r, z = uLens.z * uLens.w / (uLens.w - d * (uLens.w - uLens.z)); return clamp((1. - uLens.y / z) * uLens.x, -1., 1.); }`;
    const lensU = { uDepth: { value: null }, uLens: { value: new T.Vector4(0, 5, 0.2, 30) } };
    const measure = material(
      `uniform sampler2D uMap; uniform vec2 uTexel; ${DEPTH}
       void main() {
         vec3 c = vec3(0.); float s = 1.;
         for (int i = 0; i < 4; i++) { vec2 p = vUv + uTexel * (vec2(float(i & 1), float(i >> 1)) - .5); vec3 q = texture2D(uMap, p).rgb; c += q * q; float k = spread(p); if (abs(k) < abs(s)) s = k; }
         gl_FragColor = vec4(sqrt(c * .25), s * .5 + .5);
       }`,
      { uMap: { value: null }, uTexel: { value: new T.Vector2() }, ...lensU }
    );
    const gather = material(
      `uniform sampler2D uMap; uniform vec2 uTexel; uniform float uReach; // uReach: cỡ nhoè lớn nhất tính bằng điểm ảnh của tấm nhỏ
       void main() {
         vec4 m = texture2D(uMap, vUv); float own = abs(m.a * 2. - 1.) * uReach, all = 1., front = 0.; vec3 c = m.rgb * m.rgb;
         for (int i = 0; i < TAPS; i++) {
           float r = sqrt((float(i) + .5) / float(TAPS)) * uReach, a = float(i) * 2.39996;
           vec4 s = texture2D(uMap, vUv + vec2(cos(a), sin(a)) * r * uTexel); float size = abs(s.a * 2. - 1.) * uReach;
           if (s.a > m.a) size = min(size, own * 2.); // thứ ở phía sau không lem ra trước
           float k = smoothstep(r - 1., r + 1., size); vec3 q = s.rgb * s.rgb; q *= 1. + .8 * q * q;
           c += mix(c / all, q, k); all += 1.; front += k * step(s.a, .47);
         }
         gl_FragColor = vec4(sqrt(min(c / all, 1.)), max(smoothstep(.35, 1.6, own), min(front / float(TAPS) * 1.8, 1.)));
       }`,
      { uMap: { value: null }, uTexel: { value: new T.Vector2() }, uReach: { value: 8 } }
    );
    gather.defines = { TAPS: matchMedia("(pointer: coarse)").matches ? 30 : 48 };
    let deep = null, half = null; // chỉ có trong lúc cần
    const look = { glow: 0, knee: 0.7, pull: 0, twist: 0, blur: 0, white: 0, x: 0.5, y: 0.5, film: 0, lids: 0, haze: 0, lens: 0, focus: 5 };
    const u = {
      uMap: { value: full.texture }, uA: { value: rings[0].a.texture }, uB: { value: rings[1].a.texture }, uC: { value: rings[2].a.texture },
      uFx: { value: new T.Vector4() }, uEye: { value: new T.Vector3() }, uGlow: { value: 0 }, uWhite: { value: new T.Color("#fffdf6") },
      uSoft: { value: null }, uSoftPx: { value: new T.Vector2() }, uFilm: { value: new T.Vector4() }, uTime: { value: 0 },
    };
    const join = material(
      `uniform sampler2D uMap, uA, uB, uC, uSoft; uniform vec4 uFx, uFilm; uniform vec3 uEye, uWhite; uniform float uGlow, uTime; uniform vec2 uSoftPx; // uFx: kéo, xoáy, nhoè, trắng. uFilm: chất phim, mí mắt, bụi mờ, có nhoè theo độ sâu
       float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
       float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(grain(i), grain(i + vec2(1., 0.)), f.x), mix(grain(i + vec2(0., 1.)), grain(i + vec2(1., 1.)), f.x), f.y); }
       void main() {
         vec2 k = vec2(uEye.z, 1.), d = (vUv - uEye.xy) * k, uv = vUv; float r = length(d), gone = 0.;
         if (uFx.x + abs(uFx.y) > 0.) {
           // Cả khung hình như tấm khăn bị rút qua một cái lỗ: chỗ càng xa càng bị kéo vào nhanh, góc níu lại sau cùng.
           float t = uFx.y * exp(-r * 1.9), a = atan(d.y, d.x), s = 1. + uFx.x * (r * 1.1 + r * r * .8) * (1. + .10 * sin(a * 7. + uFx.x * 5.) + .06 * sin(a * 13. - uFx.x * 9.));
           d = mat2(cos(t), sin(t), -sin(t), cos(t)) * d * s; uv = uEye.xy + d / k;
           vec2 q = (abs(uv - .5) - .5) * k; float w = max(q.x, q.y);
           gone = smoothstep(-.003, .003, w);
         }
         vec3 c = vec3(0.);
         if (uFx.z > .001) {
           float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
           for (int i = 0; i < 14; i++) c += texture2D(uMap, clamp(mix(uv, uEye.xy, uFx.z * (float(i) + n) / 14.), 0., 1.)).rgb;
           c /= 14.;
         } else c = texture2D(uMap, clamp(uv, 0., 1.)).rgb;
         if (uFilm.w > .5) {
           // Tấm nhoè bằng nửa cỡ, lấy trung bình bốn chỗ sát nhau cho mịn.
           vec2 e = uSoftPx; vec4 s = vec4(0.); for (int i = 0; i < 4; i++) s += texture2D(uSoft, clamp(uv + e * (vec2(float(i & 1), float(i >> 1)) * 1.5 - .75), 0., 1.)) * .25;
           c = mix(c, s.rgb, s.a);
         }
         vec2 near = clamp(uv, 0., 1.);
         vec3 g = texture2D(uA, near).rgb * .40 + texture2D(uB, near).rgb * .36 + texture2D(uC, near).rgb * .36;
         c = 1. - (1. - c) * (1. - min(g * uGlow, 1.));
         if (uFilm.x > 0.) {
           // Tối dần về bốn góc, vùng tối ngả xanh, vùng sáng ngả ấm, thêm hạt phim.
           vec2 q = (vUv - .5) * vec2(mix(1., k.x, .35), 1.); float v = smoothstep(.16, .92, length(q) * 1.18), y = dot(c, vec3(.3, .59, .11));
           c = mix(c, c * mix(vec3(.93, .98, 1.10), vec3(1.035, 1., .945), smoothstep(.05, .6, y)), uFilm.x) * (1. - uFilm.x * v * .44);
           c += (grain(gl_FragCoord.xy + floor(uTime * 24.) * 7.13) - .5) * .030 * uFilm.x * (1. - .6 * y);
         }
         if (uFilm.z > 0.) c = mix(c, vec3(.47, .38, .29) * (.45 + .75 * dot(c, vec3(.34)) + .25), uFilm.z * (.45 + .75 * cloud(vUv * vec2(3.4 * k.x, 3.4) + vec2(uTime * .35, -uTime * .2)) * cloud(vUv * 7. - uTime * .3)));
         if (uFilm.y > 0.) {
           // Mí mắt khép từ hai phía vào giữa, mép mềm, còn vương chút ấm.
           float open = 1. - uFilm.y, x = (vUv.x - .5) * 2., rim = open * 1.5 * (1. - .30 * x * x), lid = smoothstep(rim - .22 - .30 * open, rim + .05, abs(vUv.y - .5) * 2.);
           c = mix(c * mix(1., .55, uFilm.y), vec3(.030, .015, .009) + vec3(.030, .013, .006) * exp(-abs(vUv.y - .5) * 7.), max(lid, smoothstep(.82, 1., uFilm.y)));
         }
         c = mix(c, uWhite, max(gone, uFx.w));
         gl_FragColor = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.0583715, .06711056)))) - .5) / 255., 1.);
       }`,
      u
    );
    const mesh = new T.Mesh(K.FULL, join), size = new T.Vector2();
    const pass = (m, target) => {
      mesh.material = m;
      renderer.setRenderTarget(target);
      renderer.render(mesh, K.flatCamera);
    };
    let W = 0, H = 0;
    return {
      look, full,
      // draw() vẽ cảnh vào đích đang chọn. camera: chỉ cần khi có nhoè theo độ sâu.
      render(draw, camera = null) {
        renderer.getDrawingBufferSize(size);
        if (size.x !== W || size.y !== H) {
          (W = size.x), (H = size.y);
          full.setSize(W, H);
          for (const r of rings) for (const t of [r.a, r.b]) t.setSize(Math.max(2, Math.round(W / r.part)), Math.max(2, Math.round(H / r.part)));
        }
        const soft = camera && look.lens > 0.002;
        if (soft && (!deep || deep.width !== W || deep.height !== H)) {
          deep?.dispose();
          half?.forEach((t) => t.dispose());
          deep = new T.WebGLRenderTarget(W, H, { ...plain, depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) });
          half = [0, 1].map(() => new T.WebGLRenderTarget(Math.max(2, W >> 1), Math.max(2, H >> 1), plain));
        }
        const main = soft ? deep : full;
        renderer.setRenderTarget(main);
        draw();
        if (soft) {
          const [a, b] = half, top = H * 0.028; // nhoè nhất cũng chỉ bằng ngần này chiều cao màn hình
          lensU.uDepth.value = deep.depthTexture;
          lensU.uLens.value.set(look.lens / 0.028, look.focus, camera.near, camera.far);
          measure.uniforms.uMap.value = deep.texture;
          measure.uniforms.uTexel.value.set(1 / W, 1 / H);
          pass(measure, a);
          gather.uniforms.uMap.value = a.texture;
          gather.uniforms.uTexel.value.set(1 / a.width, 1 / a.height);
          gather.uniforms.uReach.value = top / 2;
          pass(gather, b);
          u.uSoft.value = b.texture;
          u.uSoftPx.value.set(1 / b.width, 1 / b.height);
        }
        u.uMap.value = main.texture;
        u.uFilm.value.set(look.film, look.lids, look.haze, soft ? 1 : 0);
        u.uTime.value = (performance.now() / 1000) % 60;
        if (look.glow > 0) {
          let from = main;
          rings.forEach(({ a, b }, i) => {
            shrink.uniforms.uMap.value = from.texture;
            shrink.uniforms.uTexel.value.set((i ? 0.5 : 1) / from.width, (i ? 0.5 : 1) / from.height);
            shrink.uniforms.uKnee.value = i ? -1 : look.knee;
            pass(shrink, a);
            for (const [src, dst, x, y] of [[a, b, 1, 0], [b, a, 0, 1]]) {
              soften.uniforms.uMap.value = src.texture;
              soften.uniforms.uStep.value.set(x / a.width, y / a.height);
              pass(soften, dst);
            }
            from = a;
          });
        }
        u.uGlow.value = look.glow;
        u.uFx.value.set(look.pull, look.twist, look.blur, look.white);
        u.uEye.value.set(look.x, look.y, W / H);
        pass(join, null);
      },
      // Ra khỏi phòng rồi thì trả lại chỗ nhớ của phần nhoè theo độ sâu.
      rest() {
        deep?.depthTexture.dispose();
        deep?.dispose();
        half?.forEach((t) => t.dispose());
        deep = half = u.uSoft.value = null;
      },
      dispose: () => [full, deep, ...(half ?? []), ...rings.flatMap((r) => [r.a, r.b]), shrink, soften, measure, gather, join].forEach((t) => t?.dispose()),
    };
  }
  return { create };
})();
