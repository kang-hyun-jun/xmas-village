import type { Dir, MapId } from '../../shared/types';
import { T } from './art';

export interface PropInst { kind: string; x: number; y: number; id?: string }
export interface Portal { x: number; y: number; w: number; h: number; to: MapId; tx: number; ty: number; dir: Dir }
export type InteractKind = 'sit' | 'tree' | 'dj' | 'coffee' | 'fire' | 'rink' | 'sign';
export interface Interact {
  x: number; y: number; r: number; kind: InteractKind; label: string;
  seat?: { x: number; y: number; dir: Dir };
  text?: string;
}
export interface MapLabel { x: number; y: number; text: string }

export interface MapDef {
  id: MapId;
  name: string;
  w: number; // tiles
  h: number;
  tiles: string[][];
  solid: boolean[][];
  props: PropInst[];
  portals: Portal[];
  interacts: Interact[];
  labels: MapLabel[];
  spawn: { x: number; y: number };
  outdoor: boolean;
  darkness: number;
  tint: string;
  music: string;
  dance?: { x: number; y: number; w: number; h: number }; // tile rect
}

function blank(id: MapId, name: string, w: number, h: number, fill: string): MapDef {
  return {
    id, name, w, h,
    tiles: Array.from({ length: h }, () => Array(w).fill(fill)),
    solid: Array.from({ length: h }, () => Array(w).fill(false)),
    props: [], portals: [], interacts: [], labels: [],
    spawn: { x: w * 8, y: h * 8 }, outdoor: false, darkness: 0, tint: '#0a0c1e', music: 'outdoor',
  };
}
function paint(m: MapDef, x: number, y: number, w: number, h: number, tile: string, solid?: boolean) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      if (j < 0 || i < 0 || j >= m.h || i >= m.w) continue;
      m.tiles[j][i] = tile;
      if (solid !== undefined) m.solid[j][i] = solid;
    }
}
/** Standard indoor room: wall top row, 2 rows of wall face, side & bottom walls, door gap at bottom. */
function room(m: MapDef, wallFace: string, wallTop: string, floor: string, doorCol: number) {
  paint(m, 0, 0, m.w, m.h, floor, false);
  paint(m, 0, 0, m.w, 1, wallTop, true);
  paint(m, 0, 1, m.w, 2, wallFace, true);
  paint(m, 0, 0, 1, m.h, wallTop, true);
  paint(m, m.w - 1, 0, 1, m.h, wallTop, true);
  paint(m, 0, m.h - 1, m.w, 1, wallTop, true);
  paint(m, doorCol, m.h - 1, 2, 1, 'doormat', false);
}
const P = (m: MapDef, kind: string, x: number, y: number, id?: string) => m.props.push({ kind, x, y, id });
const seat = (x: number, y: number, dir: Dir = 'down'): Interact => ({ x, y: y + 4, r: 14, kind: 'sit', label: '앉기', seat: { x, y, dir } });

// ---------------- Lodge (spawn) ----------------
function lodge(): MapDef {
  const m = blank('lodge', '벽난로 오두막', 16, 12, 'wood');
  room(m, 'brick', 'walltop', 'wood', 7);
  m.music = 'lodge'; m.darkness = 0.32; m.tint = '#1a0e08';
  m.spawn = { x: 128, y: 136 };
  for (let x = 16; x < 240; x += 32) P(m, 'garland', x, 36);
  P(m, 'window', 30, 10); P(m, 'window', 190, 10);
  P(m, 'fireplace', 104, 16);
  P(m, 'bookshelf', 18, 22);
  P(m, 'xmasTree', 200, 30);
  P(m, 'gifts', 194, 74);
  P(m, 'rug', 92, 98);
  P(m, 'sofa', 40, 100);
  P(m, 'armchair', 170, 102);
  P(m, 'lampStand', 20, 112);
  P(m, 'plant', 222, 140);
  P(m, 'plant', 22, 146);
  m.portals.push({ x: 112, y: 182, w: 32, h: 10, to: 'town', tx: 128, ty: 144, dir: 'down' });
  m.interacts.push({ x: 128, y: 70, r: 26, kind: 'fire', label: '불 쬐기' });
  m.interacts.push(seat(52, 118), seat(70, 118), seat(181, 120));
  m.labels.push({ x: 128, y: 8, text: '🔥 벽난로 오두막' });
  return m;
}

// ---------------- Town (outdoor hub) ----------------
function town(): MapDef {
  const m = blank('town', '눈 덮인 마을', 44, 32, 'snow');
  m.outdoor = true; m.darkness = 0.76; m.music = 'outdoor';
  // paths
  paint(m, 2, 13, 42, 2, 'path');
  paint(m, 7, 7, 2, 7, 'path');
  paint(m, 19, 7, 2, 7, 'path');
  paint(m, 32, 7, 2, 7, 'path');
  paint(m, 20, 15, 2, 17, 'path');
  paint(m, 16, 19, 10, 6, 'plaza');
  // buildings
  P(m, 'cabin', 64, 16);
  P(m, 'cafeHouse', 240, 12);
  P(m, 'djHall', 456, 12);
  P(m, 'rinkGate', 638, 176);
  P(m, 'plazaArch', 296, 452);
  m.portals.push({ x: 116, y: 116, w: 24, h: 10, to: 'lodge', tx: 128, ty: 164, dir: 'up' });
  m.portals.push({ x: 306, y: 116, w: 28, h: 10, to: 'cafe', tx: 160, ty: 196, dir: 'up' });
  m.portals.push({ x: 512, y: 116, w: 32, h: 10, to: 'dj', tx: 160, ty: 196, dir: 'up' });
  m.portals.push({ x: 316, y: 502, w: 40, h: 10, to: 'plaza', tx: 288, ty: 30, dir: 'down' });
  m.interacts.push({ x: 668, y: 244, r: 46, kind: 'rink', label: '아이스링크 둘러보기' });
  m.labels.push({ x: 128, y: 6, text: '🔥 벽난로 오두막' });
  m.labels.push({ x: 320, y: 40, text: '☕ 카페' });
  m.labels.push({ x: 528, y: 6, text: '🎧 DJ 라운지' });
  m.labels.push({ x: 670, y: 168, text: '⛸ 아이스링크 · 준비 중' });
  m.labels.push({ x: 336, y: 444, text: '🎄 광장 ↓' });
  // central mini plaza with fountain + tree
  P(m, 'fountainIce', 312, 318);
  P(m, 'xmasTree', 264, 300);
  P(m, 'xmasTree', 374, 300);
  P(m, 'bench', 270, 372); P(m, 'bench', 370, 372);
  // lamps along the main road
  for (const x of [40, 170, 270, 390, 460, 600]) P(m, 'lamp', x, 160);
  for (const x of [100, 230, 410, 540]) P(m, 'lamp', x, 246);
  P(m, 'lamp', 300, 440); P(m, 'lamp', 364, 440);
  P(m, 'mailbox', 410, 124);
  P(m, 'snowman', 150, 290);
  P(m, 'snowman', 560, 330);
  P(m, 'gifts', 180, 318);
  P(m, 'bench', 480, 290);
  // trees: border + clusters (avoid paths)
  const trees: [number, number][] = [
    [0, 120], [8, 200], [0, 280], [10, 360], [0, 440], [30, 470],
    [70, 300], [90, 380], [60, 420], [130, 440], [170, 380], [200, 450], [230, 400],
    [410, 400], [440, 450], [470, 380], [510, 440], [560, 400], [600, 450], [640, 400], [670, 300], [670, 460],
    [610, 300], [200, 10], [410, 0], [620, 0], [660, 60],
  ];
  for (const [x, y] of trees) P(m, 'pine', x, y);
  for (const [x, y] of [[40, 160], [210, 140], [420, 160], [610, 130], [120, 330], [520, 300], [250, 470], [400, 470]] as [number, number][])
    P(m, 'pineSmall', x, y);
  for (const [x, y] of [[150, 196], [440, 196], [20, 250], [600, 250]] as [number, number][]) P(m, 'bush', x, y);
  for (let x = 450; x < 640; x += 16) if (x < 500 || x > 520) P(m, 'fence', x, 494);
  return m;
}

// ---------------- Cafe ----------------
function cafe(): MapDef {
  const m = blank('cafe', '카페', 20, 14, 'cafe');
  room(m, 'brick', 'walltop', 'cafe', 9);
  m.music = 'cafe'; m.darkness = 0.12; m.tint = '#1a0e08';
  m.spawn = { x: 160, y: 196 };
  for (let x = 16; x < 304; x += 32) P(m, 'garland', x, 36);
  P(m, 'menuBoard', 16, 12);
  P(m, 'window', 196, 10); P(m, 'window', 250, 10);
  P(m, 'cakeCase', 40, 40);
  P(m, 'counter', 96, 42);
  P(m, 'espresso', 182, 46);
  P(m, 'plant', 18, 44); P(m, 'plant', 284, 44);
  P(m, 'bookshelf', 220, 38);
  // tables + chairs (like the reference)
  const tables: [number, number][] = [[48, 112], [140, 150], [232, 108]];
  for (const [tx, ty] of tables) {
    P(m, 'table', tx, ty);
    P(m, 'chairY', tx - 18, ty + 6);
    P(m, 'chairG', tx + 28, ty + 6);
    m.interacts.push(seat(tx - 10, ty + 22, 'right'), seat(tx + 36, ty + 22, 'left'));
  }
  P(m, 'xmasTree', 270, 150);
  P(m, 'gifts', 252, 186);
  P(m, 'lampStand', 20, 170);
  P(m, 'armchair', 84, 168);
  m.interacts.push(seat(95, 184));
  m.portals.push({ x: 144, y: 214, w: 32, h: 10, to: 'town', tx: 320, ty: 142, dir: 'down' });
  m.interacts.push({ x: 136, y: 84, r: 26, kind: 'coffee', label: '커피 주문' });
  m.interacts.push({ x: 31, y: 44, r: 22, kind: 'sign', label: '메뉴 보기', text: '오늘의 메뉴 · 바닐라 라떼 · 진저브레드 쿠키 · 핫초코 · 딸기 케이크' });
  m.labels.push({ x: 160, y: 8, text: '☕ 카페 (집중·휴식)' });
  return m;
}

// ---------------- DJ lounge ----------------
function dj(): MapDef {
  const m = blank('dj', 'DJ 라운지', 20, 14, 'dj');
  room(m, 'djwall', 'djtop', 'dj', 9);
  m.music = 'dj'; m.darkness = 0.5; m.tint = '#08051a';
  m.spawn = { x: 160, y: 196 };
  m.dance = { x: 7, y: 6, w: 6, h: 4 };
  paint(m, 7, 6, 6, 4, 'dance');
  P(m, 'neonSign', 136, 12);
  P(m, 'djBooth', 120, 40);
  P(m, 'speaker', 92, 38); P(m, 'speaker', 208, 38);
  P(m, 'beanbag', 30, 150); P(m, 'beanbag', 60, 170); P(m, 'beanbag', 250, 160); P(m, 'beanbag', 276, 140);
  P(m, 'plant', 18, 44); P(m, 'plant', 284, 44);
  m.interacts.push(seat(41, 160), seat(71, 180), seat(261, 170), seat(287, 150));
  m.portals.push({ x: 144, y: 214, w: 32, h: 10, to: 'town', tx: 528, ty: 142, dir: 'down' });
  m.interacts.push({ x: 160, y: 84, r: 30, kind: 'dj', label: '채널 고르기' });
  m.labels.push({ x: 160, y: 4, text: '🎧 DJ 라운지 · 채널을 골라 음악을 들어요' });
  return m;
}

// ---------------- Plaza ----------------
function plaza(): MapDef {
  const m = blank('plaza', '크리스마스 광장', 36, 28, 'snow');
  m.outdoor = true; m.darkness = 0.72; m.music = 'outdoor';
  paint(m, 17, 0, 2, 9, 'path');
  // round plaza
  const cx = 18, cy = 16;
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15);
      if (d < 8.5) m.tiles[y][x] = 'plaza';
    }
  P(m, 'bigTree', 232, 116, 'bigTree');
  P(m, 'gifts', 200, 250); P(m, 'gifts', 350, 252); P(m, 'gifts', 270, 274);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    P(m, 'lamp', 288 + Math.cos(a) * 150 - 7, 256 + Math.sin(a) * 120 - 44);
  }
  P(m, 'bench', 150, 200); P(m, 'bench', 394, 200); P(m, 'bench', 150, 330); P(m, 'bench', 394, 330);
  P(m, 'snowman', 90, 120); P(m, 'snowman', 470, 130); P(m, 'snowman', 470, 380);
  const trees: [number, number][] = [
    [0, 0], [40, 20], [90, 0], [150, 30], [210, 0], [330, 0], [390, 30], [450, 0], [510, 20], [544, 80],
    [0, 100], [20, 180], [0, 260], [30, 340], [0, 400], [70, 410], [140, 400], [210, 410], [330, 410], [400, 400],
    [470, 410], [540, 380], [544, 250], [530, 170],
  ];
  for (const [x, y] of trees) P(m, 'pine', x, y);
  for (const [x, y] of [[100, 60], [460, 60], [80, 280], [480, 280]] as [number, number][]) P(m, 'pineSmall', x, y);
  m.portals.push({ x: 268, y: 0, w: 40, h: 10, to: 'town', tx: 336, ty: 484, dir: 'up' });
  m.interacts.push({ x: 288, y: 290, r: 56, kind: 'tree', label: '트리 꾸미기 · 메시지 남기기' });
  m.labels.push({ x: 288, y: 96, text: '🎄 모두의 소원 트리' });
  m.labels.push({ x: 288, y: 14, text: '↑ 마을' });
  return m;
}

export const MAPS: Record<MapId, MapDef> = { lodge: lodge(), town: town(), cafe: cafe(), dj: dj(), plaza: plaza() };
export const tileSolid = (m: MapDef, tx: number, ty: number) =>
  tx < 0 || ty < 0 || tx >= m.w || ty >= m.h ? true : m.solid[ty][tx];
export const mapPx = (m: MapDef) => ({ w: m.w * T, h: m.h * T });
