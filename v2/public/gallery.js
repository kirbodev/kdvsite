"use strict";

const $ = (selector) => document.querySelector(selector);
const main = $("main");
const track = $(".track");
const stage = $(".stage");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const pad = (n) => String(n).padStart(2, "0");
let index = -1;

// Keep the local studio time accurate across daylight saving changes.
const dublin = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Dublin",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
function updateClock() {
  const time = dublin.format(new Date());
  $("#time").textContent = time;
  const [hours, minutes] = time.split(":").map(Number);
  $(".clock i").style.setProperty("--angle", minutes * 6 + "deg");
  $(".clock b").style.setProperty("--angle", hours * 30 + minutes / 2 + "deg");
}
updateClock();
setInterval(updateClock, 1000);

// Orthographic projection of the visible side of a tilted wire globe.
const globe = $("#meridians");
const tau = Math.PI * 2;
const tilt = 0.25;
function drawGlobe(t) {
  let path = "";
  const point = (lat, lon, first) => {
    const r = 50 * Math.cos(lat);
    const x = r * Math.sin(lon);
    const y =
      50 * Math.sin(lat) * Math.cos(tilt) - r * Math.cos(lon) * Math.sin(tilt);
    path += (first ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
  };
  for (let i = -3; i <= 3; i++) {
    const lat = (i * Math.PI) / 8;
    const edge = Math.acos(-Math.tan(lat) * Math.tan(tilt));
    for (let k = 0; k <= 40; k++) point(lat, edge * (k / 20 - 1), k === 0);
  }
  for (let i = 0; i < 14; i++) {
    const lon = (i * tau) / 14 + t;
    const edge = Math.atan2(-Math.cos(lon), Math.tan(tilt));
    for (let k = 0; k <= 32; k++)
      point(edge + ((Math.PI / 2 - edge) * k) / 32, lon, k === 0);
  }
  globe.firstElementChild.setAttribute("d", path);
}
globe.innerHTML = "<path/>";
let animation,
  last = -Infinity;
function spin(now) {
  if (now - last > 40) {
    drawGlobe(now * 0.00014);
    last = now;
  }
  animation = requestAnimationFrame(spin);
}
function manageSpin() {
  cancelAnimationFrame(animation);
  if (!reduceMotion.matches && !document.hidden && main.dataset.view === "home")
    animation = requestAnimationFrame(spin);
  else drawGlobe(0);
}
document.addEventListener("visibilitychange", manageSpin);
reduceMotion.addEventListener("change", manageSpin);

let order = 0;
for (const word of document.querySelectorAll(".home h1 > span")) {
  const letters = Array.from(word.textContent, (char) => {
    const glyph = document.createElement("i");
    glyph.textContent = char;
    if (char === ".") glyph.className = "dot";
    glyph.style.setProperty("--delay", order++ * 0.055 + "s");
    return glyph;
  });
  word.replaceChildren(...letters);
}
function fitTitle() {
  const box = $(".home");
  if (box.hidden) return;
  const type = $(".home h1");
  type.style.fontSize = "100px";
  const words = [...type.children];
  const twoLines = getComputedStyle(words[0]).display === "block";
  const widths = words.map((w) =>
    [...w.children].reduce((sum, glyph) => sum + glyph.offsetWidth, 0),
  );
  const width = twoLines ? Math.max(...widths) : widths[0] + widths[1];
  const gap = parseFloat(getComputedStyle(box).rowGap) || 0;
  const lineHeight = parseFloat(getComputedStyle(type).lineHeight) / 100;
  const heightLimit = twoLines
    ? (box.clientHeight - $(".intro").offsetHeight - gap - 4) / (2 * lineHeight)
    : box.clientHeight * 0.65;
  type.style.fontSize =
    Math.min((box.clientWidth * 100) / (width + 3), heightLimit) + "px";
}
window.addEventListener("resize", fitTitle);
document.fonts.ready.then(fitTitle);

// The invitation is a gallery stop, but it doesn't count as completed work.
const invitation = {
  id: "you",
  name: "You",
  short: "You",
  type: "Start a project",
};
const entries = [...projects, invitation];
const tiles = entries.map((project, i) => {
  const isInvitation = project === invitation;
  const tile = document.createElement("a");
  tile.className = "tile";
  tile.href = "#" + project.id;
  tile.dataset.entry = project.id;
  tile.setAttribute("aria-label", project.name);
  tile.style.setProperty("--delay", i * 0.075 + "s");
  const cover = document.createElement("span");
  cover.className = "cover " + project.id;
  if (isInvitation) {
    cover.innerHTML = '<svg aria-hidden="true"><use href="#mail"/></svg>';
  } else {
    const img = new Image();
    img.src = "work/" + project.cover;
    img.alt = "";
    cover.append(img);
  }
  const name = document.createElement("span");
  name.className = "tile-name";
  name.innerHTML = "<strong></strong><small></small>";
  name.querySelector("strong").textContent = project.short;
  name.querySelector("small").textContent =
    project.id === "parklane" ? "Motors" : project.type;
  const sticker = document.createElement("span");
  sticker.className = "sticker";
  sticker.append(cover, name);
  tile.append(sticker);
  if (isInvitation)
    tile.setAttribute("aria-label", "You — email us about your project");
  tile.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reduceMotion.matches) return;
    const box = tile.getBoundingClientRect();
    const u = (event.clientX - box.left) / box.width - 0.5;
    const v = (event.clientY - box.top) / box.height - 0.5;
    sticker.style.setProperty("--pitch", -v * 12 + "deg");
    sticker.style.setProperty("--yaw", u * 14 + "deg");
  });
  tile.addEventListener("pointerleave", () => {
    sticker.style.removeProperty("--pitch");
    sticker.style.removeProperty("--yaw");
  });
  track.append(tile);
  const row = document.createElement("a");
  row.href = tile.href;
  row.style.setProperty("--delay", i * 0.045 + "s");
  row.innerHTML =
    '<strong></strong><span></span><svg><use href="#arrow"/></svg>';
  row.prepend(cover.cloneNode(true));
  row.dataset.entry = project.id;
  row.querySelector("strong").textContent = project.name;
  row.querySelector("span:not(.cover)").textContent = project.type;
  $(".list").append(row);
  return tile;
});
$("nav sup").textContent = pad(projects.length);
const sections = {
  home: $(".home"),
  project: stage,
  you: $(".invitation"),
  work: $("#work"),
  studio: $("#studio"),
  contact: $("#contact"),
};
function render() {
  const id = location.hash.slice(1);
  if (id && id !== "home") finishOpening();
  const oldView = main.dataset.view;
  const focused = document.activeElement;
  const leavingSection = sections[oldView].contains(focused);
  index = entries.findIndex((p) => p.id === id);
  const view =
    index >= 0
      ? entries[index] === invitation
        ? "you"
        : "project"
      : ["work", "studio", "contact"].includes(id)
        ? id
        : "home";
  if (view === main.dataset.view && view === "project")
    stage.getAnimations().forEach((a) => a.finish());
  main.dataset.view = view;
  for (const [key, section] of Object.entries(sections))
    section.hidden = view !== key;
  document.querySelectorAll("header a").forEach((a) => {
    if (a.hash === "#" + (index >= 0 ? "work" : view))
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  tiles.forEach((tile, i) => {
    tile.classList.toggle("active", i === index);
    if (i === index) tile.setAttribute("aria-current", "true");
    else tile.removeAttribute("aria-current");
  });
  if (view === "project") {
    const project = projects[index];
    stage.dataset.entry = id;
    $(".project-meta h1").textContent = project.name;
    $(".project-meta p").textContent = project.detail;
    if (!reduceMotion.matches) {
      $(".project-meta > div").animate(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    }
    $("#counter").textContent = pad(index + 1) + " / " + pad(projects.length);
    $(".visit").href = $(".shot").href = project.href;
    $(".visit").setAttribute(
      "aria-label",
      "View site for " + project.name + " (opens in a new tab)",
    );
    $(".shot").setAttribute(
      "aria-label",
      "Open " + project.name + " (opens in a new tab)",
    );
    const devices = $(".devices");
    devices.classList.remove("loaded");
    const ready = ["desktop", "mobile"].map((size) => {
      const img = $(".shot ." + size);
      img.alt = project.name + " on " + size;
      img.src = "work/" + id + "-" + size + ".jpg";
      return img.decode();
    });
    Promise.allSettled(ready).then(() => {
      if (stage.dataset.entry === id) devices.classList.add("loaded");
    });
  }
  const current = sections[view];
  const label =
    view === "project"
      ? projects[index].name
      : current.querySelector(".toolbar")?.textContent.trim() || "kdv.one home";
  $(".sr-only").textContent =
    view === "you" ? "Your project. Email us." : label;
  if (view !== oldView) {
    current.scrollTop = 0;
    if (leavingSection || focused.closest(".gallery")?.offsetWidth === 0) {
      current.tabIndex = -1;
      current.focus({ preventScroll: true });
    }
  }
  $(".explore span").textContent =
    view === "home" ? "Scroll to explore" : "Back to overview";
  fitTitle();
  manageSpin();
}
function navigate(next, replace = false) {
  const destination = entries[next]?.id || "home";
  if (location.hash === "#" + destination) return;
  if (replace) history.replaceState(null, "", "#" + destination);
  else history.pushState(null, "", "#" + destination);
  render();
}
function step(amount) {
  let next = index + amount;
  if (next < -1) next = entries.length - 1;
  if (next >= entries.length) next = -1;
  navigate(next);
}
window.addEventListener("hashchange", render);
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
$(".explore").onclick = () => navigate(main.dataset.view === "home" ? 0 : -1);

let wheel = 0,
  lastWheel = 0,
  lastStep = -Infinity;
window.addEventListener(
  "wheel",
  (e) => {
    if (
      e.ctrlKey ||
      e.target.closest(".panel") ||
      (e.target.closest(".invitation") &&
        sections.you.scrollHeight > sections.you.clientHeight) ||
      document.documentElement.scrollHeight > innerHeight + 1 ||
      ["work", "studio", "contact"].includes(main.dataset.view)
    )
      return;
    const now = performance.now();
    if (now - lastWheel > 160) wheel = 0;
    lastWheel = now;
    if (now - lastStep < 380) return;
    const amount =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheel += e.deltaMode ? amount * 18 : amount;
    if (Math.abs(wheel) < 40) return;
    lastStep = now;
    const next = Math.max(
      -1,
      Math.min(index + Math.sign(wheel), entries.length - 1),
    );
    if (next !== index) navigate(next, index !== -1);
    wheel = 0;
  },
  { passive: true },
);
let drag,
  suppressClick = false;
window.addEventListener("pointerdown", (e) => {
  suppressClick = false;
  if (
    e.button ||
    !e.isPrimary ||
    e.target.closest(
      "header,footer,.panel,.toolbar,.project-meta,.invitation .text",
    )
  )
    return;
  drag = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
    suppressClick = true;
    main.classList.add("dragging");
  }
});
function stopDrag() {
  drag = null;
  main.classList.remove("dragging");
}
window.addEventListener("pointerup", (e) => {
  if (!drag) return;
  const dx = drag.x - e.clientX,
    dy = drag.y - e.clientY;
  const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  if (Math.abs(delta) > 34) step(Math.sign(delta));
  stopDrag();
});
window.addEventListener("dragstart", (e) => e.preventDefault());
window.addEventListener("pointercancel", stopDrag);
window.addEventListener("blur", stopDrag);
window.addEventListener(
  "click",
  (e) => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
    }
  },
  true,
);
window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (
    ["work", "contact", "studio"].includes(main.dataset.view) &&
    !["Escape", "Home"].includes(event.key)
  )
    return;
  if (event.key === "Escape" || event.key === "Home") navigate(-1);
  else if (event.key === "End") navigate(entries.length - 1);
  else if (["ArrowDown", "ArrowRight"].includes(event.key)) step(1);
  else if (["ArrowLeft", "ArrowUp"].includes(event.key)) step(-1);
  else return;
  event.preventDefault();
});

async function copyEmail(event) {
  const button = event.currentTarget;
  const message = button.querySelector("span") || button;
  clearTimeout(button.resetTimer);
  const address = "luca@kdv.one";
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(address);
    else {
      const input = document.createElement("textarea");
      input.value = address;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.append(input);
      input.select();
      const ok = document.execCommand("copy");
      input.remove();
      button.focus({ preventScroll: true });
      if (!ok) throw new Error();
    }
    message.textContent = "Email copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(
      button.id === "copy" ? $("#contact .action") : button.firstChild,
    );
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message.textContent = "Address selected. Copy manually.";
  }
  button.resetTimer = setTimeout(
    () =>
      (message.textContent =
        button.id === "copy" ? "Copy email address" : "Copy"),
    2600,
  );
}
$("#copy").addEventListener("click", copyEmail);
$(".copy-address").addEventListener("click", copyEmail);

// Use the real globe so its rotation continues as it settles into the layout.
function finishOpening() {
  document.documentElement.classList.remove("opening", "revealing");
  window.removeEventListener("keydown", finishOpening);
  window.removeEventListener("pointerdown", finishOpening);
  reduceMotion.removeEventListener("change", finishOpening);
}
render();
const root = document.documentElement;
if (root.classList.contains("opening")) {
  const icon = $("#globe");
  const bounds = icon.getBoundingClientRect();
  const dx = innerWidth * 0.44 - bounds.left - bounds.width / 2;
  const dy = innerHeight * 0.49 - bounds.top - bounds.height / 2;
  icon.style.setProperty("--start-x", dx + "px");
  icon.style.setProperty("--start-y", dy + "px");
  root.classList.add("revealing");
  window.addEventListener("keydown", finishOpening);
  window.addEventListener("pointerdown", finishOpening);
  reduceMotion.addEventListener("change", finishOpening);
  $(".home h1 > span:last-child i:last-child").addEventListener(
    "animationend",
    finishOpening,
    { once: true },
  );
}
