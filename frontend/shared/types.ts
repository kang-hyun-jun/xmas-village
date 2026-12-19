export type MapId = 'lodge' | 'town' | 'cafe' | 'dj' | 'rink';
export const MAP_IDS: MapId[] = ['lodge', 'town', 'cafe', 'dj', 'rink'];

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
}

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
