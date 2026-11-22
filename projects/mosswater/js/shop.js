/* Mosswater shop: cart drawer + demo checkout.
   Any element with data-add="<sku>" adds that product. The cart is kept in this browser (localStorage).
   Checkout is a demo: it collects no card details, takes no payment and ships nothing.
   For a real store, the "Place order" step would hand the cart to Stripe Checkout or Shopify. */
(() => {
  const PRODUCTS = {
    "pack3":   { name: "The 3-Pack", note: "One bag of each colour, 24 worms", price: 12.99, img: "assets/shot-pack.webp" },
    "red":     { name: "Glide Worm 5.5\" · Watermelon Red", note: "Bag of 8", price: 5.49, img: "assets/shot-red.webp" },
    "lime":    { name: "Glide Worm 5.5\" · Electric Lime",  note: "Bag of 8", price: 5.49, img: "assets/shot-lime.webp" },
    "pumpkin": { name: "Glide Worm 5.5\" · Green Pumpkin",  note: "Bag of 8", price: 5.49, img: "assets/shot-pumpkin.webp" },
  };
  const COLOR_SKUS = ["red", "lime", "pumpkin"];
  const FREE_SHIP = 35, SHIPPING = 4.95;
  const KEY = "mosswater-cart";
  const money = n => "$" + n.toFixed(2);

  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cart = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch {} };

  const $ = s => document.querySelector(s);
  const drawer = $("#cart"), list = $("#cart-items"), count = $("#cart-count"), sub = $("#cart-sub"),
        shipBar = $("#ship-bar"), shipText = $("#ship-text"), checkoutBtn = $("#cart-checkout"),
        modal = $("#checkout"), form = $("#checkout-form"), summary = $("#co-summary"), done = $("#co-done");

  const items = () => Object.entries(cart).filter(([k, q]) => PRODUCTS[k] && q > 0);
  const subtotal = () => items().reduce((s, [k, q]) => s + PRODUCTS[k].price * q, 0);
  const qty = () => items().reduce((s, [, q]) => s + q, 0);

  function render() {
    const n = qty(), st = subtotal();
    count.textContent = n; count.hidden = n === 0;
    list.innerHTML = items().length ? items().map(([k, q]) => {
      const p = PRODUCTS[k];
      return `<li class="ci">
        <img src="${p.img}" alt="" width="72" height="72" />
        <div><b>${p.name}</b><small>${p.note}</small>
          <div class="qty"><button data-dec="${k}" aria-label="One less">−</button><span>${q}</span><button data-inc="${k}" aria-label="One more">+</button>
          <button class="rm" data-rm="${k}">Remove</button></div></div>
        <strong>${money(p.price * q)}</strong></li>`;
    }).join("") : `<li class="empty">Your tackle box is empty.<br/><a href="#studio" data-close>Pick a colour →</a></li>`;
    sub.textContent = money(st);
    const left = Math.max(0, FREE_SHIP - st);
    shipBar.style.transform = `scaleX(${Math.min(1, st / FREE_SHIP)})`;
    shipText.textContent = st === 0 ? `Free shipping over ${money(FREE_SHIP)}` : left > 0 ? `${money(left)} away from free shipping` : "You've unlocked free shipping";
    checkoutBtn.disabled = n === 0;
  }

  function open() { drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); document.body.classList.add("lock"); setTimeout(() => drawer.querySelector(".x").focus(), 50); }
  function close() { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); document.body.classList.remove("lock"); }

  function add(sku, n = 1) {
    if (!PRODUCTS[sku]) return;
    cart[sku] = (cart[sku] || 0) + n;
    save(); render(); open();
  }

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-add]");
    if (a) { e.preventDefault(); add(a.dataset.add); return; }
    const c = e.target.closest("[data-add-color]");
    if (c) { e.preventDefault(); add(COLOR_SKUS[+c.dataset.addColor || 0]); return; }
    if (e.target.closest("[data-open-cart]")) { e.preventDefault(); open(); return; }
    if (e.target.closest("[data-close]")) { close(); closeCheckout(); return; }
    const inc = e.target.closest("[data-inc]"), dec = e.target.closest("[data-dec]"), rm = e.target.closest("[data-rm]");
    if (inc) { cart[inc.dataset.inc]++; }
    else if (dec) { cart[dec.dataset.dec] = Math.max(0, cart[dec.dataset.dec] - 1); }
    else if (rm) { delete cart[rm.dataset.rm]; }
    else return;
    save(); render();
  });
  addEventListener("keydown", e => { if (e.key === "Escape") { close(); closeCheckout(); } });

  // ---------- demo checkout ----------
  function openCheckout() {
    close();
    const st = subtotal(), ship = st >= FREE_SHIP ? 0 : SHIPPING;
    summary.innerHTML = items().map(([k, q]) => `<li><span>${q} × ${PRODUCTS[k].name}</span><b>${money(PRODUCTS[k].price * q)}</b></li>`).join("") +
      `<li class="line"><span>Shipping</span><b>${ship ? money(ship) : "Free"}</b></li><li class="total"><span>Total</span><b>${money(st + ship)}</b></li>`;
    form.hidden = false; done.hidden = true;
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.body.classList.add("lock");
    setTimeout(() => form.querySelector("input").focus(), 50);
  }
  function closeCheckout() { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); document.body.classList.remove("lock"); }
  checkoutBtn.addEventListener("click", openCheckout);
  form.addEventListener("submit", e => {
    e.preventDefault();
    const order = "MW-" + Math.floor(10000 + Math.random() * 89999);
    done.querySelector("[data-order]").textContent = order;
    done.querySelector("[data-name]").textContent = (form.elements.name.value || "angler").split(" ")[0];
    form.hidden = true; done.hidden = false;
    cart = {}; save(); render();
  });

  render();
})();
