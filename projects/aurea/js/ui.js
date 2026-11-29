/* Page touches: fade-up reveals and the demo booking form (sends nothing). */
(() => {
  const els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
    els.forEach((e, i) => { e.style.transitionDelay = (i % 4) * 90 + "ms"; io.observe(e); });
  } else els.forEach(e => e.classList.add("in"));

  const form = document.getElementById("book-form");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const sent = form.querySelector(".sent");
    sent.hidden = false;
    sent.querySelector("h3").textContent = `Thank you, ${(form.elements.name.value || "").split(" ")[0] || "friend"}.`;
  });
})();
