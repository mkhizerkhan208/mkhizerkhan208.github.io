/* Aurea hero film.
   One sticky canvas. Scrolling moves a virtual camera from the portrait into the skin of the cheek,
   then fades to the paper colour of the next section ("beneath the surface").
   A scene can be a still (src) or a frame sequence from an AI video (seq: [...urls]);
   sequences are scrubbed by scroll and neighbouring frames are blended. */
(() => {
  const film = document.getElementById("film");
  const canvas = document.getElementById("film-canvas");
  const ctx = canvas.getContext("2d");
  const caps = [...film.querySelectorAll(".cap")];
  const cue = film.querySelector(".scroll-cue");
  const nav = document.querySelector(".nav");
  const loader = document.getElementById("loader");
  const veil = film.querySelector(".veil");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // When AI video frames exist (assets/seq-face/f001.webp ...), set FACE_FRAMES to their count.
  const FACE_FRAMES = window.AUREA_FACE_FRAMES || 0;
  const pad = n => String(n).padStart(3, "0");
  const SCENE = FACE_FRAMES
    ? { seq: Array.from({ length: FACE_FRAMES }, (_, i) => `assets/seq-face/f${pad(i + 1)}.webp`) }
    : { src: "assets/portrait-4k.webp" };   // 4608 px wide (Real-ESRGAN x4), stays sharp when the camera pushes in
  // camera keys over the film's progress: x,y = image point at screen centre, z = zoom, b = blur (px)
  const KEYS = [
    { p: 0.00, x: 0.56, y: 0.46, z: 1.00, b: 0 },
    { p: 0.30, x: 0.52, y: 0.44, z: 1.18, b: 0 },
    { p: 0.62, x: 0.47, y: 0.43, z: 2.4,  b: 0 },
    { p: 0.86, x: 0.48, y: 0.42, z: 3.8,  b: 4 },
    { p: 1.00, x: 0.48, y: 0.42, z: 4.6,  b: 16 },
  ];

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  function camAt(p) {
    let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = ease(clamp((p - a.p) / (b.p - a.p)));
    // zoom moves in log space so the push-in feels even
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), t)), b: lerp(a.b, b.b, t) };
  }

  let W = 0, H = 0, dpr = 1, tall = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && Math.abs(h - H) < 140 && W) return;   // phone address bar: don't reset (and flash) the canvas
    W = w; H = h; tall = W / H < 1;
    dpr = Math.min(devicePixelRatio || 1, tall ? 1.5 : 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---- loading ----
  const imgs = [];
  let loaded = 0, ready = false;
  const srcs = SCENE.seq || [SCENE.src];
  srcs.forEach(s => { const i = new Image(); i.decoding = "async"; i.onload = i.onerror = () => { loaded++; prog(); }; i.src = s; imgs.push(i); });
  function prog() {
    if (loader) loader.style.setProperty("--p", Math.round(loaded / srcs.length * 100) + "%");
    if (loaded >= srcs.length) done();
  }
  function done() { if (ready) return; ready = true; loader && loader.classList.add("done"); document.documentElement.classList.remove("loading"); }
  setTimeout(done, 8000);
  const ok = i => i && i.complete && i.naturalWidth > 0;

  function draw(img, cam, alpha = 1) {
    if (!ok(img)) return;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const cover = Math.max(W / iw, H / ih) * cam.z;
    const vw = W / cover, vh = H / cover;
    const cx = clamp(cam.x * iw, vw / 2, iw - vw / 2), cy = clamp(cam.y * ih, vh / 2, ih - vh / 2);
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, cx - vw / 2, cy - vh / 2, vw, vh, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  let target = 0, shown = 0, last = performance.now(), clock = 0, visible = true;
  function readScroll() {
    const r = film.getBoundingClientRect();
    target = clamp(-r.top / (r.height - innerHeight));
    visible = r.bottom > 0;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (!visible) return;
    shown = reduced ? target : shown + (target - shown) * (1 - Math.pow(0.0008, dt));
    if (Math.abs(target - shown) < 0.0002) shown = target;
    const p = shown, cam = camAt(p);
    if (tall) {
      cam.x -= 0.15 * (1 - clamp(p / 0.62));   // tall screens: keep the face, not the ear, in frame
      cam.z = 1 + (cam.z - 1) * 0.5;           // "cover" on a phone already crops hard: push in about half as far
      cam.b *= 0.6;
    }

    ctx.fillStyle = "#e9dccb"; ctx.fillRect(0, 0, W, H);
    ctx.filter = cam.b > 0.3 ? `blur(${cam.b.toFixed(1)}px)` : "none";
    if (SCENE.seq) {
      const f = clamp(p / 0.62) * (imgs.length - 1);    // the face clip plays during the first part of the push-in
      let i = Math.floor(f); const mix = f - i;
      while (i > 0 && !ok(imgs[i])) i--;
      draw(imgs[i], cam);
      if (mix > 0.02 && ok(imgs[i + 1])) draw(imgs[i + 1], cam, mix);
    } else {
      draw(imgs[0], cam);
    }
    ctx.filter = "none";

    // a soft band of window light drifts across the face
    if (!reduced) {
      const lx = (0.15 + 0.7 * ((Math.sin(clock * 0.25) + 1) / 2)) * W;
      const g = ctx.createLinearGradient(lx - W * 0.25, 0, lx + W * 0.25, H);
      g.addColorStop(0, "rgba(255,240,220,0)"); g.addColorStop(0.5, `rgba(255,240,220,${0.13 * (1 - clamp((p - 0.5) / 0.3))})`); g.addColorStop(1, "rgba(255,240,220,0)");
      ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    // into the skin: fade to the paper colour of the next section
    // phones fade to paper earlier, so "beneath the surface" sits on paper instead of bare skin
    const fade = tall ? clamp((p - 0.58) / 0.18) : clamp((p - 0.74) / 0.22);
    if (fade > 0) { ctx.fillStyle = `rgba(251,249,245,${ease(fade)})`; ctx.fillRect(0, 0, W, H); }
    if (veil) veil.style.opacity = (1 - ease(fade)).toFixed(3);   // the shading is for the photo only, not the paper it fades into

    caps.forEach(c => c.classList.toggle("on", p >= +c.dataset.in && p < +c.dataset.out));
    cue.style.opacity = p > 0.03 ? 0 : 1;
  }

  // nav colour follows the section under it
  const darkSections = [...document.querySelectorAll(".numbers, .serum")];
  function navTone() {
    const fr = film.getBoundingClientRect();
    const overDark = darkSections.some(s => { const r = s.getBoundingClientRect(); return r.top < 60 && r.bottom > 60; });
    nav.classList.toggle("dark", overDark);
    // phones fade the film to paper early, so switch the nav to dark text as soon as the paper shows
    nav.classList.toggle("light", !overDark && (fr.bottom < innerHeight * 0.35 || (tall && target > 0.68)));
  }

  addEventListener("scroll", () => { readScroll(); navTone(); }, { passive: true });
  addEventListener("resize", () => { resize(); readScroll(); });
  resize(); readScroll(); navTone(); shown = target;
  requestAnimationFrame(frame);
})();
