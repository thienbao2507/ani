// Bụi: hạt lơ lửng chỉ thấy được trong quầng đèn, và lớp bụi trên bìa bị tay quét tung lên thành hạt với làn khói mỏng.
// Bìa chia thành ô nhỏ, mỗi ô nhớ mình còn bao nhiêu bụi: quét tới đâu thì đúng chừng ấy bay lên, chỗ sạch rồi thì thôi.
window.Dust = (() => {
  const T = THREE, K = Kit, { clamp, ease } = K;
  const CELL = 0.02; // cạnh một ô bụi
  const GRAINS = 9; // số hạt tung lên từ một ô còn đầy bụi

  // Nơi nào có đèn soi thì hạt bụi mới hiện.
  const GLOW = `
    uniform vec3 uTorch, uKeyC; uniform vec4 uTorchC; uniform float uPx; attribute vec4 aLook; varying vec4 vC;
    vec3 seen(vec3 w, float reach) {
      vec3 d = uTorch - w; float q = clamp(1. - dot(d, d) / (uTorchC.w * uTorchC.w * reach), 0., 1.);
      return mix(uTorchC.rgb, vec3(dot(uTorchC.rgb, vec3(.3, .5, .2))), .66) * q * q; // bụi xám nên nhạt màu đèn đi, không thì trông như lửa
    }`;

  // lite: máy cảm ứng thì ít hạt hơn.
  function create(renderer, { light, bw, bh }, lite) {
    const idle = 130, count = idle + (lite ? 1700 : 4200), puffs = lite ? 44 : 84;
    const rand = K.random(27), px = { value: 1000 }, grain = K.bake(renderer, 256, 256, K.GRAIN, { repeat: true }), uniforms = { uTorch: light.uTorch, uTorchC: light.uTorchC, uKeyC: light.uKeyC, uPx: px, uGrain: { value: grain } };
    const group = new T.Group();
    // Một bầy hạt: vị trí P, vận tốc V, dáng vẻ L (cỡ, độ đậm, vàng, tự sáng).
    function swarm(n, vertex, fragment, order) {
      const P = new Float32Array(n * 3), V = new Float32Array(n * 3), L = new Float32Array(n * 4), g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage));
      g.setAttribute("aLook", new T.BufferAttribute(L, 4).setUsage(T.DynamicDrawUsage));
      const m = new T.Points(g, new T.ShaderMaterial({ vertexShader: GLOW + vertex, fragmentShader: fragment, uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false }));
      m.frustumCulled = false;
      m.renderOrder = order;
      group.add(m);
      return { P, V, L, g, life: new Float32Array(n), span: new Float32Array(n).fill(1), sent: () => (g.attributes.position.needsUpdate = g.attributes.aLook.needsUpdate = true) };
    }
    const grains = swarm(count, `
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.), v = viewMatrix * w;
        vC = vec4(mix(vec3(.96, .91, .84), vec3(1., .62, .18), aLook.z) * (seen(w.xyz, 1.1) * .74 + uKeyC * .20 + aLook.w), aLook.y);
        gl_Position = projectionMatrix * v; float s = aLook.x * uPx / -v.z; gl_PointSize = max(s, 1.3); vC.a *= min(1., s / 1.3); // hạt nhỏ hơn một điểm ảnh thì mờ đi chứ không to lên
      }`, "varying vec4 vC; void main() { float a = smoothstep(.5, .08, length(gl_PointCoord - .5)) * vC.a; gl_FragColor = vec4(vC.rgb * a, 0.); }", 9001);
    const haze = swarm(puffs, `
      varying float vS;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.), v = viewMatrix * w; vS = aLook.z;
        vC = vec4(vec3(.70, .665, .62) * (seen(w.xyz, 1.4) * .50 + uKeyC * .3), aLook.y);
        gl_Position = projectionMatrix * v; gl_PointSize = aLook.x * uPx / -v.z;
      }`, `
      varying vec4 vC; varying float vS; uniform sampler2D uGrain;
      void main() {
        vec2 q = gl_PointCoord - .5; float c = cos(vS * 40.), s = sin(vS * 40.), r = length(q); q = mat2(c, s, -s, c) * q;
        float n = texture2D(uGrain, q * .30 + vS * 7.).r, w = texture2D(uGrain, q * .70 + n * .12 + vS * 3.).g;
        float a = smoothstep(.5, .0, r + (n - .5) * .42) * smoothstep(.16, .92, w) * vC.a; gl_FragColor = vec4(vC.rgb * a, a * .55);
      }`, 9000);

    for (let i = 0; i < idle; i++) {
      const s = rand() ** 3;
      grains.P.set([-0.75 + rand() * 2, -0.7 + rand() * 1.4, 0.15 + rand() * 0.55], i * 3);
      grains.V.set([(rand() - 0.5) * 0.02, (rand() - 0.5) * 0.02, (rand() - 0.5) * 0.008], i * 3);
      grains.L.set([0.0011 + s * 0.0036, 0.2 + rand() * 0.55, 0, 0], i * 4);
    }
    let next = idle, puff = 0, owed = 0, t = 0;

    function throwUp(x, y, z, vx, vy, vz, size, gold, glow, seconds) {
      const { P, V, L, life, span } = grains, i = next;
      next = next + 1 < count ? next + 1 : idle;
      P.set([x, y, z], i * 3);
      V.set([vx, vy, vz], i * 3);
      L.set([size, 0, gold, glow], i * 4);
      life[i] = span[i] = seconds;
    }
    function smoke(x, y, z, vx, vy) {
      const { P, V, L, life, span } = haze, i = puff++ % puffs, a = Math.random() * 6.28;
      P.set([x, y, z + 0.02 + Math.random() * 0.03], i * 3);
      V.set([vx + Math.cos(a) * 0.05, vy + Math.sin(a) * 0.05, 0.05 + Math.random() * 0.12], i * 3);
      L.set([0.1, 0, Math.random(), 0.75 + Math.random() * 0.5], i * 4);
      life[i] = span[i] = 1.9 + Math.random() * 1.7;
    }

    const nx = Math.ceil(bw / CELL), ny = Math.ceil(bh / CELL), stock = new Float32Array(nx * ny).fill(1);

    return {
      points: group, px, cloud: smoke, // cloud: một cụm bụi mờ
      // Tung n hạt tại một điểm, bay theo hướng (vx, vy).
      puff(x, y, z, vx, vy, n = 1, { spread = 0.04, gold = 0, glow = 0, seconds = 1.6, big = 1 } = {}) {
        for (; n > 0; n--) {
          const a = Math.random() * 6.28, s = Math.random(), c = Math.cos(a), d = Math.sin(a);
          throwUp(x + c * spread * s, y + d * spread * s, z + s * 0.01, vx * (0.3 + s * 0.6) + c * 0.05, vy * (0.3 + s * 0.6) + d * 0.05, 0.03 + Math.random() * 0.13, (0.0011 + s ** 4 * 0.0045) * big, gold, glow, seconds * (0.6 + Math.random() * 0.8));
        }
      },
      // Tay quét từ a tới b với vận tốc (vx, vy): bụi còn nằm dưới vệt rộng wide thì bay lên.
      sweep(a, b, wide, vx, vy, z) {
        const ex = b.x - a.x, ey = b.y - a.y, l = Math.max(Math.hypot(ex, ey), 1e-5), reach = wide * 1.1, soft = Math.min(1, 1.5 / Math.max(Math.hypot(vx, vy), 0.001)) * 0.42;
        const [i0, i1] = [Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach].map((v) => clamp(Math.floor(v / CELL), 0, nx - 1)), [j0, j1] = [Math.min(a.y, b.y) - reach, Math.max(a.y, b.y) + reach].map((v) => clamp(Math.floor((v + bh / 2) / CELL), 0, ny - 1));
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL - bh / 2, k = clamp(((x - a.x) * ex + (y - a.y) * ey) / (l * l)), side = Math.hypot(x - a.x - ex * k, y - a.y - ey * k);
            const got = stock[j * nx + i] * (1 - (1 - 0.92 * ease(reach, wide * 0.4, side)) ** ((l / wide) * 1.5));
            if (got < 0.01) continue;
            stock[j * nx + i] -= got;
            for (let n = got * GRAINS * (lite ? 0.5 : 1) + Math.random(); n >= 1; n--) {
              const r = Math.random(), s = Math.random(), q = Math.random() * 6.28, push = soft * (0.25 + 0.95 * r);
              throwUp(x + (Math.random() - 0.5) * CELL, y + (Math.random() - 0.5) * CELL, z + s * 0.01, vx * push + Math.cos(q) * 0.16 * s, vy * push + Math.sin(q) * 0.16 * s, 0.05 + 0.5 * r * s, 0.0014 + s ** 5 * 0.0056, 0, 0, 1.6 + 2.6 * Math.random());
            }
            for (owed += got; owed > 6; owed -= 6) smoke(x, y, z, vx * soft * 0.55, vy * soft * 0.55);
          }
      },
      update(dt) {
        t += dt;
        const { P, V, L, life, span } = grains, slow = Math.exp(-2.4 * dt);
        for (let i = 0; i < count; i++) {
          const k = i * 3;
          if (i < idle) {
            P[k] += (V[k] + Math.sin(t * 0.3 + i) * 0.006) * dt;
            P[k + 1] += (V[k + 1] + Math.cos(t * 0.23 + i * 1.7) * 0.006) * dt;
            P[k + 2] += V[k + 2] * dt;
            if (P[k] < -0.85 || P[k] > 1.35) V[k] *= -1;
            if (P[k + 1] < -0.75 || P[k + 1] > 0.75) V[k + 1] *= -1;
            if (P[k + 2] < 0.15 || P[k + 2] > 0.75) V[k + 2] *= -1;
          } else if (life[i] > 0) {
            life[i] -= dt;
            const f = clamp(life[i] / span[i]), age = 1 - f;
            for (let c = 0; c < 3; c++) P[k + c] += (V[k + c] *= slow) * dt;
            // Hết đà thì trôi theo luồng khí cuộn quanh, rồi lắng dần xuống.
            const x = P[k], y = P[k + 1], drift = 0.075 * Math.min(1, age * 4) * dt;
            P[k] += (Math.sin(y * 9 + t * 0.9) + Math.sin(y * 21 - t * 1.3 + i) * 0.45) * drift;
            P[k + 1] += (Math.cos(x * 8 - t * 0.7) + Math.cos(x * 19 + t * 1.1 + i) * 0.45) * drift;
            P[k + 2] += (0.02 - 0.05 * age) * dt;
            L[i * 4 + 1] = Math.min(1, age * 14) * f ** 0.7;
          } else L[i * 4 + 1] = 0;
        }
        grains.sent();
        for (let i = 0; i < puffs; i++) {
          const h = haze, k = i * 3, f = clamp((h.life[i] -= dt) / h.span[i]);
          if (h.life[i] <= 0) h.L[i * 4 + 1] = 0;
          else {
            for (let c = 0; c < 3; c++) h.P[k + c] += (h.V[k + c] *= Math.exp(-1.7 * dt)) * dt;
            h.L[i * 4] = (0.16 + (1 - f) ** 0.7 * 0.42) * h.L[i * 4 + 3];
            h.L[i * 4 + 1] = Math.min(1, (1 - f) * 9) * f ** 1.6 * 0.7;
          }
        }
        haze.sent();
      },
      dispose: () => (group.children.forEach((m) => (m.geometry.dispose(), m.material.dispose())), grain.dispose()),
    };
  }
  return { create };
})();
