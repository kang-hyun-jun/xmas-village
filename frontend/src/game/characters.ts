import type { Accessory, CharColor, Dir, Emote, OrnamentType, Trick } from '../../shared/types';
import { Pix, flipX } from './pix';
import { SHEET, sheetSprite, type SheetName } from './sheet';

export const CHAR_W = 24;
export const CHAR_H = 30;

interface Pal { base: string; shade: string; light: string; belly: string }
export const PALETTES: Record<CharColor, Pal> = {
  blue: { base: '#5b8fd9', shade: '#3a62a8', light: '#8db8f0', belly: '#cfe2ff' },
  orange: { base: '#f08a2c', shade: '#c25e1a', light: '#ffb360', belly: '#ffe1b8' },
  yellow: { base: '#f7d23e', shade: '#d19e22', light: '#ffe98a', belly: '#fff6c8' },
  pink: { base: '#f28cb1', shade: '#c85b86', light: '#ffb9d2', belly: '#ffe3ee' },
  green: { base: '#6cc070', shade: '#3f8f4a', light: '#9be09c', belly: '#e0f7d8' },
  purple: { base: '#a07be0', shade: '#7350b5', light: '#c8a8ff', belly: '#ece0ff' },
  snow: { base: '#e8eef7', shade: '#aebcd2', light: '#ffffff', belly: '#ffffff' },
};
export const COLOR_LABEL: Record<CharColor, string> = {
  blue: '파랑', orange: '주황', yellow: '노랑', pink: '분홍', green: '초록', purple: '보라', snow: '눈송이',
};

const RED = '#d8333a', RED_D = '#9e1f2b', RED_L = '#ef5a5a';
const WHITE = '#f4f1ea', WHITE_D = '#c9d3e0';
const BEAK = '#f39a2a', BEAK_D = '#c8661c';
const EYE = '#1b1b2a';
const FRAME = '#2b2b3d';

type Wings = 'normal' | 'out' | 'up' | 'wide';
type Feet = 'walk' | 'skate' | 'push' | 'tuck' | 'airplane';
interface BirdOpt { frame: number; sit: boolean; wings?: Wings; feet?: Feet; crouch?: number; flap?: number }

/** Pix drawn through a movable offset, so the character can sit inside a larger canvas. */
class Shifted extends Pix {
  constructor(w: number, h: number, public ox: number, public oy: number) { super(w, h); }
  set(x: number, y: number, c: string | null) { super.set(x + this.ox, y + this.oy, c); }
  get(x: number, y: number) { return super.get(x + this.ox, y + this.oy); }
}

const BLADE = '#dfe6ef', BLADE_D = '#8a93a3';
const ANT = '#8a5a34', ANT_D = '#5e3a20', ANT_L = '#b07a4a';
const BELT = '#2b2230', BUCKLE = '#f5c33b';
const BOOT = '#f7f4fc', BOOT_D = '#c9c3dc';
const GLASS = '#f5c33b';
const BOOK = '#3f8f4a', BOOK_D = '#2a6a32', PAGE = '#f4f1ea';

/**
 * Reindeer-chick in a Santa outfit (24×30): round head in the player's colour, Santa hat with
 * antlers and a drooping pompom, red coat with white trim, white boots.
 * Side view faces right; left is mirrored.
 */
function drawBird(p: Shifted, color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', o: BirdOpt) {
  const pal = PALETTES[color];
  const { frame, sit } = o;
  const wings = o.wings ?? 'normal', feet = o.feet ?? 'walk';
  const beak = color === 'yellow' || color === 'orange' ? (color === 'yellow' ? '#7a4ab0' : '#ffd23a') : BEAK;
  const beakD = color === 'yellow' ? '#553388' : color === 'orange' ? '#d89a1a' : BEAK_D;
  const side = dir === 'side', back = dir === 'up';
  const walkA = frame === 1, walkB = frame === 3;
  const blade = (x: number, y: number, w: number) => { p.rect(x, y, w, 1, BLADE); p.set(x + w - 1, y, BLADE_D); };
  const boot = (x: number, y: number, w: number, far = false) => {
    p.rect(x, y, w, 2, far ? BOOT_D : BOOT); p.set(x + w - 1, y + 1, BOOT_D);
  };

  // ---- feet (stay on the ground while the body crouches) ----
  if (sit) {
    if (!back) { boot(7, 27, 4); boot(13, 27, 4); }
  } else if (feet === 'walk') {
    if (side) { boot(walkA ? 6 : 8, 27, 5, true); boot(walkB ? 15 : 12, 27, 5); }
    else { boot(7, walkA ? 26 : 27, 4); boot(13, walkB ? 26 : 27, 4); }
  } else if (feet === 'skate') {
    if (side) { boot(7, 27, 5, true); blade(6, 29, 6); boot(12, 27, 5); blade(11, 29, 6); }
    else { boot(7, 27, 4); blade(6, 29, 5); boot(13, 27, 4); blade(13, 29, 5); }
  } else if (feet === 'tuck') {
    boot(8, 25, 4); blade(7, 27, 5); boot(12, 25, 4); blade(12, 27, 5);
  } else if (feet === 'push') {
    boot(2, 25, 5, true); blade(1, 27, 6); boot(11, 27, 5); blade(10, 29, 6);
  } else if (feet === 'airplane') {
    boot(11, 27, 5); blade(10, 29, 6);
    p.rect(3, 21, 5, 2, RED_D); boot(-2, 20, 5, true); blade(-3, 22, 6);
  }
  p.oy += o.crouch ?? 0;

  // ---- arms: sleeve + white cuff + mitten in body colour ----
  const arm = (sx: number, sy: number, hx: number, hy: number, far = false) => {
    const n = Math.max(Math.abs(hx - sx), Math.abs(hy - sy), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(sx + ((hx - sx) * i) / n), y = Math.round(sy + ((hy - sy) * i) / n);
      p.rect(x, y, 2, 2, far ? RED_D : RED);
    }
    p.rect(hx, hy, 2, 1, WHITE);
    p.ellipse(hx + 1, hy + 2, 1.5, 1.4, far ? pal.shade : pal.base);
  };
  const f = o.flap ?? 0;
  const swing = walkA ? 1 : walkB ? -1 : 0;
  const hands: Record<Wings, [number, number, number, number]> = {
    normal: [3, 23 + swing, 19, 23 - swing],
    out: [-1, 19, 23, 19],
    up: [1, 6, 21, 6],
    wide: [-2, 18 - f, 24, 18 - f],
  };
  const [lx, ly, rx, ry] = hands[wings];
  if (side) {
    if (wings !== 'normal') arm(9, 21, lx < 4 ? lx : 4, ly, true);
  } else if (back || wings !== 'normal') {
    arm(6, 21, lx, ly); arm(16, 21, rx, ry);
  }

  // ---- coat ----
  for (let y = 19; y <= 26; y++) {
    const half = 5 + Math.round((y - 19) * 0.5);
    for (let x = 12 - half; x < 12 + half; x++) p.set(x, y, x >= 12 + half - 2 ? RED_D : x === 12 - half ? RED_L : RED);
  }
  for (let x = 7; x < 17; x++) { p.set(x, 25, WHITE); p.set(x, 26, x % 3 === 0 ? WHITE_D : WHITE); }
  p.set(6, 25, WHITE); p.set(17, 25, WHITE); p.set(6, 26, WHITE_D); p.set(17, 26, WHITE_D);
  const belt = acc !== 'scarf';
  if (!side) {
    if (belt) { p.hline(7, 23, 10, BELT); if (!back) { p.rect(11, 23, 2, 1, BUCKLE); } }
    if (!back) { p.set(12, 21, WHITE); if (!belt) p.set(12, 23, WHITE); }
    else p.vline(12, 20, 4, RED_D);
  } else {
    if (belt) { p.hline(8, 23, 9, BELT); p.set(15, 23, BUCKLE); }
    p.set(15, 21, WHITE);
  }
  // near arms over the coat
  if (side) {
    if (wings === 'normal') arm(12, 21, 13 + swing, 23);
    else arm(13, 21, rx > 20 ? rx : 20, ry);
  } else if (!back && wings === 'normal') {
    arm(6, 21, lx, ly); arm(16, 21, rx, ry);
  }

  // ---- head ----
  const hx = side ? 12.5 : 12;
  p.ball(hx, 14.5, 7.6, 6.4, pal.base, pal.shade, pal.light);
  if (dir === 'down') {
    p.rect(8, 15, 1, 2, EYE); p.rect(15, 15, 1, 2, EYE);
    p.set(8, 15, '#ffffff');
    p.rect(11, 17, 2, 1, beak); p.rect(11, 18, 2, 1, beakD);
    if (acc !== 'glasses') { p.set(6, 18, '#ff9aa8'); p.set(17, 18, '#ff9aa8'); }
  } else if (side) {
    p.rect(16, 15, 1, 2, EYE); p.set(16, 15, '#ffffff');
    p.rect(20, 16, 2, 1, beak); p.rect(20, 17, 1, 1, beakD);
    if (acc !== 'glasses') p.set(18, 18, '#ff9aa8');
  }

  // ---- Santa hat with antlers ----
  const antler = (x: number, y: number, far = false) => {
    p.ellipse(x, y, 1.8, 1.8, far ? ANT_D : ANT);
    if (!far) p.set(Math.round(x - 1), Math.round(y - 1), ANT_L);
  };
  if (side) {
    antler(10, 2, true); antler(15, 2);
    // cone leaning back (left), pompom hanging behind
    for (let y = 3; y <= 9; y++) {
      const x0 = 6 - Math.round((9 - y) * 0.35), x1 = 18 - Math.round((9 - y) * 0.6);
      for (let x = x0; x <= x1; x++) p.set(x, y, x >= x1 - 1 ? RED_D : y === 3 ? RED_L : RED);
    }
    p.rect(3, 6, 4, 3, RED); p.rect(2, 8, 3, 3, RED); p.set(2, 10, RED_D);
    p.ellipse(3, 12, 2.2, 2.2, WHITE); p.set(4, 13, WHITE_D);
    p.rect(5, 9, 15, 2, WHITE); p.hline(6, 11, 13, WHITE_D);
  } else {
    antler(7.5, 2.5); antler(16.5, 2);
    // cone drooping to the right
    for (let y = 2; y <= 9; y++) {
      const x0 = 5 + Math.round((9 - y) * 0.55), x1 = 18 - Math.round((9 - y) * 0.25);
      for (let x = x0; x <= x1; x++) p.set(x, y, x >= x1 - 1 ? RED_D : x <= x0 + 1 && !back ? RED_L : RED);
    }
    p.rect(17, 3, 3, 3, RED); p.rect(19, 5, 2, 4, RED); p.set(20, 8, RED_D);
    p.ellipse(20.5, 10, 2.2, 2.2, WHITE); p.set(21, 11, WHITE_D);
    p.rect(3, 9, 18, 2, WHITE); p.hline(4, 11, 16, WHITE_D);
    if (back) p.rect(5, 11, 14, 1, pal.shade);
  }

  // ---- accessories ----
  if (acc === 'glasses' && !back) {
    const ring = (cx: number, cy: number) => {
      p.hline(cx - 1, cy - 2, 3, GLASS); p.hline(cx - 1, cy + 2, 3, GLASS);
      p.vline(cx - 2, cy - 1, 3, GLASS); p.vline(cx + 2, cy - 1, 3, GLASS);
    };
    if (side) { ring(16, 15); p.hline(10, 15, 4, GLASS); }
    else { ring(8, 15); ring(15, 15); p.hline(11, 15, 2, GLASS); }
  }
  if (acc === 'scarf') {
    const SC = '#b0203a', SC_D = '#7a1428', SC_L = '#e0506a';
    for (let x = 5; x < 19; x++) for (let y = 18; y <= 20; y++) p.set(x, y, y === 20 ? SC_D : (x + y) % 4 === 0 ? SC_L : SC);
    if (!back && !side) { p.rect(13, 21, 3, 4, SC); p.vline(15, 21, 4, SC_D); p.set(13, 25, SC_L); p.set(15, 25, SC_L); }
    else if (side) { p.rect(6, 21, 3, 4, SC); p.vline(8, 21, 4, SC_D); p.set(6, 25, SC_L); }
    else { p.rect(8, 21, 3, 3, SC); p.vline(10, 21, 3, SC_D); }
  }
  if (acc === 'book' && !back && wings === 'normal') {
    const bx = side ? 14 : 4, by = 21;
    p.rect(bx, by, 5, 6, BOOK); p.vline(bx, by, 6, BOOK_D); p.hline(bx + 1, by + 1, 3, PAGE); p.set(bx + 2, by + 3, BUCKLE);
    p.ellipse(bx + (side ? 4 : 1), by + 4, 1.4, 1.3, pal.base); // hand holding it
  }
}

function makeBird(color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', frame: number, sit: boolean) {
  const p = new Shifted(CHAR_W, CHAR_H, 0, 0);
  drawBird(p, color, acc, dir, { frame, sit });
  p.outline();
  return p.canvas();
}

// ---------- the three playable characters (drawn by the team: public/sprites/chars.png) ----------
/** Characters to pick from. Each is a fixed colour + accessory; the server knows them by colour. */
export const CHARACTERS: { color: CharColor; acc: Accessory; label: string }[] = [
  { color: 'blue', acc: 'glasses', label: '파랑 · 안경' },
  { color: 'orange', acc: 'scarf', label: '주황 · 목도리' },
  { color: 'yellow', acc: 'book', label: '노랑 · 책' },
];
/** Atlas layout: one row per character, columns down/left/up/right, 24×32 cells, feet on the bottom row. */
export const CHAR_CELL = { w: 24, h: 32 };
const CHAR_ROW: Partial<Record<CharColor, number>> = { blue: 0, orange: 1, yellow: 2 };
const CHAR_COL: Record<Dir, number> = { down: 0, left: 1, up: 2, right: 3 };
let charImg: HTMLImageElement | null = null;
let charLoading: Promise<void> | null = null;
export function loadChars(): Promise<void> {
  if (!charLoading)
    charLoading = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { charImg = im; res(); };
      im.onerror = () => rej(new Error('character sheet failed to load'));
      im.src = import.meta.env.BASE_URL + 'sprites/chars.png';
    });
  return charLoading;
}
export const isCharacter = (c: CharColor) => CHAR_ROW[c] !== undefined;
/**
 * Standing frame from the team's sheet. Only standing views exist so far, so walking and sitting
 * reuse it (the engine adds the walk bob and the sit offset).
 */
function charFrame(color: CharColor, dir: Dir) {
  const row = CHAR_ROW[color]!;
  const c = document.createElement('canvas');
  c.width = CHAR_CELL.w; c.height = CHAR_CELL.h;
  c.getContext('2d')!.drawImage(charImg!, CHAR_COL[dir] * CHAR_CELL.w, row * CHAR_CELL.h, CHAR_CELL.w, CHAR_CELL.h, 0, 0, CHAR_CELL.w, CHAR_CELL.h);
  return c;
}

// ---------- skating tricks from the team's sheets (public/sprites/skate.png) ----------
/**
 * One row per character × trick (blue, orange, yellow; jump, spin, airplane, stretch, swan), up to 8 frames.
 * Cells are 60×44; the figure is centred and its skates touch row `foot` when standing.
 * The art already contains the jump height, the ice shadow and the effects. Drawn facing front/right.
 */
export const SKATE_ART = { w: 60, h: 44, foot: 40 };
const SKATE_TRICKS: Trick[] = ['jump', 'spin', 'airplane', 'stretch', 'swan'];
const SKATE_FRAMES: Partial<Record<CharColor, number[]>> = {
  blue: [8, 8, 8, 8, 8],
  orange: [8, 8, 7, 8, 8],
  yellow: [8, 8, 7, 8, 8],
};
let skateImg: HTMLImageElement | null = null;
let skateLoading: Promise<void> | null = null;
export function loadSkateArt(): Promise<void> {
  if (!skateLoading)
    skateLoading = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { skateImg = im; res(); };
      im.onerror = () => rej(new Error('skate sheet failed to load'));
      im.src = import.meta.env.BASE_URL + 'sprites/skate.png';
    });
  return skateLoading;
}
export const hasSkateArt = (c: CharColor) => skateImg !== null && SKATE_FRAMES[c] !== undefined;
const trickCache = new Map<string, HTMLCanvasElement>();
/** Frame of a trick at progress `p` (0..1). `mirror` for skaters facing left. */
export function trickFrame(color: CharColor, t: Trick, p: number, mirror: boolean): HTMLCanvasElement {
  const ti = SKATE_TRICKS.indexOf(t);
  const n = SKATE_FRAMES[color]![ti];
  const f = Math.min(n - 1, Math.max(0, Math.floor(p * n)));
  const key = `${color}|${t}|${f}|${mirror}`;
  let c = trickCache.get(key);
  if (c) return c;
  if (mirror) c = flipX(trickFrame(color, t, f / n + 0.0001, false));
  else {
    const row = CHAR_ROW[color]! * SKATE_TRICKS.length + ti;
    c = document.createElement('canvas');
    c.width = SKATE_ART.w; c.height = SKATE_ART.h;
    c.getContext('2d')!.drawImage(skateImg!, f * SKATE_ART.w, row * SKATE_ART.h, SKATE_ART.w, SKATE_ART.h, 0, 0, SKATE_ART.w, SKATE_ART.h);
  }
  trickCache.set(key, c);
  return c;
}

const cache = new Map<string, HTMLCanvasElement>();
export function birdSprite(color: CharColor, acc: Accessory, dir: Dir, frame: number, sit = false) {
  if (isCharacter(color) && charImg) {
    const key = `char|${color}|${dir}`;
    let c = cache.get(key);
    if (!c) { c = charFrame(color, dir); cache.set(key, c); }
    return c;
  }
  const key = `${color}|${acc}|${dir}|${frame}|${sit}`;
  let c = cache.get(key);
  if (c) return c;
  if (dir === 'left') c = flipX(birdSprite(color, acc, 'right', frame, sit));
  else c = makeBird(color, acc, dir === 'right' ? 'side' : dir, frame, sit);
  cache.set(key, c);
  return c;
}

// ---------- shared emote art (chat buttons + overhead sprites) ----------
const EMOTE_FILES: Record<Emote, string> = {
  sparkle: 'sparkle', steam: 'coffee', note: 'music', sleep: 'sleep', heart: 'heart', wow: 'alert',
};
const emoteImages: Partial<Record<Emote, HTMLImageElement>> = {};
let emoteLoading: Promise<void> | null = null;
export function loadEmoteArt(): Promise<void> {
  if (!emoteLoading) {
    emoteLoading = Promise.all(Object.entries(EMOTE_FILES).map(([key, file]) => new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => { emoteImages[key as Emote] = img; resolve(); };
      img.onerror = () => reject(new Error(`emote art failed to load: ${file}`));
      img.src = `${import.meta.env.BASE_URL}sprites/emotes/${file}.png`;
    }))).then(() => {});
  }
  return emoteLoading;
}

const emoteCache = new Map<string, HTMLCanvasElement>();
export function emoteSprite(e: Emote) {
  let c = emoteCache.get(e);
  if (c) return c;
  const img = emoteImages[e];
  if (img) {
    c = document.createElement('canvas');
    c.width = 20; c.height = 20;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    emoteCache.set(e, c);
    return c;
  }
  const p = new Pix(11, 11);
  const Y = '#ffd866', W = '#ffffff', G = '#9aa0ac';
  switch (e) {
    case 'sparkle':
      p.vline(5, 1, 9, Y); p.hline(1, 5, 9, Y); p.rect(4, 4, 3, 3, Y); p.set(5, 5, W);
      p.set(1, 1, Y); p.set(9, 2, Y);
      break;
    case 'steam':
      p.set(3, 8, G); p.set(4, 7, G); p.set(3, 6, G); p.set(3, 5, G); p.set(4, 4, G); p.set(4, 3, G); p.set(3, 2, G);
      p.set(7, 8, W); p.set(6, 7, W); p.set(7, 6, W); p.set(7, 5, W); p.set(6, 4, W); p.set(6, 3, W); p.set(7, 2, W);
      break;
    case 'note':
      p.rect(2, 7, 3, 2, '#ffd866'); p.vline(4, 2, 6, '#ffd866'); p.rect(4, 1, 4, 1, '#ffd866'); p.rect(7, 1, 1, 2, '#ffd866');
      p.rect(6, 5, 3, 2, '#8db8f0'); p.vline(8, 1, 5, '#8db8f0');
      break;
    case 'sleep':
      p.hline(1, 6, 4, '#cfe2ff'); p.set(3, 7, '#cfe2ff'); p.set(2, 8, '#cfe2ff'); p.hline(1, 9, 4, '#cfe2ff');
      p.hline(6, 1, 4, W); p.set(8, 2, W); p.set(7, 3, W); p.hline(6, 4, 4, W);
      break;
    case 'heart':
      p.ellipse(3.5, 4, 2.5, 2.5, RED); p.ellipse(7.5, 4, 2.5, 2.5, RED); p.tri(5.5, 5, 9, 10, RED);
      p.set(3, 3, '#ffb3b3');
      break;
    case 'wow':
      p.rect(4, 1, 3, 6, '#ffd866'); p.rect(4, 8, 3, 2, '#ffd866');
      break;
  }
  p.outline();
  c = p.canvas();
  emoteCache.set(e, c);
  return c;
}

// ---------- tree ornaments ----------
const ORN_SHEET: Record<OrnamentType, SheetName> = {
  ball: 'ornRed', gold: 'ornGold', bell: 'starGold', candy: 'caneRed', gift: 'giftRed',
  bow: 'bowRed', stocking: 'stocking', candle: 'ornBlue', wreath: 'wreath',
};
/** Tree ornament sprite: sheet art converted to ~13px pixel art. */
export function ornamentSprite(t: OrnamentType) {
  const [, , w, h] = SHEET[ORN_SHEET[t]];
  return sheetSprite(ORN_SHEET[t], 13 / Math.max(w, h), 8);
}

export const ORNAMENT_LABEL: Record<OrnamentType, string> = {
  ball: '빨간 오너먼트', gold: '금빛 오너먼트', bell: '반짝 별', candy: '지팡이 사탕', gift: '선물상자',
  bow: '리본', stocking: '양말', candle: '눈꽃 오너먼트', wreath: '리스',
};


// ---------- ice skating poses (same bird, bigger canvas so wings/legs can reach out) ----------
export const SKATE_W = 36;
export const SKATE_H = 36;
/** Where the 18×21 village sprite sits inside the skate canvas (feet line up). */
export const SKATE_OFF = { x: 6, y: 4 };
export type SkatePose = 'idle' | 'glide' | 'spin' | 'jump' | 'airplane' | 'stretch' | 'swan';
export const SKATE_POSES: { pose: SkatePose; label: string; frames: number }[] = [
  { pose: 'idle', label: '서기', frames: 1 },
  { pose: 'glide', label: '활주', frames: 2 },
  { pose: 'spin', label: '회전', frames: 4 },
  { pose: 'jump', label: '점프', frames: 3 },
  { pose: 'airplane', label: '비행기', frames: 2 },
  { pose: 'stretch', label: '기지개', frames: 2 },
  { pose: 'swan', label: '백조', frames: 2 },
];

function skateCanvas(color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', o: BirdOpt) {
  const p = new Shifted(SKATE_W, SKATE_H, SKATE_OFF.x, SKATE_OFF.y);
  drawBird(p, color, acc, dir, o);
  p.outline();
  return p.canvas();
}
const skateCache = new Map<string, HTMLCanvasElement>();
/** Skating sprite; `dir` matters for idle/glide (left is mirrored). */
export function skateSprite(color: CharColor, acc: Accessory, pose: SkatePose, dir: Dir, frame: number): HTMLCanvasElement {
  const key = `${color}|${acc}|${pose}|${dir}|${frame}`;
  let c = skateCache.get(key);
  if (c) return c;
  const side = dir === 'left' || dir === 'right';
  if (dir === 'left' && pose !== 'spin') c = flipX(skateSprite(color, acc, pose, 'right', frame));
  else {
    const base = { frame: 0, sit: false };
    switch (pose) {
      case 'idle': c = skateCanvas(color, acc, side ? 'side' : (dir as 'down' | 'up'), { ...base, feet: 'skate' }); break;
      case 'glide':
        c = side
          ? skateCanvas(color, acc, 'side', { ...base, feet: frame % 2 ? 'skate' : 'push', wings: frame % 2 ? 'normal' : 'out' })
          : skateCanvas(color, acc, dir as 'down' | 'up', { ...base, feet: 'skate', wings: frame % 2 ? 'normal' : 'out' });
        break;
      case 'spin': {
        const d = (['down', 'side', 'up', 'side'] as const)[frame % 4];
        c = skateCanvas(color, acc, d, { ...base, feet: 'skate', wings: 'out' });
        if (frame % 4 === 3) c = flipX(c);
        break;
      }
      case 'jump':
        c = [
          () => skateCanvas(color, acc, 'down', { ...base, feet: 'skate', wings: 'normal', crouch: 1 }),
          () => skateCanvas(color, acc, 'down', { ...base, feet: 'tuck', wings: 'up', crouch: -2 }),
          () => skateCanvas(color, acc, 'down', { ...base, feet: 'skate', wings: 'out', crouch: 1 }),
        ][frame % 3]();
        break;
      case 'airplane': c = skateCanvas(color, acc, 'side', { ...base, feet: 'airplane', wings: 'out', crouch: frame % 2 }); break;
      case 'stretch': c = skateCanvas(color, acc, 'down', { ...base, feet: 'skate', wings: 'up', crouch: frame % 2 ? -1 : 0 }); break;
      case 'swan': c = skateCanvas(color, acc, 'down', { ...base, feet: 'skate', wings: 'wide', flap: frame % 2 ? 2 : 0 }); break;
    }
  }
  skateCache.set(key, c!);
  return c!;
}
