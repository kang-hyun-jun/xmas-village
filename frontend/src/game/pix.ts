// Tiny pixel-art canvas: draw into a grid of colors, auto-outline, export to canvas.
export type Col = string | null;

export const OUTLINE = '#24161f';

export class Pix {
  d: Col[];
  constructor(public w: number, public h: number) {
    this.d = new Array(w * h).fill(null);
  }
  set(x: number, y: number, c: Col) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c;
  }
  get(x: number, y: number): Col {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.d[y * this.w + x];
  }
  rect(x: number, y: number, w: number, h: number, c: Col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  hline(x: number, y: number, w: number, c: Col) {
    return this.rect(x, y, w, 1, c);
  }
  vline(x: number, y: number, h: number, c: Col) {
    return this.rect(x, y, 1, h, c);
  }
  inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number) {
    const dx = (x + 0.5 - cx) / rx;
    const dy = (y + 0.5 - cy) / ry;
    return dx * dx + dy * dy <= 1;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Col) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++)
        if (this.inEllipse(x, y, cx, cy, rx, ry)) this.set(x, y, c);
    return this;
  }
  /** Filled ellipse with a lower-right shadow crescent and optional top-left highlight. */
  ball(cx: number, cy: number, rx: number, ry: number, base: string, shade: string, light?: string) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        if (!this.inEllipse(x, y, cx, cy, rx, ry)) continue;
        const lit = this.inEllipse(x, y, cx - rx * 0.18, cy - ry * 0.18, rx, ry);
        this.set(x, y, lit ? base : shade);
      }
    if (light) this.ellipse(cx - rx * 0.4, cy - ry * 0.45, Math.max(1, rx * 0.28), Math.max(0.8, ry * 0.2), light);
    return this;
  }
  /** Isoceles triangle (tree tier), apex at (cx, top), base width bw at bottom. */
  tri(cx: number, top: number, bottom: number, bw: number, c: Col) {
    const h = bottom - top;
    for (let y = top; y <= bottom; y++) {
      const half = ((y - top + 1) / (h + 1)) * (bw / 2);
      for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) this.set(x, y, c);
    }
    return this;
  }
  /** Add a 1px outline around all filled pixels (into empty pixels only). */
  outline(c: string = OUTLINE, diag = false) {
    const src = this.d.slice();
    const filled = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < this.w && y < this.h && src[y * this.w + x] !== null;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x] !== null) continue;
        if (
          filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ||
          (diag && (filled(x - 1, y - 1) || filled(x + 1, y - 1) || filled(x - 1, y + 1) || filled(x + 1, y + 1)))
        )
          this.d[y * this.w + x] = c;
      }
    return this;
  }
  /** Replace color a with b only where currently set. */
  speckle(rand: () => number, chance: number, c: string, onlyOver?: string) {
    for (let i = 0; i < this.d.length; i++) {
      if (this.d[i] === null) continue;
      if (onlyOver && this.d[i] !== onlyOver) continue;
      if (rand() < chance) this.d[i] = c;
    }
    return this;
  }
  canvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.d.length; i++) {
      const c = this.d[i];
      if (!c) continue;
      const [r, g, b, a] = hex(c);
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}

const hexCache = new Map<string, [number, number, number, number]>();
function hex(c: string): [number, number, number, number] {
  let v = hexCache.get(c);
  if (v) return v;
  let s = c.replace('#', '');
  if (s.length === 3) s = s.split('').map((ch) => ch + ch).join('');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  const a = s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255;
  v = [r, g, b, a];
  hexCache.set(c, v);
  return v;
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function flipX(src: HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  const ctx = cv.getContext('2d')!;
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return cv;
}
