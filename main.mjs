import { TRAIN, compose, landscape, layout, mix, photo } from "./field.mjs";
import { photoOf } from "./photos.mjs";
import { clock, skyAt } from "./sky.mjs";
import { setupLanguages } from "./language.mjs";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const dark = matchMedia("(prefers-color-scheme: dark)");
// The same width as in site.css.
const beside = matchMedia("(min-width: 900px)");

// The train moves one cell per step.
const STEP = 90;
const DISSOLVE = 0.45;

let cell, scene, image, output, colors;
let sky = skyAt(new Date());
// The sun or the moon. It is pulled to its place in the sky unless a hand holds it.
const disc = { x: 0, y: 0, vx: 0, vy: 0, held: null };
let train = -TRAIN;
let ripples = [];

// The field dissolves from `before` to `after`. Null stands for the landscape, which keeps moving.
let wanted = null, before = null, after = null, progress = 1, shown = null;
let last = 0, stepped = 0, stale = true;

function readColors() {
  const style = getComputedStyle(document.documentElement);
  // Canvas pixels are stored as little-endian ABGR.
  colors = ["--paper", "--faint", "--ink", "--sun"].map(name => {
    const hex = style.getPropertyValue(name).trim();
    return parseInt("ff" + hex.slice(5) + hex.slice(3, 5) + hex.slice(1, 3), 16);
  });
}

// Pictures

const view = () => landscape(scene, { x: disc.x, y: disc.y, day: sky.day, train });

function show(cells) {
  // A dissolve that is cut short goes on from what it has reached.
  before = progress < 1 ? shown : after;
  after = cells;
  progress = still.matches ? 1 : 0;
  stale = true;
}

// Takes the link to a project, or null for the landscape.
async function showPhoto(link) {
  wanted = link;
  const shades = link && await photoOf(link.dataset.photo, link.dataset.crop.split(" ").map(Number), scene).catch(() => null);
  // The pointer may have moved on while the file was loading.
  if (wanted !== link) return;
  const cells = shades && photo(scene, { ...shades, dark: dark.matches });
  if (cells || after) show(cells);
}

for (const link of document.querySelectorAll("[data-photo]")) {
  link.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") showPhoto(link); });
  link.addEventListener("focus", () => showPhoto(link));
  for (const type of ["pointerleave", "blur"]) link.addEventListener(type, () => showPhoto(null));
}

// Labels spell themselves out again under the mouse.
const SIGNS = "#/\\<>[]{}*+=-_";
for (const link of document.querySelectorAll(".label a")) {
  let timer = 0;
  link.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse" || still.matches || timer) return;
    // The text node stays the same one, because the language switch writes to it.
    const version = link.querySelector(`[lang="${document.documentElement.lang}"]`);
    const node = (version ?? link).firstChild, text = node.data;
    let known = 0;
    timer = setInterval(() => {
      known += Math.max(1, text.length / 10);
      node.data = text.slice(0, known) + Array.from(text.slice(known), sign =>
        sign === " " ? sign : SIGNS[Math.floor(Math.random() * SIGNS.length)]).join("");
      if (known < text.length) return;
      clearInterval(timer);
      timer = 0;
    }, 35);
  });
}

// Touching the field

function cellAt(event) {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.left) / cell, y: (event.clientY - box.top) / cell };
}
const onDisc = ({ x, y }) => !after && Math.hypot(x - disc.x, y - disc.y) < scene.radius * 1.15;

function ripple(point, force) {
  if (still.matches) return;
  ripples = [...ripples.slice(-7), { ...point, age: 0, force }];
}

let trail = { x: 0, y: 0 };
canvas.addEventListener("pointermove", event => {
  const point = cellAt(event);
  if (disc.held?.id === event.pointerId) {
    disc.x = point.x + disc.held.x;
    disc.y = Math.min(point.y + disc.held.y, scene.horizon + scene.radius);
    stale = true;
    return;
  }
  canvas.classList.toggle("near", onDisc(point));
  if (Math.hypot(point.x - trail.x, point.y - trail.y) < 14) return;
  trail = point;
  ripple(point, 0.6);
});
canvas.addEventListener("pointerdown", event => {
  if (event.button || disc.held) return;
  const point = cellAt(event);
  if (!onDisc(point)) return ripple(point, 1);
  disc.held = { id: event.pointerId, x: disc.x - point.x, y: disc.y - point.y };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("held");
});
for (const type of ["pointerup", "pointercancel"]) {
  canvas.addEventListener(type, event => {
    if (disc.held?.id !== event.pointerId) return;
    disc.held = null;
    canvas.classList.remove("held");
    stale = true;
  });
}

// Pulls the disc towards its place with a little bounce. Tells whether it is still moving.
function swing(dt) {
  if (disc.held) return false;
  const home = scene.place(sky.progress);
  if (still.matches || Math.hypot(home.x - disc.x, home.y - disc.y, disc.vx, disc.vy) < 0.3) {
    const moved = disc.x !== home.x || disc.y !== home.y;
    Object.assign(disc, home, { vx: 0, vy: 0 });
    return moved;
  }
  disc.vx += ((home.x - disc.x) * 42 - disc.vx * 8) * dt;
  disc.vy += ((home.y - disc.y) * 42 - disc.vy * 8) * dt;
  disc.x += disc.vx * dt;
  disc.y += disc.vy * dt;
  return true;
}

// Clock

const clockFace = document.querySelector(".clock");

function tellTime() {
  sky = skyAt(new Date());
  if (clockFace) clockFace.textContent = clock(sky.now);
}

// Drawing

function draw() {
  const next = after ?? view();
  shown = progress < 1 ? mix(scene, { before: before ?? view(), after: next, progress }) : next;
  compose(scene, { cells: shown, ripples, colors, output });
  context.putImageData(image, 0, 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 40) / 1000;
  last = now;
  let busy = swing(dt) || stale || ripples.length > 0;
  stale = false;
  ripples = ripples.filter(ring => (ring.age += dt) < 1.6);
  if (progress < 1) {
    progress += dt / DISSOLVE;
    busy = true;
  }
  if (!still.matches && now - stepped >= STEP) {
    stepped = now;
    // The train leaves on the right and comes back after a pause.
    train = train > scene.width * 1.6 ? -TRAIN : train + 1;
    busy ||= !after;
  }
  if (busy) draw();
}

function resize() {
  const { clientWidth, clientHeight } = canvas;
  cell = clientHeight > 1200 ? 4 : clientWidth < 500 ? 2 : 3;
  const width = Math.max(1, Math.round(clientWidth / cell));
  const height = Math.max(1, Math.round(clientHeight / cell));
  if (width === scene?.width && height === scene.height) return;
  Object.assign(canvas, { width, height });
  scene = layout(width, height, beside.matches);
  image = context.createImageData(width, height);
  output = new Uint32Array(image.data.buffer);
  before = after = null;
  progress = 1;
  Object.assign(disc, scene.place(sky.progress), { vx: 0, vy: 0 });
  if (wanted) showPhoto(wanted);
  draw();
}

readColors();
setupLanguages();
tellTime();
setInterval(tellTime, 10_000);
resize();
// A visit begins with a sunrise. Going from page to page does not.
if (!still.matches && !document.referrer.startsWith(location.origin)) disc.y = scene.horizon + scene.radius;
new ResizeObserver(resize).observe(canvas);
dark.addEventListener("change", () => {
  readColors();
  if (wanted) showPhoto(wanted);
  stale = true;
});
requestAnimationFrame(frame);
