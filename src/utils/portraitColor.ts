const DEFAULT_ACCENT = '#fb505d';

function toHex(channel: number): string {
  return Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0');
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/**
 * Computes the alpha-weighted average color of RGBA pixels as a lowercase
 * #rrggbb string. Keeps the exact average when already in a legible accent
 * lightness range, and gently clamps extreme dark/bright averages while
 * preserving the average hue and saturation.
 */
export function averageColorFromPixels(data: ArrayLike<number>): string {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let totalWeight = 0;

  for (let i = 0; i + 3 < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 16) continue;
    const weight = alpha / 255;
    sumR += data[i] * weight;
    sumG += data[i + 1] * weight;
    sumB += data[i + 2] * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return DEFAULT_ACCENT;

  const avgR = Math.round(sumR / totalWeight);
  const avgG = Math.round(sumG / totalWeight);
  const avgB = Math.round(sumB / totalWeight);

  const [h, s, l] = rgbToHsl(avgR, avgG, avgB);
  const MIN_L = 0.42;
  const MAX_L = 0.72;
  if (l >= MIN_L && l <= MAX_L) {
    return `#${toHex(avgR)}${toHex(avgG)}${toHex(avgB)}`;
  }

  const clampedL = Math.max(MIN_L, Math.min(MAX_L, l));
  const chroma = (Math.max(avgR, avgG, avgB) - Math.min(avgR, avgG, avgB)) / 255;
  const clampedS = l > MAX_L ? Math.min(s, chroma / (2 * (1 - MAX_L))) : s;
  const [r, g, b] = hslToRgb(h, clampedS, clampedL);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function averageColorFromSource(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
): string {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 32;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  if (!ctx || sw <= 0 || sh <= 0) return DEFAULT_ACCENT;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, 32, 32);
  return averageColorFromPixels(ctx.getImageData(0, 0, 32, 32).data);
}

export function averageColorFromDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        resolve(averageColorFromSource(img, 0, 0, img.naturalWidth || img.width, img.naturalHeight || img.height));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to decode portrait image'));
    img.src = dataUrl;
  });
}
