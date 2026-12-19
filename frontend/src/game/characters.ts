import type { Accessory, CharColor, Dir, Emote, OrnamentType } from '../../shared/types';
import { Pix, flipX } from './pix';
import { SHEET, sheetSprite, type SheetName } from './sheet';

export const CHAR_W = 18;
export const CHAR_H = 21;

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

function hatFront(p: Pix) {
  // cone leaning right
  p.hline(5, 6, 8, RED); p.hline(6, 5, 7, RED); p.hline(7, 4, 6, RED);
  p.hline(9, 3, 5, RED); p.hline(11, 2, 3, RED);
  p.set(12, 6, RED_D); p.set(12, 5, RED_D); p.set(12, 4, RED_D); p.set(13, 3, RED_D);
  p.set(7, 5, RED_L); p.set(8, 4, RED_L);
  p.ellipse(14.6, 2.6, 1.7, 1.7, WHITE); p.set(15, 3, WHITE_D);
  p.hline(4, 7, 10, WHITE); p.hline(4, 8, 10, WHITE); p.hline(5, 8, 8, WHITE_D);
}
function hatSide(p: Pix) {
  // cone leaning back (left) for right-facing sprite
  p.hline(5, 6, 8, RED); p.hline(5, 5, 7, RED); p.hline(4, 4, 7, RED);
  p.hline(3, 3, 6, RED); p.hline(2, 2, 4, RED);
  p.set(11, 6, RED_D); p.set(11, 5, RED_D); p.set(10, 4, RED_D);
  p.ellipse(2.2, 2.4, 1.7, 1.7, WHITE);
  p.hline(4, 7, 10, WHITE); p.hline(4, 8, 10, WHITE); p.hline(6, 8, 7, WHITE_D);
}

type Wings = 'normal' | 'out' | 'up' | 'wide';
type Feet = 'walk' | 'skate' | 'push' | 'tuck' | 'airplane';
interface BirdOpt { frame: number; sit: boolean; wings?: Wings; feet?: Feet; crouch?: number; flap?: number }

/** Pix drawn through a movable offset, so the bird can sit inside a larger canvas. */
class Shifted extends Pix {
  constructor(w: number, h: number, public ox: number, public oy: number) { super(w, h); }
  set(x: number, y: number, c: string | null) { super.set(x + this.ox, y + this.oy, c); }
  get(x: number, y: number) { return super.get(x + this.ox, y + this.oy); }
}

const BLADE = '#dfe6ef', BLADE_D = '#8a93a3';

function drawBird(p: Shifted, color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', o: BirdOpt) {
  const pal = PALETTES[color];
  const { frame, sit } = o;
  const wings = o.wings ?? 'normal', feet = o.feet ?? 'walk';
  const walkL = frame === 1, walkR = frame === 3;
  const blade = (x: number, y: number, w: number) => { p.rect(x, y, w, 1, BLADE); p.set(x + w - 1, y, BLADE_D); };
  // feet (drawn before crouch so they stay on the ice)
  if (!sit) {
    if (feet === 'walk') {
      if (dir === 'side') {
        p.rect(walkL ? 5 : 7, 19, 2, 1, BEAK);
        p.rect(walkR ? 11 : 9, 19, 2, 1, BEAK);
      } else {
        if (!walkL) p.rect(6, 19, 2, 1, BEAK); else p.rect(6, 18, 2, 1, BEAK_D);
        if (!walkR) p.rect(10, 19, 2, 1, BEAK); else p.rect(10, 18, 2, 1, BEAK_D);
      }
    } else if (feet === 'skate') {
      if (dir === 'side') { p.rect(7, 19, 2, 1, BEAK_D); blade(6, 20, 4); p.rect(10, 19, 2, 1, BEAK); blade(9, 20, 4); }
      else { p.rect(6, 19, 2, 1, BEAK); blade(5, 20, 3); p.rect(10, 19, 2, 1, BEAK); blade(10, 20, 3); }
    } else if (feet === 'tuck') {
      p.rect(6, 18, 2, 1, BEAK); blade(5, 19, 3); p.rect(10, 18, 2, 1, BEAK); blade(10, 19, 3);
    } else if (feet === 'push') { // side: back foot kicks out behind
      p.set(4, 18, BEAK_D); p.rect(2, 18, 2, 1, BEAK_D); blade(1, 19, 4);
      p.rect(9, 19, 2, 1, BEAK); blade(8, 20, 4);
    } else if (feet === 'airplane') { // side: standing foot + leg stretched back
      p.rect(9, 19, 2, 1, BEAK); blade(8, 20, 4);
      p.rect(1, 14, 3, 1, BEAK_D); p.rect(-1, 14, 2, 1, BEAK); blade(-2, 15, 4);
    }
  }
  p.oy += o.crouch ?? 0;
  const wy = 14.5 + (frame % 2 === 1 && wings === 'normal' ? -1 : 0);
  const f = o.flap ?? 0;
  // wings behind the body
  if (dir !== 'side') {
    if (wings === 'normal') { p.ellipse(3, wy, 1.6, 2.2, pal.shade); p.ellipse(15, wy, 1.6, 2.2, pal.shade); }
    else if (wings === 'out') { p.ellipse(1, 13, 2.8, 1.5, pal.shade); p.ellipse(17, 13, 2.8, 1.5, pal.shade); }
    else if (wings === 'up') { p.ellipse(2, 7, 1.5, 2.8, pal.shade); p.ellipse(16, 7, 1.5, 2.8, pal.shade); }
    else if (wings === 'wide') {
      p.ellipse(0.5, 11 - f, 3, 1.6, pal.shade); p.ellipse(-1.5, 10 - f * 1.5, 1.6, 1.2, pal.shade);
      p.ellipse(17.5, 11 - f, 3, 1.6, pal.shade); p.ellipse(19.5, 10 - f * 1.5, 1.6, 1.2, pal.shade);
    }
  } else if (wings === 'out') p.ellipse(3, 12, 3, 1.3, pal.shade); // far wing reaching back
  // body
  p.ball(9, 13, 6, 5.5, pal.base, pal.shade, pal.light);
  if (dir === 'down') {
    p.ellipse(9, 15.6, 3.6, 2.6, pal.belly);
    for (const ex of [6, 10]) {
      p.rect(ex, 11, 2, 2, EYE);
      p.set(ex, 11, '#ffffff');
    }
    p.rect(8, 13, 2, 1, BEAK); p.rect(8, 14, 2, 1, BEAK_D);
    if (acc === 'glasses') {
      for (const lx of [5, 9]) {
        p.hline(lx + 1, 10, 2, FRAME); p.hline(lx + 1, 13, 2, FRAME);
        p.vline(lx, 11, 2, FRAME); p.vline(lx + 3, 11, 2, FRAME);
      }
    } else {
      p.set(4, 13, '#ff9aa8'); p.set(13, 13, '#ff9aa8');
    }
  } else if (dir === 'side') {
    p.ellipse(10.5, 15.6, 3, 2.4, pal.belly);
    p.rect(11, 11, 2, 2, EYE); p.set(11, 11, '#ffffff');
    p.rect(15, 12, 2, 1, BEAK); p.rect(15, 13, 1, 1, BEAK_D);
    if (acc === 'glasses') {
      p.hline(11, 10, 2, FRAME); p.hline(11, 13, 2, FRAME); p.vline(10, 11, 2, FRAME); p.vline(13, 11, 2, FRAME);
      p.hline(6, 11, 4, FRAME);
    } else p.set(13, 14, '#ff9aa8');
    // near wing
    if (wings === 'out') { p.ellipse(15, 13.5, 3.2, 1.3, pal.shade); p.set(14, 13, pal.base); }
    else { p.ellipse(7, wy, 2.6, 2, pal.shade); p.set(6, wy - 1, pal.base); }
  } else {
    p.rect(8, 17, 2, 1, pal.shade);
  }
  if (acc === 'scarf') {
    const y = 15;
    for (let x = 3; x <= 14; x++) if (p.get(x, y) && (wings === 'normal' || p.inEllipse(x, y, 9, 13, 6, 5.5))) { p.set(x, y, RED); p.set(x, y + 1, x % 3 === 0 ? WHITE : RED_D); }
    if (dir !== 'up') { p.rect(dir === 'side' ? 5 : 11, 17, 2, 2, RED); p.set(dir === 'side' ? 5 : 11, 18, WHITE); }
    else { p.rect(8, 17, 2, 2, RED); }
  }
  if (dir === 'side') hatSide(p); else hatFront(p);
}

function makeBird(color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', frame: number, sit: boolean) {
  const p = new Shifted(CHAR_W, CHAR_H, 0, 0);
  drawBird(p, color, acc, dir, { frame, sit });
  p.outline();
  return p.canvas();
}

const cache = new Map<string, HTMLCanvasElement>();
export function birdSprite(color: CharColor, acc: Accessory, dir: Dir, frame: number, sit = false) {
  const key = `${color}|${acc}|${dir}|${frame}|${sit}`;
  let c = cache.get(key);
  if (c) return c;
  if (dir === 'left') c = flipX(birdSprite(color, acc, 'right', frame, sit));
  else c = makeBird(color, acc, dir === 'right' ? 'side' : dir, frame, sit);
  cache.set(key, c);
  return c;
}

// ---------- emote icons (9x9) ----------
const emoteCache = new Map<string, HTMLCanvasElement>();
export function emoteSprite(e: Emote) {
  let c = emoteCache.get(e);
  if (c) return c;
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
export const SKATE_W = 26;
export const SKATE_H = 25;
/** Where the 18×21 village sprite sits inside the skate canvas (feet line up). */
export const SKATE_OFF = { x: 4, y: 3 };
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
