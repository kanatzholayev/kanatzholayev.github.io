import { PALETTE, TRAIN, dither, paint } from "./scene.mjs";
import { EXTENT, SCREEN, paintComputer } from "./computer.mjs";
import { isPreview, picture } from "./screens.mjs";
import { setupLanguages } from "./language.mjs";

const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(hover: none)");
// Canvas pixels are stored as little-endian ABGR.
const colors = PALETTE.map(hex => parseInt("ff" + hex.slice(5) + hex.slice(3, 5) + hex.slice(1, 3), 16));

// The sun sinks a little with every line of the menu.
const SUN = { menu: 1.1, about: 0.8, skills: 0.5, projects: 0.2, contact: -0.1 };
// The desk faces the menu on the left.
const REST = { yaw: 0.45, pitch: 0.26 };
const IDLE = 90;
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

const page = () => (Object.hasOwn(SUN, location.hash.slice(1)) ? location.hash.slice(1) : "menu");
const linksOf = id => [...document.getElementById(id).querySelectorAll("a")];

let pixel = 3, sun = SUN[page()], train = 0;
let last = 0, ticked = 0, advanced = 0, stale = true;

// Menu cursor

const cursors = {};
const currentLink = () => linksOf(page())[cursors[page()] ?? 0];
let shown = "", reveal = 0;

function setCursor(index) {
  const id = page();
  cursors[id] = index;
  document.querySelector(".cursor")?.classList.remove("cursor");
  const link = currentLink();
  link.classList.add("cursor");
  if (shown !== link.dataset.screen) {
    shown = link.dataset.screen;
    reveal = still.matches ? 1 : 0;
    stale = true;
  }
}

function pointAt(event) {
  const index = linksOf(page()).indexOf(event.target.closest?.("a"));
  if (index >= 0) setCursor(index);
}
document.addEventListener("pointerover", pointAt);
document.addEventListener("focusin", pointAt);

// Touch screens have no hover, so the monitor leafs through the projects by itself.
function leaf(now) {
  if (!touch.matches || page() !== "projects" || drag || now - advanced < 2600) return;
  advanced = now;
  const links = linksOf("projects");
  if (links.includes(document.activeElement)) return;
  const previews = links.filter(link => isPreview(link.dataset.screen)).length;
  setCursor(((cursors.projects ?? 0) + 1) % previews);
}

// The desk

const view = { yaw: REST.yaw + Math.PI * 2, pitch: 0.7 };
const lean = { yaw: 0, pitch: 0 };
const desk = { x: 0, y: 0, size: 0, ceiling: 0 };
let place = desk, spin = 0, loose = false, drag = null, hits = () => false;

// Finds the room the text leaves free: beside it on wide screens, below it on tall ones.
function arrange() {
  const { width, height } = canvas;
  const boxes = [...document.getElementById(page()).children].map(child => child.getBoundingClientRect());
  if (height > width) {
    const top = Math.max(...boxes.map(box => box.bottom)) / pixel;
    const size = Math.min((height * 0.96 - top) / EXTENT.height, width * 0.74 / EXTENT.width);
    return { x: width * 0.54, y: height * 0.95 - size * 25, size, ceiling: top };
  }
  const left = Math.max(width * 0.5, Math.max(...boxes.map(box => box.right)) / pixel);
  const size = Math.min(height * 0.56 / EXTENT.height, (width - left) * 0.9 / EXTENT.width);
  return { x: Math.max(width * 0.72, left + size * EXTENT.width / 2), y: height * 0.62, size, ceiling: 0 };
}

// Moves a value towards its goal and tells whether it is still on the way.
function approach(object, key, goal, amount, close) {
  const gap = goal - object[key];
  object[key] = Math.abs(gap) < close ? goal : object[key] + gap * amount;
  return object[key] !== goal;
}

function turnDesk(dt) {
  const amount = still.matches ? 1 : 1 - Math.exp(-dt * 3.4);
  let moving = ["x", "y", "ceiling"].map(key => approach(desk, key, place[key], amount, 0.2)).includes(true);
  moving = approach(desk, "size", place.size, amount, 0.005) || moving;
  if (drag) return true;
  if (Math.abs(spin) > 0.02) {
    view.yaw += spin * dt;
    spin *= Math.exp(-dt * 2.6);
    return true;
  }
  if (loose) return moving;
  moving = approach(view, "yaw", REST.yaw + lean.yaw, amount, 0.002) || moving;
  return approach(view, "pitch", REST.pitch + lean.pitch, amount, 0.002) || moving;
}

function openPage() {
  loose = false;
  spin = 0;
  // Unwinds whole turns so that the desk comes back the short way.
  view.yaw = REST.yaw + Math.atan2(Math.sin(view.yaw - REST.yaw), Math.cos(view.yaw - REST.yaw));
  advanced = performance.now();
  setCursor(page() === "menu" ? cursors.menu ?? 0 : 0);
  place = arrange();
  stale = true;
}

const onDesk = event => hits(Math.floor(event.clientX / pixel), Math.floor(event.clientY / pixel));

canvas.addEventListener("pointerdown", event => {
  if (drag || event.button) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false, tap: onDesk(event) };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (event.pointerId !== drag?.id) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  const seconds = Math.max(event.timeStamp - drag.at, 8) / 1000;
  Object.assign(drag, { moved: true, x: event.clientX, y: event.clientY, at: event.timeStamp });
  loose = true;
  view.yaw -= dx * 0.009;
  view.pitch = clamp(view.pitch + dy * 0.006, 0.04, 1.2);
  spin = clamp(-dx * 0.009 / seconds, -9, 9);
});
function release(event) {
  if (event.pointerId !== drag?.id) return;
  const { moved, tap, at } = drag;
  drag = null;
  if (still.matches || event.timeStamp - at > 80) spin = 0;
  stale = true;
  if (!moved && tap && event.type === "pointerup") currentLink().click();
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

// The desk turns slightly after the mouse.
addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || still.matches) return;
  lean.yaw = (0.6 - event.clientX / innerWidth) * 0.35;
  lean.pitch = (event.clientY / innerHeight - 0.5) * 0.16;
  if (!drag) canvas.classList.toggle("over", event.target === canvas && onDesk(event));
});

// Drawing

function screenPixels() {
  const full = picture(shown);
  if (reveal >= 1) return full;
  // A new picture is drawn from the top, behind one bright line.
  const pixels = new Uint8Array(full.length), rows = Math.floor(reveal * SCREEN[1]);
  pixels.set(full.subarray(0, rows * SCREEN[0]));
  return pixels.fill(3, rows * SCREEN[0], (rows + 1) * SCREEN[0]);
}

function draw() {
  const { width, height } = canvas;
  // The sun stands right behind the desk, except on phones, where it shows beside it.
  const sunX = height > width ? width * 0.74 : desk.x + width * 0.02;
  const scene = paint(width, height, { sun, sunX, ceiling: desk.ceiling, train });
  if (desk.size > 0.7) hits = paintComputer(scene, width, height, { ...desk, ...view, screen: screenPixels(), dither });
  else hits = () => false;
  const image = context.createImageData(width, height), pixels = new Uint32Array(image.data.buffer);
  for (let i = 0; i < pixels.length; i++) pixels[i] = colors[scene[i]];
  context.putImageData(image, 0, 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 60) / 1000;
  last = now;
  let busy = turnDesk(dt) || stale;
  stale = false;
  if (reveal < 1) {
    reveal += dt * 3.5;
    busy = true;
  }
  if (now - ticked >= IDLE) {
    ticked = now;
    const step = still.matches ? 2 : 0.05, before = sun;
    sun += clamp(SUN[page()] - sun, -step, step);
    if (still.matches) busy ||= sun !== before;
    else {
      leaf(now);
      // The train leaves on the right and comes back after a pause.
      train = train > canvas.width * 1.6 ? -TRAIN : train + 1;
      busy = true;
    }
  }
  if (busy) draw();
}

function resize() {
  pixel = Math.max(2, Math.round(innerHeight / 270));
  canvas.width = Math.ceil(innerWidth / pixel);
  canvas.height = Math.ceil(innerHeight / pixel);
  canvas.style.width = canvas.width * pixel + "px";
  canvas.style.height = canvas.height * pixel + "px";
  place = arrange();
  Object.assign(desk, place);
  draw();
}

addEventListener("resize", resize);
addEventListener("hashchange", openPage);

addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape" && page() !== "menu") location.hash = "menu";
  if (event.key === "Enter" && document.activeElement === document.body) currentLink().click();
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const links = linksOf(page());
  links[((cursors[page()] ?? 0) + step + links.length) % links.length].focus();
});

setCursor(0);
setupLanguages(() => { place = arrange(); });
if (still.matches) Object.assign(view, REST);
resize();
// Words and letter shapes change the size of the text, and with it the room for the desk.
document.fonts.addEventListener("loadingdone", () => { place = arrange(); });
for (const link of linksOf("projects")) picture(link.dataset.screen);
requestAnimationFrame(frame);
