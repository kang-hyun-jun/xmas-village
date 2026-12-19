// Tiles and props, all drawn in code following DESIGN_GUIDE.md.
import { Pix, rng, OUTLINE, flipX } from './pix';
import { sheetSprite, type SheetName } from './sheet';

export const T = 16;

// ---------- palette ----------
const C = {
  red: '#d8333a', redD: '#9e1f2b', redL: '#ef5a5a',
  white: '#f4f1ea', whiteD: '#c9d3e0', snow: '#e8eef7', snowD: '#c4d0e2', snowS: '#ffffff',
  green: '#2f7a3f', greenL: '#4fa35a', greenD: '#1c4f2c',
  gold: '#f5c33b', goldD: '#b8861d', glow: '#ffd866',
  wood: '#b5733a', woodD: '#8e5a2e', woodL: '#c98a4b', woodDD: '#6b3f22',
  brick: '#a0523a', brickD: '#6e3427', brickL: '#b8664a',
  stone: '#9aa0ac', stoneD: '#6b7180', stoneL: '#bfc4cf',
  navy: '#1e2235', glass: '#2b3a66', glassL: '#4a62a0',
  cream: '#efe6d2', creamD: '#d6c8a8',
  iron: '#2b2b3d', ironL: '#4a4a63',
  purple: '#2a2445', purpleL: '#3b3363', neonP: '#ff5fd2', neonC: '#5ff4ff',
};
export const COLORS = C;

// ---------- tiles ----------
type TileFn = (p: Pix, r: () => number) => void;
const tileFns: Record<string, TileFn> = {
  void: (p) => p.rect(0, 0, 16, 16, '#0e0f1a'),
  wood: (p, r) => plank(p, r, C.wood, C.woodD, C.woodL),
  cafe: (p, r) => plank(p, r, C.woodL, C.wood, '#dba061'),
  darkwood: (p, r) => plank(p, r, '#5a3a2a', '#3e281e', '#6e4a36'),
  brick: (p, r) => brick(p, r, C.brick, C.brickD, C.brickL),
  djwall: (p, r) => brick(p, r, C.purple, '#1a1630', C.purpleL),
  walltop: (p) => { p.rect(0, 0, 16, 16, '#3b2430'); p.hline(0, 15, 16, '#2a1822'); },
  djtop: (p) => { p.rect(0, 0, 16, 16, '#17142a'); },
  snow: (p, r) => {
    p.rect(0, 0, 16, 16, C.snow);
    p.speckle(r, 0.06, C.snowD);
    p.speckle(r, 0.02, C.snowS);
    if (r() < 0.3) { const x = Math.floor(r() * 12) + 2, y = Math.floor(r() * 12) + 2; p.hline(x, y, 3, C.snowD); }
  },
  path: (p, r) => cobble(p, r, '#aeb0bf', '#7d8093', '#d4d6e0', true),
  plaza: (p, r) => cobble(p, r, '#c2c4d0', '#8d90a3', '#e2e4ec', true),
  stone: (p, r) => cobble(p, r, C.stone, C.stoneD, C.stoneL, false),
  dj: (p) => { p.rect(0, 0, 16, 16, '#1d1a33'); p.hline(0, 0, 16, '#2a2648'); p.vline(0, 0, 16, '#2a2648'); },
  dance: (p) => { p.rect(0, 0, 16, 16, '#26214a'); p.rect(1, 1, 14, 14, '#2f2960'); },
  doormat: (p) => { p.rect(0, 0, 16, 16, C.wood); p.rect(1, 3, 14, 10, '#7a2b2b'); p.rect(2, 4, 12, 8, '#9e3a34'); },
  ice: (p, r) => { p.rect(0, 0, 16, 16, '#bfe4f5'); p.speckle(r, 0.05, '#e6f7ff'); },
  // cozy cafe: warm planks + vertical wood-panel walls
  cafe2: (p, r) => plank(p, r, '#a8683a', '#7e4a26', '#bf7d48'),
  woodwall: (p, r) => {
    p.rect(0, 0, 16, 16, '#6e4128');
    for (const x of [0, 5, 10, 15]) p.vline(x, 0, 16, '#4e2c1a');
    for (const x of [1, 6, 11]) p.vline(x, 0, 16, '#84522f');
    p.hline(0, 13, 16, '#4e2c1a'); p.hline(0, 14, 16, '#8e5a34'); p.hline(0, 15, 16, '#5a341f');
    p.speckle(r, 0.03, '#5a341f', '#6e4128');
  },
  cafetop: (p) => { p.rect(0, 0, 16, 16, '#3a2216'); p.hline(0, 15, 16, '#2a170e'); },
  // town tree platform
  brickfloor: (p, r) => brick(p, r, '#e3a3a0', '#b07574', '#f3c4bf'),
  // ice rink: glossy ice with skate scratches, white boards with a blue band
  rinkice: (p, r) => {
    p.rect(0, 0, 16, 16, '#dcf4ff');
    p.speckle(r, 0.05, '#f2fbff');
    p.speckle(r, 0.012, '#c2e6f6');
    if (r() < 0.45) { const x = Math.floor(r() * 10), y = Math.floor(r() * 14); for (let i = 0; i < 5; i++) p.set(x + i, y + (i > 2 ? 1 : 0), '#c9ebf9'); }
    if (r() < 0.25) { const x = Math.floor(r() * 12) + 2, y = Math.floor(r() * 12) + 2; p.set(x, y, '#ffffff'); p.set(x + 1, y, '#ffffff'); }
  },
  board: (p) => {
    p.rect(0, 0, 16, 16, '#f2f6fb');
    p.hline(0, 0, 16, '#d8333a'); p.hline(0, 1, 16, '#ef5a5a');
    p.rect(0, 7, 16, 3, '#3a7ab8'); p.hline(0, 7, 16, '#5b9ad9');
    p.hline(0, 14, 16, '#c9d3e0'); p.hline(0, 15, 16, '#9aa8bf');
    p.vline(15, 2, 12, '#dfe6ef');
  },
  boardV: (p) => {
    p.rect(0, 0, 16, 16, '#f2f6fb');
    p.vline(0, 0, 16, '#9aa8bf'); p.vline(15, 0, 16, '#9aa8bf');
    p.rect(6, 0, 4, 16, '#3a7ab8'); p.vline(6, 0, 16, '#5b9ad9');
    p.vline(2, 0, 16, '#d8333a'); p.vline(13, 0, 16, '#d8333a');
    p.hline(1, 15, 14, '#dfe6ef');
  },
};

function plank(p: Pix, r: () => number, base: string, dark: string, light: string) {
  p.rect(0, 0, 16, 16, base);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    p.hline(0, y + 3, 16, dark);
    p.hline(0, y, 16, light);
    const seam = (row * 7 + Math.floor(r() * 3) * 5) % 16;
    p.vline(seam, y, 3, dark);
  }
  p.speckle(r, 0.03, dark, base);
}
function brick(p: Pix, r: () => number, base: string, mortar: string, light: string) {
  p.rect(0, 0, 16, 16, mortar);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const off = row % 2 ? 4 : 0;
    for (let bx = -8; bx < 16; bx += 8) {
      const x0 = bx + off;
      p.rect(x0, y, 7, 3, base);
      p.hline(x0, y, 7, light);
    }
  }
  p.speckle(r, 0.04, mortar, base);
}
function cobble(p: Pix, r: () => number, base: string, dark: string, light: string, snowy: boolean) {
  p.rect(0, 0, 16, 16, dark);
  const stones = [[1, 1, 6, 5], [8, 1, 7, 4], [1, 7, 4, 4], [6, 6, 5, 5], [12, 6, 3, 5], [1, 12, 7, 3], [9, 12, 6, 3]];
  for (const [x, y, w, h] of stones) {
    p.rect(x, y, w, h, base);
    p.hline(x, y, w, light);
  }
  if (snowy) p.speckle(r, 0.05, C.snow);
}

const tileCache = new Map<string, HTMLCanvasElement>();
export function tileSprite(name: string, variant: number) {
  const key = `${name}|${variant % 4}`;
  let c = tileCache.get(key);
  if (c) return c;
  const p = new Pix(16, 16);
  (tileFns[name] ?? tileFns.void)(p, rng(variant % 4 * 977 + name.length * 131 + 7));
  c = p.canvas();
  tileCache.set(key, c);
  return c;
}

// ---------- props ----------
export interface Light { x: number; y: number; r: number; color: string; flicker?: boolean }
export interface PropDef {
  w: number;
  h: number;
  frames: HTMLCanvasElement[];
  fps?: number;
  /** Solid rect relative to prop top-left, in px. */
  solid?: [number, number, number, number];
  /** floor props are drawn under entities; others are y-sorted by their bottom. */
  layer?: 'floor' | 'normal';
  /** y offset from top used for sorting (default h). */
  sortY?: number;
  lights?: Light[];
  /** ground shadow half-width under the prop's base (px) */
  shadow?: number;
}

type Maker = () => PropDef;
const makers: Record<string, Maker> = {};
const propCache = new Map<string, PropDef>();
export function prop(kind: string): PropDef {
  let d = propCache.get(kind);
  if (!d) {
    const m = makers[kind];
    if (!m) throw new Error('unknown prop ' + kind);
    d = m();
    propCache.set(kind, d);
  }
  return d;
}

const one = (p: Pix, outline = true) => (outline ? p.outline() : p).canvas();

// --- small tree / pine helpers ---
function pine(p: Pix, cx: number, top: number, w: number, tiers: number, tierH: number, snow: boolean) {
  for (let i = 0; i < tiers; i++) {
    const t = top + i * (tierH - 2);
    const bw = w * (0.45 + (0.55 * (i + 1)) / tiers);
    p.tri(cx, t, t + tierH, bw, C.green);
    // shade right half
    for (let y = t; y <= t + tierH; y++)
      for (let x = Math.round(cx); x < cx + bw / 2; x++) if (p.get(x, y) === C.green && (x + y) % 5 !== 0) p.set(x, y, C.greenD);
    // highlight left edge
    for (let y = t + 1; y <= t + tierH; y += 2) {
      const half = ((y - t + 1) / (tierH + 1)) * (bw / 2);
      p.set(Math.round(cx - half) + 1, y, C.greenL);
    }
    if (snow) {
      const half = bw / 2;
      for (let x = Math.round(cx - half); x < cx + half; x++) {
        const yy = t + tierH - (Math.abs(x - cx) < half - 1 ? 1 : 0);
        if (p.get(x, yy)) { p.set(x, yy, C.snow); if ((x * 7) % 3 === 0) p.set(x, yy - 1, C.snowS); }
      }
      p.set(Math.round(cx), t, C.snowS);
      p.set(Math.round(cx) - 1, t + 1, C.snow);
    }
  }
}

makers.pine = () => {
  const p = new Pix(32, 48);
  p.rect(14, 40, 4, 6, C.woodDD);
  pine(p, 16, 2, 28, 4, 12, true);
  return { w: 32, h: 48, frames: [one(p)], solid: [10, 38, 12, 8] };
};
makers.pineSmall = () => {
  const p = new Pix(22, 32);
  p.rect(10, 27, 3, 4, C.woodDD);
  pine(p, 11, 2, 19, 3, 10, true);
  return { w: 22, h: 32, frames: [one(p)], solid: [6, 24, 10, 7] };
};

function decoTree(w: number, h: number, stage: number, frame: number) {
  // stage 0: plain snowy, 1: lights, 2: lights + ornaments + star
  const p = new Pix(w, h);
  const cx = w / 2;
  const potH = Math.round(h * 0.12);
  p.rect(Math.round(cx - w * 0.06), h - potH - 4, Math.round(w * 0.12), 5, C.woodDD);
  p.rect(Math.round(cx - w * 0.14), h - potH, Math.round(w * 0.28), potH - 1, C.red);
  p.hline(Math.round(cx - w * 0.14), h - potH, Math.round(w * 0.28), C.redL);
  p.hline(Math.round(cx - w * 0.14), h - 2, Math.round(w * 0.28), C.redD);
  const top = Math.round(h * 0.1);
  const tiers = h > 80 ? 5 : 3;
  const tierH = Math.round((h - potH - 6 - top) / (tiers * 0.72));
  pine(p, cx, top, w * 0.95, tiers, tierH, stage === 0);
  const r = rng(w * 31 + h);
  const bulbs = ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a', '#ff9af0'];
  if (stage >= 1) {
    // light strings (diagonal garlands)
    const n = h > 80 ? 7 : 4;
    for (let i = 1; i <= n; i++) {
      const y0 = top + (i * (h - potH - top)) / (n + 1);
      for (let x = 0; x < w; x += 3) {
        const y = Math.round(y0 + (x - cx) * 0.18);
        if (p.get(x, y) === C.green || p.get(x, y) === C.greenD || p.get(x, y) === C.greenL) {
          const idx = (x / 3 + i + frame) % bulbs.length;
          p.set(x, y, bulbs[Math.floor(idx)]);
        }
      }
    }
  }
  if (stage >= 2) {
    for (let i = 0; i < (h > 80 ? 22 : 6); i++) {
      const x = Math.floor(r() * w), y = Math.floor(top + 6 + r() * (h - potH - top - 10));
      const g = p.get(x, y);
      if (g === C.green || g === C.greenD) {
        const col = r() < 0.5 ? C.red : C.gold;
        p.set(x, y, col); p.set(x + 1, y, col); p.set(x, y + 1, col); p.set(x + 1, y + 1, col === C.red ? C.redD : C.goldD);
      }
    }
    // star
    const s = h > 80 ? 5 : 3;
    const sy = top - (h > 80 ? 2 : 1);
    p.vline(Math.round(cx), sy - s, s * 2 + 1, C.gold);
    p.hline(Math.round(cx) - s, sy, s * 2 + 1, C.gold);
    p.rect(Math.round(cx) - 1, sy - 1, 3, 3, frame % 2 ? '#fff6c8' : C.gold);
  }
  return one(p);
}
makers.xmasTree = () => ({
  w: 34, h: 52, frames: [0, 1, 2, 3, 4].map((f) => decoTree(34, 52, 2, f)), fps: 3,
  solid: [8, 40, 18, 10], lights: [{ x: 17, y: 28, r: 40, color: '#ffcf70' }],
});
for (const st of [0, 1, 2]) {
  makers['bigTree' + st] = () => ({
    w: 112, h: 156, frames: (st === 0 ? [0] : [0, 1, 2, 3, 4]).map((f) => decoTree(112, 156, st, f)), fps: 3,
    solid: [30, 120, 52, 34], lights: st === 0 ? [{ x: 56, y: 80, r: 70, color: '#cfe2ff' }] : [{ x: 56, y: 80, r: 110, color: '#ffcf70' }],
  });
}

makers.lamp = () => {
  const p = new Pix(14, 46);
  p.rect(5, 40, 4, 5, C.iron); p.rect(4, 44, 6, 2, C.iron);
  p.vline(6, 12, 30, C.iron); p.vline(7, 12, 30, C.ironL);
  p.rect(3, 4, 8, 9, C.iron);
  p.rect(4, 6, 6, 6, C.glow); p.rect(5, 7, 2, 2, '#fff6c8');
  p.tri(7, 0, 4, 12, C.iron);
  p.hline(3, 0, 8, C.snow); p.hline(4, 1, 6, C.snow);
  // wreath on pole
  p.ellipse(7, 20, 3, 3, C.green); p.set(6, 19, C.red); p.set(8, 21, C.red); p.rect(6, 23, 3, 2, C.red);
  return { w: 14, h: 46, frames: [one(p)], solid: [3, 40, 8, 6], lights: [{ x: 7, y: 9, r: 50, color: '#ffd27a', flicker: true }] };
};

makers.bench = () => {
  const p = new Pix(32, 18);
  p.rect(2, 2, 28, 3, C.woodD); p.rect(2, 6, 28, 3, C.wood); p.rect(2, 10, 28, 3, C.wood);
  p.hline(2, 10, 28, C.woodL);
  p.rect(4, 13, 2, 4, C.iron); p.rect(26, 13, 2, 4, C.iron);
  p.hline(2, 1, 28, C.snow); p.hline(3, 9, 26, C.snow);
  return { w: 32, h: 18, frames: [one(p)], solid: [2, 6, 28, 12] };
};

makers.snowman = () => {
  const p = new Pix(22, 30);
  p.ball(11, 22, 7, 6, C.snow, C.snowD); p.ball(11, 12, 5, 4.5, C.snow, C.snowD);
  p.rect(6, 4, 10, 2, C.iron); p.rect(8, 0, 6, 4, C.iron); p.hline(8, 3, 6, C.red);
  p.set(9, 10, OUTLINE); p.set(13, 10, OUTLINE);
  p.hline(11, 12, 3, '#f08a2c');
  p.hline(6, 15, 10, C.red); p.rect(13, 16, 2, 4, C.red); p.set(13, 19, C.white);
  p.set(11, 20, OUTLINE); p.set(11, 23, OUTLINE);
  p.set(3, 13, C.woodDD); p.set(4, 14, C.woodDD); p.set(5, 15, C.woodDD);
  p.set(18, 13, C.woodDD); p.set(17, 14, C.woodDD); p.set(16, 15, C.woodDD);
  return { w: 22, h: 30, frames: [one(p)], solid: [4, 20, 14, 10] };
};

makers.fence = () => {
  const p = new Pix(16, 18);
  p.rect(0, 7, 16, 2, C.wood); p.rect(0, 12, 16, 2, C.wood);
  for (const x of [2, 11]) { p.rect(x, 3, 3, 14, C.woodL); p.vline(x + 2, 3, 14, C.woodD); p.hline(x, 2, 3, C.snow); }
  p.hline(0, 6, 16, C.snow);
  return { w: 16, h: 18, frames: [one(p, false)], solid: [0, 10, 16, 8] };
};

makers.bush = () => {
  const p = new Pix(32, 18);
  p.ball(9, 11, 8, 6, C.green, C.greenD); p.ball(22, 11, 9, 6.5, C.green, C.greenD); p.ball(16, 9, 7, 6, C.greenL, C.green);
  for (let x = 2; x < 30; x++) for (let y = 0; y < 18; y++) if (p.get(x, y)) { p.set(x, y, C.snow); p.set(x, y + 1, (x % 4) ? C.snow : C.snowD); break; }
  p.set(8, 12, C.red); p.set(20, 13, C.red); p.set(25, 10, C.red);
  return { w: 32, h: 18, frames: [one(p)], solid: [2, 8, 28, 10] };
};

makers.gifts = () => {
  const p = new Pix(28, 18);
  const box = (x: number, y: number, w: number, h: number, c: string, d: string, rib: string) => {
    p.rect(x, y, w, h, c); p.vline(x + w - 1, y, h, d); p.vline(x + Math.floor(w / 2), y, h, rib); p.hline(x, y + 2, w, rib);
    p.set(x + Math.floor(w / 2) - 1, y - 1, rib); p.set(x + Math.floor(w / 2) + 1, y - 1, rib);
  };
  box(1, 7, 10, 10, C.red, C.redD, C.gold);
  box(10, 3, 9, 14, '#2f7a3f', '#1c4f2c', C.red);
  box(18, 9, 9, 8, C.gold, C.goldD, C.red);
  return { w: 28, h: 18, frames: [one(p)], solid: [1, 8, 26, 10] };
};

makers.plant = () => {
  const p = new Pix(18, 28);
  p.rect(5, 19, 8, 8, '#c46a3a'); p.hline(4, 19, 10, '#dd8450'); p.vline(12, 20, 7, '#9a4c28');
  const leaf = (cx: number, cy: number, rx: number, ry: number) => p.ball(cx, cy, rx, ry, C.greenL, C.green);
  leaf(5, 12, 4, 3); leaf(13, 10, 4, 3); leaf(9, 6, 3.5, 4); leaf(9, 15, 4, 3); leaf(4, 5, 2.5, 2);
  return { w: 18, h: 28, frames: [one(p)], solid: [4, 18, 10, 10] };
};

// --- indoor furniture ---
function fireFrame(f: number) {
  const p = new Pix(18, 14);
  const r = rng(f * 991 + 3);
  for (let x = 1; x < 17; x++) {
    const hgt = 5 + Math.floor(r() * 7) + (x > 5 && x < 13 ? 2 : 0);
    for (let y = 13; y > 13 - hgt; y--) {
      const t = (13 - y) / hgt;
      p.set(x, y, t < 0.35 ? '#fff1a8' : t < 0.7 ? '#ffb13b' : '#e8542a');
    }
  }
  return p;
}
makers.fireplace = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 4; f++) {
    const p = new Pix(48, 46);
    // stone frame
    p.rect(2, 10, 44, 34, C.stone);
    const r = rng(42);
    for (let y = 10; y < 44; y += 5) for (let x = 2 + ((y / 5) % 2) * 4; x < 46; x += 8) { p.rect(x, y, 7, 4, r() < 0.5 ? C.stoneL : C.stone); p.hline(x, y + 4, 7, C.stoneD); }
    // mantel
    p.rect(0, 6, 48, 5, C.woodDD); p.hline(0, 6, 48, C.woodD);
    // opening
    p.rect(10, 20, 28, 24, '#2a1416'); p.rect(12, 22, 24, 22, '#3a1a18');
    // logs
    p.rect(13, 40, 22, 3, C.woodDD); p.rect(15, 38, 18, 2, C.woodD);
    const fire = fireFrame(f);
    for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) { const c = fire.get(x, y); if (c) p.set(15 + x, 25 + y, c); }
    // garland + stockings
    for (let x = 0; x < 48; x++) { p.set(x, 5 + (x % 6 < 3 ? 0 : 1), C.green); if (x % 6 === 2) p.set(x, 5, C.red); if (x % 12 === 8) p.set(x, 6, C.glow); }
    for (const sx of [6, 38]) { p.rect(sx, 11, 4, 2, C.white); p.rect(sx, 13, 4, 5, C.red); p.rect(sx, 18, 6, 2, C.red); }
    // candle
    p.rect(23, 1, 2, 5, C.white); p.set(23, 0, f % 2 ? C.glow : '#ffb13b');
    p.outline();
    frames.push(p.canvas());
  }
  return { w: 48, h: 46, frames, fps: 6, solid: [0, 26, 48, 20], lights: [{ x: 24, y: 34, r: 90, color: '#ff9a3a', flicker: true }] };
};

makers.sofa = () => {
  const p = new Pix(40, 26);
  p.rect(3, 2, 34, 12, C.red); p.hline(3, 2, 34, C.redL);
  p.rect(1, 8, 6, 16, C.redD); p.rect(33, 8, 6, 16, C.redD); p.hline(1, 8, 6, C.red); p.hline(33, 8, 6, C.red);
  p.rect(7, 13, 26, 8, C.red); p.hline(7, 13, 26, C.redL); p.vline(20, 13, 8, C.redD);
  p.rect(7, 21, 26, 3, C.redD);
  p.rect(2, 24, 2, 2, C.woodDD); p.rect(36, 24, 2, 2, C.woodDD);
  p.rect(9, 5, 7, 6, C.white); p.rect(10, 6, 5, 4, '#7ab06a'); // cushion
  return { w: 40, h: 26, frames: [one(p)], solid: [1, 8, 38, 18] };
};
makers.armchair = () => {
  const p = new Pix(22, 24);
  p.rect(3, 2, 16, 12, C.red); p.hline(3, 2, 16, C.redL);
  p.rect(1, 8, 4, 14, C.redD); p.rect(17, 8, 4, 14, C.redD);
  p.rect(5, 12, 12, 8, C.red); p.hline(5, 12, 12, C.redL); p.rect(5, 20, 12, 2, C.redD);
  return { w: 22, h: 24, frames: [one(p)], solid: [1, 8, 20, 16] };
};
makers.rug = () => {
  const p = new Pix(72, 40);
  p.ellipse(36, 20, 35, 19, '#b8323a'); p.ellipse(36, 20, 32, 16.5, C.cream); p.ellipse(36, 20, 26, 12, C.creamD); p.ellipse(36, 20, 24, 10.5, C.cream);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.set(36 + Math.cos(a) * 29, 20 + Math.sin(a) * 14.5, C.green); }
  return { w: 72, h: 40, frames: [p.canvas()], layer: 'floor' };
};
makers.bookshelf = () => {
  const p = new Pix(32, 42);
  p.rect(0, 0, 32, 42, C.woodDD); p.rect(2, 2, 28, 38, '#4a2c1c');
  const r = rng(77);
  const cols = [C.red, '#3a62a8', C.green, C.gold, '#8e5a9e', C.cream];
  for (const sy of [3, 15, 27]) {
    let x = 3;
    while (x < 29) { const w = 2 + Math.floor(r() * 2), h = 7 + Math.floor(r() * 4); p.rect(x, sy + 11 - h, w, h, cols[Math.floor(r() * cols.length)]); x += w; }
    p.rect(2, sy + 11, 28, 2, C.woodD);
  }
  p.rect(5, 0, 24, 1, C.green); p.set(10, 0, C.red); p.set(20, 0, C.red);
  return { w: 32, h: 42, frames: [one(p)], solid: [0, 26, 32, 16] };
};
makers.window = () => {
  const p = new Pix(36, 28);
  p.rect(0, 0, 36, 28, C.woodD); p.rect(2, 2, 32, 22, C.glass);
  const r = rng(9);
  for (let i = 0; i < 22; i++) p.set(2 + r() * 32, 2 + r() * 20, C.snowS);
  p.tri(9, 10, 22, 10, C.greenD); p.tri(26, 8, 22, 12, C.greenD);
  p.rect(2, 20, 32, 4, C.snow);
  p.vline(17, 2, 22, C.woodD); p.vline(18, 2, 22, C.woodD); p.hline(2, 12, 32, C.woodD);
  p.rect(0, 24, 36, 4, C.woodL); p.hline(0, 24, 36, C.snow);
  return { w: 36, h: 28, frames: [one(p)], solid: [0, 0, 0, 0], layer: 'floor' };
};
makers.counter = () => {
  const p = new Pix(80, 30);
  p.rect(0, 4, 80, 6, C.woodL); p.hline(0, 4, 80, '#dba061');
  p.rect(0, 10, 80, 20, C.woodD); for (let x = 6; x < 80; x += 12) p.vline(x, 12, 16, C.woodDD);
  // register + laptop + cups
  p.rect(6, 0, 10, 5, C.ironL); p.rect(7, 1, 8, 2, '#8bd18b');
  p.rect(58, 1, 8, 4, C.white); p.rect(66, 2, 2, 2, C.white); p.rect(70, 1, 6, 4, C.red);
  for (let x = 0; x < 80; x++) if (x % 7 === 3) p.set(x, 10, C.glow);
  return { w: 80, h: 30, frames: [one(p)], solid: [0, 6, 80, 24] };
};
makers.cakeCase = () => {
  const p = new Pix(52, 32);
  p.rect(0, 0, 52, 32, C.woodDD); p.rect(2, 2, 48, 24, '#cfe8f2'); p.rect(3, 3, 46, 22, '#e6f4fa');
  const cakes = [[C.cream, C.red], ['#7a4a2a', C.white], ['#f2a6c0', C.red], [C.cream, '#7ab06a']];
  for (let row = 0; row < 2; row++) {
    p.hline(3, 13 + row * 11, 46, C.stoneD);
    for (let i = 0; i < 5; i++) {
      const [a, b] = cakes[(i + row) % 4];
      const x = 5 + i * 9, y = 7 + row * 11;
      p.rect(x, y, 7, 5, a); p.hline(x, y, 7, C.white); p.set(x + 3, y - 1, b);
    }
  }
  p.rect(0, 26, 52, 6, C.woodD);
  return { w: 52, h: 32, frames: [one(p)], solid: [0, 8, 52, 24] };
};
makers.espresso = () => {
  const p = new Pix(22, 26);
  p.rect(1, 4, 20, 18, '#b9bec8'); p.hline(1, 4, 20, '#e2e6ee'); p.rect(3, 6, 16, 4, C.ironL);
  p.rect(5, 12, 12, 6, '#2b2b3d'); p.rect(7, 16, 3, 2, C.white); p.rect(12, 16, 3, 2, C.white);
  p.rect(0, 22, 22, 4, C.woodD); p.rect(6, 0, 10, 4, C.ironL); p.set(4, 7, '#ff5a5a'); p.set(6, 7, '#8bd18b');
  return { w: 22, h: 26, frames: [one(p)], solid: [0, 14, 22, 12] };
};
makers.menuBoard = () => {
  const p = new Pix(30, 22);
  p.rect(0, 0, 30, 22, C.woodD); p.rect(2, 2, 26, 18, '#24302a');
  for (let i = 0; i < 4; i++) { p.hline(5, 6 + i * 4, 12 + (i % 2) * 4, '#e8eef7'); p.hline(22, 6 + i * 4, 3, C.glow); }
  return { w: 30, h: 22, frames: [one(p)], layer: 'floor' };
};
makers.table = () => {
  const p = new Pix(26, 24);
  p.ellipse(13, 7, 12, 6, C.woodL); p.ellipse(13, 6, 11, 4.6, '#dba061');
  p.rect(12, 12, 3, 9, C.woodDD); p.rect(8, 21, 11, 2, C.woodDD);
  p.rect(14, 2, 4, 4, C.white); p.set(18, 3, C.white); p.set(15, 2, '#7a4a2a');
  p.rect(6, 4, 2, 3, C.red); p.set(6, 3, C.green);
  return { w: 26, h: 24, frames: [one(p)], solid: [3, 10, 20, 14] };
};
function chair(cushion: string, dark: string) {
  const p = new Pix(16, 20);
  p.rect(2, 0, 12, 9, cushion); p.hline(2, 0, 12, '#ffffff55'); p.vline(13, 0, 9, dark);
  p.rect(1, 9, 14, 5, cushion); p.hline(1, 13, 14, dark);
  p.rect(2, 14, 2, 5, C.woodDD); p.rect(12, 14, 2, 5, C.woodDD);
  return p;
}
makers.chairY = () => ({ w: 16, h: 20, frames: [one(chair('#e8b83a', '#b8861d'))], solid: [1, 10, 14, 10] });
makers.chairG = () => ({ w: 16, h: 20, frames: [one(chair('#5f8f4a', '#3f6a30'))], solid: [1, 10, 14, 10] });
makers.chairR = () => ({ w: 16, h: 20, frames: [one(chair('#b8323a', '#7e1f28'))], solid: [1, 10, 14, 10] });
makers.lampStand = () => {
  const p = new Pix(14, 34);
  p.tri(7, 0, 8, 14, '#f2d48a'); p.hline(0, 8, 14, '#d6a64a');
  p.vline(6, 9, 22, C.iron); p.rect(3, 31, 8, 2, C.iron);
  return { w: 14, h: 34, frames: [one(p)], solid: [3, 28, 8, 6], lights: [{ x: 7, y: 6, r: 48, color: '#ffd27a' }] };
};
makers.garland = () => {
  const p = new Pix(32, 8);
  for (let x = 0; x < 32; x++) { const y = 1 + Math.round(Math.sin((x / 32) * Math.PI) * 4); p.set(x, y, C.green); p.set(x, y + 1, C.greenD); if (x % 5 === 2) p.set(x, y + 2, ['#ff5a5a', '#ffd866', '#5fd1ff'][x % 3]); }
  return { w: 32, h: 8, frames: [p.canvas()], layer: 'floor' };
};
makers.wreath = () => {
  const p = new Pix(18, 18);
  p.ellipse(9, 9, 7, 7, C.green); p.ellipse(9, 9, 3.5, 3.5, null);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.set(9 + Math.cos(a) * 5.5, 9 + Math.sin(a) * 5.5, i % 2 ? C.red : C.greenL); }
  p.rect(7, 13, 4, 3, C.red); p.set(6, 16, C.red); p.set(11, 16, C.red);
  return { w: 18, h: 18, frames: [one(p)], layer: 'floor' };
};

// --- DJ room ---
makers.djBooth = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 4; f++) {
    const p = new Pix(80, 34);
    p.rect(0, 8, 80, 26, '#1a1630'); p.rect(0, 6, 80, 4, '#3b3363');
    for (let x = 2; x < 78; x += 4) p.set(x, 30, [C.neonP, C.neonC, C.glow][(x / 4 + f) % 3]);
    p.hline(0, 20, 80, [C.neonP, C.neonC][f % 2]);
    // turntables
    for (const tx of [14, 56]) { p.ellipse(tx, 6, 8, 3.2, '#111'); p.ellipse(tx, 6, 2, 1, C.red); p.set(tx + ((f % 2) ? 3 : -3), 5, '#555'); }
    // mixer
    p.rect(30, 1, 20, 6, C.ironL); for (let i = 0; i < 5; i++) p.vline(32 + i * 4, 2, 4 - ((i + f) % 3), C.neonC);
    frames.push(one(p));
  }
  return { w: 80, h: 34, frames, fps: 4, solid: [0, 8, 80, 26], lights: [{ x: 40, y: 20, r: 70, color: '#ff5fd2' }] };
};
makers.speaker = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(20, 36);
    p.rect(0, 0, 20, 36, '#15121f'); p.rect(1, 1, 18, 34, '#221d33');
    p.ellipse(10, 9, 5, 5, '#0b0a12'); p.ellipse(10, 9, 2, 2, C.ironL);
    p.ellipse(10, 25, f ? 7.5 : 7, f ? 7.5 : 7, '#0b0a12'); p.ellipse(10, 25, 3, 3, C.ironL);
    frames.push(one(p));
  }
  return { w: 20, h: 36, frames, fps: 4, solid: [0, 18, 20, 18] };
};
makers.neonSign = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(48, 14);
    const c = f ? C.neonP : '#c84aa8';
    // ♪ shapes
    p.rect(3, 9, 4, 3, c); p.vline(6, 2, 8, c); p.hline(6, 2, 5, c);
    p.rect(39, 9, 4, 3, C.neonC); p.vline(42, 2, 8, C.neonC); p.hline(42, 2, 4, C.neonC);
    for (let x = 14; x < 34; x++) p.set(x, 7 + Math.round(Math.sin(x / 2 + f) * 3), f ? C.neonC : C.neonP);
    frames.push(p.canvas());
  }
  return { w: 48, h: 14, frames, fps: 2, layer: 'floor', lights: [{ x: 24, y: 7, r: 40, color: '#ff5fd2' }] };
};
makers.beanbag = () => {
  const p = new Pix(22, 16);
  p.ball(11, 9, 10, 6.5, '#5f4bb8', '#3d2f80', '#8a78e0');
  return { w: 22, h: 16, frames: [one(p)], solid: [2, 5, 18, 11] };
};

// --- outdoor buildings (facades) ---
function roofSnow(p: Pix, x: number, y: number, w: number) {
  for (let i = 0; i < w; i++) { p.set(x + i, y, C.snowS); p.set(x + i, y + 1, C.snow); if ((i * 7) % 5 === 0) p.set(x + i, y + 2, C.snow); }
}
function glowWindow(p: Pix, x: number, y: number, w: number, h: number) {
  p.rect(x - 1, y - 1, w + 2, h + 2, C.woodDD);
  p.rect(x, y, w, h, '#ffcf70'); p.rect(x, y, w, 2, '#fff1a8');
  p.vline(x + Math.floor(w / 2), y, h, C.woodDD); p.hline(x, y + Math.floor(h / 2), w, C.woodDD);
  p.hline(x - 1, y + h + 1, w + 2, C.snow);
}
function door(p: Pix, x: number, y: number, w: number, h: number, color: string) {
  p.rect(x, y, w, h, color); p.rect(x + 2, y + 2, w - 4, h - 2, C.woodDD);
  p.rect(x + 3, y + 3, w - 6, h - 4, color); p.set(x + w - 4, y + Math.floor(h / 2), C.gold);
  // wreath
  p.ellipse(x + w / 2, y + 7, 3.5, 3.5, C.green); p.ellipse(x + w / 2, y + 7, 1.5, 1.5, color); p.set(x + w / 2, y + 10, C.red);
}
makers.cabin = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(128, 104);
    // logs wall
    for (let y = 40; y < 102; y += 5) { p.rect(6, y, 116, 5, C.wood); p.hline(6, y, 116, C.woodL); p.hline(6, y + 4, 116, C.woodD); }
    // roof
    for (let y = 0; y < 44; y++) { const half = 20 + y * 1.25; p.hline(Math.round(64 - half), y + 2, Math.round(half * 2), y % 4 === 3 ? C.redD : C.red); }
    for (let y = 0; y < 44; y++) { const half = 20 + y * 1.25; p.set(Math.round(64 - half), y + 2, C.snowS); p.set(Math.round(64 + half) - 1, y + 2, C.snowS); }
    for (let x = 6; x < 122; x++) { p.set(x, 2, null); }
    p.rect(44, 0, 40, 8, C.snow); p.hline(44, 0, 40, C.snowS);
    for (let x = 0; x < 128; x++) if (p.get(x, 45)) { p.set(x, 45, C.snow); p.set(x, 46, C.snow); }
    // chimney
    p.rect(92, 4, 10, 18, C.brick); p.hline(92, 4, 10, C.snow); p.hline(92, 10, 10, C.brickD);
    glowWindow(p, 18, 60, 22, 18); glowWindow(p, 88, 60, 22, 18);
    door(p, 54, 70, 20, 32, '#7a2b2b');
    // string lights along roof edge
    for (let x = 10; x < 120; x += 4) p.set(x, 48 + ((x / 4) % 2), ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a'][(x / 4 + f) % 4]);
    frames.push(one(p));
  }
  return {
    w: 128, h: 104, frames, fps: 2, solid: [6, 40, 116, 62],
    lights: [{ x: 29, y: 69, r: 44, color: '#ffcf70' }, { x: 99, y: 69, r: 44, color: '#ffcf70' }, { x: 64, y: 96, r: 40, color: '#ffcf70' }],
  };
};
/** "대화의 집": the log cabin with a green roof and a heart over the door (1:1 talks). */
makers.talkHouse = () => {
  const frames: HTMLCanvasElement[] = [];
  const heart = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(128, 104);
    for (let y = 40; y < 102; y += 5) { p.rect(6, y, 116, 5, C.wood); p.hline(6, y, 116, C.woodL); p.hline(6, y + 4, 116, C.woodD); }
    for (let y = 0; y < 44; y++) { const half = 20 + y * 1.25; p.hline(Math.round(64 - half), y + 2, Math.round(half * 2), y % 4 === 3 ? C.greenD : C.green); }
    for (let y = 0; y < 44; y++) { const half = 20 + y * 1.25; p.set(Math.round(64 - half), y + 2, C.snowS); p.set(Math.round(64 + half) - 1, y + 2, C.snowS); }
    for (let x = 6; x < 122; x++) { p.set(x, 2, null); }
    p.rect(44, 0, 40, 8, C.snow); p.hline(44, 0, 40, C.snowS);
    for (let x = 0; x < 128; x++) if (p.get(x, 45)) { p.set(x, 45, C.snow); p.set(x, 46, C.snow); }
    glowWindow(p, 18, 60, 22, 18); glowWindow(p, 88, 60, 22, 18);
    door(p, 54, 70, 20, 32, '#8a3a5a');
    // pulsing heart sign over the door
    heart.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') p.set(61 + x, 58 + y, f ? '#ff6b8a' : '#ff9ab0'); }));
    for (let x = 10; x < 120; x += 4) p.set(x, 48 + ((x / 4) % 2), ['#ff9ab0', '#ffd866', '#ff5a7a', '#ffffff'][(x / 4 + f) % 4]);
    frames.push(one(p));
  }
  return {
    w: 128, h: 104, frames, fps: 2, solid: [6, 40, 116, 62],
    lights: [{ x: 29, y: 69, r: 44, color: '#ffcf70' }, { x: 99, y: 69, r: 44, color: '#ffcf70' }, { x: 64, y: 96, r: 46, color: '#ff9ab0' }],
  };
};
makers.cafeHouse = () => {
  const p = new Pix(160, 108);
  // brick wall
  for (let y = 26; y < 106; y += 4) for (let x = 4 + ((y / 4) % 2) * 4; x < 156; x += 8) { p.rect(x, y, 7, 3, C.brick); p.hline(x, y + 3, 7, C.brickD); }
  p.rect(4, 26, 152, 80, null);
  for (let y = 26; y < 106; y++) for (let x = 4; x < 156; x++) if (!p.get(x, y)) p.set(x, y, (y % 4 === 3 || (x + ((Math.floor(y / 4) % 2) * 4)) % 8 === 7) ? C.brickD : C.brick);
  // roof
  p.rect(0, 10, 160, 18, '#4a2c1c'); p.hline(0, 10, 160, C.woodDD); roofSnow(p, 0, 8, 160);
  // awning stripes
  for (let x = 6; x < 154; x++) for (let y = 44; y < 54; y++) p.set(x, y, Math.floor((x - 6) / 8) % 2 ? C.white : C.red);
  for (let x = 6; x < 154; x += 8) { p.ellipse(x + 4, 54, 4, 2, Math.floor((x - 6) / 8) % 2 ? C.white : C.red); }
  roofSnow(p, 6, 42, 148);
  // windows
  for (const wx of [14, 108]) { p.rect(wx, 62, 38, 30, C.woodDD); p.rect(wx + 2, 64, 34, 26, '#ffcf70'); p.rect(wx + 2, 64, 34, 4, '#fff1a8'); p.vline(wx + 19, 64, 26, C.woodDD); p.hline(wx, 92, 38, C.snow);
    for (let i = 0; i < 4; i++) p.rect(wx + 5 + i * 8, 84, 5, 4, [C.cream, '#f2a6c0', '#7a4a2a', C.cream][i]); }
  door(p, 68, 70, 24, 36, '#2f5a3a');
  // sign board
  p.rect(50, 28, 60, 12, '#4a2c1c'); p.rect(52, 30, 56, 8, '#6b3f22');
  for (let x = 4; x < 156; x += 5) p.set(x, 41, ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a'][(x / 5) % 4]);
  return {
    w: 160, h: 108, frames: [one(p)], solid: [4, 26, 152, 80],
    lights: [{ x: 33, y: 77, r: 52, color: '#ffcf70' }, { x: 127, y: 77, r: 52, color: '#ffcf70' }, { x: 80, y: 100, r: 44, color: '#ffcf70' }],
  };
};
makers.djHall = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(144, 108);
    for (let y = 20; y < 106; y++) for (let x = 4; x < 140; x++) p.set(x, y, (y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 5) % 10 === 9) ? '#1a1630' : C.purple);
    p.rect(0, 10, 144, 12, '#17142a'); roofSnow(p, 0, 8, 144);
    // neon frame
    p.rect(30, 28, 84, 20, '#0e0c1a');
    for (let x = 30; x < 114; x++) { p.set(x, 28, f ? C.neonP : C.neonC); p.set(x, 47, f ? C.neonC : C.neonP); }
    for (let y = 28; y < 48; y++) { p.set(30, y, f ? C.neonP : C.neonC); p.set(113, y, f ? C.neonC : C.neonP); }
    // big notes in sign
    for (const [nx, col] of [[48, C.neonP], [92, C.neonC]] as [number, string][]) { p.rect(nx, 40, 5, 4, col); p.vline(nx + 4, 32, 9, col); p.hline(nx + 4, 32, 6, col); p.vline(nx + 9, 32, 4, col); }
    for (let x = 58; x < 88; x++) p.set(x, 38 + Math.round(Math.sin(x / 2.5 + f * 2) * 4), C.glow);
    // windows with colored light
    for (const wx of [14, 110]) { p.rect(wx, 60, 20, 26, '#0e0c1a'); p.rect(wx + 2, 62, 16, 22, f ? '#7a3aa8' : '#3a6aa8'); p.hline(wx, 86, 20, C.snow); }
    p.rect(58, 66, 28, 40, '#0e0c1a'); p.rect(60, 68, 24, 38, '#3b3363'); p.vline(72, 68, 38, '#0e0c1a');
    p.set(68, 86, C.gold); p.set(76, 86, C.gold);
    frames.push(one(p));
  }
  return {
    w: 144, h: 108, frames, fps: 2, solid: [4, 20, 136, 86],
    lights: [{ x: 72, y: 38, r: 70, color: '#ff5fd2' }, { x: 24, y: 72, r: 36, color: '#8a5cff' }, { x: 120, y: 72, r: 36, color: '#8a5cff' }],
  };
};
makers.rinkGate = () => {
  const p = new Pix(64, 64);
  for (const x of [4, 52]) { p.rect(x, 14, 8, 50, '#cfe8f2'); p.vline(x + 7, 14, 50, '#8fb8cf'); p.hline(x, 14, 8, C.snowS); }
  p.rect(0, 6, 64, 12, '#3a62a8'); p.hline(0, 6, 64, '#8db8f0'); roofSnow(p, 0, 4, 64);
  for (let x = 2; x < 62; x += 4) p.set(x, 18, ['#5fd1ff', C.snowS][(x / 4) % 2]);
  // snowflake badge on the banner
  p.rect(30, 8, 4, 8, '#ffffff'); p.rect(28, 10, 8, 4, '#ffffff'); p.set(29, 9, '#ffffff'); p.set(34, 9, '#ffffff'); p.set(29, 14, '#ffffff'); p.set(34, 14, '#ffffff');
  // open gate: posts only (walk through the middle)
  return { w: 64, h: 64, frames: [one(p)], solid: [0, 0, 0, 0], sortY: 64, lights: [{ x: 32, y: 12, r: 46, color: '#bfe8ff' }] };
};
makers.plazaArch = () => {
  const p = new Pix(80, 60);
  for (const x of [2, 70]) { p.rect(x, 12, 8, 48, C.stone); p.vline(x + 7, 12, 48, C.stoneD); p.hline(x, 12, 8, C.snow); }
  for (let x = 0; x < 80; x++) { const y = 6 + Math.round(Math.abs(x - 40) * 0.12); p.vline(x, y, 8, C.woodDD); p.set(x, y - 1, C.snow); p.set(x, y, C.snowS); }
  for (let x = 2; x < 78; x += 3) p.set(x, 16 + Math.round(Math.abs(x - 40) * 0.12), ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a'][(x / 3) % 4]);
  return { w: 80, h: 60, frames: [one(p)], solid: [0, 0, 0, 0], lights: [{ x: 40, y: 14, r: 50, color: '#ffd27a' }] };
};
makers.fountainIce = () => {
  const p = new Pix(48, 30);
  p.ellipse(24, 18, 23, 11, C.stone); p.ellipse(24, 17, 20, 9, '#bfe4f5'); p.ellipse(24, 16, 14, 5, '#e6f7ff');
  p.rect(21, 4, 6, 12, C.stoneL); p.ellipse(24, 4, 6, 2.5, C.stone); p.ellipse(24, 3, 4, 1.5, C.snow);
  return { w: 48, h: 30, frames: [one(p)], solid: [2, 8, 44, 22] };
};
makers.mailbox = () => {
  const p = new Pix(14, 24);
  p.rect(2, 2, 10, 8, C.red); p.hline(2, 2, 10, C.redL); p.rect(2, 1, 10, 1, C.snow); p.rect(6, 10, 2, 13, C.iron);
  p.rect(4, 5, 6, 1, C.redD);
  return { w: 14, h: 24, frames: [one(p)], solid: [3, 18, 8, 6] };
};

// ================= cozy cafe set (reference: Christmas Cafe) =================
const PLAID_R = ['#b8323a', '#9e1f2b', '#d8545a', '#e8d6b0'];
function plaid(p: Pix, x: number, y: number, w: number, h: number, cols: string[]) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = (i % 6) < 2, b = (j % 6) < 2;
      p.set(x + i, y + j, a && b ? cols[3] : a || b ? cols[2] : (i + j) % 7 === 0 ? cols[1] : cols[0]);
    }
}

makers.curtainWindow = () => {
  const p = new Pix(56, 40);
  p.rect(6, 2, 44, 28, C.woodDD); p.rect(8, 4, 40, 24, C.glass);
  const r = rng(21);
  for (let i = 0; i < 26; i++) p.set(8 + r() * 40, 4 + r() * 20, C.snowS);
  p.tri(18, 12, 26, 12, C.greenD); p.tri(36, 9, 26, 14, C.greenD); p.rect(8, 24, 40, 4, C.snow);
  p.vline(27, 4, 24, C.woodDD); p.vline(28, 4, 24, C.woodDD);
  // curtains
  for (const [x0, dir] of [[0, 1], [44, -1]] as [number, number][]) {
    for (let x = 0; x < 12; x++) {
      const len = 30 - Math.abs(dir > 0 ? x - 11 : x) * 0.6;
      p.vline(x0 + x, 0, len, x % 3 === 0 ? C.redD : C.red);
    }
  }
  p.rect(0, 0, 56, 3, C.woodDD); p.hline(0, 0, 56, C.woodD);
  // garland with lights on top
  for (let x = 2; x < 54; x++) { const y = 3 + Math.round(Math.sin((x / 52) * Math.PI) * 3); p.set(x, y, C.green); if (x % 5 === 0) p.set(x, y + 1, C.glow); }
  // sill
  p.rect(4, 30, 48, 4, C.woodL); p.hline(4, 30, 48, '#dba061'); p.rect(4, 34, 48, 2, C.woodD);
  // poinsettia + lantern on sill
  p.rect(10, 26, 6, 4, '#c46a3a'); for (const [dx, dy] of [[-1, -1], [1, -2], [3, -1], [1, 0]]) p.set(13 + dx, 25 + dy, C.red);
  p.rect(40, 22, 7, 8, C.iron); p.rect(41, 24, 5, 5, C.glow);
  p.outline();
  return { w: 56, h: 40, frames: [p.canvas()], layer: 'floor', lights: [{ x: 43, y: 26, r: 34, color: '#ffcf70', flicker: true }] };
};

makers.pendant = () => {
  const p = new Pix(14, 24);
  p.vline(6, 0, 12, C.iron);
  p.tri(7, 11, 17, 14, '#3a2a20'); p.hline(1, 17, 12, '#5a3a2a');
  p.rect(4, 18, 6, 3, C.glow); p.rect(5, 18, 2, 1, '#fff6c8');
  return { w: 14, h: 24, frames: [p.canvas()], layer: 'floor', lights: [{ x: 7, y: 22, r: 46, color: '#ffcf70' }] };
};

makers.cafeBoard = () => {
  const p = new Pix(76, 34);
  p.rect(0, 0, 76, 34, C.woodDD); p.rect(3, 3, 70, 28, '#24302a');
  // cup icon
  p.rect(9, 14, 10, 8, '#e8eef7'); p.rect(10, 15, 8, 6, '#24302a'); p.rect(19, 16, 2, 3, '#e8eef7'); p.hline(8, 23, 13, '#e8eef7');
  p.set(12, 11, '#e8eef7'); p.set(13, 10, '#e8eef7'); p.set(15, 11, '#e8eef7'); p.set(16, 10, '#e8eef7');
  // "text" strokes + dotted menu
  for (let i = 0; i < 5; i++) p.hline(26 + i * 6, 14, 4, C.glow);
  for (let i = 0; i < 4; i++) for (let x = 54; x < 68; x += 2) p.set(x, 9 + i * 5, '#e8eef7');
  p.hline(26, 20, 22, '#9bd19b');
  for (const x of [1, 72]) { p.rect(x, 0, 3, 6, C.green); p.set(x + 1, 2, C.red); }
  p.outline();
  return { w: 76, h: 34, frames: [p.canvas()], layer: 'floor' };
};

makers.shelfJars = () => {
  const p = new Pix(44, 40);
  p.rect(0, 0, 44, 40, '#5a341f'); p.rect(2, 2, 40, 36, '#3e2414');
  const r = rng(5);
  for (const sy of [2, 14, 26]) {
    for (let x = 4; x < 40; x += 7) {
      if (r() < 0.35) { p.rect(x, sy + 3, 6, 7, [C.red, C.green, C.gold][Math.floor(r() * 3)]); p.vline(x + 3, sy + 3, 7, C.gold); }
      else { p.rect(x, sy + 4, 5, 6, '#e8dcc6'); p.hline(x, sy + 3, 5, C.red); p.rect(x + 1, sy + 6, 3, 2, ['#7a4a2a', '#c84a3a', '#e8b83a'][Math.floor(r() * 3)]); }
    }
    p.rect(2, sy + 10, 40, 2, C.woodD);
  }
  p.outline();
  return { w: 44, h: 40, frames: [p.canvas()], layer: 'floor' };
};

makers.aSign = () => {
  const p = new Pix(20, 26);
  p.tri(10, 0, 22, 20, C.woodDD); p.tri(10, 2, 20, 14, '#24302a');
  p.rect(7, 12, 6, 4, '#e8eef7'); p.rect(8, 13, 4, 2, '#24302a'); p.set(9, 10, '#e8eef7'); p.set(10, 9, '#e8eef7');
  p.vline(3, 20, 5, C.woodDD); p.vline(16, 20, 5, C.woodDD);
  p.outline();
  return { w: 20, h: 26, frames: [p.canvas()], solid: [2, 18, 16, 8] };
};

makers.poinsettia = () => {
  const p = new Pix(18, 20);
  p.rect(5, 13, 8, 6, '#f2ead8'); p.hline(4, 13, 10, '#ffffff'); p.vline(12, 14, 5, '#cfc4ae');
  p.ball(9, 9, 5, 4, C.greenL, C.green);
  for (const [x, y] of [[5, 6], [9, 4], [13, 6], [7, 9], [11, 9], [9, 7]]) { p.set(x, y, C.red); p.set(x + 1, y, C.redL); p.set(x, y + 1, C.redD); }
  p.set(9, 7, C.gold);
  p.outline();
  return { w: 18, h: 20, frames: [p.canvas()], solid: [4, 12, 10, 8] };
};

makers.planter = () => {
  const p = new Pix(44, 20);
  p.rect(1, 10, 42, 9, C.woodD); p.hline(1, 10, 42, C.woodL); p.vline(42, 10, 9, C.woodDD);
  const r = rng(13);
  for (let x = 2; x < 42; x += 2) { const h = 3 + Math.floor(r() * 4); p.vline(x, 10 - h, h, C.green); if (r() < 0.6) p.set(x, 9 - h, r() < 0.5 ? C.snowS : C.snow); }
  for (let x = 3; x < 42; x += 5) p.set(x, 6 + (x % 3), C.glow);
  p.hline(1, 18, 42, C.woodDD);
  p.outline();
  return { w: 44, h: 20, frames: [p.canvas()], solid: [1, 10, 42, 10], lights: [{ x: 22, y: 6, r: 30, color: '#ffd27a' }] };
};

makers.lantern = () => {
  const p = new Pix(12, 18);
  p.rect(5, 0, 2, 2, C.iron); p.rect(2, 2, 8, 2, C.iron);
  p.rect(2, 4, 8, 10, C.iron); p.rect(3, 5, 6, 8, C.glow); p.rect(4, 6, 2, 2, '#fff6c8');
  p.rect(1, 14, 10, 3, C.iron);
  p.outline();
  return { w: 12, h: 18, frames: [p.canvas()], solid: [1, 12, 10, 6], lights: [{ x: 6, y: 9, r: 38, color: '#ffcf70', flicker: true }] };
};

makers.tableRug = () => {
  const p = new Pix(80, 46);
  p.ellipse(40, 23, 39, 22, '#cdbb98'); p.ellipse(40, 23, 36, 19.5, '#efe3c8'); p.ellipse(40, 23, 31, 15.5, '#d9c7a2'); p.ellipse(40, 23, 29.5, 14, '#efe3c8');
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; p.set(40 + Math.cos(a) * 33.5, 23 + Math.sin(a) * 17.5, i % 2 ? '#b8323a' : '#7a9a5a'); }
  return { w: 80, h: 46, frames: [p.canvas()], layer: 'floor' };
};
makers.runner = () => {
  const p = new Pix(28, 64);
  p.rect(0, 0, 28, 64, '#9e2a2e'); p.rect(2, 2, 24, 60, '#b8383a'); p.rect(4, 4, 20, 56, '#a83034');
  for (const y of [14, 32, 50]) { p.vline(14, y - 4, 9, '#f0d8c0'); p.hline(10, y, 9, '#f0d8c0'); p.set(11, y - 3, '#f0d8c0'); p.set(17, y - 3, '#f0d8c0'); p.set(11, y + 3, '#f0d8c0'); p.set(17, y + 3, '#f0d8c0'); }
  return { w: 28, h: 64, frames: [p.canvas()], layer: 'floor' };
};

/** Round cafe table with a candle lantern and a small poinsettia. */
makers.tableC = () => {
  const p = new Pix(30, 28);
  p.ellipse(15, 9, 14, 7, C.woodD); p.ellipse(15, 8, 13, 5.6, C.woodL); p.ellipse(13, 7, 8, 3, '#d49656');
  p.rect(13, 14, 4, 10, C.woodDD); p.rect(8, 24, 14, 3, C.woodDD);
  p.rect(11, 2, 6, 7, C.iron); p.rect(12, 3, 4, 5, C.glow); p.set(13, 4, '#fff6c8'); p.rect(13, 0, 2, 2, C.iron);
  p.set(20, 5, C.red); p.set(21, 4, C.red); p.set(22, 5, C.red); p.set(21, 6, C.greenL); p.rect(20, 7, 3, 2, '#f2ead8');
  p.outline();
  return { w: 30, h: 28, frames: [p.canvas()], solid: [2, 6, 26, 12], lights: [{ x: 14, y: 5, r: 30, color: '#ffcf70', flicker: true }] };
};

function chairFront(seat: string, dark: string) {
  const p = new Pix(16, 20);
  p.rect(3, 0, 10, 9, seat); p.hline(3, 0, 10, dark); p.vline(12, 1, 8, dark); p.rect(5, 2, 6, 5, dark);
  p.rect(1, 9, 14, 5, seat); p.hline(1, 13, 14, dark);
  p.rect(2, 14, 2, 5, C.woodDD); p.rect(12, 14, 2, 5, C.woodDD);
  return p.outline().canvas();
}
function chairBack(seat: string, dark: string) {
  const p = new Pix(16, 20);
  p.rect(1, 4, 14, 4, seat); p.hline(1, 4, 14, '#ffffff33');
  p.rect(2, 7, 12, 9, dark); p.rect(3, 8, 10, 7, seat); p.hline(3, 8, 10, '#ffffff33');
  p.rect(2, 16, 2, 3, C.woodDD); p.rect(12, 16, 2, 3, C.woodDD);
  return p.outline().canvas();
}
function chairSide(seat: string, dark: string) {
  // person faces right; backrest on the left
  const p = new Pix(16, 20);
  p.rect(1, 0, 4, 14, seat); p.vline(1, 0, 14, dark);
  p.rect(1, 9, 14, 5, seat); p.hline(1, 13, 14, dark);
  p.rect(2, 14, 2, 5, C.woodDD); p.rect(12, 14, 2, 5, C.woodDD);
  return p.outline().canvas();
}
for (const [k, seat, dark] of [['R', '#b8323a', '#7e1f28'], ['G', '#5f8f4a', '#3f6a30']] as const) {
  makers['chairF' + k] = () => ({ w: 16, h: 20, frames: [chairFront(seat, dark)] });
  makers['chairB' + k] = () => ({ w: 16, h: 20, frames: [chairBack(seat, dark)] });
  makers['chairL' + k] = () => ({ w: 16, h: 20, frames: [chairSide(seat, dark)] });
  makers['chairR' + k] = () => ({ w: 16, h: 20, frames: [flipX(chairSide(seat, dark))] });
}

makers.plaidChair = () => {
  const p = new Pix(26, 26);
  plaid(p, 3, 1, 20, 13, PLAID_R);
  plaid(p, 1, 8, 5, 16, PLAID_R); plaid(p, 20, 8, 5, 16, PLAID_R);
  plaid(p, 6, 13, 14, 8, PLAID_R); p.hline(6, 13, 14, '#e8d6b0');
  p.rect(2, 24, 2, 2, C.woodDD); p.rect(22, 24, 2, 2, C.woodDD);
  p.outline();
  return { w: 26, h: 26, frames: [p.canvas()], solid: [1, 10, 24, 16] };
};
makers.creamChair = () => {
  const p = new Pix(26, 26);
  p.rect(3, 1, 20, 13, '#ece0c8'); p.hline(3, 1, 20, '#fff6e0');
  p.rect(1, 8, 5, 16, '#d6c6a6'); p.rect(20, 8, 5, 16, '#d6c6a6');
  p.rect(6, 13, 14, 8, '#ece0c8'); p.rect(6, 21, 14, 3, '#c8b898');
  plaid(p, 13, 3, 8, 14, PLAID_R); // throw blanket
  p.outline();
  return { w: 26, h: 26, frames: [p.canvas()], solid: [1, 10, 24, 16] };
};
makers.coffeeTable = () => {
  const p = new Pix(30, 18);
  p.rect(1, 3, 28, 6, C.woodL); p.hline(1, 3, 28, '#dba061'); p.rect(1, 9, 28, 2, C.woodD);
  p.rect(2, 11, 2, 6, C.woodDD); p.rect(26, 11, 2, 6, C.woodDD);
  p.rect(5, 0, 5, 4, C.iron); p.rect(6, 1, 3, 2, C.glow);
  p.rect(16, 0, 8, 4, C.red); p.vline(20, 0, 4, C.gold);
  p.outline();
  return { w: 30, h: 18, frames: [p.canvas()], solid: [1, 4, 28, 12], lights: [{ x: 7, y: 2, r: 26, color: '#ffcf70', flicker: true }] };
};
makers.fancyRug = () => {
  const p = new Pix(64, 44);
  p.rect(0, 0, 64, 44, '#8e2a2e'); p.rect(3, 3, 58, 38, '#a83a3a'); p.rect(6, 6, 52, 32, '#8e2a2e'); p.rect(8, 8, 48, 28, '#a83a3a');
  for (let x = 10; x < 54; x += 4) { p.set(x, 4, '#e8c9a0'); p.set(x, 39, '#e8c9a0'); }
  return { w: 64, h: 44, frames: [p.canvas()], layer: 'floor' };
};
makers.xmasTreeM = () => ({
  w: 48, h: 72, frames: [0, 1, 2, 3, 4].map((f) => decoTree(48, 72, 2, f)), fps: 3,
  solid: [10, 54, 28, 16], lights: [{ x: 24, y: 36, r: 56, color: '#ffcf70' }],
});
makers.cafeDoor = () => {
  const p = new Pix(52, 44);
  p.rect(6, 8, 40, 36, '#5a341f');
  for (const x of [8, 27]) { p.rect(x, 12, 17, 32, '#7a4a2a'); p.rect(x + 2, 14, 13, 12, '#ffcf70'); p.vline(x + 8, 14, 12, '#7a4a2a'); p.hline(x + 2, 20, 13, '#7a4a2a'); }
  p.set(24, 32, C.gold); p.set(28, 32, C.gold);
  // arch garland + bow + snow
  for (let x = 0; x < 52; x++) { const y = 6 + Math.round(Math.abs(x - 26) * 0.12); p.vline(x, y, 4, C.green); if (x % 4 === 1) p.set(x, y + 2, C.glow); p.set(x, y - 1, C.snowS); }
  p.ellipse(21, 8, 4, 3, C.red); p.ellipse(31, 8, 4, 3, C.red); p.rect(24, 6, 4, 5, C.redD); p.set(23, 12, C.red); p.set(29, 12, C.red);
  p.outline();
  return { w: 52, h: 44, frames: [p.canvas()], layer: 'floor', lights: [{ x: 26, y: 26, r: 40, color: '#ffcf70' }] };
};

// ================= town: tree-decorating booth =================
makers.decoStall = () => {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const p = new Pix(108, 88);
    // back wall + shelves
    p.rect(6, 26, 96, 50, '#5a341f'); p.rect(9, 30, 90, 42, '#3e2414');
    const r = rng(31);
    for (const sy of [32, 46]) {
      for (let x = 12; x < 96; x += 8) {
        const k = Math.floor(r() * 4);
        if (k === 0) { p.vline(x + 3, sy + 2, 7, C.gold); p.hline(x, sy + 5, 7, C.gold); p.rect(x + 2, sy + 4, 3, 3, C.gold); }
        else if (k === 1) p.ball(x + 3.5, sy + 6, 3, 3, C.red, C.redD, '#ffb3b3');
        else if (k === 2) p.ball(x + 3.5, sy + 6, 3, 3, C.gold, C.goldD, '#fff1a8');
        else { p.rect(x + 1, sy + 4, 6, 6, C.green); p.vline(x + 4, sy + 4, 6, C.red); }
      }
      p.rect(9, sy + 11, 90, 2, C.woodD);
    }
    // counter
    p.rect(2, 62, 104, 14, C.woodL); p.hline(2, 62, 104, '#dba061'); p.rect(2, 76, 104, 10, C.woodD);
    p.rect(14, 56, 10, 7, C.red); p.vline(19, 56, 7, C.gold); p.ball(80, 58, 4, 4, '#cfe8f2', '#8fb8cf', '#ffffff');
    // posts
    p.rect(4, 18, 4, 60, C.woodDD); p.rect(100, 18, 4, 60, C.woodDD);
    // snowy roof
    for (let y = 0; y < 20; y++) p.hline(Math.round(y * 0.6), y + 4, 108 - Math.round(y * 1.2), y % 4 === 3 ? '#4a2c1c' : '#6b3f22');
    for (let x = 0; x < 108; x++) { p.set(x, 4, C.snowS); p.set(x, 5, C.snow); p.set(x, 6, C.snow); if (x % 6 < 3) p.set(x, 7, C.snow); }
    // fairy lights along roof edge
    for (let x = 2; x < 106; x += 4) p.set(x, 24 + ((x / 4) % 2), ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a'][(x / 4 + f) % 4]);
    p.outline();
    frames.push(p.canvas());
  }
  return { w: 108, h: 88, frames, fps: 2, solid: [2, 30, 104, 56], lights: [{ x: 54, y: 50, r: 70, color: '#ffcf70' }] };
};


// ---------- ice rink props ----------
const BULBS = ['#ff5a5a', '#ffd866', '#5fd1ff', '#9bff8a', '#ff9ad5'];
makers.stringLights = () => {
  const frames = [0, 1].map((ph) => {
    const p = new Pix(64, 14);
    for (let x = 0; x < 64; x++) p.set(x, 2 + Math.round(Math.sin((x / 64) * Math.PI) * 6), C.iron);
    for (let i = 0; i < 8; i++) {
      const x = 4 + i * 8, y = 4 + Math.round(Math.sin((x / 64) * Math.PI) * 6);
      p.rect(x, y, 2, 3, (i + ph) % 2 ? BULBS[i % 5] : '#fff6c8');
    }
    return p.canvas();
  });
  return { w: 64, h: 14, frames, fps: 2, solid: [0, 0, 0, 0], layer: 'floor' as const };
};
makers.skateBooth = () => {
  const p = new Pix(56, 52);
  p.rect(4, 18, 48, 32, C.wood); for (let y = 20; y < 50; y += 4) p.hline(4, y, 48, C.woodD);
  p.rect(8, 22, 40, 14, '#3a2418'); // counter window
  // skates hanging in the window
  for (let i = 0; i < 4; i++) {
    const x = 11 + i * 10;
    p.rect(x, 25, 5, 6, ['#ffffff', '#f28cb1', '#5b8fd9', '#ffffff'][i]); p.rect(x, 31, 7, 2, ['#ffffff', '#f28cb1', '#5b8fd9', '#ffffff'][i]);
    p.hline(x - 1, 34, 9, '#dfe6ef');
  }
  p.rect(6, 36, 44, 3, C.woodL);
  // striped awning + roof snow
  for (let x = 0; x < 56; x++) p.vline(x, 8, 9, Math.floor(x / 7) % 2 ? C.white : '#3a7ab8');
  for (let x = 0; x < 56; x += 7) p.set(x + 3, 17, Math.floor(x / 7) % 2 ? C.white : '#3a7ab8');
  roofSnow(p, 0, 6, 56);
  p.rect(16, 0, 24, 7, C.woodDD); p.rect(17, 1, 22, 5, '#fff1a8');
  p.rect(25, 2, 6, 3, '#3a7ab8'); p.hline(24, 5, 8, '#dfe6ef');
  return { w: 56, h: 52, frames: [one(p)], solid: [4, 30, 48, 20], lights: [{ x: 28, y: 28, r: 44, color: '#ffd27a' }] };
};
makers.cocoaCart = () => {
  const frames = [0, 1].map((ph) => {
    const p = new Pix(48, 46);
    p.rect(4, 22, 40, 18, C.red); p.hline(4, 22, 40, C.redL); p.rect(4, 36, 40, 4, C.redD);
    p.rect(8, 26, 32, 7, C.cream); p.rect(10, 27, 6, 5, '#6b3f22'); p.rect(20, 27, 6, 5, '#6b3f22'); p.rect(30, 27, 6, 5, '#6b3f22');
    p.hline(10, 27, 6, C.white); p.hline(20, 27, 6, C.white); p.hline(30, 27, 6, C.white);
    p.ellipse(12, 42, 3, 3, C.iron); p.ellipse(36, 42, 3, 3, C.iron);
    p.vline(6, 6, 16, C.iron); p.vline(41, 6, 16, C.iron);
    for (let x = 2; x < 46; x++) p.vline(x, 4, 5, Math.floor(x / 5) % 2 ? C.white : C.red);
    roofSnow(p, 2, 2, 44);
    // steam
    for (const [sx, k] of [[13, 0], [33, 1]] as [number, number][]) {
      const o = (ph + k) % 2;
      p.set(sx + o, 22 - 3, '#ffffff'); p.set(sx + 1 - o, 22 - 5, '#ffffff'); p.set(sx + o, 22 - 7, '#e8eef7');
    }
    return p.outline().canvas();
  });
  return { w: 48, h: 46, frames, fps: 2, solid: [4, 30, 40, 14], lights: [{ x: 24, y: 24, r: 46, color: '#ffcf70', flicker: true }] };
};


// ---------- props from the Christmas asset sheet ----------
// Each sheet sprite is drawn at `scale` world px per sheet px (2/3 → 2 screen px per sheet px at zoom 3).
type Frac = [number, number, number, number];
interface SheetOpt { scale?: number; solid?: Frac | null; lights?: { fx: number; fy: number; r: number; color: string; flicker?: boolean }[]; layer?: 'floor' | 'normal'; sortF?: number; shadow?: number; colors?: number }
function sheetDef(name: SheetName, o: SheetOpt = {}): PropDef {
  const frame = sheetSprite(name, o.scale ?? 2 / 3, o.colors);
  const w = frame.width, h = frame.height;
  const sol = o.solid === undefined ? ([0.1, 0.72, 0.8, 0.26] as Frac) : o.solid;
  return {
    w, h, frames: [frame], layer: o.layer, shadow: o.shadow === undefined ? (o.layer === 'floor' || o.solid === null ? 0 : Math.round(w * 0.4)) : o.shadow,
    sortY: o.sortF !== undefined ? Math.round(h * o.sortF) : undefined,
    solid: sol ? [Math.round(sol[0] * w), Math.round(sol[1] * h), Math.round(sol[2] * w), Math.round(sol[3] * h)] : [0, 0, 0, 0],
    lights: o.lights?.map((l) => ({ x: Math.round(l.fx * w), y: Math.round(l.fy * h), r: l.r, color: l.color, flicker: l.flicker })),
  };
}
const SP = (kind: string, name: SheetName, o?: SheetOpt) => { makers[kind] = () => sheetDef(name, o); };
const WARM = '#ffd27a';
// trees
SP('pine', 'pineSnow', { scale: 0.75, solid: [0.32, 0.82, 0.36, 0.16], shadow: 12 });
SP('pineSmall', 'pineSnow2', { scale: 0.55, solid: [0.3, 0.8, 0.4, 0.18], shadow: 9 });
SP('bareTree', 'bareTree', { scale: 0.6, solid: [0.35, 0.82, 0.3, 0.16], shadow: 9 });
SP('xmasTree', 'treeDeco', { scale: 0.62, solid: [0.25, 0.8, 0.5, 0.18], lights: [{ fx: 0.5, fy: 0.5, r: 40, color: '#ffcf70', flicker: true }] });
SP('xmasTreeM', 'treeDeco', { scale: 0.85, solid: [0.25, 0.8, 0.5, 0.18], lights: [{ fx: 0.5, fy: 0.5, r: 56, color: '#ffcf70', flicker: true }] });
// outdoor furniture
SP('snowman', 'snowman', { solid: [0.2, 0.7, 0.6, 0.28] });
SP('mailbox', 'mailbox', { shadow: 5, solid: [0.3, 0.82, 0.4, 0.16] });
SP('lamp', 'lampWreath', { shadow: 6, solid: [0.25, 0.88, 0.5, 0.12], lights: [{ fx: 0.5, fy: 0.14, r: 50, color: WARM, flicker: true }] });
SP('lampDouble', 'lampDouble', { shadow: 6, solid: [0.38, 0.9, 0.24, 0.1], lights: [{ fx: 0.18, fy: 0.3, r: 44, color: WARM, flicker: true }, { fx: 0.82, fy: 0.3, r: 44, color: WARM, flicker: true }] });
SP('stoneLantern', 'stoneLantern', { solid: [0.15, 0.7, 0.7, 0.28], lights: [{ fx: 0.5, fy: 0.45, r: 34, color: WARM, flicker: true }] });
SP('lantern', 'lantern', { scale: 0.5, solid: null, shadow: 0, lights: [{ fx: 0.5, fy: 0.6, r: 30, color: '#ffcf70', flicker: true }] });
SP('bench', 'benchSnow', { solid: [0.05, 0.4, 0.9, 0.55] });
SP('benchIron', 'benchIron', { solid: [0.05, 0.4, 0.9, 0.55] });
SP('benchLog', 'benchLog', { solid: [0.05, 0.4, 0.9, 0.55] });
SP('stump', 'stump', { solid: [0.15, 0.45, 0.7, 0.5] });
SP('signpost', 'signpost', { shadow: 6, solid: [0.38, 0.85, 0.24, 0.14] });
SP('hangSign', 'hangSign', { shadow: 5, solid: [0.8, 0.85, 0.18, 0.14] });
SP('noticeBoard', 'noticeBoard', { solid: [0.05, 0.75, 0.9, 0.23], lights: [{ fx: 0.5, fy: 0.25, r: 36, color: WARM }] });
// fences & walls
SP('fence', 'fenceRail', { shadow: 0, solid: [0, 0.55, 1, 0.4] });
SP('fencePicket', 'fencePicket', { shadow: 0, solid: [0, 0.55, 1, 0.4] });
SP('fenceCross', 'fenceCross', { shadow: 0, solid: [0, 0.55, 1, 0.4] });
SP('stoneWall', 'stoneWall', { shadow: 0, solid: [0, 0.35, 1, 0.6] });
SP('gardenGate', 'gate', { solid: [0, 0.6, 1, 0.38] });
// bushes, snow, stones
SP('bush', 'bushBerry', { solid: [0.08, 0.5, 0.84, 0.45] });
SP('bushPlain', 'bush', { solid: [0.08, 0.5, 0.84, 0.45] });
SP('bushLights', 'bushLights', { solid: [0.08, 0.5, 0.84, 0.45], lights: [{ fx: 0.5, fy: 0.5, r: 26, color: '#ffe08a', flicker: true }] });
SP('hollyBush', 'hollyBush', { solid: [0.08, 0.5, 0.84, 0.45] });
SP('rocks', 'rocks', { solid: [0.08, 0.45, 0.84, 0.5] });
SP('snowPile', 'snowPile', { solid: null, layer: 'floor' });
SP('snowMound', 'snowMound', { solid: null, layer: 'floor' });
SP('snowMoundS', 'snowMoundS', { solid: null, layer: 'floor' });
SP('steppingStones', 'steppingStones', { solid: null, layer: 'floor' });
// small decorations
SP('wreathDeco', 'wreath', { scale: 0.5, solid: null });
SP('reindeer', 'reindeer', { scale: 0.5, solid: null });
SP('stockingDeco', 'stocking', { scale: 0.4, solid: null });
SP('gingerbread', 'gingerbread', { scale: 0.4, solid: null });
SP('gingerHouse', 'house2', { scale: 0.5, solid: null, lights: [{ fx: 0.5, fy: 0.6, r: 18, color: WARM }] });
SP('hollyDeco', 'holly', { scale: 0.4, solid: null });
SP('pinecones', 'pinecone', { scale: 0.4, solid: null });
// garlands
SP('garland', 'garBulbs', { scale: 0.5, solid: null, lights: [{ fx: 0.5, fy: 0.7, r: 22, color: '#ffe08a' }] });
SP('garlandStars', 'garStars', { scale: 0.5, solid: null });
SP('garlandLanterns', 'garLanterns', { scale: 0.5, solid: null, lights: [{ fx: 0.5, fy: 0.7, r: 24, color: '#ffcf70' }] });
SP('garlandBerries', 'garBerries', { scale: 0.5, solid: null });
SP('stringLights', 'garBulbs', { solid: null, layer: 'floor', lights: [{ fx: 0.3, fy: 0.75, r: 26, color: '#ffe08a' }, { fx: 0.75, fy: 0.75, r: 26, color: '#ffe08a' }] });
// a little pile of presents built from three sheet gifts
makers.gifts = () => {
  const a = sheetSprite('giftRed', 0.42), b = sheetSprite('giftGreen', 0.42), c = sheetSprite('giftCream', 0.38);
  const cv = document.createElement('canvas');
  cv.width = 40; cv.height = 26;
  const x = cv.getContext('2d')!;
  x.drawImage(b, 11, 0);
  x.drawImage(a, 0, cv.height - a.height);
  x.drawImage(c, cv.width - c.width, cv.height - c.height);
  return { w: 40, h: 26, frames: [cv], solid: [2, 14, 36, 12], shadow: 16 };
};


// ---------- giant plaza tree (drawn at full game resolution in the sheet's style) ----------
const TREE_W = 120, TREE_H = 164;
const TIERS = [
  { top: 16, bot: 46, hw: 19 },
  { top: 36, bot: 72, hw: 29 },
  { top: 60, bot: 98, hw: 39 },
  { top: 86, bot: 126, hw: 49 },
  { top: 112, bot: 152, hw: 58 },
];
const G = { hi: '#86cf6c', lt: '#5fb054', base: '#3f9046', dk: '#2c6f3b', deep: '#1f5230' };
const SNOW = { base: '#f7f4fc', shade: '#d2cbe8', deep: '#b3abd3' };
const BULB = ['#ff5a5a', '#ffd84a', '#5fd1ff', '#ff9ad5', '#9bff8a'];
function plazaTree(stage: number, frame: number): HTMLCanvasElement {
  const p = new Pix(TREE_W, TREE_H);
  const r = rng(4242);
  const cx = TREE_W / 2;
  // trunk
  p.rect(cx - 8, 144, 16, 16, C.wood); p.rect(cx - 8, 144, 4, 16, C.woodL); p.rect(cx + 4, 144, 4, 16, C.woodD);
  p.hline(cx - 9, 159, 18, C.woodDD);
  // branch tiers, bottom first so upper tiers overlap
  const halfAt = (t: (typeof TIERS)[number], y: number) => t.hw * Math.pow((y - t.top) / (t.bot - t.top), 0.8) + 2;
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const t = TIERS[i];
    for (let y = t.top; y <= t.bot; y++) {
      const hw = halfAt(t, y);
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
        // scalloped hem: bumps every 9px along the bottom edge
        const hem = t.bot - 3 + Math.round(3 * Math.abs(Math.sin(((x - cx) / 9) * Math.PI)));
        if (y > hem) continue;
        const rel = (x - cx) / hw; // -1 left .. 1 right
        const fromHem = hem - y;
        let c = G.base;
        if (rel < -0.45) c = G.lt;
        if (rel < -0.75 && fromHem > 4) c = G.hi;
        if (rel > 0.4) c = G.dk;
        if (fromHem < 3) c = rel > 0.2 ? G.deep : G.dk;
        if (r() < 0.06) c = c === G.base ? G.dk : G.base; // needle texture
        p.set(x, y, c);
      }
    }
  }
  // snow: cap on the tip and drooping clumps on each tier's shoulders
  const clump = (x: number, y: number, rx: number, ry: number) => {
    p.ellipse(x, y, rx, ry, SNOW.base);
    for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
      const yb = Math.round(y + ry * Math.sqrt(Math.max(0, 1 - ((xx + 0.5 - x) / rx) ** 2)));
      p.set(xx, yb, SNOW.shade);
      if (r() < 0.35) p.set(xx, yb + 1, SNOW.shade); // icicle-ish drips
    }
    p.set(Math.round(x - rx * 0.4), Math.round(y - ry * 0.3), '#ffffff');
  };
  const heavy = stage === 0 ? 1.25 : 1;
  clump(cx, 24, 6 * heavy, 5);
  for (let i = 1; i < TIERS.length; i++) {
    const t = TIERS[i], y = t.top + (t.bot - t.top) * 0.5;
    const hw = halfAt(t, y);
    clump(cx - hw * 0.72, y, 6.5 * heavy, 3.6);
    clump(cx + hw * 0.68, y + 3, 5.5 * heavy, 3.2);
    if (i % 2 === 0) clump(cx + (i === 2 ? -6 : 8), t.top + (t.bot - t.top) * 0.7, 5 * heavy, 3);
  }
  // swags of lights (+ gold bead garland when complete)
  if (stage >= 1) {
    let n = 0;
    for (let i = 1; i < TIERS.length; i++) {
      const t = TIERS[i], yb = t.top + (t.bot - t.top) * 0.74;
      const hw = halfAt(t, yb) * 0.82;
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
        const y = Math.round(yb + Math.sin(((x - (cx - hw)) / (2 * hw)) * Math.PI) * 5 - (x - cx) * 0.12);
        if (stage >= 2) p.set(x, y, (x & 1) ? C.gold : C.goldD);
        if ((x - Math.round(cx - hw)) % 8 === 4) {
          const col = BULB[n % BULB.length], on = (n + frame) % 3 !== 0;
          p.rect(x, y + 1, 2, 2, on ? col : G.deep);
          if (on) p.set(x, y + 1, '#ffffff');
          n++;
        }
      }
    }
  }
  // star on top
  if (stage >= 1) {
    const sx = cx, sy = 9, ro = 9, ri = 4;
    for (let y = 0; y < 20; y++)
      for (let x = Math.round(sx - 10); x <= sx + 10; x++) {
        const a = Math.atan2(y + 0.5 - sy, x + 0.5 - sx) + Math.PI / 2, d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
        const seg = ((a % (Math.PI * 0.4)) + Math.PI * 0.4) % (Math.PI * 0.4);
        const lim = ri + (ro - ri) * Math.abs(1 - seg / (Math.PI * 0.2));
        if (d <= lim) p.set(x, y, x < sx && y < sy + 1 ? '#ffe98a' : y > sy + 2 ? C.goldD : C.gold);
      }
    if (frame % 2) p.set(Math.round(sx) - 2, sy - 2, '#ffffff');
  } else p.set(cx, 15, SNOW.base);
  p.outline();
  return p.canvas();
}
for (const st of [0, 1, 2]) {
  makers['bigTree' + st] = () => ({
    w: TREE_W, h: TREE_H, shadow: 44,
    frames: (st === 0 ? [0] : [0, 1, 2]).map((f) => plazaTree(st, f)), fps: 2,
    solid: [36, 132, 48, 26],
    lights: st === 0 ? [{ x: 60, y: 84, r: 70, color: '#cfe2ff' }] : [{ x: 60, y: 84, r: 112, color: '#ffcf70', flicker: true }],
  });
}
