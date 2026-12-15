import sharp from 'sharp';

/**
 * Reads avatar.jpg, crops tightly from top of hair to bottom of chin,
 * resizes to a 40x40 pixel matrix, flood-fills exterior plain studio background,
 * and maps foreground face pixels to 7 luminance shades (0..6).
 */
export async function buildAvatarMatrix(imagePath, gridSize = 40) {
  const img = sharp(imagePath);
  const meta = await img.metadata();
  const w = meta.width || 576;
  const h = meta.height || 1024;

  // Tight hair-top to chin-bottom crop preserving facial aspect ratio (~540x596 on 576x1024)
  const cropLeft = Math.round(w * 0.04);
  const cropTop = Math.round(h * 0.056);
  const cropWidth = Math.round(w * 0.92);
  const cropHeight = Math.round(h * 0.585);

  const { data, info } = await sharp(imagePath)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(gridSize, gridSize, { fit: 'fill', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const gw = info.width;
  const gh = info.height;
  const luma = new Float32Array(gw * gh);
  const sat = new Float32Array(gw * gh);

  for (let i = 0; i < gw * gh; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const maxc = Math.max(r, g, b);
    const minc = Math.min(r, g, b);
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sat[i] = maxc > 0 ? (maxc - minc) / maxc : 0;
  }

  // Flood-fill plain off-white studio background starting from top, upper-left, and upper-right perimeter
  const isBg = new Uint8Array(gw * gh);
  const queue = [];
  const pushIfBg = (x, y) => {
    if (x < 0 || x >= gw || y < 0 || y >= gh) return;
    const idx = y * gw + x;
    if (isBg[idx]) return;
    // Plain off-white background pixels have high luminance & low chroma
    if (luma[idx] >= 175 && sat[idx] <= 0.24) {
      isBg[idx] = 1;
      queue.push(idx);
    }
  };

  for (let x = 0; x < gw; x++) pushIfBg(x, 0);
  for (let y = 0; y < Math.floor(gh * 0.85); y++) {
    pushIfBg(0, y);
    pushIfBg(gw - 1, y);
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % gw;
    const y = Math.floor(idx / gw);
    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  // Compute percentile contrast stretch over foreground pixels so 7 shades capture crisp facial detail
  const fgLumas = [];
  for (let i = 0; i < gw * gh; i++) {
    if (!isBg[i]) fgLumas.push(luma[i]);
  }
  fgLumas.sort((a, b) => a - b);
  const lo = fgLumas.length ? fgLumas[Math.floor(fgLumas.length * 0.04)] : 15;
  const hi = fgLumas.length ? fgLumas[Math.floor(fgLumas.length * 0.96)] : 225;
  const span = Math.max(20, hi - lo);

  const cells = [];
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const idx = y * gw + x;
      if (isBg[idx]) {
        cells.push({ x, y, bg: true, shade: 0 });
      } else {
        const norm = Math.max(0, Math.min(1, (luma[idx] - lo) / span));
        const shade = Math.min(6, Math.max(0, Math.round(norm * 6)));
        cells.push({ x, y, bg: false, shade });
      }
    }
  }

  return { width: gw, height: gh, cells };
}
