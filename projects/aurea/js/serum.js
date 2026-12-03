/* Aurea Lab serum: a real-time 3D product reveal, built from code (no model file, no logo but our own).
   Scroll timeline over the section:
     0.00 - 0.32  the bottle turns on its pedestal while the camera moves in
     0.32 - 0.66  the dropper lifts out, the bottle opens, a golden drop forms and falls
     0.66 - 1.00  exploded view: bulb, collar, pipette, glass, serum and pedestal float apart
   Classic script + dynamic import(), so it also works when the page is opened by double-click. */
(() => {
  const section = document.getElementById("serum");
  const canvas = document.getElementById("serum-canvas");
  const copies = [...section.querySelectorAll(".serum-copy")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const seg = (p, a, b) => clamp((p - a) / (b - a));

  import("three").then(async THREE => {
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const small = innerWidth < 760;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4); key.position.set(3, 4, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc98a, 2.0); rim.position.set(-4, 2, -3); scene.add(rim);
    scene.add(new THREE.AmbientLight(0x3a2a1a, 0.6));

    // ---------- materials ----------
    // glass is drawn as a clear, reflective shell (not transmission) so the serum inside stays visible
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xfff3e2, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.22, envMapIntensity: 2.2, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide });
    const serumMat = new THREE.MeshPhysicalMaterial({ color: 0xe8a336, emissive: 0x6b3a06, emissiveIntensity: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.9, envMapIntensity: 1.4 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd2a865, metalness: 1, roughness: 0.22 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.55, metalness: 0 });
    // travertine pedestal texture
    const tc = document.createElement("canvas"); tc.width = 512; tc.height = 128;
    const tx = tc.getContext("2d"); tx.fillStyle = "#e9dcc7"; tx.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 40; i++) { tx.strokeStyle = `rgba(150,120,85,${0.08 + Math.random() * 0.12})`; tx.lineWidth = 1 + Math.random() * 3; tx.beginPath(); const y = Math.random() * 128; tx.moveTo(0, y); for (let x = 0; x <= 512; x += 32) tx.lineTo(x, y + Math.sin(x * 0.02 + i) * 4); tx.stroke(); }
    for (let i = 0; i < 900; i++) { tx.fillStyle = `rgba(120,95,65,${Math.random() * 0.25})`; tx.fillRect(Math.random() * 512, Math.random() * 128, 1.5, 1.5); }
    const stone = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(tc), roughness: 0.8 });
    stone.map.colorSpace = THREE.SRGBColorSpace;

    // ---------- geometry ----------
    const lathe = (pts, segs = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
    // bottle outer profile (rounded base, straight wall, soft shoulder, neck with thread)
    const bottlePts = [[0, 0], [0.5, 0], [0.58, 0.04], [0.6, 0.12], [0.6, 1.45], [0.57, 1.6], [0.46, 1.72], [0.26, 1.8], [0.24, 1.84], [0.24, 2.02], [0.2, 2.04], [0.2, 1.86], [0.42, 1.7], [0.54, 1.58], [0.56, 1.45], [0.56, 0.14], [0.5, 0.08], [0, 0.08]];
    const bottle = new THREE.Mesh(lathe(bottlePts), glass);
    const serumPts = [[0, 0.09], [0.5, 0.09], [0.545, 0.14], [0.545, 1.18], [0, 1.18]];
    const serum = new THREE.Mesh(lathe(serumPts), serumMat);
    // label: our own wordmark printed on the glass
    const lc = document.createElement("canvas"); lc.width = 1024; lc.height = 256;
    const lx = lc.getContext("2d"); lx.clearRect(0, 0, 1024, 256);
    lx.fillStyle = "rgba(255,244,224,.92)"; lx.textAlign = "center";
    lx.font = "italic 400 92px 'Instrument Serif', Georgia, serif"; lx.fillText("Aurea", 256, 120);
    lx.font = "600 26px 'Inter Tight', Arial, sans-serif"; lx.fillText("L A B   ·   B A R R I E R   S E R U M", 256, 178);
    lx.font = "500 20px 'Inter Tight', Arial, sans-serif"; lx.fillText("30 ml  ·  1.0 fl oz", 256, 220);
    const labelTex = new THREE.CanvasTexture(lc); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 4;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.605, 0.605, 0.62, 96, 1, true, -Math.PI / 2, Math.PI * 2), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }));
    label.position.y = 0.78;

    // dropper: collar + bulb + glass pipette (one group so it can lift out)
    const dropper = new THREE.Group();
    const collar = new THREE.Mesh(lathe([[0, 0], [0.27, 0], [0.28, 0.02], [0.28, 0.34], [0.26, 0.36], [0.12, 0.36], [0.12, 0.38], [0, 0.38]]), gold);
    collar.position.y = 1.86;
    const bulb = new THREE.Mesh(lathe([[0, 0], [0.13, 0], [0.15, 0.06], [0.16, 0.22], [0.15, 0.4], [0.11, 0.5], [0.05, 0.54], [0, 0.55]], 64), rubber);
    bulb.position.y = 2.22;
    const pip = new THREE.Mesh(lathe([[0, 0], [0.025, 0], [0.05, 0.06], [0.07, 0.2], [0.07, 1.62], [0, 1.62]], 48), glass);
    pip.position.y = 0.26;
    const pipSerum = new THREE.Mesh(lathe([[0, 0.02], [0.03, 0.02], [0.055, 0.2], [0.055, 0.9], [0, 0.9]], 32), serumMat);
    pipSerum.position.y = 0.26;
    dropper.add(collar, bulb, pip, pipSerum);

    // the drop
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), serumMat);
    drop.scale.set(1, 1.25, 1);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.4, 0.5, 96), stone);
    pedestal.position.y = -0.25;

    const product = new THREE.Group();
    const body = new THREE.Group(); body.add(bottle, label);
    product.add(body, serum, dropper, drop);
    scene.add(product, pedestal);

    // soft glow halo behind the product
    const hc = document.createElement("canvas"); hc.width = hc.height = 256;
    const hx = hc.getContext("2d"); const hg = hx.createRadialGradient(128, 128, 0, 128, 128, 128);
    hg.addColorStop(0, "rgba(255,200,130,.55)"); hg.addColorStop(1, "rgba(255,200,130,0)"); hx.fillStyle = hg; hx.fillRect(0, 0, 256, 256);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, depthWrite: false }));
    halo.position.set(0, 1.3, -2.5); scene.add(halo);

    // ---------- layout ----------
    let W = 0, H = 0, fitZ = 10;
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w === W && Math.abs(h - H) < 140 && W) return;   // ignore the phone address bar sliding in and out
      W = w; H = h;
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      fitZ = camera.aspect < 0.8 ? 12.5 : 10;   // phones: step back so the exploded view fits
    }
    addEventListener("resize", resize); resize();

    let onScreen = false, target = 0, shown = 0, last = performance.now(), t = 0;
    new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { rootMargin: "120px" }).observe(section);
    const read = () => { const r = section.getBoundingClientRect(); target = clamp(-r.top / (r.height - innerHeight)); };
    addEventListener("scroll", read, { passive: true }); read();

    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!onScreen) return;
      t += dt;
      shown = reduced ? target : shown + (target - shown) * (1 - Math.pow(0.002, dt));
      const p = shown;

      const intro = ease(seg(p, 0, 0.32));
      const open = easeOut(seg(p, 0.32, 0.5));      // dropper lifts out
      const dropT = seg(p, 0.48, 0.66);             // drop forms then falls
      const blow = ease(seg(p, 0.66, 0.92));        // exploded view

      // camera: wide -> close, then back out for the exploded view
      // product sits in the upper part of the frame so the captions below never cover it
      const camY = 1.25 + 1.15 * open + 1.1 * blow;
      camera.position.set(0, camY + 0.5 - 0.2 * intro, fitZ * (1.4 - 0.35 * intro + 0.5 * open + 0.85 * blow));
      camera.lookAt(0, camY - 0.85 - 0.5 * blow, 0);

      // turntable
      product.rotation.y = -0.6 + p * Math.PI * 2.2 + (reduced ? 0 : Math.sin(t * 0.5) * 0.05);
      label.material.opacity = 1 - 0.6 * blow;

      // open: the whole dropper rises out of the neck and tilts a little
      dropper.position.y = 2.1 * open + 1.6 * blow;
      dropper.rotation.z = -0.12 * open * (1 - blow);
      dropper.position.x = 0.25 * open * (1 - blow);

      // drop: grows at the pipette tip, then falls into the open bottle
      const tipX = dropper.position.x + Math.sin(-dropper.rotation.z) * 0.26;
      const tipY = dropper.position.y + 0.26;
      if (dropT > 0 && dropT < 1 && blow < 0.05) {
        const grow = clamp(dropT / 0.4), fall = clamp((dropT - 0.4) / 0.6);
        drop.visible = true;
        drop.scale.setScalar(0.3 + 0.7 * grow); drop.scale.y *= 1.25 + 0.4 * fall;
        drop.position.set(tipX * (1 - fall), tipY - 0.08 - fall * fall * (tipY - 1.2), 0);
      } else drop.visible = false;

      // exploded view: parts spread vertically
      collar.position.y = 1.86 + 0.55 * blow;
      bulb.position.y = 2.22 + 1.0 * blow;
      body.position.y = 0.9 * blow;
      serum.position.y = -0.15 * blow; serum.position.x = 0;
      serum.scale.setScalar(1 - 0.04 * blow);
      pedestal.position.y = -0.25 - 0.9 * blow;
      halo.material.opacity = 0.7 + 0.3 * Math.sin(t * 0.8) * (reduced ? 0 : 1);

      copies.forEach(c => c.classList.toggle("on", p >= +c.dataset.in && p < +c.dataset.out));
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);
    section.classList.add("live");
  }).catch(err => { console.warn("3D serum unavailable:", err); section.classList.add("no-webgl"); });
})();
