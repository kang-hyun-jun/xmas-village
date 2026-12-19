import type { Accessory, CharColor, Dir, Emote, OrnamentType } from '../../shared/types';
import { Pix, flipX } from './pix';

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

function makeBird(color: CharColor, acc: Accessory, dir: 'down' | 'up' | 'side', frame: number, sit: boolean) {
  const pal = PALETTES[color];
  const p = new Pix(CHAR_W, CHAR_H);
  const walkL = frame === 1, walkR = frame === 3;
  // feet
  if (!sit) {
    if (dir === 'side') {
      p.rect(walkL ? 5 : 7, 19, 2, 1, BEAK);
      p.rect(walkR ? 11 : 9, 19, 2, 1, BEAK);
    } else {
      if (!walkL) p.rect(6, 19, 2, 1, BEAK); else p.rect(6, 18, 2, 1, BEAK_D);
      if (!walkR) p.rect(10, 19, 2, 1, BEAK); else p.rect(10, 18, 2, 1, BEAK_D);
    }
  }
  // wings (behind body edges for front/back)
  const wy = 14.5 + (frame % 2 === 1 ? -1 : 0);
  if (dir !== 'side') {
    p.ellipse(3, wy, 1.6, 2.2, pal.shade);
    p.ellipse(15, wy, 1.6, 2.2, pal.shade);
  }
  // body
  p.ball(9, 13, 6, 5.5, pal.base, pal.shade, pal.light);
  if (dir === 'down') {
    p.ellipse(9, 15.6, 3.6, 2.6, pal.belly);
    // eyes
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
    // wing
    p.ellipse(7, wy, 2.6, 2, pal.shade);
    p.set(6, wy - 1, pal.base);
  } else {
    // back: tail tuft
    p.rect(8, 17, 2, 1, pal.shade);
  }
  if (acc === 'scarf') {
    const y = 15;
    for (let x = 3; x <= 14; x++) if (p.get(x, y)) { p.set(x, y, RED); p.set(x, y + 1, x % 3 === 0 ? WHITE : RED_D); }
    if (dir !== 'up') { p.rect(dir === 'side' ? 5 : 11, 17, 2, 2, RED); p.set(dir === 'side' ? 5 : 11, 18, WHITE); }
    else { p.rect(8, 17, 2, 2, RED); }
  }
  if (dir === 'side') hatSide(p); else hatFront(p);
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

// ---------- tree ornaments (9x9) ----------
const ornCache = new Map<string, HTMLCanvasElement>();
export function ornamentSprite(t: OrnamentType) {
  let c = ornCache.get(t);
  if (c) return c;
  const p = new Pix(11, 11);
  const GOLD = '#f5c33b', GOLD_D = '#b8861d', GREEN = '#2f7a3f';
  switch (t) {
    case 'ball': p.rect(5, 1, 1, 2, GOLD); p.ball(5.5, 6, 3.5, 3.5, RED, RED_D, '#ffb3b3'); break;
    case 'gold': p.rect(5, 1, 1, 2, '#9aa0ac'); p.ball(5.5, 6, 3.5, 3.5, GOLD, GOLD_D, '#fff1a8'); break;
    case 'bell':
      p.tri(5.5, 2, 8, 8, GOLD); p.hline(2, 8, 7, GOLD_D); p.set(5, 9, GOLD_D); p.set(4, 4, '#fff1a8'); p.set(5, 1, RED);
      break;
    case 'candy':
      for (let y = 3; y <= 9; y++) p.set(6, y, y % 2 ? RED : WHITE);
      p.set(5, 2, WHITE); p.set(4, 2, RED); p.set(3, 3, WHITE); p.set(3, 4, RED);
      break;
    case 'gift':
      p.rect(2, 4, 7, 6, RED); p.vline(5, 4, 6, GOLD); p.hline(2, 6, 7, GOLD);
      p.set(4, 3, GOLD); p.set(6, 3, GOLD); p.set(3, 2, GOLD); p.set(7, 2, GOLD);
      break;
    case 'bow':
      p.ellipse(3, 4.5, 2.2, 2, RED); p.ellipse(8, 4.5, 2.2, 2, RED); p.rect(5, 3, 1, 3, RED_D);
      p.set(4, 7, RED); p.set(3, 8, RED); p.set(6, 7, RED); p.set(7, 8, RED);
      break;
    case 'stocking':
      p.rect(3, 1, 4, 2, WHITE); p.rect(3, 3, 4, 4, RED); p.rect(3, 7, 6, 2, RED); p.set(8, 7, RED_D);
      break;
    case 'candle':
      p.set(5, 1, '#ffd866'); p.set(5, 2, '#ff9a2a'); p.rect(4, 3, 3, 6, WHITE); p.set(6, 4, WHITE_D); p.hline(3, 9, 5, GOLD);
      break;
    case 'wreath':
      p.ellipse(5.5, 5.5, 4, 4, GREEN); p.ellipse(5.5, 5.5, 1.8, 1.8, null);
      p.set(3, 3, RED); p.set(8, 4, RED); p.set(4, 8, RED); p.rect(5, 8, 2, 2, RED);
      break;
  }
  p.outline();
  c = p.canvas();
  ornCache.set(t, c);
  return c;
}

export const ORNAMENT_LABEL: Record<OrnamentType, string> = {
  ball: '빨간 오너먼트', gold: '금빛 방울', bell: '종', candy: '지팡이 사탕', gift: '선물상자',
  bow: '리본', stocking: '양말', candle: '촛불', wreath: '리스',
};
