export type MapId = 'lodge' | 'town' | 'cafe' | 'dj' | 'rink' | 'house';
export const MAP_IDS: MapId[] = ['lodge', 'town', 'cafe', 'dj', 'rink', 'house'];

/** Ice-rink tricks (keys: Space, Z, X, C, V). */
export const TRICKS = ['jump', 'spin', 'airplane', 'stretch', 'swan'] as const;
export type Trick = (typeof TRICKS)[number];

export type Dir = 'down' | 'up' | 'left' | 'right';

export const CHAR_COLORS = ['blue', 'orange', 'yellow', 'pink', 'green', 'purple', 'snow'] as const;
export type CharColor = (typeof CHAR_COLORS)[number];
export const ACCESSORIES = ['none', 'glasses', 'scarf', 'book'] as const;
export type Accessory = (typeof ACCESSORIES)[number];

export interface PlayerState {
  id: string;
  name: string;
  color: CharColor;
  acc: Accessory;
  map: MapId;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  sit: boolean;
  channel: number; // 0 = none, 1..3 DJ channel
  /** profile tags (backend sends them in zone_state) */
  tags?: string[];
}

/** Profile tags to pick on the join screen (same list as the backend, docs/api.md). */
export const TAG_GROUPS: { name: string; tags: string[] }[] = [
  { name: '취미', tags: ['영화', '드라마', '음악', '게임', '독서', '운동', '여행', '요리', '사진', '그림'] },
  { name: '좋아하는 것', tags: ['카페투어', '맛집', '고양이', '강아지', '아이돌', '애니'] },
  { name: '나는 이런 사람', tags: ['집콕', '야행성', '아침형', '수다쟁이', '경청러'] },
  { name: '연말', tags: ['연말회고', '새해다짐', '크리스마스덕후'] },
];
export const TAGS_MIN = 3;
export const TAGS_MAX = 5;

/** Someone's public profile (player list, talk requests). */
export interface Profile {
  id: string;
  name: string;
  color: CharColor;
  acc: Accessory;
  tags: string[];
  bio: string;
  /** zone they are in right now (player list only) */
  map?: MapId | null;
}

/** Tag closeness to me: 0 = none, 1 = some, 2 = close. Drives the green nickname colour. */
export function closeness(mine: string[] | undefined, theirs: string[] | undefined): { level: 0 | 1 | 2; common: string[] } {
  if (!mine?.length || !theirs?.length) return { level: 0, common: [] };
  const common = theirs.filter((t) => mine.includes(t));
  const union = new Set([...mine, ...theirs]).size;
  const j = common.length / union;
  return { level: common.length >= 3 || j >= 0.5 ? 2 : common.length >= 1 ? 1 : 0, common };
}
export const CLOSE_COLORS = ['#ffffff', '#b8f5a8', '#4ee06a'] as const;

export interface ChatMsg {
  id: string;
  name: string;
  color: CharColor;
  text: string;
  ts: number;
  map: MapId;
  system?: boolean;
}

export const ORNAMENTS = ['ball', 'gold', 'bell', 'candy', 'gift', 'bow', 'stocking', 'candle', 'wreath'] as const;
export type OrnamentType = (typeof ORNAMENTS)[number];

export interface Ornament {
  id: string;
  type: OrnamentType;
  message: string;
  name: string;
  u: number; // -0.5..0.5 horizontal (relative to tree width at v)
  v: number; // 0..1 from top to bottom of foliage
  ts: number;
}

export const EMOTES = ['sparkle', 'steam', 'note', 'sleep', 'heart', 'wow'] as const;
export type Emote = (typeof EMOTES)[number];

/** Cafe tables: 4 seats each (top, right, bottom, left). */
export const TABLE_IDS = [1, 2, 3, 4, 5];
export const TABLE_SEATS = 4;
export type SeatInfo = { id: string; name: string; color: CharColor } | null;
export type TablesState = Record<number, SeatInfo[]>;

export interface TableChatMsg {
  table: number;
  id: string;
  name: string;
  color: CharColor;
  text: string;
  ts: number;
  system?: boolean;
}

export type TopicCat = 'ice' | 'year' | 'xmas' | 'goal' | 'balance';
export interface Topic {
  id: string;
  cat: TopicCat;
  depth: 1 | 2 | 3;
  text: string;
  /** balance game: two choices to vote on */
  options?: [string, string];
}
/** How the table host wants to talk: balance game (timed vote) or topic suggestions (no timer). */
export type TableMode = 'balance' | 'topic';
/** Topic currently shown at a table (null topic = fewer than 2 people, or the host hasn't picked a mode yet). */
export interface TableTopic {
  table: number;
  topic: Topic | null;
  votes: [number, number];
  changedAt: number;
  mode?: TableMode | null;
  /** balance game: vote closes at this server time (ms) */
  deadline?: number | null;
  /** balance game: vote has closed */
  closed?: boolean;
}
/** table number -> host player id (null = empty table) */
export type TableHosts = Record<number, string | null>;
export const TOPIC_COOLDOWN_MS = 20_000;
export const TOPIC_IDLE_MS = 90_000;

export interface Welcome {
  selfId: string;
  serverTime: number;
  self: PlayerState;
  players: PlayerState[];
  chat: ChatMsg[];
  tree: Ornament[];
  online: number;
  tables: TablesState;
}
