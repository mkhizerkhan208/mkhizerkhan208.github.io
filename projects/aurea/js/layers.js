/* Skin layers + treatments rail.
   Layers: three CSS 3D slabs start stacked, then separate as you scroll; the matching note lights up.
   Treatments: a pinned section whose card rail slides sideways as you scroll down. */
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const layers = document.getElementById("layers");
  const slabs = [...layers.querySelectorAll(".slab")];
  const notes = [...layers.querySelectorAll(".layer-notes li")];
  const treat = document.getElementById("treatments");
  const rail = document.getElementById("rail");

  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };

  function update() {
    // ---- layers ----
    const p = progress(layers);
    const open = ease(clamp(p / 0.35));            // 0 stacked -> 1 fully apart
    const gap = (innerWidth < 860 ? 70 : 120) * open;
    slabs.forEach((s, i) => s.style.setProperty("--z", `${(1 - i) * gap + (i === 0 ? 14 : i === 1 ? 0 : -14) * (1 - open)}px`));
    layers.classList.toggle("open", open > 0.6);
    const active = p < 0.12 ? -1 : Math.min(2, Math.floor((p - 0.12) / 0.29));
    notes.forEach((n, i) => n.classList.toggle("on", i === active));
    slabs.forEach((s, i) => { s.style.filter = active === -1 || active === i ? "none" : "saturate(.55) brightness(1.05)"; s.style.opacity = active === -1 || active === i ? 1 : 0.55; });

    // ---- treatments rail ----
    const t = progress(treat);
    const max = Math.max(0, rail.scrollWidth - innerWidth);
    rail.style.transform = `translateX(${-max * (reduced ? t : ease(t))}px)`;
  }
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
})();
