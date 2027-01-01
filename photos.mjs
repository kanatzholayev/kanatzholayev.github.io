// Turns the project screenshots into shades of grey, one per cell of the field.

const images = new Map();

function load(file) {
  if (!images.has(file)) {
    const image = new Image();
    image.src = file;
    images.set(file, image.decode().then(() => image));
  }
  return images.get(file);
}

// Stretches the contrast so that flat screenshots survive the dithering.
export function shadesOf(rgba) {
  const tones = Float32Array.from({ length: rgba.length / 4 }, (_, i) =>
    rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11);
  const sorted = tones.toSorted(), low = sorted[Math.floor(sorted.length * 0.02)], high = sorted[Math.floor(sorted.length * 0.98)];
  return tones.map(tone => (tone - low) / (high - low || 1));
}

// `crop` is the part of the file worth showing: [x, y, width, height].
export async function photoOf(file, crop, { width, height }) {
  const image = await load(file);
  const scale = Math.min(width * 0.86 / crop[2], height * 0.7 / crop[3]);
  const canvas = document.createElement("canvas");
  const columns = canvas.width = Math.round(crop[2] * scale);
  const rows = canvas.height = Math.round(crop[3] * scale);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, ...crop, 0, 0, columns, rows);
  return { columns, rows, shades: shadesOf(context.getImageData(0, 0, columns, rows).data) };
}
