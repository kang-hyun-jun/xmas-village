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
} from '../shared/types';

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
    });
  });

  socket.on('chat', (text: unknown) => {
    if (!me) return;
    const t = clean(text, 120);
    if (!t || !chatOk()) return;
    pushChat({ id: me.id, name: me.name, color: me.color, text: t, ts: Date.now(), map: me.map });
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

  socket.on('time', (ack?: (t: number) => void) => ack?.(Date.now()));

  socket.on('disconnect', () => {
    if (!me) return;
    players.delete(me.id);
    socket.to(room(me.map)).emit('player:leave', { id: me.id });
    io.emit('online', players.size);
  });
});

http.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
