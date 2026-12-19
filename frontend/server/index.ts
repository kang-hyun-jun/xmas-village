import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ACCESSORIES,
  CHAR_COLORS,
  MAP_IDS,
  ORNAMENTS,
  type ChatMsg,
  type MapId,
  type Ornament,
  type PlayerState,
  type Welcome,
  EMOTES,
  TABLE_IDS,
  TABLE_SEATS,
  type SeatInfo,
  type TableChatMsg,
  type TablesState,
  TRICKS,
  type TableTopic,
  type Topic,
  TOPIC_COOLDOWN_MS,
  TOPIC_IDLE_MS,
} from '../shared/types';
import { depthFor, pickTopic } from '../shared/topics';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const argPort = process.argv.indexOf("--port");
const PORT = Number(argPort > 0 ? process.argv[argPort + 1] : process.env.PORT ?? 3001);
const DATA_DIR = path.join(__dirname, 'data');
const TREE_FILE = path.join(DATA_DIR, 'tree.json');
const SPAWN = { map: 'lodge' as MapId, x: 128, y: 136 };

const app = express();
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) app.use(express.static(distDir));

const http = createServer(app);
const io = new Server(http, { cors: { origin: true } });

// ---------- state ----------
const players = new Map<string, PlayerState>();
const chatLog = new Map<MapId, ChatMsg[]>(MAP_IDS.map((m) => [m, []]));
let tree: Ornament[] = loadTree();
const tables = new Map<number, SeatInfo[]>(TABLE_IDS.map((t) => [t, Array<SeatInfo>(TABLE_SEATS).fill(null)]));
const tableOf = new Map<string, number>(); // player id -> table id
const tableRoom = (t: number) => `table:${t}`;
interface TopicState { topic: Topic | null; used: Set<string>; msgs: number; lastActivity: number; changedAt: number; votes: Map<string, 0 | 1> }
const topics = new Map<number, TopicState>(
  TABLE_IDS.map((t) => [t, { topic: null, used: new Set(), msgs: 0, lastActivity: 0, changedAt: 0, votes: new Map() }]),
);
const tablesSnapshot = (): TablesState => Object.fromEntries([...tables].map(([k, v]) => [k, v.slice()]));

function loadTree(): Ornament[] {
  try {
    return JSON.parse(fs.readFileSync(TREE_FILE, 'utf8')) as Ornament[];
  } catch {
    return [];
  }
}
let saveTimer: NodeJS.Timeout | null = null;
function saveTree() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(TREE_FILE, JSON.stringify(tree));
  }, 500);
}

const room = (m: MapId) => `map:${m}`;
const clean = (s: unknown, max: number) =>
  typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '';
const num = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;

function playersIn(m: MapId) {
  return [...players.values()].filter((p) => p.map === m);
}

function pushChat(msg: ChatMsg) {
  const log = chatLog.get(msg.map)!;
  log.push(msg);
  if (log.length > 50) log.shift();
  io.to(room(msg.map)).emit('chat', msg);
}

function broadcastTable(t: number) {
  io.to(room('cafe')).emit('table:state', { table: t, seats: tables.get(t) });
}
function tableSystem(t: number, text: string) {
  const msg: TableChatMsg = { table: t, id: 'sys', name: '', color: 'snow', text, ts: Date.now(), system: true };
  io.to(tableRoom(t)).emit('table:chat', msg);
}
// ---- table topics ----
const seated = (t: number) => tables.get(t)!.filter(Boolean).length;
function topicPayload(t: number): TableTopic {
  const st = topics.get(t)!;
  const votes: [number, number] = [0, 0];
  for (const v of st.votes.values()) votes[v]++;
  return { table: t, topic: st.topic, votes, changedAt: st.changedAt };
}
function newTopic(t: number, reason: 'start' | 'next' | 'idle', by?: string) {
  const st = topics.get(t)!;
  st.topic = pickTopic(depthFor(st.msgs), st.used);
  st.votes.clear();
  st.changedAt = st.lastActivity = Date.now();
  io.to(tableRoom(t)).emit('table:topic', topicPayload(t));
  tableSystem(t, reason === 'start' ? '🎁 대화 주제가 도착했어요' : reason === 'next' ? `${by}님이 주제를 바꿨어요` : '☕ 조용해서 새 주제를 가져왔어요');
}
/** Keep topic state in step with how many people sit at the table. */
function syncTopic(t: number, joiner?: import('socket.io').Socket) {
  const st = topics.get(t)!;
  const n = seated(t);
  if (n >= 2 && !st.topic) newTopic(t, 'start');
  else if (n >= 2 && joiner) joiner.emit('table:topic', topicPayload(t));
  else if (n < 2 && st.topic) {
    st.topic = null;
    st.votes.clear();
    io.to(tableRoom(t)).emit('table:topic', topicPayload(t));
  }
  if (n === 0) { st.used.clear(); st.msgs = 0; }
}
// suggest a fresh topic when a table has gone quiet
setInterval(() => {
  const now = Date.now();
  for (const [t, st] of topics) if (st.topic && seated(t) >= 2 && now - st.lastActivity > TOPIC_IDLE_MS) newTopic(t, 'idle');
}, 10_000);

function leaveTable(socket: import('socket.io').Socket, me: PlayerState) {
  const t = tableOf.get(me.id);
  if (!t) return;
  const seats = tables.get(t)!;
  const i = seats.findIndex((x) => x?.id === me.id);
  if (i >= 0) seats[i] = null;
  tableOf.delete(me.id);
  topics.get(t)!.votes.delete(me.id);
  socket.leave(tableRoom(t));
  broadcastTable(t);
  tableSystem(t, `${me.name}님이 자리를 떠났어요`);
  syncTopic(t);
}

function placeOrnament(): { u: number; v: number } {
  let best = { u: 0, v: 0.5 };
  let bestDist = -1;
  for (let i = 0; i < 24; i++) {
    const v = 0.15 + Math.random() * 0.8;
    const u = (Math.random() - 0.5) * 0.85;
    // nearest existing (in tree space)
    let d = Infinity;
    for (const o of tree) {
      const dx = (o.u * o.v - u * v) * 1.2;
      const dy = o.v - v;
      d = Math.min(d, dx * dx + dy * dy);
    }
    if (d > bestDist) {
      bestDist = d;
      best = { u, v };
    }
  }
  return best;
}

// simple per-socket rate limiter
function limiter(max: number, windowMs: number) {
  const hits: number[] = [];
  return () => {
    const now = Date.now();
    while (hits.length && now - hits[0] > windowMs) hits.shift();
    if (hits.length >= max) return false;
    hits.push(now);
    return true;
  };
}

io.on('connection', (socket) => {
  let me: PlayerState | null = null;
  const chatOk = limiter(5, 5000);
  const treeOk = limiter(1, 8000);
  const emoteOk = limiter(4, 3000);
  const trickOk = limiter(6, 3000);

  socket.on('join', (data: { name?: string; color?: string; acc?: string }) => {
    if (me) return;
    const name = clean(data?.name, 12) || `손님${Math.floor(Math.random() * 900 + 100)}`;
    const color = (CHAR_COLORS as readonly string[]).includes(data?.color ?? '') ? data.color! : 'yellow';
    const acc = (ACCESSORIES as readonly string[]).includes(data?.acc ?? '') ? data.acc! : 'none';
    me = {
      id: socket.id,
      name,
      color: color as PlayerState['color'],
      acc: acc as PlayerState['acc'],
      map: SPAWN.map,
      x: SPAWN.x + (Math.random() * 40 - 20),
      y: SPAWN.y + (Math.random() * 12 - 6),
      dir: 'down',
      moving: false,
      sit: false,
      channel: 0,
    };
    players.set(socket.id, me);
    socket.join(room(me.map));
    const welcome: Welcome = {
      selfId: socket.id,
      serverTime: Date.now(),
      self: me,
      players: playersIn(me.map).filter((p) => p.id !== socket.id),
      chat: chatLog.get(me.map)!.slice(),
      tree: tree.slice(),
      online: players.size,
      tables: tablesSnapshot(),
    };
    socket.emit('welcome', welcome);
    socket.to(room(me.map)).emit('player:join', me);
    io.emit('online', players.size);
    pushChat({ id: 'sys', name: '', color: 'snow', text: `${name}님이 들어왔어요`, ts: Date.now(), map: me.map, system: true });
  });

  socket.on('move', (d: Partial<PlayerState>) => {
    if (!me) return;
    const x = num(d?.x, 0, 4000);
    const y = num(d?.y, 0, 4000);
    if (x === null || y === null) return;
    me.x = x;
    me.y = y;
    if (d.dir === 'up' || d.dir === 'down' || d.dir === 'left' || d.dir === 'right') me.dir = d.dir;
    me.moving = !!d.moving;
    me.sit = !!d.sit;
    socket.volatile.to(room(me.map)).emit('player:move', {
      id: me.id, x: me.x, y: me.y, dir: me.dir, moving: me.moving, sit: me.sit,
    });
  });

  socket.on('map', (d: { map?: string; x?: number; y?: number }) => {
    if (!me || !(MAP_IDS as string[]).includes(d?.map ?? '')) return;
    const next = d.map as MapId;
    leaveTable(socket, me);
    socket.to(room(me.map)).emit('player:leave', { id: me.id });
    socket.leave(room(me.map));
    me.map = next;
    me.x = num(d.x, 0, 4000) ?? 100;
    me.y = num(d.y, 0, 4000) ?? 100;
    me.sit = false;
    if (next !== 'dj') me.channel = 0;
    socket.join(room(next));
    socket.to(room(next)).emit('player:join', me);
    socket.emit('mapState', {
      players: playersIn(next).filter((p) => p.id !== me!.id),
      chat: chatLog.get(next)!.slice(),
      tables: tablesSnapshot(),
    });
  });

  socket.on('chat', (text: unknown) => {
    if (!me) return;
    const t = clean(text, 120);
    if (!t || !chatOk()) return;
    pushChat({ id: me.id, name: me.name, color: me.color, text: t, ts: Date.now(), map: me.map });
  });

  socket.on('trick', (t: unknown) => {
    if (!me || me.map !== 'rink' || !(TRICKS as readonly unknown[]).includes(t) || !trickOk()) return;
    socket.to(room(me.map)).emit('player:trick', { id: me.id, trick: t });
  });

  socket.on('emote', (k: unknown) => {
    if (!me || !(EMOTES as readonly unknown[]).includes(k) || !emoteOk()) return;
    socket.to(room(me.map)).emit('player:emote', { id: me.id, emote: k });
  });

  socket.on('dj:channel', (ch: unknown) => {
    if (!me || me.map !== 'dj') return;
    const c = num(ch, 0, 3);
    if (c === null) return;
    me.channel = Math.round(c);
    io.to(room('dj')).emit('player:update', { id: me.id, channel: me.channel });
  });

  socket.on('tree:add', (d: { type?: string; message?: string }, ack?: (r: { ok: boolean; error?: string }) => void) => {
    if (!me) return;
    const type = (ORNAMENTS as readonly string[]).includes(d?.type ?? '') ? d.type! : null;
    const message = clean(d?.message, 80);
    if (!type || !message) return ack?.({ ok: false, error: '장식과 메시지를 입력해 주세요' });
    if (!treeOk()) return ack?.({ ok: false, error: '잠시 후 다시 달아 주세요' });
    const pos = placeOrnament();
    const o: Ornament = {
      id: Math.random().toString(36).slice(2, 10),
      type: type as Ornament['type'],
      message,
      name: me.name,
      ...pos,
      ts: Date.now(),
    };
    tree.push(o);
    if (tree.length > 400) tree = tree.slice(-400);
    saveTree();
    io.emit('tree:added', o);
    ack?.({ ok: true });
  });

  // ---- cafe tables ----
  socket.on('table:sit', (d: { table?: number; seat?: number }, ack?: (r: { ok: boolean; seat?: number; error?: string }) => void) => {
    if (!me || me.map !== 'cafe') return ack?.({ ok: false, error: '카페 안에서만 앉을 수 있어요' });
    const t = Number(d?.table);
    const seats = tables.get(t);
    if (!seats) return ack?.({ ok: false, error: '없는 테이블이에요' });
    const mine = seats.findIndex((x) => x?.id === me!.id);
    if (mine >= 0) return ack?.({ ok: true, seat: mine });
    const want = Number(d?.seat);
    const seat = seats[want] === null ? want : seats.findIndex((x) => x === null);
    if (seat < 0 || seat >= TABLE_SEATS) return ack?.({ ok: false, error: `자리가 꽉 찼어요 (${TABLE_SEATS}/${TABLE_SEATS})` });
    leaveTable(socket, me);
    seats[seat] = { id: me.id, name: me.name, color: me.color };
    tableOf.set(me.id, t);
    socket.join(tableRoom(t));
    ack?.({ ok: true, seat });
    broadcastTable(t);
    tableSystem(t, `${me.name}님이 앉았어요`);
    syncTopic(t, socket);
  });

  socket.on('table:nextTopic', (ack?: (r: { ok: boolean; error?: string }) => void) => {
    if (!me) return;
    const t = tableOf.get(me.id);
    const st = t ? topics.get(t)! : null;
    if (!t || !st?.topic) return ack?.({ ok: false, error: '두 명 이상 앉으면 주제를 바꿀 수 있어요' });
    const wait = TOPIC_COOLDOWN_MS - (Date.now() - st.changedAt);
    if (wait > 0) return ack?.({ ok: false, error: `${Math.ceil(wait / 1000)}초 뒤에 바꿀 수 있어요` });
    newTopic(t, 'next', me.name);
    ack?.({ ok: true });
  });

  socket.on('table:vote', (choice: unknown) => {
    if (!me || (choice !== 0 && choice !== 1)) return;
    const t = tableOf.get(me.id);
    const st = t ? topics.get(t)! : null;
    if (!t || !st?.topic?.options) return;
    st.votes.set(me.id, choice);
    st.lastActivity = Date.now();
    io.to(tableRoom(t)).emit('table:topic', topicPayload(t));
  });

  socket.on('table:leave', () => {
    if (me) leaveTable(socket, me);
  });

  socket.on('table:chat', (text: unknown) => {
    if (!me) return;
    const t = tableOf.get(me.id);
    const msg = clean(text, 80);
    if (!t || !msg || !chatOk()) return;
    const out: TableChatMsg = { table: t, id: me.id, name: me.name, color: me.color, text: msg, ts: Date.now() };
    const st = topics.get(t)!;
    st.msgs++;
    st.lastActivity = Date.now();
    io.to(tableRoom(t)).emit('table:chat', out);
  });

  socket.on('time', (ack?: (t: number) => void) => ack?.(Date.now()));

  socket.on('disconnect', () => {
    if (!me) return;
    leaveTable(socket, me);
    players.delete(me.id);
    socket.to(room(me.map)).emit('player:leave', { id: me.id });
    io.emit('online', players.size);
  });
});

http.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
