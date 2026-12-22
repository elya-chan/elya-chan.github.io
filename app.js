(() => {
  "use strict";
  const data = window.GOGOL;
  const $ = selector => document.querySelector(selector);
  const items = new Map(data.menu.map(item => [item.id, item]));
  const storageKey = "gogol.coffee:order:v1";
  const unknown = "[уточнить]";
  const countFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
  const money = value => Number.isFinite(value) ? countFormat.format(value) + " " + data.currency : unknown;
  const priceLabel = item => Number.isFinite(item.price) ? money(item.price) : "по запросу";
  const optionsFor = item => item.special ? data.special.choices : item.choices || (item.category === "Напитки" ? data.sugar : []);
  const priceFor = (item, qty) => Number.isFinite(item.price) ? item.price * qty : null;
  const chat = "https://wa.me/" + data.whatsapp.replace(/\D/g, "");
  const product = $("#product");
  const cart = $("#cart");
  const cartButton = $(".cart-toggle");
  const menuButton = $(".nav-toggle");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const order = new Map();
  let activeItem;
  let quantity = 1;
  let opener;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(id) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon");
    const use = document.createElementNS(ns, "use");
    use.setAttribute("href", "#" + id);
    svg.append(use);
    return svg;
  }

  function iconButton(id, label, onclick) {
    const button = el("button", "icon-btn");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.append(icon(id));
    button.addEventListener("click", onclick);
    return button;
  }

  function setField(node, value) {
    node.textContent = value || unknown;
    node.classList.toggle("missing", !value || value === unknown);
  }

  document.querySelectorAll("[data-address]").forEach(node => node.textContent = data.address);
  $("#phone").textContent = data.phone;
  $("#phone").href = "tel:" + data.phone.replace(/[^\d+]/g, "");
  $("#map").href = data.map;
  $("#instagram").href = data.instagram;
  $("#whatsapp").href = chat;
  for (const [day, hours] of data.hours) {
    const row = el("div");
    row.append(el("dt", "", day), el("dd", "", hours));
    $("#schedule").append(row);
  }

  function showNav(visible) {
    if (String(visible) === menuButton.getAttribute("aria-expanded")) return;
    menuButton.setAttribute("aria-expanded", String(visible));
    menuButton.setAttribute("aria-label", visible ? "Закрыть навигацию" : "Открыть навигацию");
    menuButton.replaceChildren(icon(visible ? "cross" : "bars"));
  }
  menuButton.addEventListener("click", () => showNav(menuButton.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", event => {
    if (!event.composedPath().includes(menuButton)) showNav(false);
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest(".nav-toggle, #navigation")) showNav(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      showNav(false);
      menuButton.focus();
    }
  });

  // Сохраняем исходные снимки. Разные части общего кадра показывает CSS.
  function photo(item, lazy = false) {
    const frame = el("span", "photo");
    function fallback() {
      frame.className = "photo placeholder";
      frame.textContent = item.name;
      frame.setAttribute("aria-hidden", "true");
    }
    if (!item.photo) fallback();
    else {
      if (item.crop) frame.classList.add("crop-" + item.crop);
      const img = el("img");
      img.addEventListener("error", fallback, { once: true });
      img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
      img.decoding = "async";
      img.alt = item.alt || item.name;
      img.loading = lazy ? "lazy" : "eager";
      img.src = "assets/" + item.photo;
      frame.append(img);
    }
    return frame;
  }

  const categories = ["Всё", ...data.categories];
  for (const label of categories) {
    const filter = el("button", "filter", label);
    filter.type = "button";
    filter.setAttribute("aria-controls", "products");
    filter.addEventListener("click", () => filterMenu(label));
    $("#filters").append(filter);
  }

  function cardFor(item, index) {
    const li = el("li", item.photo ? "" : "no-photo");
    const card = el("button", "card");
    card.type = "button";
    card.setAttribute("aria-haspopup", "dialog");
    card.setAttribute("aria-controls", "product");
    card.setAttribute("aria-label", item.name + ", цена " + priceLabel(item));
    const meta = el("span", "card-meta");
    const price = el("span", "price");
    price.textContent = priceLabel(item);
    price.classList.toggle("missing", !Number.isFinite(item.price));
    const plus = el("span", "open-card");
    plus.append(icon("plus"));
    meta.append(el("span", "name", item.name), price, plus);
    if (item.special) meta.append(el("span", "offer", data.special.label));
    card.append(photo(item, index > 1), meta);
    card.addEventListener("click", () => openItem(item, card));
    li.append(card);
    return li;
  }

  // Каждая категория — отдельная лента, которую можно листать пальцем или стрелками.
  function filterMenu(label) {
    for (const button of $("#filters").children) {
      button.setAttribute("aria-pressed", String(button.textContent === label));
    }
    const root = $("#products");
    if (!root.children.length) {
      for (const cat of data.categories) {
        const list = data.menu.filter(item => item.category === cat);
        if (!list.length) continue;
        const rail = el("section", "rail");
        rail.dataset.category = cat;
        const track = el("ul", "track");
        track.tabIndex = 0;
        track.setAttribute("aria-label", cat);
        list.forEach((item, i) => track.append(cardFor(item, i)));
        const step = dir => track.scrollBy({ left: dir * track.clientWidth * .8, behavior: reduceMotion.matches ? "auto" : "smooth" });
        const arrows = el("div", "rail-arrows");
        arrows.append(iconButton("prev", "Назад — " + cat, () => step(-1)), iconButton("next", "Вперёд — " + cat, () => step(1)));
        const head = el("div", "rail-head");
        head.append(el("h3", "", cat), el("span", "rail-count", String(list.length)), arrows);
        rail.append(head, track);
        root.append(rail);
      }
    }
    let shown = 0;
    for (const rail of root.children) {
      const on = label === categories[0] || rail.dataset.category === label;
      rail.hidden = !on;
      if (on) shown += rail.querySelectorAll("li").length;
    }
    $("#results").textContent = label + ". Количество позиций — " + shown;
  }

  function showDialog(dialog, source) {
    opener = source;
    showNav(false);
    const from = source.getBoundingClientRect();
    document.documentElement.classList.add("locked");
    dialog.showModal();
    dialog.scrollTop = 0;
    if (reduceMotion.matches || !dialog.animate) return;
    const to = dialog.getBoundingClientRect();
    const dx = from.x + from.width / 2 - to.x - to.width / 2;
    const dy = from.y + from.height / 2 - to.y - to.height / 2;
    const scale = Math.min(0.94, from.width / to.width, from.height / to.height);
    const start = dialog === cart
      ? { transform: "translateX(100%)" }
      : { transform: "translate(" + dx + "px," + dy + "px) scale(" + scale + ")", opacity: 0.4 };
    dialog.animate([start, { transform: "none", opacity: 1 }],
      { duration: 340, easing: "cubic-bezier(.22,1,.36,1)" });
  }

  function closeDialog(dialog) {
    if (!dialog.open) return;
    dialog.close();
    document.documentElement.classList.remove("locked");
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  for (const dialog of [product, cart]) {
    dialog.querySelector(".close").addEventListener("click", () => closeDialog(dialog));
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      closeDialog(dialog);
    });
    let downOutside = false;
    dialog.addEventListener("pointerdown", event => { downOutside = event.target === dialog; });
    dialog.addEventListener("click", event => {
      if (downOutside && event.target === dialog) closeDialog(dialog);
      downOutside = false;
    });
    dialog.addEventListener("keydown", event => {
      if (event.key !== "Tab") return;
      const controls = [...dialog.querySelectorAll("button:not(:disabled), input:checked, a[href]")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function stepper(name, value, onChange) {
    const group = el("div", "stepper");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Количество — " + name);
    const qty = el("output", "", String(value));
    const less = iconButton("minus", "Уменьшить количество — " + name, () => update(-1));
    const more = iconButton("plus", "Увеличить количество — " + name, () => update(1));
    function sync() {
      qty.textContent = String(value);
      less.disabled = value <= 1;
      more.disabled = value >= Number.MAX_SAFE_INTEGER;
    }
    function update(delta) {
      value = Math.max(1, value + delta);
      const wasFocused = group.contains(document.activeElement);
      sync();
      if (wasFocused && (less.disabled || more.disabled)) (less.disabled ? more : less).focus();
      onChange(value);
    }
    group.append(less, qty, more);
    sync();
    return group;
  }

  function openItem(item, source) {
    activeItem = item;
    quantity = 1;
    $("#product-title").textContent = item.name;
    $("#product-photo").replaceChildren(photo(item));
    const description = $("#description");
    description.textContent = item.special
      ? data.special.label + ". Уточните в WhatsApp, действует ли цена."
      : item.description || "";
    description.hidden = !description.textContent;
    setField($("#ingredients"), item.ingredients);
    $("#size-label").textContent = item.unitLabel || (item.category === "Напитки" ? "Объём" : "Вес");
    setField($("#size"), item.size);
    $("#price").textContent = priceLabel(item);
    $("#price").classList.toggle("missing", !Number.isFinite(item.price));
    $("#ingredients").parentElement.hidden = !item.ingredients;
    $("#size").parentElement.hidden = !item.size;
    const options = optionsFor(item);
    $("#options").hidden = !options.length;
    $("#options legend").textContent = item.special ? "Напиток включён в цену" : item.choiceLabel || (item.category === "Напитки" ? "Сахар" : "Вариант");
    $("#options div").replaceChildren();
    options.forEach((label, index) => {
      const field = el("label");
      const input = el("input");
      input.type = "radio";
      input.name = "choice";
      input.value = label;
      input.checked = index === 0;
      field.append(input, el("span", "", label));
      $("#options div").append(field);
    });
    $("#product-qty").replaceChildren(stepper(item.name, quantity, value => { quantity = value; }));
    showDialog(product, source);
  }

  // Для разных вкусов или напитков одного блюда нужны отдельные строки.
  const keyFor = (id, choice) => JSON.stringify([id, choice]);
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(saved)) return;
      for (const row of saved) {
        const item = items.get(row?.id);
        if (!item || !Number.isSafeInteger(row.qty) || row.qty < 1) continue;
        const choices = optionsFor(item);
        if (choices.length ? !choices.includes(row.choice) : row.choice !== "") continue;
        order.set(keyFor(item.id, row.choice), { id: item.id, choice: row.choice, qty: row.qty });
      }
    } catch {
      $("#storage-error").hidden = false;
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...order.values()]));
    } catch {
      $("#storage-error").hidden = false;
    }
    refreshTotal();
  }

  function lineName(row) {
    return items.get(row.id).name + (row.choice ? " (" + row.choice + ")" : "");
  }

  const val = id => ($("#" + id)?.value || "").trim();
  const details = () => [["Имя", "f-name"], ["Как получить", "f-mode"], ["Ко времени", "f-time"], ["Комментарий", "f-note"]]
    .map(([label, id]) => val(id) && label + ": " + val(id)).filter(Boolean);

  function refreshTotal() {
    let count = 0, sum = 0, missing = false, hasPrices = false, hasSpecial = false;
    const lines = [];
    for (const row of order.values()) {
      const item = items.get(row.id);
      const price = priceFor(item, row.qty);
      count += row.qty;
      if (price === null) missing = true;
      else { hasPrices = true; sum += price; }
      if (item.special) hasSpecial = true;
      const size = item.size ? ", " + item.size : "";
      lines.push("• " + lineName(row) + size + " × " + row.qty + " — " + money(price));
    }
    $("#count").textContent = String(count);
    $("#empty").hidden = !!count;
    $(".summary").hidden = !count;
    $("#subtotal").hidden = !(missing && hasPrices);
    $("#subtotal").textContent = "По указанным ценам — " + money(sum);
    const total = missing ? unknown : money(sum);
    setField($("#total"), total);
    const question = missing ? "Подскажите, пожалуйста, полную сумму заказа." : "";
    const offer = hasSpecial ? "Подтвердите, пожалуйста, спеццены." : "";
    $("#explain").textContent = [
      missing ? "Полную сумму уточните в WhatsApp." : "Откроется чат в WhatsApp.",
      hasSpecial ? "Подтвердите спеццены у кофейни." : "",
      "Отправьте сообщение, чтобы передать заказ."
    ].filter(Boolean).join(" ");
    const message = [
      "Здравствуйте, Gogol Coffee. Хочу сделать заказ.", ...lines, ...details(),
      missing && hasPrices ? $("#subtotal").textContent : "",
      "Итого — " + total, question, offer
    ].filter(Boolean).join("\n");
    if (count) $("#checkout").href = chat + "?text=" + encodeURIComponent(message);
    else $("#checkout").removeAttribute("href");
  }

  function renderCart() {
    const list = $("#lines");
    list.replaceChildren();
    for (const [key, row] of order) {
      const item = items.get(row.id);
      const li = el("li", "line");
      const info = el("div", "line-info");
      info.append(el("h3", "", item.name));
      if (row.choice) info.append(el("p", "", row.choice));
      const cost = el("span", "line-cost");
      const updatePrice = () => setField(cost, money(priceFor(item, row.qty)));
      updatePrice();
      const controls = el("div", "line-controls");
      controls.append(stepper(lineName(row), row.qty, qty => {
        row.qty = qty;
        updatePrice();
        save();
      }), cost);
      const remove = iconButton("remove", "Удалить — " + lineName(row), () => {
        const next = li.nextElementSibling || li.previousElementSibling;
        li.remove();
        order.delete(key);
        save();
        (next?.querySelector(".delete") || $("#empty a")).focus();
      });
      remove.classList.add("delete");
      li.append(photo(item), info, remove, controls);
      list.append(li);
    }
    refreshTotal();
  }

  function openCart(source) {
    renderCart();
    $(".cart-body").scrollTop = 0;
    showDialog(cart, source);
  }

  cartButton.addEventListener("click", () => openCart(cartButton));
  $("#empty a").addEventListener("click", () => closeDialog(cart));
  $("#purchase").addEventListener("submit", event => {
    event.preventDefault();
    const choice = $("#options input:checked")?.value || "";
    const key = keyFor(activeItem.id, choice);
    const qty = (order.get(key)?.qty || 0) + quantity;
    order.set(key, { id: activeItem.id, choice, qty });
    save();
    closeDialog(product);
    notify(activeItem.name + (choice ? " (" + choice + ")" : "") + " — в корзине");
  });

  const toast = $("#toast");
  let toastTimer;
  function notify(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
    const badge = $("#count");
    badge.classList.remove("bump");
    void badge.offsetWidth;
    if (!reduceMotion.matches) badge.classList.add("bump");
  }
  const header = $(".site-header");
  const stick = () => header.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", stick, { passive: true });
  stick();
  // Если файл логотипа не найден, показываем название шрифтом.
  const logo = $(".logo img");
  const noLogo = () => logo.replaceWith(el("span", "wordmark", "Gogol Coffee"));
  if (logo.complete && !logo.naturalWidth) noLogo();
  else logo.addEventListener("error", noLogo, { once: true });
  document.querySelectorAll(".order-fields :is(input, select)").forEach(f => f.addEventListener("input", refreshTotal));

  restore();
  refreshTotal();
  filterMenu(categories[0]);
})();
