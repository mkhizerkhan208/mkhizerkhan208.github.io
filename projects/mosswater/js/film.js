/* Mosswater scroll film.
   One sticky canvas. Scrolling through #film plays a real AI video clip frame by frame (the lake),
   then moves a virtual camera through two stills (the cast, then under the water to the lure).
   Each scene has a start/end camera (centre point in the image + zoom); scenes cross-fade.
   Drawn on top: drifting mist, underwater light rays and bubbles. */
(() => {
  const film = document.getElementById("film");
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const caps = [...document.querySelectorAll(".cap")];
  const bar = document.querySelector(".bar i");
  const hint = document.querySelector(".hint");
  const header = document.querySelector(".top");
  const loader = document.getElementById("loader");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SEQ_COUNT = 57;   // frames in assets/seq-lake (Wan 2.2 image-to-video, 16 fps)
  const pad = n => String(n).padStart(3, "0");

  // a..b = scroll range (0..1 of the film) where the scene is on screen
  // from/to = camera: x,y = point of the image at the centre of the screen (0..1), z = zoom (1 = just covers)
  const SCENES = [
    { seq: Array.from({ length: SEQ_COUNT }, (_, i) => `assets/seq-lake/f${pad(i + 1)}.webp`),
      a: 0.00, b: 0.40, from: { x: 0.50, y: 0.56, z: 1.00 }, to: { x: 0.50, y: 0.66, z: 1.22 } },
    { src: "assets/02-cast.webp",       a: 0.32, b: 0.72, from: { x: 0.56, y: 0.48, z: 1.28 }, to: { x: 0.44, y: 0.62, z: 1.10 } },
    { src: "assets/03-underwater.webp", a: 0.64, b: 1.00, from: { x: 0.42, y: 0.50, z: 1.55 }, to: { x: 0.46, y: 0.70, z: 1.06 } },
  ];
  const FADES = [[0.32, 0.40], [0.64, 0.72]];   // overlaps where scene i fades into scene i+1

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);

  // phones: the stills are landscape, so a portrait screen needs its own framing
  // (keep the boat in view, and far less zoom, because "cover" on a tall screen already crops a lot)
  const PORTRAIT = [
    { from: { x: 0.45, y: 0.58 }, to: { x: 0.46, y: 0.64 }, zs: 0.35 },
    { from: { x: 0.50, y: 0.50 }, to: { x: 0.46, y: 0.60 }, zs: 0.35 },
    { from: { x: 0.46, y: 0.52 }, to: { x: 0.48, y: 0.64 }, zs: 0.25 },
  ];
  let portrait = false;

  let W = 0, H = 0, dpr = 1;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    // mobile browsers fire resize when the address bar slides; resetting the canvas then makes it flash
    if (w === W && Math.abs(h - H) < 140 && W) return;
    W = w; H = h;
    portrait = W / H < 0.85;
    dpr = Math.min(devicePixelRatio || 1, portrait ? 1.5 : 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- loading ----------
  const all = [];
  let loaded = 0, ready = false;
  function load(src) {
    const i = new Image();
    i.decoding = "async";
    i.onload = i.onerror = () => { loaded++; progress(); };
    i.src = src;
    all.push(i);
    return i;
  }
  SCENES.forEach(s => { s.imgs = s.seq ? s.seq.map(load) : [load(s.src)]; });
  function progress() {
    const pct = Math.round((loaded / all.length) * 100);
    if (loader) { loader.style.setProperty("--p", pct + "%"); loader.querySelector("b").textContent = pct + "%"; }
    // start once the first frames and both stills are in; the rest of the clip keeps loading behind
    const firstOk = SCENES[0].imgs.slice(0, 10).every(i => i.complete) && SCENES[1].imgs[0].complete && SCENES[2].imgs[0].complete;
    if (loaded >= all.length || (firstOk && pct >= 45)) finish();
  }
  function finish() {
    if (ready) return;
    ready = true;
    if (loader) loader.classList.add("done");
    document.documentElement.classList.remove("loading");
  }
  setTimeout(finish, 6000);   // never hold the page hostage on a slow connection

  const ok = img => img && img.complete && img.naturalWidth > 0;

  function drawImage(img, cam, alpha) {
    if (!ok(img) || alpha <= 0) return;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const cover = Math.max(W / iw, H / ih) * cam.z;          // screen px per image px
    const vw = W / cover, vh = H / cover;                    // visible part of the image, in image px
    const cx = clamp(cam.x * iw, vw / 2, iw - vw / 2);       // keep the view inside the picture
    const cy = clamp(cam.y * ih, vh / 2, ih - vh / 2);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, cx - vw / 2, cy - vh / 2, vw, vh, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // video scene: pick the frame for this point of the scroll and blend with the next one (smooth at 16 fps)
  function drawSequence(imgs, t, cam, alpha) {
    const f = t * (imgs.length - 1);
    let i = Math.floor(f), mix = f - i;
    while (i > 0 && !ok(imgs[i])) { i--; mix = 0; }   // fall back to the nearest frame that has loaded
    drawImage(imgs[i], cam, alpha);
    if (mix > 0.02 && ok(imgs[i + 1])) drawImage(imgs[i + 1], cam, alpha * mix);
  }

  // ---------- atmosphere ----------
  const mist = Array.from({ length: 5 }, (_, i) => ({ x: Math.random(), y: 0.55 + Math.random() * 0.3, r: 0.35 + Math.random() * 0.3, s: 0.006 + Math.random() * 0.01, d: i % 2 ? 1 : -1 }));
  function drawMist(alpha, time) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const m of mist) {
      const x = ((m.x + time * m.s * m.d) % 1.4 + 1.4) % 1.4 - 0.2;
      const r = m.r * Math.max(W, H);
      const g = ctx.createRadialGradient(x * W, m.y * H, 0, x * W, m.y * H, r);
      g.addColorStop(0, `rgba(255,236,205,${0.16 * alpha})`);
      g.addColorStop(1, "rgba(255,236,205,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawRays(alpha, time) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let k = 0; k < 6; k++) {
      const x = W * (0.35 + k * 0.09) + Math.sin(time * 0.6 + k * 1.7) * W * 0.03;
      const w = W * (0.025 + (k % 3) * 0.015);
      const a = (0.10 + 0.06 * Math.sin(time * 1.1 + k)) * alpha;
      ctx.translate(x, -H * 0.05);
      ctx.rotate(0.28 - k * 0.03);
      const g = ctx.createLinearGradient(0, 0, 0, H * 1.1);
      g.addColorStop(0, `rgba(230,255,220,${a})`);
      g.addColorStop(1, "rgba(230,255,220,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-w / 2, 0, w, H * 1.1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    ctx.restore();
  }

  const bubbles = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3.5, s: 0.02 + Math.random() * 0.05, w: Math.random() * 6.28 }));
  function drawBubbles(alpha, time) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = "rgba(220,255,240,.9)"; ctx.lineWidth = 1;
    for (const b of bubbles) {
      const y = ((b.y - time * b.s) % 1 + 1) % 1;
      const x = b.x + Math.sin(time * 1.3 + b.w) * 0.006;
      ctx.beginPath(); ctx.arc(x * W, y * H, b.r, 0, 6.283); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- loop ----------
  let target = 0, shown = 0, last = performance.now(), clock = 0, visible = true;
  function readScroll() {
    const r = film.getBoundingClientRect();
    target = clamp(-r.top / (r.height - innerHeight));
    visible = r.bottom > 0;
    header.classList.toggle("solid", r.bottom < 80);   // solid header once the film has scrolled away
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (!visible) return;   // film is off screen: skip drawing
    shown = reduced ? target : shown + (target - shown) * (1 - Math.pow(0.0005, dt));   // glides after the wheel, ~0.3 s
    if (Math.abs(target - shown) < 0.0002) shown = target;
    const p = shown;

    // weights: 1 inside a scene, ramping across each fade window
    const wts = SCENES.map((s, i) => {
      let w = p >= s.a && p <= s.b ? 1 : 0;
      if (i > 0) { const [f0, f1] = FADES[i - 1]; if (p >= f0 && p <= f1) w = ease((p - f0) / (f1 - f0)); }
      if (i < SCENES.length - 1) { const [f0, f1] = FADES[i]; if (p >= f0 && p <= f1) w = 1; }
      return w;
    });

    ctx.fillStyle = "#07110d"; ctx.fillRect(0, 0, W, H);
    SCENES.forEach((s, i) => {
      if (!wts[i]) return;
      const t = clamp((p - s.a) / (s.b - s.a));
      const e = ease(t);
      const cam = { x: lerp(s.from.x, s.to.x, e), y: lerp(s.from.y, s.to.y, e), z: lerp(s.from.z, s.to.z, e) };
      if (portrait) {
        const pf = PORTRAIT[i];
        cam.x = lerp(pf.from.x, pf.to.x, e); cam.y = lerp(pf.from.y, pf.to.y, e);
        cam.z = 1 + (cam.z - 1) * pf.zs;
      }
      // diving: the boat scene tilts down into the water as the underwater scene arrives
      if (i === 1 && p > FADES[1][0]) { const d = ease(clamp((p - FADES[1][0]) / (FADES[1][1] - FADES[1][0]))); cam.y += d * 0.25; cam.z += d * 0.5; }
      if (s.seq) drawSequence(s.imgs, t, cam, wts[i]);
      else drawImage(s.imgs[0], cam, wts[i]);
    });
    if (!reduced) drawMist(Math.max(wts[0], wts[1] * 0.7) * (1 - wts[2]), clock);
    // green water tint during the dive
    const dive = clamp((p - FADES[1][0]) / (FADES[1][1] - FADES[1][0])) * (1 - clamp((p - FADES[1][1]) / 0.05));
    if (dive > 0) { ctx.fillStyle = `rgba(20,90,60,${0.35 * Math.sin(dive * Math.PI)})`; ctx.fillRect(0, 0, W, H); }
    if (!reduced) { drawRays(wts[2], clock); drawBubbles(wts[2], clock); }

    caps.forEach(c => c.classList.toggle("on", p >= +c.dataset.in && p < +c.dataset.out));
    bar.style.transform = `scaleX(${p})`;
    hint.style.opacity = p > 0.03 ? 0 : 0.8;
  }

  addEventListener("scroll", readScroll, { passive: true });
  addEventListener("resize", () => { resize(); readScroll(); });
  resize(); readScroll(); shown = target;
  requestAnimationFrame(frame);
})();
