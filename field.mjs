// The pixel field beside the text. A picture is one ink number per cell.

export const [BLANK, FAINT, INK, SUN] = [0, 1, 2, 3];

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map(n => (n + 0.5) / 64);
const threshold = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];

// Cells change their picture in this order, which has no pattern of its own.
function grain(x, y) {
  let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  bits = Math.imul(bits ^ bits >>> 13, 1274126177);
  return ((bits ^ bits >>> 16) & 1023) / 1024;
}

const GRID = 12;
const CAR = 13, CARS = 7;
export const TRAIN = CAR * CARS;

// The parts of the landscape that depend only on the size of the field.
// Beside the text the landscape thins out towards the left. Above it, on phones, it spans the page.
export function layout(width, height, beside) {
  const horizon = Math.round(height * (beside ? 0.74 : 0.8));
  const fade = beside ? width * 0.4 : 0;
  const radius = Math.round(Math.min(width * 0.2, height * 0.17));
  const place = progress => ({
    x: width * (0.2 + 0.6 * progress),
    y: horizon - Math.sin(progress * Math.PI) * (horizon - radius * 1.9),
  });
  return { width, height, horizon, radius, fade, place };
}

function hills(x) {
  return Math.sin(x * 0.019 + 1.7) * 0.5 + Math.sin(x * 0.043 + 3.9) * 0.3 + Math.sin(x * 0.1 + 8.7) * 0.12;
}

// The steppe with the sun by day or the moon by night. `train` is the x of its last car.
export function landscape({ width, height, horizon, radius, fade }, { x: cx, y: cy, day, train }) {
  const cells = new Uint8Array(width * height);
  const ridge = Int16Array.from({ length: width }, (_, x) => horizon - 4 - (hills(x) * 0.5 + 0.5) * height * 0.035);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const limit = threshold(x, y);
      let cell = x % GRID === 0 && y % GRID === 0 ? FAINT : BLANK;
      if (y >= ridge[x]) {
        const depth = (y - ridge[x]) / (height - horizon);
        if (limit < 0.95 - depth * 1.15) cell = INK;
      } else {
        const dx = (x - cx) / radius, dy = (y - cy) / radius, distance = Math.hypot(dx, dy);
        if (day) {
          if (distance < 1) cell = SUN;
          else if (limit < 0.5 * Math.exp((1 - distance) * 1.5) - 0.03) cell = SUN;
        } else if (distance < 1) {
          // A ball lit from the upper left. The dark side is what gets the ink.
          const light = (-dx * 0.55 - dy * 0.5 + Math.sqrt(1 - distance * distance) * 0.67);
          if (limit < 0.96 - light * 0.9) cell = INK;
        } else if ((x * 7919 + y * 104729) % 1499 === 0) cell = INK;
      }
      cells[y * width + x] = cell;
    }
  }

  const set = (x, y, ink) => {
    if (x >= 0 && x < width) cells[y * width + x] = ink;
  };
  // A pale train on the dark ground, with a dark window row.
  const rail = horizon + 7;
  for (let i = 0; i < TRAIN; i++) {
    const at = i % CAR, x = Math.round(train) + i;
    if (at === CAR - 1) {
      set(x, rail - 1, BLANK);
      continue;
    }
    for (let y = rail - 5; y < rail; y++) set(x, y, BLANK);
    if (i < TRAIN - CAR && at % 3 === 1) set(x, rail - 4, INK);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < fade; x++) {
      const onDisc = y < ridge[x] && Math.hypot(x - cx, y - cy) < radius;
      if (!onDisc && grain(x, y) > x / fade) cells[y * width + x] = BLANK;
    }
  }
  return cells;
}

// A dithered photo in the middle of the field. `shades` holds 0 to 1 for every cell of the photo.
// On a dark page the ink is the light colour, so there it draws the light parts.
export function photo({ width, height }, { shades, columns, rows, dark }) {
  const cells = new Uint8Array(width * height);
  const left = (width - columns) >> 1, top = (height - rows) >> 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const column = x - left, row = y - top;
      const inside = column >= 0 && row >= 0 && column < columns && row < rows;
      const edge = column >= -2 && row >= -2 && column < columns + 2 && row < rows + 2;
      let cell = x % GRID === 0 && y % GRID === 0 ? FAINT : BLANK;
      if (inside) cell = (shades[row * columns + column] > threshold(x, y)) === dark ? INK : BLANK;
      else if (edge) cell = INK;
      cells[y * width + x] = cell;
    }
  }
  return cells;
}

// Shows `after` in the share of cells given by `progress` and `before` in the rest.
export function mix({ width }, { before, after, progress }) {
  return after.map((cell, i) => (grain(i % width, Math.floor(i / width)) < progress ? cell : before[i]));
}

// Colours the cells, bent by the ripples. A ripple is { x, y, age, force }.
export function compose({ width, height }, { cells, ripples, colors, output }) {
  const rings = ripples.map(({ x, y, age, force }) => {
    const reach = 4 + age * 70, band = 9;
    return { x, y, reach, band, near: Math.max(0, reach - band) ** 2, far: (reach + band) ** 2, force: force * Math.exp(-age * 2.4) };
  });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let fromX = x, fromY = y, lift = 0;
      for (const ring of rings) {
        const dx = x - ring.x, dy = y - ring.y, square = dx * dx + dy * dy;
        if (square < ring.near || square > ring.far || square === 0) continue;
        const distance = Math.sqrt(square), phase = (distance - ring.reach) / ring.band;
        const push = Math.sin(phase * Math.PI) * ring.force * 5 / distance;
        fromX += dx * push;
        fromY += dy * push;
        lift += Math.cos(phase * Math.PI / 2) * ring.force * 0.5;
      }
      const column = Math.min(Math.max(Math.round(fromX), 0), width - 1);
      const row = Math.min(Math.max(Math.round(fromY), 0), height - 1);
      const cell = cells[row * width + column];
      output[y * width + x] = colors[cell === BLANK && threshold(x, y) < lift ? FAINT : cell];
    }
  }
}
