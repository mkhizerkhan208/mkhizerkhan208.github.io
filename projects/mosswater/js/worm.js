/* Mosswater 3D studio: a real-time 3D Glide Worm built from code (no model file).
   The body is a tube along a gentle curve with a custom radius profile: rounded head, ribbed front,
   taper, then a flat paddle tail. It is Texas-rigged: bullet weight, hook eye and a skin-hooked point.
   Scrolling through #studio turns the worm and changes its colour; the swatches jump to a colour.
   Classic script + dynamic import(), so it also works when index.html is opened by double-click. */
(() => {
  const section = document.getElementById("studio");
  const canvas = document.getElementById("worm");
  if (!section || !canvas) return;

  const COLORS = [
    { name: "Watermelon Red", body: "#3f6b2a", flake: "#ff2a3c", tint: "#b8d49a" },
    { name: "Electric Lime",  body: "#7fcc00", flake: "#fffbe0", tint: "#c8ff3a" },
    { name: "Green Pumpkin",  body: "#4d5426", flake: "#e07a22", tint: "#c9c08a" },
  ];
  const steps = [...section.querySelectorAll(".step")];
  const swatches = [...section.querySelectorAll(".swatch")];
  const addBtn = section.querySelector("[data-add-color]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  import("three").then(async (THREE) => {
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const small = innerWidth < 760;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 0.35, 10);

    const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xc6ff2e, 1.2); rim.position.set(-5, 1, -4); scene.add(rim);

    // ---------- worm body ----------
    const LEN = 4.4, R = 0.24, SEG = 260, RAD = 32;
    const path = x => new THREE.Vector3(x, 0.10 * Math.sin(x * 1.25 + 0.6), 0);
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    // u = 0 at the head (right, +x) ... 1 at the tail tip (left)
    function profile(u) {
      let r = R;
      const head = Math.sqrt(Math.sin(Math.min(1, u / 0.07) * Math.PI / 2));          // rounded nose
      r *= head;
      const ribs = smooth(0.08, 0.13, u) * (1 - smooth(0.45, 0.53, u));                 // ribs fade in and out, no seams
      r *= 1 - 0.075 * ribs * (0.5 + 0.5 * Math.cos((u - 0.09) * Math.PI * 2 * 26));
      r *= 1 - 0.5 * smooth(0.5, 0.86, u);                                             // taper
      let ry = r, rz = r;
      const paddle = smooth(0.84, 0.95, u);                                            // flat paddle tail
      ry = r * (1 + 1.5 * paddle);
      rz = r * (1 - 0.72 * paddle);
      const tip = Math.sqrt(Math.sin(Math.min(1, (1 - u) / 0.035) * Math.PI / 2));     // rounded tail edge
      return [ry * tip, rz * tip];
    }

    function wormGeometry() {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, x = LEN / 2 - u * LEN;
        const c = path(x), c2 = path(x - 0.001);
        const T = c2.clone().sub(c).normalize();
        const N = new THREE.Vector3(-T.y, T.x, 0);   // in-plane normal (vertical-ish)
        const B = new THREE.Vector3(0, 0, 1);
        const [ry, rz] = profile(u);
        for (let j = 0; j <= RAD; j++) {
          const a = (j / RAD) * Math.PI * 2;
          const p = c.clone().addScaledVector(N, Math.cos(a) * ry).addScaledVector(B, Math.sin(a) * rz);
          pos.push(p.x, p.y, p.z); uv.push(u, j / RAD);
        }
      }
      for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
        const a = i * (RAD + 1) + j, b = a + RAD + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }

    // flake texture: soft plastic with metal-flake specks (the colour of the specks changes per colourway)
    function flakeTexture(flakeHex) {
      const c = document.createElement("canvas"); c.width = 1024; c.height = 256;
      const x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      // laminate stripe along the back, darker belly: gives the worm a two-tone pour
      const g = x.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, "rgba(0,0,0,.28)"); g.addColorStop(0.25, "rgba(0,0,0,0)");
      g.addColorStop(0.75, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.28)");
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      for (let k = 0; k < 2600; k++) {
        x.fillStyle = Math.random() < 0.85 ? flakeHex : "#222";
        x.globalAlpha = 0.35 + Math.random() * 0.5;
        const s = 1 + Math.random() * 2.2;
        x.fillRect(Math.random() * c.width, Math.random() * c.height, s, s);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }
    const textures = COLORS.map(c => flakeTexture(c.flake));

    const mat = new THREE.MeshPhysicalMaterial({
      color: COLORS[0].body, map: textures[0], roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.22,
      sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(COLORS[0].tint),
      transmission: small ? 0 : 0.12, thickness: 0.8, ior: 1.42,
    });
    // tail swims: a travelling wave that grows toward the paddle
    const uTime = { value: 0 }, uSwim = { value: 1 };
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime; sh.uniforms.uSwim = uSwim;
      sh.vertexShader = "uniform float uTime; uniform float uSwim;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float w = smoothstep(${(LEN / 2 - 0.6).toFixed(2)}, ${(-LEN / 2).toFixed(2)}, position.x);
         transformed.z += sin(position.x * 2.4 + uTime * 3.2) * 0.22 * w * w * uSwim;`);
    };
    const body = new THREE.Mesh(wormGeometry(), mat);

    // ---------- Texas rig: bullet weight, hook eye, line, exposed point ----------
    const metal = new THREE.MeshStandardMaterial({ color: 0x6a6f74, metalness: 1, roughness: 0.22 });
    const tungsten = new THREE.MeshStandardMaterial({ color: 0x2b2f2a, metalness: 0.85, roughness: 0.35 });
    const rig = new THREE.Group();
    const nose = path(LEN / 2);
    const weight = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 32), tungsten);
    weight.rotation.z = Math.PI / 2;            // point faces forward (+x)
    weight.position.set(nose.x + 0.38, nose.y + 0.02, 0);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 12, 32), metal);
    eye.position.set(nose.x + 0.08, nose.y, 0);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0xd8ffd0, transparent: true, opacity: 0.55 }));
    // line runs from the hook eye through the weight and on out of frame
    const la = 0.12; line.rotation.z = -(Math.PI / 2 - la);
    line.position.set(nose.x + 0.08 + Math.cos(la) * 3, nose.y + Math.sin(la) * 3, 0);
    // hook bend + point coming out of the back at about a third of the body
    const pu = 0.30, px = LEN / 2 - pu * LEN, pc = path(px);
    const bendCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px - 0.05, pc.y - 0.05, 0), new THREE.Vector3(px - 0.1, pc.y + 0.14, 0),
      new THREE.Vector3(px + 0.02, pc.y + R * 0.98 + 0.12, 0), new THREE.Vector3(px + 0.14, pc.y + R * 0.98 + 0.05, 0),
    ]);
    const point = new THREE.Mesh(new THREE.TubeGeometry(bendCurve, 24, 0.012, 8, false), metal);
    rig.add(weight, eye, line, point);

    const worm = new THREE.Group();
    worm.add(body, rig);
    scene.add(worm);

    // soft contact shadow
    const sc = document.createElement("canvas"); sc.width = sc.height = 128;
    const sx = sc.getContext("2d"); const sg = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
    sg.addColorStop(0, "rgba(20,30,10,.45)"); sg.addColorStop(1, "rgba(20,30,10,0)");
    sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.05;
    scene.add(shadow);

    // ---------- colour + scroll ----------
    const cur = { body: new THREE.Color(COLORS[0].body), tint: new THREE.Color(COLORS[0].tint) };
    let active = 0, forced = -1;
    function setActive(i) {
      if (i === active) return;
      active = i;
      mat.map = textures[i]; mat.needsUpdate = true;
      steps.forEach((s, k) => s.classList.toggle("on", k === i));
      swatches.forEach((s, k) => s.setAttribute("aria-pressed", k === i));
      if (addBtn) addBtn.dataset.addColor = i;
    }
    swatches.forEach((s, k) => s.addEventListener("click", () => {
      // jump the page to that colour's part of the section
      const top = section.offsetTop + (k + 0.5) / 3 * (section.offsetHeight - innerHeight);
      forced = k; setActive(k);
      scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
      setTimeout(() => (forced = -1), 900);
    }));

    let W = 0, H = 0, tall = false;
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w === W && Math.abs(h - H) < 140 && W) return;   // ignore the phone address bar sliding in and out
      W = w; H = h;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      // fit the whole worm (plus the rig) on narrow screens; on phones the worm lies diagonally, so it can be bigger
      tall = innerWidth <= 820 && camera.aspect < 1.3;   // phones/tablets in portrait only
      const need = tall ? 4.6 : 6.4;
      const fit = Math.max(1, need / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 10 * camera.aspect));
      camera.position.z = 10 * fit;
      camera.updateProjectionMatrix();
    }
    addEventListener("resize", resize); resize();

    let onScreen = false, prog = 0, shown = 0, last = performance.now(), t = 0;
    new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { rootMargin: "100px" }).observe(section);
    function readScroll() {
      const r = section.getBoundingClientRect();
      prog = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    }
    addEventListener("scroll", readScroll, { passive: true }); readScroll();

    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!onScreen) return;
      t += dt;
      shown += (prog - shown) * (1 - Math.pow(0.002, dt));
      section.classList.toggle("side", shown < 0.16 && !window.__mossPose);   // labels only while the worm is side-on
      const idx = forced >= 0 ? forced : Math.min(2, Math.floor(shown * 3));
      setActive(idx);
      const c = COLORS[active];
      cur.body.lerp(new THREE.Color(c.body), 1 - Math.pow(0.004, dt));
      cur.tint.lerp(new THREE.Color(c.tint), 1 - Math.pow(0.004, dt));
      mat.color.copy(cur.body); mat.sheenColor.copy(cur.tint);

      uTime.value = reduced ? 0 : t;
      worm.rotation.y = -0.5 + shown * Math.PI * 2 + (reduced ? 0 : Math.sin(t * 0.4) * 0.08);
      worm.rotation.x = 0.18 + Math.sin(shown * Math.PI * 2) * 0.22;
      worm.rotation.z = (tall ? -0.55 : -0.08) + (reduced ? 0 : Math.sin(t * 0.7) * 0.03);
      worm.position.y = reduced ? 0 : Math.sin(t * 0.9) * 0.06;
      if (window.__mossPose) { const [x, y, z] = window.__mossPose; worm.rotation.set(x, y, z); worm.position.y = 0; }
      shadow.scale.x = 0.75 + 0.25 * Math.abs(Math.cos(worm.rotation.y));
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);

    // used by the product-shot script: render one colour on a clean frame
    window.__mossShot = i => { forced = i; setActive(i); const c = COLORS[i]; mat.color.set(c.body); mat.sheenColor.set(c.tint); cur.body.set(c.body); cur.tint.set(c.tint); };
    section.classList.add("live");
  }).catch(err => {
    console.warn("3D studio unavailable:", err);
    section.classList.add("no-webgl");
  });
})();
