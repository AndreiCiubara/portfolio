// A photograph as dots. tones() reads a small cut-out picture; the figures turn its light into the size of the dots.
export async function tones(url, cols) {
  const img = new Image(); img.src = url; await img.decode();
  const rows = Math.round(cols * img.height / img.width), c = document.createElement('canvas'); c.width = cols; c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cols, rows);
  const data = g.getImageData(0, 0, cols, rows).data, light = new Float32Array(cols * rows), mask = new Float32Array(cols * rows);
  for (let i = 0; i < light.length; i++) { light[i] = data[4 * i] / 255; mask[i] = data[4 * i + 3] / 255; }
  return { cols, rows, light, mask };
}
