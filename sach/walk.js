// Phần đi bộ (cảnh 6 đến 10): cuộn để bước tới cửa, đi hết dãy vòm treo ảnh, đọc lá thư rồi tới chỗ cuốn sách nằm trên cỏ.
// build() dựng thế giới 3D và đường đi của máy quay. begin() lo việc cuộn, chữ, khung xem ảnh, đếm ngược và đoạn kết có phim (film.js).
window.Walk = (() => {
  const T = THREE, K = Kit, { clamp, lerp, ease, play, wait } = K, D = SACH_DATA, $ = (s) => document.querySelector(s);
  // Quãng đường theo số màn hình đã cuộn. Tới cửa sau 2,3 màn hình, nhanh dần từ 2,9 lên RUSH mét mỗi màn hình, qua cửa
  // thì đổi sang nhịp đều, BRAKE mét cuối thì chậm dần cho tới lúc đứng lại giữa đồng cỏ.
  const DOOR = 2.3, FAR = 10.9, RUSH = 6.58, BRAKE = 7, OUT = 1.6, WIDE = 50; // WIDE: góc nhìn trong lối đi trên màn ngang
  const before = (u) => FAR - 2.9 * u - 0.8 * u * u; // còn cách cửa mấy mét
  const stride = (per) => {
    const a = (per - RUSH) / 2, one = RUSH + a;
    return {
      after: (w) => (w < 1 ? RUSH * w + a * w * w : one + per * (w - 1)), // đã vào trong mấy mét
      when: (s) => DOOR + (s < one ? (Math.sqrt(RUSH * RUSH + 4 * a * s) - RUSH) / (2 * a) : 1 + (s - one) / per),
    };
  };

  // Ảnh treo dọc lối đi dùng chung file với trang "Thêm một vòng", nặng hơn 2 MB nên chỉ tải khi sắp cần.
  const script = (src) =>
    new Promise((done, fail) => {
      const s = document.createElement("script");
      Object.assign(s, { src, onload: done, onerror: fail });
      document.head.append(s);
    });
  let loading = null;
  const load = () =>
    (loading ??= (async () => {
      await script("story/textures.js");
      const photos = {};
      await Promise.all(D.walk.map(async ({ photo }) => (photos[photo] = await K.picture(STORY_TEXTURES.walls[photo].uri))));
      return photos;
    })());

  /* ---------- Thế giới: đồi đêm, lối đi dưới dãy vòm, đồng cỏ lúc bình minh ---------- */
  // breathe: nghỉ một nhịp giữa các khúc nặng để trang sách đang chơi không bị khựng.
  async function build({ renderer, post, portrait, calm, weak, photos, breathe }) {
    const camera = new T.PerspectiveCamera(50, 1, 0.05, 160), lens = new T.PerspectiveCamera(); // lens: cũng máy quay này nhưng tính theo toạ độ của cuốn sách
    Object.assign(lens, { matrixAutoUpdate: false, matrixWorldAutoUpdate: false });
    const here = { value: 1 }, other = { value: 0 }, eyeG = { value: new T.Vector3() };
    const gate = { uGate: { value: new T.Matrix4() }, uEyeG: eyeG, uHole: { value: new T.Vector2(Land.DOOR.w / 2, Land.DOOR.h) }, uMine: here };
    const grain = K.bake(renderer, 512, 512, K.GRAIN, { repeat: true });
    const shared = { gate, other, grain: { value: grain }, time: { value: 0 }, pixel: { value: 0.001 }, wind: { value: calm ? 0.35 : 1 } };
    const rich = weak ? 0.55 : 1, scene = new T.Scene();
    await breathe(true);
    const hill = await Land.hill(shared, portrait, rich, breathe);
    await breathe(true);
    const road = Hall.plan(portrait), per = portrait ? 8.3 : 7, { after, when } = stride(per);
    const brake = when(road.end - BRAKE), rest = (2 * (BRAKE + OUT)) / per, EXIT = brake + rest * (1 - Math.sqrt(OUT / (BRAKE + OUT))); // EXIT: vừa hết dãy vòm
    const walked = (u) => (u < DOOR ? -1 : u < brake ? after(u - DOOR) : road.end + OUT - (BRAKE + OUT) * (1 - clamp((u - brake) / rest)) ** 2);
    // Chỗ cuốn sách nằm, tính từ cuối lối đi: nghiêng lưng vào một gò cỏ thấp. Lúc còn gấp thì nó nằm ngay giữa lối, nên gáy lệch sang trái nửa bìa.
    const spot = { z: -5.4, y: -0.02, tilt: 0.5, scale: 0.8, open: (portrait ? 0.63 : 0.83) * 0.8, h: 0.525 * 0.8 * Math.cos(0.5) }, goal = { x: -spot.open / 2, z: -road.end };
    const field = await Land.meadow(shared, portrait, rich, road, spot, breathe);
    field.group.position.z = goal.z;
    await breathe(true);
    const hall = Hall.create(shared, photos, road, field);
    scene.add(hill.group, hall.group, field.group);
    const lean = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), spot.tilt - Math.PI / 2);
    const lay = new T.Matrix4().compose(new T.Vector3(goal.x, spot.y + spot.h * Math.tan(spot.tilt) + 0.01, goal.z + spot.z), lean, new T.Vector3().setScalar(spot.scale)), unlay = lay.clone().invert();

    const v = new T.Vector3(), look = new T.Vector3(), ray = new T.Raycaster(), tip = new T.Vector2();
    // Đi được quãng s dọc lối: thẳng tắp, mắt luôn ở một độ cao. Màn dọc thì ngước lên một chút vì ảnh treo trên đầu.
    function along(s) {
      camera.position.set(0, 1.5, -s);
      look.set(0, 1.5 + 3 * Math.tan(portrait ? lerp(0.02, 0.215, ease(-2, 3, s)) : lerp(0, 0.03, ease(-2, 3, s))), -s - 3);
    }
    // Ra tới đồng cỏ. m: đã ra được mấy mét. k: bước tới chỗ cuốn sách. open: sách đã mở tới đâu.
    function inField(m, k, open) {
      along(road.end + m);
      look.lerp(v.set(0, 1.72, camera.position.z - 3), ease(-3.2, OUT, m));
      const x = goal.x * open, [far, high, low] = portrait ? [1.95, 1.3, 0.42] : [1.4, 1.03, 0.43]; // sách mở ra tới đâu thì máy quay dời theo tới đó, để nó luôn ở giữa
      camera.position.lerp(v.set(x, high, goal.z + spot.z + far), k);
      look.lerp(v.set(x, low, goal.z + spot.z), k);
    }
    const project = (x, y, z) => (v.set(x, y, z).project(camera), [((v.x + 1) / 2) * camera.view_[0], ((1 - v.y) / 2) * camera.view_[1], v.z < 1]);
    camera.view_ = [1, 1];

    const world = {
      scene, camera, hill, hall, field, road, EXIT, goal, spot, portrait, lay, project,
      size(w, h) {
        camera.view_ = [w, h];
        camera.aspect = w / h;
      },
      // Dời máy quay. u: đã cuộn tới đâu, near: lúc mới hiện ra khỏi màu trắng thì còn đứng lùi mấy mét, sway: nghiêng theo chuột.
      // close: ghé xuống nhìn thẳng góc vào chỗ (x, y, z) trên trang sách. k: ghé tới đâu, span: bề cao nhìn thấy, tính theo khổ trang.
      place(u, { k = 0, open = 0, near = 0, sway = null, close = null } = {}) {
        const inside = u >= DOOR, s = walked(u);
        if (!inside) {
          const z = before(u) + near, y = hill.height(0, z) + lerp(1.0, 1.5, ease(9, 1, z));
          along(-z);
          look.lerp(v.set(0, lerp(1.62, 1.42, ease(9, 2, z)), -1), 1 - ease(3.2, 0, z));
          camera.position.y = y;
        } else inField(s - road.end, k, open);
        const turned = ease(3, -1, camera.position.z);
        camera.fov = portrait ? lerp(52, 60, turned) : lerp(38, WIDE, turned) + 9 * k;
        camera.lookAt(look);
        // Con trỏ chỉ làm khung hình nhúc nhích rất khẽ, vào lối đi thì gần như đứng yên.
        const nudge = lerp(0.03, 0.01, turned);
        if (sway) camera.rotateY(-nudge * sway.x), camera.rotateX(0.6 * nudge * sway.y);
        if (close?.k) {
          camera.position.lerp(v.set(close.x, close.y, close.z + close.span / (2 * Math.tan((camera.fov * Math.PI) / 360))).applyMatrix4(lay), close.k);
          camera.quaternion.slerp(lean, close.k);
        }
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const { z } = camera.position, lit = ease(1.2, 5.6, z), rise = ease(EXIT - 1.6, EXIT + 2.4, u), dusk = clamp((s - road.first) / (road.last - road.first)) ** 1.1;
        world.ajar = ease(7.5, 2.4, z);
        hill.open(world.ajar, lerp(0.4, 1, lit));
        // Qua khỏi cửa thì ngọn đồi không còn nữa, chỉ còn đồng cỏ bên này.
        here.value = inside ? 0 : 1;
        other.value = inside ? 1 : 0;
        gate.uHole.value.x = inside ? -1 : Land.DOOR.w / 2;
        hill.group.visible = !inside;
        field.group.visible = lit < 0.999;
        const hour = lerp(dusk, 2, rise); // 0 đêm, 1 trời hồng, 2 mặt trời đã lên
        field.pass(hour, z);
        hall.update(z, lit);
        shared.pixel.value = (Math.tan((camera.fov * Math.PI) / 360) / (renderer.domElement.height / 2)) * 0.8;
        eyeG.value.copy(camera.position).applyMatrix4(gate.uGate.value);
        const w = ease(DOOR - 0.5, DOOR + 0.3, u), day = ease(0.6, 1.4, hour);
        Object.assign(post.look, { glow: lerp(lerp(0.75, 0.6, w), 0.42, day), knee: lerp(lerp(0.74, 0.84, w), 0.9, day) });
      },
      // Cỏ dưới cuốn sách rạp xuống. open: bìa đã ngả sang trái tới đâu.
      press(open) {
        const right = spot.open, left = -spot.open * ease(0.5, 1, open);
        field.air.uBook.value.set(goal.x + (right + left) / 2, goal.z + spot.z, (right - left) / 2, spot.h);
      },
      tick(dt) {
        shared.time.value += dt;
        hill.fall.value += dt;
      },
      paint(pages) {
        renderer.render(scene, camera);
        if (!pages) return;
        lens.projectionMatrix.copy(camera.projectionMatrix);
        lens.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        lens.matrixWorld.multiplyMatrices(unlay, camera.matrixWorld);
        lens.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, lay);
        renderer.autoClear = false;
        renderer.render(pages, lens);
        renderer.autoClear = true;
      },
      // Máy yếu: bớt cỏ. Các ngọn rải ngẫu nhiên nên cắt đuôi danh sách là thưa đều.
      thin() {
        scene.traverse(({ geometry: g }) => g?.isInstancedBufferGeometry && g.instanceCount > 3000 && (g.instanceCount = Math.floor(g.instanceCount * 0.6)));
      },
      // Đứng ở đâu thì ngắm tấm thứ i vừa nhất.
      facing(i) {
        const { hung } = hall, p = hung[i], half = Math.max(p.span, hung[i ^ 1]?.span ?? 0) / 2;
        // Màn ngang: lùi tới lúc cả hai tấm cùng cổng lọt vào màn hình, nhưng không lùi qua khỏi cổng liền trước.
        const back = portrait ? 3.5 : clamp((Math.abs(p.holder.position.x) + half + 0.08) / (Math.tan((WIDE * Math.PI) / 360) * camera.aspect), 3.4, road.gap - 0.3);
        return when(p.s - back);
      },
      // Khung hình chữ nhật của tấm thứ i trên màn hình.
      frame(i) {
        const p = hall.hung[i], X = [], Y = [];
        p.holder.updateMatrixWorld();
        for (const a of [-0.5, 0.5])
          for (const b of [-0.5, 0.5]) {
            v.set(a * p.w, b * p.h, 0).applyMatrix4(p.holder.matrixWorld);
            const [x, y] = project(v.x, v.y, v.z);
            X.push(x), Y.push(y);
          }
        return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
      },
      // Hình chữ nhật dán trên trang sách hiện ra đâu trên màn hình: tâm, bề rộng, bề cao và góc nghiêng.
      onPage({ x, y, z, w, h, rot }) {
        const c = Math.cos(rot), s = Math.sin(rot), at = (dx, dy) => (v.set(x + dx * c - dy * s, y + dx * s + dy * c, z).applyMatrix4(lay), project(v.x, v.y, v.z));
        const [cx, cy] = at(0, 0), [rx, ry] = at(w / 2, 0), [tx, ty] = at(0, h / 2);
        return { x: cx, y: cy, w: 2 * Math.hypot(rx - cx, ry - cy), h: 2 * Math.hypot(tx - cx, ty - cy), rot: Math.atan2(ry - cy, rx - cx) };
      },
      // Con trỏ đang chỉ vào cánh cửa ("door"), tấm ảnh thứ mấy, hay không có gì (null).
      pick(x, y, u) {
        ray.setFromCamera(tip.set((x / camera.view_[0]) * 2 - 1, 1 - (y / camera.view_[1]) * 2), camera);
        if (u < DOOR) {
          const { origin: o, direction: d } = ray.ray, t = -o.z / d.z, px = o.x + d.x * t, py = o.y + d.y * t;
          return t > 0 && Math.abs(px) < 0.75 && py > -0.2 && py < 2.4 ? "door" : null;
        }
        const hit = ray.intersectObjects(hall.pickable.filter((p) => p.parent.visible))[0];
        return hit && hit.distance < 18 ? hit.object.userData.index : null;
      },
      dispose() {
        scene.traverse((m) => m.geometry && m.geometry !== K.FULL && (m.geometry.dispose(), m.material.dispose()));
        hall.textures.forEach((t) => t.dispose());
        grain.dispose();
      },
    };

    /* Làm nóng: biên dịch shader rồi vẽ thử vào một tấm ảnh tí hon, để lúc hiện ra không khựng khung nào. */
    await breathe(true);
    world.press(0);
    world.size(innerWidth, innerHeight);
    for (const part of [hill.group, hall.group, field.group]) {
      await breathe(true);
      await renderer.compileAsync(part, camera, scene);
    }
    for (const t of hall.textures) {
      renderer.initTexture(t);
      await breathe();
    }
    const tiny = new T.WebGLRenderTarget(8, 8);
    for (const u of [0, DOOR + 0.1, EXIT]) {
      await breathe(true);
      const keep = renderer.getRenderTarget(), { glow, knee } = post.look;
      renderer.setRenderTarget(tiny);
      world.place(u);
      renderer.render(scene, camera);
      renderer.setRenderTarget(keep);
      Object.assign(post.look, { glow, knee });
    }
    tiny.dispose();
    return world;
  }

  /* ---------- Khung xem ảnh lớn ---------- */
  const viewer = (() => {
    const box = $("#viewer"), img = $("#viewerPhoto");
    let index = 0, calm = false, closed = () => {};
    function show(i, from) {
      const list = D.walk, item = list[(index = (i + list.length) % list.length)], big = new Image();
      big.src = `media/photos/${item.photo}.webp`;
      // Tấm đang treo có sẵn trong bộ nhớ nên hiện ngay. Ảnh lớn phải tải qua mạng, xong thì thay vào đúng chỗ đó.
      img.src = window.STORY_TEXTURES?.walls[item.photo]?.uri ?? big.src;
      img.alt = $("#viewerText").textContent = item.caption;
      // Ảnh bay từ đúng chỗ đang treo ra giữa màn hình.
      const fly = () => {
        if (!from || calm) return;
        const to = img.getBoundingClientRect(), [l, t, r, b] = from;
        img.animate([{ transform: `translate(${(l + r) / 2 - to.x - to.width / 2}px, ${(t + b) / 2 - to.y - to.height / 2}px) scale(${(b - t) / to.height})` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)" });
      };
      img.decode().then(fly, () => {}).then(() => big.decode()).then(() => item === list[index] && (img.src = big.src), () => {});
    }
    box.addEventListener("click", (e) => {
      const act = e.target.dataset?.act;
      if (act === "prev") show(index - 1);
      else if (act === "next") show(index + 1);
      else if (act === "close" || !e.target.closest("img, figcaption, div")) box.close();
    });
    // Trang phía sau đứng yên khi đang xem.
    box.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    box.addEventListener("keydown", (e) => {
      if (/^(Page|Home|End|ArrowUp|ArrowDown)/.test(e.key)) e.preventDefault();
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
    let downX = null;
    box.addEventListener("pointerdown", (e) => (downX = e.isPrimary && e.pointerType === "touch" ? e.clientX : null));
    box.addEventListener("pointerup", (e) => {
      const dx = downX === null ? 0 : e.clientX - downX;
      downX = null;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    });
    box.addEventListener("close", () => closed(index));
    return {
      get open() {
        return box.open;
      },
      show(i, from, still, onClose, byKey) {
        calm = still;
        closed = onClose;
        box.showModal();
        if (!byKey) box.focus(); // mở bằng chuột hay ngón tay thì đừng tô viền nút Đóng
        show(i, from);
      },
    };
  })();

  /* ---------- Chuyến đi ----------
     pages: cảnh 3D chứa cuốn sách. book, magic: để đặt nó xuống cỏ rồi mở ra. hand: con trỏ của main.js. */
  function begin({ renderer, canvas, world, puzzles, pages, book, magic, post, calm, hand, start, showHint, hideHint, say, refreshKeys }) {
    const root = document.documentElement, road = $("#road"), enter = $("#enter"), letter = $("#letter"), coda = $("#coda"), clock = $("#clock"), replay = $("#replay"), refilm = $("#refilm"), screen = $("#film"), skip = $("#skip"), keys = $("#keys");
    const { look } = post, sway = { x: 0, y: 0 };
    let H = 1, tall = 0, over = 0, L0, L1, L2, L3, B0, B1, END; // H: cao một màn hình. L: lá thư tới, đứng yên, bay đi. B: bước tới cuốn sách
    let u = 0, time = 0, near = calm ? 0 : 1.3, opened = false, noted = false, written = false, ride = null, left = null, gates = 0, flown = 0; // gates: đã qua mấy cổng, flown: thư chưa tới, đã tới, đã bay đi
    let film = null, reel = null, store = null, part = 0, run = 0, busy = false, posed = false, pasted = false; // dùng cho đoạn kết ở dưới
    const close = { k: 0, x: 0, y: 0, z: 0, span: 1 };

    root.classList.add("walk");
    renderer.setClearColor(0x0c2f55);
    history.scrollRestoration = "manual";
    enter.textContent = D.door.enter;
    replay.textContent = D.last.again;
    refilm.textContent = D.film.again;
    skip.textContent = D.film.skip;
    replay.hidden = refilm.hidden = true;
    coda.hidden = false;

    function measure() {
      const w = canvas.clientWidth, h = (H = canvas.clientHeight), was = letter.hidden;
      world.size(w, h);
      letter.hidden = false;
      tall = letter.offsetHeight;
      letter.hidden = was;
      over = Math.max(0, tall - (innerHeight - 28)); // thư dài hơn màn hình thì cuộn thêm một đoạn để đọc hết
      L0 = world.EXIT + 0.5;
      L1 = L0 + 0.9;
      L2 = L1 + 1.1 + over / H;
      L3 = L2 + 0.9;
      B0 = L2 + 0.35;
      B1 = B0 + 1.35;
      END = B1 + 0.25;
      road.style.height = `${(END + 1) * H}px`;
      posed = false;
      film?.resize();
    }
    const jumpTo = (to) => (scrollTo(0, to * H), (u = clamp(to, 0, END)), (ride = null));
    // Đổi cỡ hay xoay màn hình thì lối đi và lá thư dài ngắn khác đi: quy chỗ đang đứng theo từng chặng để không bị dời.
    function keepPlace(change) {
      const stops = () => [0, DOOR, world.EXIT, L0, L1, L2, L3, B1, END], was = stops(), i = Math.max(1, was.findIndex((stop) => u <= stop)), k = (u - was[i - 1]) / (was[i] - was[i - 1]);
      change?.();
      measure();
      jumpTo(lerp(...stops().slice(i - 1, i + 1), k));
    }
    // Tự đi tới một chỗ. Người xem động tay vào thì trả lại cho họ.
    async function glide(to, seconds) {
      if (!calm) return (ride = { from: scrollY / H, to, t: 0, seconds });
      await play(0.25, (k) => (look.white = k));
      jumpTo(to);
      play(0.4, (k) => (look.white = 1 - k));
    }
    for (const kind of ["wheel", "touchstart", "keydown"]) addEventListener(kind, () => (ride = null), { passive: true });

    /* Bấm vào cửa thì tự đi vào, bấm vào ảnh thì xem lớn */
    const goIn = () => glide(world.facing(0), 5.2);
    const show = (i, byKey) => viewer.show(i, world.frame(i), calm, (last) => last !== i && glide(world.facing(last), 1.2), byKey);
    enter.addEventListener("click", goIn);
    replay.addEventListener("click", () => (scrollTo(0, 0), (location.href = location.pathname)));
    canvas.addEventListener("click", (e) => {
      const hit = world.pick(e.clientX, e.clientY, u);
      if (hit === "door") goIn();
      else if (hit !== null) show(hit);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") canvas.style.cursor = world.pick(e.clientX, e.clientY, u) === null ? "" : "pointer";
    });

    /* Lá thư bay về từ phía mặt trời, dừng trước mặt cho đọc, rồi bay tới đáp xuống cuốn sách */
    function letterAt() {
      const a = ease(L0, L1, u), b = ease(L2, L3, u), on = a > 0 && b < 1;
      const at = on ? (b > 0 ? 2 : 1) : 0;
      if (at > flown) Sound.flutter(0.8);
      flown = at;
      if (letter.hidden === on) letter.hidden = !on;
      if (!on) return;
      const read = clamp((u - L1 - 0.2) / Math.max(L2 - L1 - 0.4, 0.01)), cx = innerWidth / 2, cy = (over ? 14 : (innerHeight - tall) / 2) + tall / 2 - over * read;
      if (calm || (a === 1 && b === 0)) {
        letter.style.opacity = Math.min(a, 1 - b);
        letter.style.transform = `translate(${Math.round(cx - letter.offsetWidth / 2)}px, ${Math.round(cy - tall / 2)}px)`;
        return;
      }
      const c = world.camera.position, sun = world.field.air.uSunDir.value, k = b || 1 - a, away = b > 0;
      const [tx, ty] = away ? world.project(0, 0.2, world.goal.z + world.spot.z) : world.project(c.x + sun.x * 60, c.y + sun.y * 60 + 9, c.z + sun.z * 60);
      const far = 1 / (1 + 22 * k ** 1.7), t = 1 - far, turn = away ? [64 * k, 14 * Math.sin(k * 5), -16 * Math.sin(k * 6)] : [58 * k * Math.cos(k * 7), 52 * k * Math.sin(k * 8), 26 * k * Math.sin(k * 5.5)];
      const x = lerp(cx, tx, t) + Math.sin(k * 8) * innerWidth * 0.07 * (1 - k) * k * 4, y = lerp(cy, ty, t) - Math.sin(Math.PI * k) * innerHeight * (away ? 0.05 : -0.02);
      letter.style.opacity = 1 - ease(0.86, 1, k);
      letter.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) perspective(1300px) scale(${far}) rotateX(${turn[0]}deg) rotateY(${turn[1]}deg) rotate(${turn[2]}deg)`;
    }

    /* Đếm ngược tới 0 giờ ngày 1.1.2027, giờ Việt Nam */
    const midnight = Date.parse(`${D.newYear}T00:00:00+07:00`);
    function countdown() {
      const s = Math.ceil((midnight - Date.now()) / 1000);
      if (s === left) return;
      const parts = [[Math.floor(s / 86400), "ngày"], [Math.floor(s / 3600) % 24, "giờ"], [Math.floor(s / 60) % 60, "phút"], [s % 60, "giây"]];
      clock.textContent = s > 0 ? D.last.left.replace("{}", parts.slice(parts.findIndex(([n]) => n)).map(([n, name]) => `${n} ${name}`).join(" ")) : D.last.now;
      if (s <= 0 && left > 0) say(D.last.now);
      left = Math.max(s, 0);
    }

    /* Đoạn kết: sách mở, số năm hiện ra, máy quay ghé sát trang trái còn trắng, phim chiếu trên đó rồi đọng lại thành
       tấm ảnh dán trên trang, xong mới viết "Còn tiếp".
       part: 0 chưa tới, 1 sách đã mở, 2 tới lượt chiếu phim, 3 phim hết. Dựng lại thế giới giữa chừng thì gọi lại ending(), nó làm tiếp từ part. */
    const target = () => {
      const { photo: p, print } = puzzles.coda, f = print.frame, dx = (f.x + f.w / 2 - 0.5) * p.w, dy = (0.5 - f.y - f.h / 2) * p.h, c = Math.cos(p.rot), s = Math.sin(p.rot);
      return world.onPage({ x: p.x + dx * c - dy * s, y: p.y + dx * s + dy * c, z: puzzles.height(p) + p.off, w: p.w * f.w, h: p.h * f.h, rot: p.rot });
    };
    // Tải phim lúc đang đi trong lối (mạng chập chờn thì thử lại thêm hai lần), nướng hình lúc đang đọc thư, mỗi khung hình
    // một tấm để nhịp đi không khựng.
    const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const threading = () =>
      (reel ??= (async () => {
        for (let tries = 1; !store; tries++) {
          store = await Film.load().catch(() => null);
          if (!store && tries > 2) return;
          if (!store) await nap(2500 * tries);
        }
        while (u < L0) await nap(300);
        const it = Film.create({ store, calm, target, size: () => [canvas.clientWidth, canvas.clientHeight], bind: () => Book.stamp(book.bw, book.bh, D.cover), cue: (name) => Sound.film(name) });
        await it.prepare(() => new Promise(requestAnimationFrame));
        film = it;
      })().catch(() => {})); // không tải được thì thôi phim, sách vẫn viết tiếp
    // Hai chỗ ghé: trang giấy trắng phủ kín màn hình (lúc phim bắt đầu), hoặc vừa trọn tấm ảnh (lúc phim đáp xuống).
    function leanTo(whole) {
      const { photo } = puzzles.coda, wide = canvas.clientWidth / H;
      if (whole) Object.assign(close, { x: photo.x, y: photo.y, span: Math.max(photo.h / 0.64, photo.w / 0.76 / wide) });
      else Object.assign(close, { x: -book.W * 0.53, y: 0, span: Math.min(0.88, (0.82 * book.W) / wide) });
      close.z = puzzles.height({ away: false, spread: 6, x: close.x, y: close.y });
    }
    function paste() {
      const { photo, print } = puzzles.coda;
      print.ready(store);
      print.time = D.film.clip.heart - 0.2;
      photo.u.uMap.value.needsUpdate = true;
      photo.hidden = false;
      photo.alpha = 1;
      pasted = true;
    }
    // Đang chiếu thì trang đứng yên, lớp phim hứng hết thao tác.
    function hold(on) {
      busy = on;
      ride = null;
      screen.hidden = !on;
      keys.inert = on;
    }
    async function ending() {
      const mine = ++run;
      if (part < 1) (part = 1), await magic.reopen();
      if (part < 2) {
        await Promise.race([threading(), wait(20)]);
        await wait(calm ? 0.8 : 0.5);
        while (u < B1 - 0.32) await wait(0.2); // lỡ cuộn ngược lên thì đợi quay lại
        if (mine !== run) return;
        part = 2;
      }
      if (part < 3 && film) {
        hold(true);
        if (!film.on) {
          const { photo } = puzzles.coda;
          if (!photo.hidden) await play(0.4, (k) => (photo.alpha = 1 - k));
          photo.hidden = true;
          pasted = posed = false;
          leanTo(false);
          if (!calm) await play(1.9, (k) => (close.k = k));
          say(D.film.alt);
          film.start();
        }
        await film.over;
        if (mine !== run) return;
      }
      part = 3;
      // Trái tim nở xong, clip đậu xuống giấy một nhịp thì dòng chữ bên trang phải bắt đầu thấm ra. Màn hình dọc thì đợi trang phải ló vào khung đã.
      const words = noted ? null : wait(calm ? 0.4 : canvas.clientWidth < canvas.clientHeight && close.k ? 1.35 : 0.7).then(() => mine === run && magic.whisper()).then(() => mine === run && (noted = true));
      if (close.k) await play(2.1, (k) => (close.k = 1 - k));
      const back = document.activeElement === skip;
      hold(false);
      if (!written) {
        await words;
        await wait(0.45);
        if (mine !== run) return;
        await magic.unfinished();
        written = true;
        say(`${D.last.year}. ${D.last.note} ${D.last.more}.`);
      }
      replay.hidden = false;
      refilm.hidden = !film;
      if (back) refilm.focus({ preventScroll: true });
      // Mạng quá chậm, viết xong rồi phim mới về: vẫn chiếu, khi người xem còn đứng trước sách.
      if (!film) threading().then(() => film && mine === run && ((part = 1), ending()));
    }
    refilm.addEventListener("click", () => {
      if (busy || !film) return;
      part = 2;
      ending();
    });
    skip.addEventListener("click", () => film?.skip());
    screen.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    addEventListener("keydown", (e) => {
      if (!busy) return;
      if (e.key === "Escape") film?.skip();
      else if (/^( |Page|Home|End|Arrow(Up|Down))/.test(e.key) && !e.target.closest?.("button, #rack")) e.preventDefault();
    });

    magic.rest(false);
    measure();
    const places = { 6: 0, 7: DOOR + 0.12, 8: L1, 9: B1, 10: B1 };
    jumpTo(places[start] ?? 0);
    if (start > 9) (opened = true), (part = 1), magic.rest(true), ending();
    look.white = 1;
    wait(start > 6 ? 0.1 : 0.45).then(() => {
      play(start > 6 ? 0.7 : 2.3, (k) => (look.white = 1 - k));
      if (near) play(4.2, (k) => (near = 1.3 * (1 - k)), "out");
    });
    let idle = 0, invited = false;
    const bookNear = () => u > world.EXIT - 3;

    return {
      get u() {
        return u;
      },
      set u(to) {
        jumpTo(to);
      },
      get world() {
        return world;
      },
      get marks() {
        return { DOOR, EXIT: world.EXIT, L0, L1, L2, L3, B0, B1, END };
      },
      get opened() {
        return opened;
      },
      get film() {
        return film;
      },
      // Phim đang che kín màn hình thì khỏi vẽ cảnh 3D phía sau.
      get covered() {
        return !!film?.covered && posed;
      },
      measure: () => (canvas.clientHeight === H ? measure() : keepPlace()),
      // Xoay màn hình: thay thế giới mới vào, vẫn đứng ở chỗ cũ.
      swap(next, newPages, newBook, newMagic, newPuzzles) {
        keepPlace(() => {
          world.dispose();
          [world, pages, book, magic, puzzles] = [next, newPages, newBook, newMagic, newPuzzles];
          renderer.setClearColor(0x0c2f55);
          magic.rest(opened, written, noted);
        });
        if (pasted) paste();
        close.k = film?.on && !calm ? 1 : 0;
        if (film && !film.on) film.prepare(() => new Promise(requestAnimationFrame));
        if (opened && (!written || busy)) ending();
      },
      // Nút trong suốt cho bàn phím: Tab tới tấm nào thì tự bước tới tấm đó.
      keys: () => D.walk.map((item, i) => [`photo${i}`, `Xem ảnh: ${item.caption}`, () => show(i, true), () => world.frame(i), () => glide(world.facing(i), 1)]),
      update(dt) {
        time += dt;
        if (ride) {
          ride.t = Math.min(1, ride.t + dt / ride.seconds);
          scrollTo(0, lerp(ride.from, ride.to, ease(0, 1, ride.t)) * H);
          if (ride.t === 1) ride = null;
        }
        if (film?.covered && posed) return countdown(), film.update(dt);
        const goal = busy || canvas.clientHeight !== H ? u : clamp(scrollY / H, 0, END); // vừa xoay màn hình, chưa đo lại thì đứng yên
        u += (goal - u) * (1 - Math.exp(-(calm ? 18 : 6.5) * dt));
        if (Math.abs(goal - u) < 1e-5) u = goal;
        for (const p of ["x", "y"]) sway[p] += ((calm || hand.touch ? 0 : hand[`n${p}`]) - sway[p]) * (1 - Math.exp(-3 * dt));

        if (film?.on) {
          film.update(dt);
          // Vừa che kín xong: ở phía sau dán sẵn tấm ảnh và đưa máy quay tới chỗ phim sẽ đáp xuống.
          if (film.covered && !posed) paste(), leanTo(true), (posed = true);
        }
        if (u > DOOR + 0.3) threading();

        const phi = book.phi / Math.PI, open = ease(0.1, 1, phi);
        world.press(phi);
        world.tick(dt);
        world.place(u, { k: ease(B0, B1, u), open, near, sway, close });
        const { road: r, camera, ajar } = world, passed = clamp(Math.floor((-camera.position.z - r.first) / r.gap) + 1, 0, r.count);
        Sound.hinge(ajar);
        if (passed > gates) Sound.gate(passed - 1);
        gates = passed;

        // Chữ "Vào đi" lơ lửng trên khung cửa
        const seen = ease(1.7, 3, time) * (1 - ease(0.8, 1.45, u));
        enter.hidden = seen < 0.01;
        if (!enter.hidden) {
          const [x, y] = world.project(0, 2.44, 0);
          enter.style.opacity = seen;
          enter.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        }
        if (u > 0.06) invited && ((invited = false), hideHint()), (idle = -1);
        else if (idle >= 0 && (idle += dt) > 6) (idle = -1), (invited = true), showHint(hand.touch ? D.door.swipe : D.door.scroll);

        letterAt();
        coda.classList.toggle("on", u > B1 - 0.3 && !busy);
        countdown();
        if (!opened && u > B1 - 0.28) (opened = true), ending();
        if (!bookNear()) return;
        const { photo, print } = puzzles.coda;
        if (!photo.hidden && print.update(dt, calm)) photo.u.uMap.value.needsUpdate = true;
        puzzles.update(dt);
        magic.update(dt);
      },
      paint: () => world.paint(bookNear() ? pages : null),
    };
  }

  return { build, begin, load, DOOR };
})();
