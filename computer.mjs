// A small voxel desk, ray cast straight into the same five-colour picture as the sky.

export const SCREEN = [64, 48];
const INK = 0, LIGHT = 3, SUN = 4;

// Boxes as x, y, z of the lowest corner, then width, height, depth, brightness and an optional material.
const BOXES = [
  // Desk
  [-27, 18, -14, 54, 2, 28, 0.62],
  [-26, 0, -13, 2, 18, 2, 0.5], [-26, 0, 11, 2, 18, 2, 0.5], [24, 0, -13, 2, 18, 2, 0.5], [24, 0, 11, 2, 18, 2, 0.5],
  [11, 6, -12, 13, 12, 24, 0.55], [12, 13, 12, 11, 4, 0.6, 0.72], [12, 7, 12, 11, 5, 0.6, 0.72],
  [16, 15, 12.6, 3, 1, 0.6, 1], [16, 9, 12.6, 3, 1, 0.6, 1],
  // Computer
  [-14, 20, -11, 28, 5, 16, 0.95],
  [2, 22, 5, 9, 1, 0.3, 0, "ink"], [-12, 22, 5, 1, 1, 0.4, 1, "sun"],
  [-5, 25, -8, 10, 1, 9, 0.6],
  [-12, 26, -8, 24, 20, 8, 0.95], [-9, 28, -12, 18, 15, 4, 0.85], [-6, 30, -15, 12, 10, 3, 0.75],
  [-12, 44, 0, 24, 2, 1.4, 1], [-12, 26, 0, 24, 3.5, 1.4, 1], [-12, 29.5, 0, 2.5, 14.5, 1.4, 1], [9.5, 29.5, 0, 2.5, 14.5, 1.4, 1],
  [-9.5, 29.5, 0, 19, 14.5, 0.3, 1, "screen"],
  // Keyboard and mouse
  [-11, 20, 6.5, 19, 1, 6.5, 0.75], [-10, 21, 7, 17, 0.6, 1.4, 1], [-10, 21, 9, 17, 0.6, 1.4, 1], [-10, 21, 11, 17, 0.6, 1.4, 1],
  [11, 20, 8, 2.4, 1.2, 3.6, 1],
  // Lamp
  [-24, 20, -8, 6, 1, 6, 0.7], [-21.5, 21, -6, 1, 19, 1, 0.8], [-21.5, 39, -6, 1, 1, 7, 0.8],
  [-24, 36, -1, 6, 3.4, 6, 1], [-23, 35.4, 0, 4, 0.6, 4, 1, "light"],
  // Books
  [16, 20, -9, 8, 2, 10, 0.95], [17, 22, -8, 7, 2, 9, 0.6], [16.5, 24, -8.5, 6, 1.6, 9, 1],
].map(([x, y, z, w, h, d, tone, material]) => ({ low: [x, y, z], high: [x + w, y + h, z + d], tone, material }));

const CENTER = [0, 21, 0];
// Height of the whole model and its widest turn, in voxels.
export const EXTENT = { height: 52, width: 62 };
const DISTANCE = 150;
const SUNLIGHT = [-0.45, 0.72, 0.53];

const quantise = tone => Math.round(tone * 4) / 4;

/**
 * Draws the desk over `pixels` and returns a test for whether a pixel belongs to it.
 * `size` is how many pixels one voxel covers, `screen` holds palette indices for the monitor.
 */
export function paintComputer(pixels, width, height, { x, y, size, yaw, pitch, screen, dither }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // The camera moves around a model that stays still.
  const right = [cy, 0, -sy], up = [-sy * sp, cp, -cy * sp], back = [sy * cp, sp, cy * cp];
  const eye = CENTER.map((c, i) => c + back[i] * DISTANCE);
  const lens = size * DISTANCE;
  const light = [0, 1, 2].map(i => right[i] * SUNLIGHT[0] + up[i] * SUNLIGHT[1] + back[i] * SUNLIGHT[2]);

  const project = point => {
    const v = point.map((p, i) => p - eye[i]);
    const depth = -(v[0] * back[0] + v[1] * back[1] + v[2] * back[2]);
    return [
      x + lens * (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) / depth,
      y - lens * (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / depth,
    ];
  };

  const nearest = new Float32Array(width * height).fill(Infinity);
  const [rx0, rx1, rx2] = right, [uy0, uy1, uy2] = up;
  BOXES.forEach(({ low, high, tone, material }) => {
    // One shade per face: the far and the near side of each axis.
    const shades = light.flatMap(l => [-l, l]).map(l => quantise(tone * (0.36 + 0.78 * Math.max(0, l)) * 3));
    let left = width, top = height, rightmost = -1, bottom = -1;
    for (let i = 0; i < 8; i++) {
      const [px, py] = project([i & 1 ? high[0] : low[0], i & 2 ? high[1] : low[1], i & 4 ? high[2] : low[2]]);
      left = Math.min(left, px); rightmost = Math.max(rightmost, px);
      top = Math.min(top, py); bottom = Math.max(bottom, py);
    }
    left = Math.max(0, Math.floor(left)); rightmost = Math.min(width - 1, Math.ceil(rightmost));
    top = Math.max(0, Math.floor(top)); bottom = Math.min(height - 1, Math.ceil(bottom));

    // Distances to the three pairs of faces, spelled out per axis because this runs for every pixel.
    const lx = low[0] - eye[0], ly = low[1] - eye[1], lz = low[2] - eye[2];
    const hx = high[0] - eye[0], hy = high[1] - eye[1], hz = high[2] - eye[2];
    for (let py = top; py <= bottom; py++) {
      const b = (y - py - 0.5) / lens;
      const bx = uy0 * b - back[0], by = uy1 * b - back[1], bz = uy2 * b - back[2];
      for (let px = left; px <= rightmost; px++) {
        const a = (px + 0.5 - x) / lens;
        const rx = rx0 * a + bx, ry = rx1 * a + by, rz = rx2 * a + bz;
        const nx = (rx > 0 ? lx : hx) / rx, ny = (ry > 0 ? ly : hy) / ry, nz = (rz > 0 ? lz : hz) / rz;
        const near = Math.max(nx, ny, nz);
        const far = Math.min((rx > 0 ? hx : lx) / rx, (ry > 0 ? hy : ly) / ry, (rz > 0 ? hz : lz) / rz);
        const at = py * width + px;
        if (near >= far || near >= nearest[at]) continue;
        nearest[at] = near;
        const axis = near === nx ? 0 : near === ny ? 1 : 2;
        const front = (axis === 0 ? rx : axis === 1 ? ry : rz) < 0;

        if (material === "screen" && axis === 2 && front) {
          const u = (rx * near - lx) / (hx - lx), v = (hy - ry * near) / (hy - ly);
          pixels[at] = screen[Math.min(SCREEN[1] - 1, Math.floor(v * SCREEN[1])) * SCREEN[0] + Math.min(SCREEN[0] - 1, Math.floor(u * SCREEN[0]))];
        } else if (material === "ink") pixels[at] = INK;
        else if (material === "light") pixels[at] = LIGHT;
        else if (material === "sun" && axis !== 1) pixels[at] = SUN;
        else pixels[at] = Math.min(LIGHT, Math.max(1, dither(shades[axis * 2 + (front ? 1 : 0)], px, py)));
      }
    }
  });

  return (px, py) => px >= 0 && py >= 0 && px < width && py < height && nearest[py * width + px] < Infinity;
}
