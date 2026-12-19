import type { Dir, MapId } from '../../shared/types';
import { T } from './art';

export interface PropInst { kind: string; x: number; y: number; id?: string }
export interface Portal { x: number; y: number; w: number; h: number; to: MapId; tx: number; ty: number; dir: Dir }
export type InteractKind = 'sit' | 'table' | 'tree' | 'dj' | 'coffee' | 'fire' | 'rink' | 'sign' | 'house';
export interface Seat { x: number; y: number; dir: Dir }
export interface Interact {
  x: number; y: number; r: number; kind: InteractKind; label: string;
  seat?: Seat;
  /** kind 'table': table id and its 4 seats (top, right, bottom, left) */
  table?: number;
  seats?: Seat[];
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
  /** Optional full-scene illustration; the tile map still controls movement and collision. */
  background?: string;
  dance?: { x: number; y: number; w: number; h: number }; // tile rect
}

const sceneImages = new Map<string, HTMLImageElement>();
let rinkArtLoading: Promise<void> | null = null;
export function loadRinkArt(): Promise<void> {
  if (!rinkArtLoading) {
    rinkArtLoading = new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => { sceneImages.set('maps/rink.webp', img); resolve(); };
      img.onerror = () => reject(new Error('rink art failed to load'));
      img.src = import.meta.env.BASE_URL + 'maps/rink.webp';
    });
  }
  return rinkArtLoading;
}
export function sceneImage(path?: string) { return path ? sceneImages.get(path) ?? null : null; }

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
/** Indoor room: wall top row, `face` rows of wall face, side & bottom walls, door gap at bottom. */
function room(m: MapDef, wallFace: string, wallTop: string, floor: string, doorCol: number, face = 2) {
  paint(m, 0, 0, m.w, m.h, floor, false);
  paint(m, 0, 0, m.w, 1, wallTop, true);
  paint(m, 0, 1, m.w, face, wallFace, true);
  paint(m, 0, 0, 1, m.h, wallTop, true);
  paint(m, m.w - 1, 0, 1, m.h, wallTop, true);
  paint(m, 0, m.h - 1, m.w, 1, wallTop, true);
  paint(m, doorCol, m.h - 1, 2, 1, 'doormat', false);
}
/** Paint an ellipse of tiles centred on (cx, cy) in tile units. */
function disc(m: MapDef, cx: number, cy: number, r: number, yScale: number, tile: string) {
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++)
      if (Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * yScale) < r) m.tiles[y][x] = tile;
}
const P = (m: MapDef, kind: string, x: number, y: number, id?: string) => m.props.push({ kind, x, y, id });
const seat = (x: number, y: number, dir: Dir = 'down'): Interact => ({ x, y: y + 4, r: 14, kind: 'sit', label: '앉기', seat: { x, y, dir } });

// ---------------- Lodge (spawn) ----------------
function lodge(): MapDef {
  const m = blank('lodge', '벽난로 오두막', 16, 12, 'wood');
  room(m, 'brick', 'walltop', 'wood', 7);
  m.music = 'lodge'; m.darkness = 0.12; m.tint = '#3a2010';
  m.spawn = { x: 128, y: 136 };
  for (let x = 6; x < 240; x += 42) P(m, 'garland', x, 36);
  P(m, 'window', 30, 10); P(m, 'window', 190, 10);
  P(m, 'fireplace', 104, 16);
  P(m, 'stockingDeco', 112, 34); P(m, 'stockingDeco', 132, 34);
  P(m, 'reindeer', 74, 10);
  P(m, 'bookshelf', 18, 22);
  P(m, 'xmasTree', 200, 30);
  P(m, 'gifts', 194, 74);
  P(m, 'rug', 92, 98);
  P(m, 'sofa', 40, 100);
  P(m, 'armchair', 170, 102);
  P(m, 'lampStand', 20, 112);
  P(m, 'plant', 222, 140);
  P(m, 'plant', 22, 146);
  m.portals.push({ x: 112, y: 182, w: 32, h: 10, to: 'town', tx: 384, ty: 144, dir: 'down' });
  m.interacts.push({ x: 128, y: 70, r: 26, kind: 'fire', label: '불 쬐기' });
  m.interacts.push(seat(52, 118), seat(70, 118), seat(181, 120));
  m.labels.push({ x: 128, y: 8, text: '🔥 벽난로 오두막' });
  return m;
}

// ---------------- Town (outdoor hub with the giant tree plaza) ----------------
const TOWN_TREE = { x: 384, y: 330 }; // plaza centre (px)
/** door of the talk house in town (px): arrows point here */
export const TALK_HOUSE = { x: 104, y: 298 };
function town(): MapDef {
  const m = blank('town', '눈 덮인 마을', 48, 38, 'snow');
  m.outdoor = true; m.darkness = 0.38; m.tint = '#4a3a7a'; m.music = 'outdoor';
  // plaza: wide cobbled circle with a brick platform for the tree
  disc(m, 24, 20.6, 11, 1.25, 'plaza');
  disc(m, 24, 21, 5.4, 1.3, 'brickfloor');
  // paths
  paint(m, 2, 8, 44, 2, 'path');
  paint(m, 6, 7, 2, 1, 'path');
  paint(m, 23, 7, 2, 1, 'path');
  paint(m, 39, 7, 2, 1, 'path');
  paint(m, 23, 10, 2, 3, 'path');
  paint(m, 23, 29, 2, 6, 'path');
  // buildings along the top: music lounge · lodge · cafe
  P(m, 'djHall', 40, 12);
  P(m, 'cabin', 320, 16);
  P(m, 'cafeHouse', 568, 12);
  m.portals.push({ x: 96, y: 116, w: 32, h: 10, to: 'dj', tx: 160, ty: 196, dir: 'up' });
  m.portals.push({ x: 372, y: 116, w: 24, h: 10, to: 'lodge', tx: 128, ty: 164, dir: 'up' });
  m.portals.push({ x: 634, y: 116, w: 28, h: 10, to: 'cafe', tx: 192, ty: 272, dir: 'up' });
  m.labels.push({ x: 112, y: 4, text: '🎧 음악 감상 공간' });
  m.labels.push({ x: 384, y: 4, text: '🔥 벽난로 오두막' });
  m.labels.push({ x: 648, y: 38, text: '☕ 카페' });
  // "대화의 집" (left): E in front opens the player list, or enters our private house once matched
  paint(m, 6, 19, 8, 2, 'path');
  P(m, 'talkHouse', TALK_HOUSE.x - 64, TALK_HOUSE.y - 102);
  m.interacts.push({ x: TALK_HOUSE.x, y: TALK_HOUSE.y + 14, r: 30, kind: 'house', label: '대화의 집 · 프로필 보고 대화 신청하기' });
  m.labels.push({ x: TALK_HOUSE.x, y: TALK_HOUSE.y - 116, text: '💌 대화의 집' });
  // giant tree + gifts
  P(m, 'bigTree', TOWN_TREE.x - 60, 206, 'bigTree');
  P(m, 'gifts', 328, 346); P(m, 'gifts', 414, 348); P(m, 'gifts', 368, 370);
  // reachable from every side of the trunk (its solid box is 48×26 around y≈351)
  m.interacts.push({ x: TOWN_TREE.x, y: 351, r: 58, kind: 'tree', label: '트리 꾸미기 · 메시지 남기기' });
  m.labels.push({ x: TOWN_TREE.x, y: 190, text: '🎄 모두의 소원 트리' });
  // lamp ring around the plaza
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    P(m, 'lamp', TOWN_TREE.x + Math.cos(a) * 150 - 7, TOWN_TREE.y + Math.sin(a) * 112 - 44);
  }
  // right side: mailbox, snowman, bench
  P(m, 'snowman', 640, 250); P(m, 'mailbox', 600, 290); P(m, 'gifts', 660, 300);
  P(m, 'bench', 112, 400); P(m, 'bench', 620, 400);
  // ice rink gate (bottom)
  P(m, 'rinkGate', 352, 530);
  m.portals.push({ x: 368, y: 556, w: 32, h: 12, to: 'rink', tx: 352, ty: 452, dir: 'up' });
  m.labels.push({ x: 384, y: 500, text: '⛸ 아이스링크' });
  for (let x = 0; x < 760; x += 34) if (x + 35 < 352 || x > 416) P(m, 'fence', x, 584);
  // extra decorations from the asset sheet
  P(m, 'stoneLantern', 336, 92); P(m, 'stoneLantern', 412, 92);
  P(m, 'signpost', 246, 160); P(m, 'hangSign', 486, 152);
  P(m, 'lampDouble', 326, 468); P(m, 'lampDouble', 408, 468);
  P(m, 'bushLights', 150, 172); P(m, 'bushLights', 590, 172);
  P(m, 'hollyBush', 690, 272); P(m, 'hollyBush', 200, 360);
  P(m, 'bareTree', 110, 430); P(m, 'bareTree', 630, 430);
  P(m, 'rocks', 236, 430); P(m, 'stump', 520, 440); P(m, 'rocks', 690, 340);
  P(m, 'snowMound', 520, 250); P(m, 'snowMoundS', 180, 476);
  P(m, 'steppingStones', 616, 330);
  // lamps along the top road
  for (const x of [20, 236, 514, 740]) P(m, 'lamp', x, 164);
  for (const [x, y] of [[200, 176], [536, 176], [700, 190]] as [number, number][]) P(m, 'bush', x, y);
  // trees around the edges
  const trees: [number, number][] = [
    [200, 4], [270, 40], [470, 4], [524, 40], [736, 0],
    [0, 220], [0, 300], [10, 380], [0, 460], [736, 220], [736, 300], [726, 380], [736, 460],
    [40, 500], [110, 520], [190, 500], [260, 520], [480, 520], [556, 500], [630, 520], [700, 500],
  ];
  for (const [x, y] of trees) P(m, 'pine', x, y);
  for (const [x, y] of [[210, 450], [536, 450], [14, 336], [690, 330]] as [number, number][]) P(m, 'pineSmall', x, y);
  return m;
}

// ---------------- Cafe (cozy, 5 tables × 4 seats) ----------------
export const CAFE_TABLES: { id: number; tx: number; ty: number }[] = [
  { id: 1, tx: 136, ty: 128 },
  { id: 2, tx: 236, ty: 128 },
  { id: 3, tx: 136, ty: 212 },
  { id: 4, tx: 236, ty: 212 },
  { id: 5, tx: 318, ty: 170 },
];
function cafe(): MapDef {
  const m = blank('cafe', '크리스마스 카페', 24, 19, 'cafe2');
  room(m, 'woodwall', 'cafetop', 'cafe2', 11, 3);
  m.music = 'cafe'; m.darkness = 0.08; m.tint = '#3a1c08';
  m.spawn = { x: 192, y: 272 };
  // walls
  for (let x = 6; x < 368; x += 42) P(m, 'garlandLanterns', x, 52);
  P(m, 'bookshelf', 22, 24);
  P(m, 'curtainWindow', 62, 10);
  P(m, 'shelfJars', 132, 12);
  P(m, 'cafeBoard', 192, 10);
  P(m, 'pendant', 176, 16); P(m, 'pendant', 274, 16);
  P(m, 'shelfJars', 316, 12);
  // counter
  P(m, 'cakeCase', 150, 54);
  P(m, 'counter', 204, 58);
  P(m, 'espresso', 288, 62);
  P(m, 'gingerHouse', 214, 46); P(m, 'gingerbread', 264, 52); P(m, 'hollyDeco', 160, 48);
  P(m, 'aSign', 330, 86);
  m.interacts.push({ x: 244, y: 100, r: 24, kind: 'coffee', label: '커피 주문' });
  // cozy corner: tree, fireplace, armchairs
  P(m, 'xmasTreeM', 16, 66);
  P(m, 'gifts', 52, 126);
  P(m, 'fireplace', 12, 150);
  P(m, 'fancyRug', 18, 206);
  P(m, 'plaidChair', 18, 206);
  P(m, 'creamChair', 66, 224);
  P(m, 'coffeeTable', 34, 254);
  P(m, 'lampStand', 96, 176);
  m.interacts.push({ x: 36, y: 186, r: 22, kind: 'fire', label: '불 쬐기' });
  m.interacts.push(seat(31, 226), seat(79, 244));
  // tables: rug, table, 4 chairs
  P(m, 'runner', 190, 150);
  for (const t of CAFE_TABLES) {
    const cx = t.tx + 15;
    P(m, 'tableRug', cx - 40, t.ty - 8);
    P(m, 'chairFR', cx - 8, t.ty - 12);
    P(m, 'chairRG', t.tx + 28, t.ty + 2);
    P(m, 'chairLG', t.tx - 14, t.ty + 2);
    P(m, 'tableC', t.tx, t.ty);
    P(m, 'chairBR', cx - 8, t.ty + 18);
    m.interacts.push({
      x: cx, y: t.ty + 16, r: 34, kind: 'table', label: `테이블 ${t.id}에 앉기`, table: t.id,
      seats: [
        { x: cx, y: t.ty + 4, dir: 'down' },
        { x: t.tx + 36, y: t.ty + 18, dir: 'left' },
        { x: cx, y: t.ty + 30, dir: 'up' },
        { x: t.tx - 6, y: t.ty + 18, dir: 'right' },
      ],
    });
  }
  // door side
  P(m, 'poinsettia', 346, 250); P(m, 'poinsettia', 20, 276);
  P(m, 'planter', 100, 268); P(m, 'planter', 240, 268);
  P(m, 'lantern', 156, 272); P(m, 'lantern', 216, 272);
  P(m, 'cafeDoor', 166, 258);
  m.portals.push({ x: 176, y: 290, w: 32, h: 10, to: 'town', tx: 648, ty: 142, dir: 'down' });
  m.labels.push({ x: 192, y: 4, text: '☕ 크리스마스 카페 · 테이블에서 E로 앉아 대화해요' });
  return m;
}

// ---------------- Ice rink ----------------
/** Inner ice area (tiles) and its rounded-corner radius. */
export const RINK = { x: 1, y: 6, w: 42, h: 18, r: 4 };
function inRounded(x: number, y: number, rx: number, ry: number, w: number, h: number, r: number) {
  if (x < rx || y < ry || x >= rx + w || y >= ry + h) return false;
  const cx = Math.max(rx + r, Math.min(rx + w - r, x + 0.5));
  const cy = Math.max(ry + r, Math.min(ry + h - r, y + 0.5));
  return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r;
}
function rink(): MapDef {
  const m = blank('rink', '아이스링크', 44, 30, 'snow');
  m.outdoor = true; m.darkness = 0; m.music = 'outdoor'; m.background = 'maps/rink.webp';
  m.spawn = { x: 352, y: 452 };
  const R = RINK;
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (inRounded(x, y, R.x, R.y, R.w, R.h, R.r)) m.tiles[y][x] = 'rinkice';
      else if (inRounded(x, y, R.x - 1, R.y - 1, R.w + 2, R.h + 2, R.r + 1)) { m.tiles[y][x] = 'board'; m.solid[y][x] = true; }
    }
  // side walls get the vertical board look
  const ice = (x: number, y: number) => m.tiles[y]?.[x] === 'rinkice';
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++)
      if (m.tiles[y][x] === 'board' && (ice(x - 1, y) || ice(x + 1, y)) && !ice(x, y - 1) && !ice(x, y + 1)) m.tiles[y][x] = 'boardV';
  // openings in the boards: bottom centre and left side
  paint(m, 21, R.y + R.h, 2, 1, 'rinkice', false);
  paint(m, R.x - 1, 15, 1, 2, 'rinkice', false);
  paint(m, 21, R.y + R.h + 1, 2, m.h - (R.y + R.h + 1), 'path');
  paint(m, 1, 15, R.x - 2, 2, 'path');
  // lights over the rink
  for (let x = 40; x < 704; x += 128) P(m, 'lamp', x - 7, 40);
  for (let x = 34; x < 660; x += 57) P(m, 'stringLights', x, 50);
  P(m, 'xmasTreeM', 328, 20);
  for (const [x, y] of [[0, 0], [60, 4], [150, 0], [230, 6], [420, 6], [500, 0], [590, 4], [672, 0], [0, 120], [0, 300], [672, 120], [672, 220], [672, 320]] as [number, number][]) P(m, 'pine', x, y);
  for (const [x, y] of [[270, 26], [400, 26]] as [number, number][]) P(m, 'pineSmall', x, y);
  // bottom: skate rental, benches, hot cocoa
  P(m, 'skateBooth', 40, 410);
  m.interacts.push({ x: 68, y: 466, r: 26, kind: 'sign', label: '스케이트 빌리기', text: '⛸ 반짝이는 스케이트를 신었어요! 얼음 위에서 Space·Z·X·C·V로 기술을 써 보세요' });
  P(m, 'bench', 232, 432); P(m, 'benchIron', 436, 430);
  m.interacts.push(seat(244, 446), seat(262, 446), seat(452, 446), seat(472, 446));
  P(m, 'stoneLantern', 306, 424); P(m, 'stoneLantern', 378, 424);
  P(m, 'bushLights', 176, 440); P(m, 'rocks', 560, 410); P(m, 'snowMound', 120, 404);
  P(m, 'cocoaCart', 600, 418);
  m.interacts.push({ x: 624, y: 468, r: 26, kind: 'coffee', label: '핫초코 받기', text: '☕ 마시멜로 듬뿍 핫초코를 받았어요' });
  P(m, 'snowman', 150, 430); P(m, 'gifts', 540, 446);
  m.portals.push({ x: 336, y: 470, w: 32, h: 10, to: 'town', tx: 384, ty: 526, dir: 'up' });
  m.portals.push({ x: 0, y: 240, w: 8, h: 32, to: 'town', tx: 384, ty: 526, dir: 'up' });
  m.labels.push({ x: 352, y: 4, text: '⛸ 아이스링크 · 얼음 위에서 Space Z X C V로 기술!' });
  return m;
}

// ---------------- DJ lounge ----------------
function dj(): MapDef {
  const m = blank('dj', '음악 감상 공간', 20, 14, 'dj');
  room(m, 'djwall', 'djtop', 'dj', 9);
  m.music = 'dj'; m.darkness = 0.32; m.tint = '#2a1650';
  m.spawn = { x: 160, y: 196 };
  m.dance = { x: 7, y: 6, w: 6, h: 4 };
  paint(m, 7, 6, 6, 4, 'dance');
  P(m, 'neonSign', 136, 12);
  P(m, 'djBooth', 120, 40);
  P(m, 'speaker', 92, 38); P(m, 'speaker', 208, 38);
  P(m, 'beanbag', 30, 150); P(m, 'beanbag', 60, 170); P(m, 'beanbag', 250, 160); P(m, 'beanbag', 276, 140);
  P(m, 'plant', 18, 44); P(m, 'plant', 284, 44);
  m.interacts.push(seat(41, 160), seat(71, 180), seat(261, 170), seat(287, 150));
  m.portals.push({ x: 144, y: 214, w: 32, h: 10, to: 'town', tx: 112, ty: 142, dir: 'down' });
  m.interacts.push({ x: 160, y: 84, r: 30, kind: 'dj', label: '채널 고르기' });
  m.labels.push({ x: 160, y: 4, text: '🎧 음악 감상 공간 · 채널을 골라 음악을 들어요' });
  return m;
}

// ---------------- Talk house (private room for two matched players) ----------------
function house(): MapDef {
  const m = blank('house', '대화의 집', 14, 10, 'wood');
  room(m, 'brick', 'walltop', 'wood', 6);
  m.music = 'lodge'; m.darkness = 0.1; m.tint = '#3a2010';
  m.spawn = { x: 112, y: 132 };
  for (let x = 6; x < 210; x += 42) P(m, 'garland', x, 36);
  P(m, 'window', 22, 10); P(m, 'window', 164, 10);
  P(m, 'fireplace', 88, 16);
  P(m, 'xmasTree', 176, 30);
  P(m, 'rug', 76, 92);
  P(m, 'sofa', 30, 96);
  P(m, 'armchair', 150, 98);
  P(m, 'lampStand', 14, 104);
  P(m, 'plant', 192, 118);
  m.portals.push({ x: 96, y: 150, w: 32, h: 10, to: 'town', tx: TALK_HOUSE.x, ty: TALK_HOUSE.y + 22, dir: 'down' });
  m.interacts.push({ x: 112, y: 70, r: 26, kind: 'fire', label: '불 쬐기' });
  m.interacts.push(seat(42, 114), seat(60, 114), seat(161, 116));
  m.labels.push({ x: 112, y: 8, text: '💌 대화의 집 · 둘만의 공간' });
  return m;
}

export const MAPS: Record<MapId, MapDef> = { lodge: lodge(), town: town(), cafe: cafe(), dj: dj(), rink: rink(), house: house() };
export const tileSolid = (m: MapDef, tx: number, ty: number) =>
  tx < 0 || ty < 0 || tx >= m.w || ty >= m.h ? true : m.solid[ty][tx];
export const mapPx = (m: MapDef) => ({ w: m.w * T, h: m.h * T });
