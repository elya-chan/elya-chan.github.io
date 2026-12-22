/* Мини-приложение Gogol Coffee для Telegram.
   Меню, цены и контакты берутся из menu.js сайта: правьте их там.
   В Telegram заказ и бронь уходят боту (Telegram.WebApp.sendData),
   бот пересылает их администратору. Вне Telegram — черновик в WhatsApp. */
(() => {
  "use strict";
  const data = window.GOGOL;
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTelegram = !!(tg && tg.platform && tg.platform !== "unknown");
  // sendData работает, только если приложение открыто кнопкой клавиатуры бота.
  const canSend = inTelegram && !(tg.initDataUnsafe && tg.initDataUnsafe.query_id);
  const $ = s => document.querySelector(s);
  const items = new Map(data.menu.map(item => [item.id, item]));
  const KEY = "gogol.tg.cart:v1";
  const fmt = new Intl.NumberFormat("ru-RU");
  const money = v => fmt.format(v) + " " + data.currency;
  const hasPrice = item => Number.isFinite(item.price);
  const priceLabel = item => hasPrice(item) ? money(item.price) : "по запросу";
  const optionsFor = item => item.special ? data.special.choices
    : item.choices || (item.category === "Напитки" ? data.sugar : []);
  const optionLabel = item => item.special ? "Напиток включён в цену"
    : item.choiceLabel || (item.category === "Напитки" ? "Сахар" : "Вариант");
  const waBase = "https://wa.me/" + data.whatsapp.replace(/\D/g, "");
  const cart = new Map(); // ключ [id, вариант] -> {id, choice, qty}
  const keyFor = (id, choice) => JSON.stringify([id, choice]);
  const stack = []; // открытые шторки
  let tab = "menu";
  let guests = 2;
  let current = null; // {item, choice, qty} в открытой карточке

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const haptic = kind => { try { inTelegram && tg.HapticFeedback[kind === "ok" ? "notificationOccurred" : "impactOccurred"](kind === "ok" ? "success" : "light"); } catch (e) {} };
  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  /* ---------- Telegram ---------- */
  if (inTelegram) {
    tg.ready();
    tg.expand();
    try { tg.setHeaderColor("#0d452e"); tg.setBackgroundColor("#faf8f1"); } catch (e) {}
    try { tg.MainButton.setParams({ color: "#125b3a", text_color: "#ffffff" }); } catch (e) {}
    tg.MainButton.onClick(() => mainAction && mainAction());
    tg.BackButton.onClick(() => closeSheet());
  }
  function openLink(url) {
    if (inTelegram) tg.openLink(url);
    else window.open(url, "_blank", "noopener");
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-ext]");
    if (!link) return;
    event.preventDefault();
    openLink(link.href);
  });

  /* ---------- Главная кнопка: системная в Telegram, своя в браузере ---------- */
  const fallbackBtn = $("#main-btn");
  let mainAction = null;
  fallbackBtn.addEventListener("click", () => mainAction && mainAction());
  function setMain(text, action) {
    mainAction = text ? action : null;
    if (inTelegram) {
      if (text) { tg.MainButton.setText(text); tg.MainButton.show(); }
      else tg.MainButton.hide();
    } else {
      fallbackBtn.hidden = !text;
      fallbackBtn.textContent = text || "";
    }
    document.body.classList.toggle("has-main", !!text && !inTelegram);
  }
  function cartCount() { let n = 0; for (const r of cart.values()) n += r.qty; return n; }
  function syncMain() {
    const top = stack[stack.length - 1];
    const count = cartCount();
    if (top === "item") {
      const sum = hasPrice(current.item) ? " · " + money(current.item.price * current.qty) : "";
      setMain("Добавить в корзину" + sum, addCurrent);
    } else if (top === "cart") {
      setMain(count ? (canSend ? "Отправить заказ" : "Отправить в WhatsApp") : "", sendOrder);
    } else if (tab === "book") {
      setMain(canSend ? "Отправить заявку" : "Отправить заявку в WhatsApp", sendBooking);
    } else if (tab === "menu" && count) {
      setMain("Корзина · " + count + " " + plural(count, "позиция", "позиции", "позиций"), () => openCart());
    } else {
      setMain("", null);
    }
  }

  /* ---------- Контакты и часы ---------- */
  document.querySelectorAll("[data-address]").forEach(n => n.textContent = data.address);
  $("#map").href = data.map;
  $("#phone").textContent = data.phone;
  $("#phone").href = "tel:" + data.phone.replace(/[^\d+]/g, "");
  $("#whatsapp").href = waBase;
  $("#instagram").href = data.instagram;
  for (const [day, hours] of data.hours) {
    const row = el("div");
    row.append(el("dt", "", day), el("dd", "", hours));
    $("#schedule").append(row);
  }
  const logo = $(".logo");
  const noLogo = () => logo.remove();
  if (logo.complete && !logo.naturalWidth) noLogo(); else logo.addEventListener("error", noLogo, { once: true });

  /* ---------- Фото ---------- */
  function photo(item) {
    const frame = el("span", "photo");
    const fallback = () => { frame.className = "photo placeholder"; frame.textContent = item.name; };
    if (!item.photo) { fallback(); return frame; }
    if (item.crop) frame.classList.add("crop-" + item.crop);
    const img = el("img");
    img.alt = item.alt || item.name;
    img.decoding = "async";
    img.addEventListener("error", fallback, { once: true });
    img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    img.src = "assets/" + item.photo;
    frame.append(img);
    return frame;
  }

  /* ---------- Меню ---------- */
  const cards = new Map(); // id -> бейдж «+» на карточке
  function renderMenu() {
    const list = $("#list"), cats = $("#cats");
    data.categories.forEach((cat, index) => {
      const its = data.menu.filter(i => i.category === cat);
      if (!its.length) return;
      const block = el("section", "block");
      block.id = "cat-" + index;
      const head = el("div", "block-head");
      head.append(el("h2", "", cat), el("span", "", String(its.length)));
      const grid = el("ul", "grid");
      for (const item of its) {
        const li = el("li");
        const card = el("button", "card");
        card.type = "button";
        card.setAttribute("aria-label", item.name + ", " + priceLabel(item));
        const meta = el("span", "meta");
        const price = el("span", "price" + (hasPrice(item) ? " known" : ""), priceLabel(item));
        const plus = el("span", "plus", "+");
        meta.append(el("span", "name", item.name), price, plus);
        card.append(photo(item), meta);
        card.addEventListener("click", () => openItem(item));
        cards.set(item.id, plus);
        li.append(card);
        grid.append(li);
      }
      block.append(head, grid);
      list.append(block);
      const chip = el("button", index === 0 ? "on" : "", cat);
      chip.type = "button";
      chip.dataset.target = block.id;
      chip.addEventListener("click", () => block.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
      cats.append(chip);
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        for (const e of entries) if (e.isIntersecting) {
          for (const chip of $("#cats").children) chip.classList.toggle("on", chip.dataset.target === e.target.id);
        }
      }, { rootMargin: "-140px 0px -55% 0px" });
      document.querySelectorAll(".block").forEach(b => io.observe(b));
    }
  }
  function refreshBadges() {
    const per = new Map();
    for (const r of cart.values()) per.set(r.id, (per.get(r.id) || 0) + r.qty);
    for (const [id, badge] of cards) {
      const n = per.get(id) || 0;
      badge.textContent = n ? String(n) : "+";
      badge.classList.toggle("in", !!n);
    }
    const count = cartCount();
    const counter = $("#count");
    counter.textContent = String(count);
    counter.classList.toggle("zero", !count);
  }

  /* ---------- Вкладки ---------- */
  function showTab(name) {
    tab = name;
    for (const b of document.querySelectorAll(".tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === name));
    for (const id of ["menu", "book", "info"]) $("#tab-" + id).hidden = id !== name;
    $("#cats").hidden = name !== "menu";
    window.scrollTo(0, 0);
    syncMain();
  }
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));

  /* ---------- Шторки ---------- */
  function openSheet(name) {
    if (stack.includes(name)) return;
    stack.push(name);
    $("#" + name + "-sheet").hidden = false;
    $("#" + name + "-sheet").scrollTop = 0;
    $("#backdrop").hidden = false;
    document.body.classList.add("locked");
    if (inTelegram) tg.BackButton.show();
    syncMain();
  }
  function closeSheet() {
    const name = stack.pop();
    if (!name) return;
    $("#" + name + "-sheet").hidden = true;
    if (!stack.length) {
      $("#backdrop").hidden = true;
      document.body.classList.remove("locked");
      if (inTelegram) tg.BackButton.hide();
    }
    syncMain();
  }
  $("#backdrop").addEventListener("click", () => { while (stack.length) closeSheet(); });
  document.querySelectorAll(".sheet-close").forEach(b => b.addEventListener("click", () => closeSheet()));
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

  function stepper(value, min, onChange, label) {
    const box = el("div", "stepper");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    const out = el("output", "", String(value));
    const less = el("button", "", "−"), more = el("button", "", "+");
    less.type = more.type = "button";
    less.setAttribute("aria-label", "Меньше");
    more.setAttribute("aria-label", "Больше");
    const sync = () => { out.textContent = String(value); less.disabled = value <= min; more.disabled = value >= 99; };
    const change = d => { value = Math.min(99, Math.max(min, value + d)); sync(); onChange(value); };
    less.addEventListener("click", () => change(-1));
    more.addEventListener("click", () => change(1));
    box.append(less, out, more);
    sync();
    return box;
  }

  /* ---------- Карточка позиции ---------- */
  function openItem(item) {
    const options = optionsFor(item);
    current = { item, choice: options[0] || "", qty: 1 };
    const body = $("#item-body");
    body.replaceChildren();
    const title = el("h2", "", item.name);
    title.id = "item-title";
    body.append(photo(item), title);
    const desc = item.special ? data.special.label + ". Уточните, действует ли цена." : item.description;
    if (desc) body.append(el("p", "desc", desc));
    const comp = el("dl", "comp");
    const add = (k, v) => { if (!v) return; const d = el("div"); d.append(el("dt", "", k), el("dd", "", v)); comp.append(d); };
    add("Состав", item.ingredients);
    add(item.unitLabel || (item.category === "Напитки" ? "Объём" : "Вес"), item.size);
    if (comp.children.length) body.append(comp);
    body.append(el("p", "big-price" + (hasPrice(item) ? "" : " unknown"), hasPrice(item) ? money(item.price) : "Цена по запросу"));
    if (options.length) {
      body.append(el("span", "seg-label", optionLabel(item)));
      const seg = el("div", "seg");
      seg.setAttribute("role", "radiogroup");
      options.forEach((label, i) => {
        const wrap = el("label");
        const input = el("input");
        input.type = "radio"; input.name = "choice"; input.value = label; input.checked = i === 0;
        input.addEventListener("change", () => { current.choice = label; haptic(); });
        wrap.append(input, el("span", "", label));
        seg.append(wrap);
      });
      body.append(seg);
    }
    const row = el("div", "qty-row");
    row.append(el("span", "seg-label", "Количество"), stepper(1, 1, v => { current.qty = v; syncMain(); }, "Количество — " + item.name));
    body.append(row);
    openSheet("item");
  }
  function addCurrent() {
    const { item, choice, qty } = current;
    const key = keyFor(item.id, choice);
    const row = cart.get(key) || { id: item.id, choice, qty: 0 };
    row.qty = Math.min(99, row.qty + qty);
    cart.set(key, row);
    save();
    closeSheet();
    haptic();
    toast(item.name + (choice ? " (" + choice + ")" : "") + " — в корзине");
    const counter = $("#count");
    counter.classList.remove("bump"); void counter.offsetWidth; counter.classList.add("bump");
  }

  /* ---------- Корзина ---------- */
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
      for (const r of Array.isArray(saved) ? saved : []) {
        const item = items.get(r && r.id);
        if (!item || !Number.isInteger(r.qty) || r.qty < 1 || r.qty > 99) continue;
        const opts = optionsFor(item);
        if (opts.length ? !opts.includes(r.choice) : r.choice !== "") continue;
        cart.set(keyFor(r.id, r.choice), { id: r.id, choice: r.choice, qty: r.qty });
      }
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify([...cart.values()])); } catch (e) {}
    refreshBadges();
    if (stack.includes("cart")) renderCart();
    syncMain();
  }
  function totals() {
    let sum = 0, missing = false, known = false;
    for (const r of cart.values()) {
      const item = items.get(r.id);
      if (hasPrice(item)) { sum += item.price * r.qty; known = true; } else missing = true;
    }
    return { sum, missing, known };
  }
  function renderCart() {
    const empty = !cart.size;
    $("#cart-empty").hidden = !empty;
    $("#cart-full").hidden = empty;
    const list = $("#lines");
    list.replaceChildren();
    for (const [key, r] of cart) {
      const item = items.get(r.id);
      const li = el("li");
      const info = el("div");
      info.append(el("h3", "", item.name));
      if (r.choice) info.append(el("p", "choice", r.choice));
      const cost = el("span", "cost" + (hasPrice(item) ? "" : " unknown"), hasPrice(item) ? money(item.price * r.qty) : "по запросу");
      // Количество 0 удаляет позицию.
      const step = stepper(r.qty, 0, v => {
        if (v === 0) cart.delete(key); else r.qty = v;
        save();
      }, "Количество — " + item.name);
      li.append(photo(item), info, cost, step);
      list.append(li);
    }
    const t = totals();
    const total = $("#total");
    total.textContent = t.missing ? "уточнит администратор" : money(t.sum);
    total.classList.toggle("unknown", t.missing);
    $("#subtotal").hidden = !(t.missing && t.known);
    $("#subtotal").textContent = "По известным ценам — " + money(t.sum) + ". Остальное по запросу.";
    $("#cart-hint").textContent = canSend
      ? "Заказ уйдёт администратору через бота, он подтвердит сумму и время."
      : inTelegram
        ? "Заказ откроется в WhatsApp. Чтобы отправить его через бота, откройте приложение кнопкой в чате с ботом."
        : "Откроется WhatsApp с готовым сообщением. Отправьте его, чтобы передать заказ.";
  }
  function openCart() { renderCart(); openSheet("cart"); }
  $("#cart-open").addEventListener("click", () => openCart());
  $("#to-menu").addEventListener("click", () => { while (stack.length) closeSheet(); showTab("menu"); });

  const val = id => ($("#" + id).value || "").trim();
  function sendOrder() {
    if (!cart.size) return;
    const lines = [...cart.values()].map(r => {
      const item = items.get(r.id);
      return [item.name, r.choice, r.qty, hasPrice(item) ? item.price : null];
    });
    const extra = { n: val("o-name"), m: val("o-mode"), tm: val("o-time"), c: val("o-note") };
    if (canSend) {
      const payload = JSON.stringify(Object.assign({ t: "order", items: lines }, extra));
      if (new TextEncoder().encode(payload).length > 4096) {
        toast("Заказ слишком большой для одного сообщения. Уберите часть позиций или комментарий.");
        return;
      }
      haptic("ok");
      cart.clear();
      try { localStorage.removeItem(KEY); } catch (e) {}
      tg.sendData(payload); // Telegram закроет приложение и передаст заказ боту
      return;
    }
    const t = totals();
    const text = ["Здравствуйте, Gogol Coffee. Хочу сделать заказ."]
      .concat(lines.map(([name, choice, qty, price]) =>
        "• " + name + (choice ? " (" + choice + ")" : "") + " × " + qty + " — " + (price ? money(price * qty) : "по запросу")))
      .concat([["Имя", extra.n], ["Как получить", extra.m], ["Ко времени", extra.tm], ["Комментарий", extra.c]]
        .filter(([, v]) => v).map(([k, v]) => k + ": " + v))
      .concat([t.missing ? "Подскажите, пожалуйста, полную сумму заказа." : "Итого — " + money(t.sum)])
      .join("\n");
    openLink(waBase + "?text=" + encodeURIComponent(text));
  }

  /* ---------- Бронь ---------- */
  const pad = n => String(n).padStart(2, "0");
  const today = new Date();
  const todayStr = today.getFullYear() + "-" + pad(today.getMonth() + 1) + "-" + pad(today.getDate());
  $("#b-date").min = todayStr;
  $("#b-date").value = todayStr;
  $("#b-time").value = "19:00";
  document.querySelectorAll("[data-guests]").forEach(b => b.addEventListener("click", () => {
    guests = Math.min(30, Math.max(1, guests + Number(b.dataset.guests)));
    $("#b-guests").textContent = String(guests);
    haptic();
  }));
  $("#book-hint").textContent = canSend
    ? "Заявка уйдёт администратору через бота."
    : "Заявка откроется в WhatsApp. Отправьте сообщение, чтобы передать её.";
  const firstName = inTelegram && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name;
  if (firstName) { $("#b-name").value = firstName; $("#o-name").value = firstName; }

  function sendBooking() {
    const error = $("#book-error");
    const fields = { d: val("b-date"), tm: val("b-time"), n: val("b-name"), p: val("b-phone"), c: val("b-note") };
    const problems = [];
    document.querySelectorAll("#book-form input").forEach(i => i.classList.remove("bad"));
    const bad = (id, text) => { $("#" + id).classList.add("bad"); problems.push(text); };
    if (!fields.d || fields.d < todayStr) bad("b-date", "выберите дату не раньше сегодняшней");
    if (!/^\d{2}:\d{2}$/.test(fields.tm)) bad("b-time", "укажите время");
    if (fields.n.length < 2) bad("b-name", "напишите имя");
    const digits = fields.p.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) bad("b-phone", "проверьте номер телефона");
    if (problems.length) {
      error.textContent = "Проверьте заявку: " + problems.join(", ") + ".";
      error.hidden = false;
      try { inTelegram && tg.HapticFeedback.notificationOccurred("error"); } catch (e) {}
      return;
    }
    error.hidden = true;
    const payload = Object.assign({ t: "book", g: guests }, fields);
    if (canSend) { haptic("ok"); tg.sendData(JSON.stringify(payload)); return; }
    const [y, m, d] = fields.d.split("-");
    const text = ["Здравствуйте, Gogol Coffee. Хочу забронировать стол.",
      "Гостей: " + guests, "Когда: " + d + "." + m + "." + y + " в " + fields.tm,
      "Имя: " + fields.n, "Телефон: " + fields.p].concat(fields.c ? ["Комментарий: " + fields.c] : []).join("\n");
    openLink(waBase + "?text=" + encodeURIComponent(text));
  }

  /* ---------- Уведомление ---------- */
  let toastTimer;
  function toast(text) {
    const t = $("#toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
  }

  renderMenu();
  load();
  refreshBadges();
  showTab("menu");
})();
