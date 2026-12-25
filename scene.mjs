// A sunset over the steppe in five colours. Everything is computed per pixel and dithered.

export const PALETTE = ["#0e1524", "#23385a", "#6f8796", "#e9dcc0", "#e8683f"];
const [INK, BLUE, , LIGHT, SUN] = PALETTE.keys();

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
export const dither = (tone, x, y) => Math.max(0, Math.floor(tone + BAYER[(y & 3) * 4 + (x & 3)]));

const CAR = 13, CARS = 7;
export const TRAIN = CAR * CARS;

function hills(x, seed, height) {
  const wave = Math.sin(x * 0.021 + seed) * 0.5 + Math.sin(x * 0.047 + seed * 2.3) * 0.3 + Math.sin(x * 0.11 + seed * 5.1) * 0.12;
  return Math.round((wave * 0.5 + 0.5) * height);
}

// `sun` is the height of the sun above the horizon in radii. `train` is the x of its last car.
// The sun never rises above `ceiling`, which keeps it off the text.
export function paint(width, height, { sun, sunX, ceiling, train }) {
  const pixels = new Uint8Array(width * height);
  // Phones keep the glow low so that it stays clear of the menu.
  const portrait = height > width;
  const horizon = Math.round(height * (portrait ? 0.88 : 0.8));
  const glow = portrait ? Math.min(height, width * 1.3) : height;
  const radius = Math.round(portrait ? width * 0.34 : Math.min(width * 0.2, height * 0.3));
  const sunY = Math.round(Math.max(horizon - sun * radius, ceiling + radius));
  const spread = Math.max(width * 0.34, height * 0.2);

  const across = Float32Array.from({ length: width }, (_, x) => 2.85 * Math.exp(-0.9 * ((x - sunX) / spread) ** 2));
  const ridge = Uint16Array.from({ length: width }, (_, x) => horizon - 5 - hills(x, 1.7, height * 0.045));

  // The ground stays at 0, which is ink.
  for (let y = 0; y < horizon; y++) {
    const fade = Math.exp(-26 * ((horizon - y) / glow) ** 2);
    for (let x = 0; x < width; x++) {
      const tone = across[x] * fade - 0.06;
      let color = tone < 0 ? INK : Math.min(LIGHT, dither(tone, x, y));
      if ((x - sunX) ** 2 + (y - sunY) ** 2 < radius * radius) color = SUN;
      if (y >= ridge[x]) color = BLUE;
      pixels[y * width + x] = color;
    }
  }

  const rail = horizon;
  const set = (x, y, color) => {
    if (x >= 0 && x < width) pixels[y * width + x] = color;
  };
  for (let i = 0; i < TRAIN; i++) {
    const at = i % CAR, x = Math.round(train) + i;
    if (at === CAR - 1) {
      set(x, rail - 1, INK);
      continue;
    }
    for (let y = rail - 5; y < rail; y++) set(x, y, INK);
    if (i < TRAIN - CAR && at % 3 === 1) set(x, rail - 4, LIGHT);
  }
  set(Math.round(train) + TRAIN - 2, rail - 2, LIGHT);
  return pixels;
}
