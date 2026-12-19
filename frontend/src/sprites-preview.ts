// Dev-only page: village bird walk frames + ice-skating poses built from the same bird.
import { birdSprite, skateSprite, SKATE_POSES, SKATE_W, SKATE_H, SKATE_OFF, CHAR_W, CHAR_H, COLOR_LABEL } from './game/characters';
import { CHAR_COLORS, type Accessory, type CharColor } from '../shared/types';

const Z = 6;
const root = document.getElementById('root')!;
let color: CharColor = 'orange';
let acc: Accessory = 'scarf';
let anims: { cv: HTMLCanvasElement; frames: HTMLCanvasElement[]; ms: number }[] = [];

function paint(cv: HTMLCanvasElement, f: HTMLCanvasElement, off = { x: 0, y: 0 }) {
  const ctx = cv.getContext('2d')!; ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(f, off.x * Z, off.y * Z, f.width * Z, f.height * Z);
}
function section(title: string) {
  const h = document.createElement('h2'); h.textContent = title; root.appendChild(h);
  const row = document.createElement('div'); row.className = 'row'; root.appendChild(row);
  return row;
}
// every cell uses the skate canvas size; village frames are placed at SKATE_OFF so feet line up
function cell(row: HTMLElement, label: string, frames: HTMLCanvasElement[], ice: boolean, ms = 0) {
  const d = document.createElement('div'); d.className = ice ? 'cell ice' : 'cell';
  const cv = document.createElement('canvas'); cv.width = SKATE_W * Z; cv.height = SKATE_H * Z;
  d.appendChild(cv); d.append(label); row.appendChild(d);
  const off = frames[0].width === CHAR_W && frames[0].height === CHAR_H ? SKATE_OFF : { x: 0, y: 0 };
  if (ms) anims.push({ cv, frames, ms }); else paint(cv, frames[0], off);
  (cv as any).__off = off;
}

function build() {
  root.innerHTML = ''; anims = [];
  const bar = document.createElement('div'); bar.className = 'bar';
  for (const c of CHAR_COLORS) {
    const b = document.createElement('button'); b.textContent = COLOR_LABEL[c]; if (c === color) b.className = 'on';
    b.onclick = () => { color = c; build(); }; bar.appendChild(b);
  }
  for (const [a, l] of [['none', '없음'], ['scarf', '목도리'], ['glasses', '안경'], ['book', '책']] as [Accessory, string][]) {
    const b = document.createElement('button'); b.textContent = l; if (a === acc) b.className = 'on';
    b.onclick = () => { acc = a; build(); }; bar.appendChild(b);
  }
  root.appendChild(bar);
  const DIRS = [['down', '앞'], ['right', '오른쪽'], ['up', '뒤'], ['left', '왼쪽']] as const;
  let row = section('마을 캐릭터 (지금 게임 속 모습)');
  for (const [d, l] of DIRS) cell(row, l, [0, 1, 2, 3].map((i) => birdSprite(color, acc, d, i)), false, 160);
  row = section('스케이트 동작 — 움직임');
  for (const p of SKATE_POSES) cell(row, p.label, Array.from({ length: p.frames }, (_, i) => skateSprite(color, acc, p.pose, 'right', i)), true, p.pose === 'spin' ? 110 : 320);
  row = section('스케이트 동작 — 프레임');
  for (const p of SKATE_POSES) for (let i = 0; i < p.frames; i++) cell(row, `${p.label} ${i + 1}`, [skateSprite(color, acc, p.pose, 'right', i)], true);
}
build();

const t0 = performance.now();
const loop = (t: number) => {
  for (const a of anims) paint(a.cv, a.frames[Math.floor(Math.max(0, t - t0) / a.ms) % a.frames.length], (a.cv as any).__off);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
