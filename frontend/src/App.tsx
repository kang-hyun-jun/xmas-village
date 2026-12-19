import { useCallback, useEffect, useRef, useState } from 'react';
import type { Accessory, CharColor, ChatMsg, Emote, Ornament, OrnamentType, PlayerState, TableChatMsg, TableHosts, TableMode, TablesState, TableTopic, Trick } from '../shared/types';
import { Game, TRICK_INFO, type NetLike } from './game/engine';
import { SNOW, type SnowHud } from './game/snowplay';
import { JoinError, Net } from './game/net';
import { audio } from './game/audio';
import { loadSheet } from './game/sheet';
import { loadChars, loadEmoteArt, loadSkateArt } from './game/characters';
import { loadRinkArt, type MapDef } from './game/maps';
import { JoinScreen } from './ui/JoinScreen';
import { ChatBox } from './ui/ChatBox';
import { DjPanel, OrnamentTip, RinkModal, TreePanel } from './ui/Panels';
import { TableChat } from './ui/TableChat';

type Panel = 'tree' | 'rink' | null;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const netRef = useRef<Net | null>(null);
  const mapRef = useRef<MapDef | null>(null);
  const treeRef = useRef<Ornament[]>([]);
  const tableRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<'join' | 'play'>('join');
  const [connecting, setConnecting] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [offline, setOffline] = useState(false);
  const [map, setMap] = useState<MapDef | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [online, setOnline] = useState(1);
  const [hint, setHint] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tree, setTree] = useState<Ornament[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [hover, setHover] = useState<{ sx: number; sy: number; o: Ornament } | null>(null);
  const [channel, setChannel] = useState(0);
  const [djCounts, setDjCounts] = useState<number[]>([0, 0, 0, 0]);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [help, setHelp] = useState(false);
  const [chatFocus, setChatFocus] = useState(false);
  const [table, setTableState] = useState<number | null>(null);
  const [tables, setTables] = useState<TablesState>({});
  const [hosts, setHosts] = useState<TableHosts>({});
  const [tableMsgs, setTableMsgs] = useState<TableChatMsg[]>([]);
  const [topic, setTopic] = useState<TableTopic | null>(null);
  const [myVote, setMyVote] = useState<0 | 1 | null>(null);
  const [snow, setSnow] = useState<SnowHud>({ balls: 0, roll: 0, snowmanHits: null });
  const setTable = (t: number | null) => {
    tableRef.current = t;
    setTableState(t);
    if (t === null) { setTableMsgs([]); setTopic(null); setMyVote(null); }
  };

  const toastTimer = useRef(0);
  const showToast = useCallback((t: string) => {
    setToast(t);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const updateTree = (list: Ornament[]) => {
    treeRef.current = list;
    setTree(list);
    gameRef.current?.setTree(list);
  };

  const startGame = useCallback((self: PlayerState, others: PlayerState[], net: NetLike) => {
    const game = new Game(canvasRef.current!, {
      onMapChange: (m) => {
        mapRef.current = m;
        setMap(m);
        setChat([]);
        setPanel(null);
        if (m.id !== 'dj') setChannel(0);
      },
      onHint: setHint,
      onSnow: setSnow,
      onInteract: (k) => {
        if (k === 'tree') setPanel('tree');
        else if (k === 'rink') setPanel('rink');
        else showToast('🎧 오른쪽 패널에서 채널을 골라 보세요');
      },
      onHover: setHover,
      onToast: showToast,
      onTableSit: async (t, seat) => {
        const g = gameRef.current!;
        const n = netRef.current;
        if (!n) {
          // offline: sit locally
          g.sitAt(t, seat);
          setTables((prev) => ({ ...prev, [t]: [0, 1, 2, 3].map((i) => (i === seat ? { id: g.me.id, name: g.me.name, color: g.me.color } : null)) }));
          setTable(t);
          return;
        }
        const r = await n.sitTable(t, seat);
        if (!r.ok || r.seat === undefined) return showToast(r.error ?? '앉지 못했어요');
        setTableMsgs([]);
        g.sitAt(t, r.seat);
        setTable(t);
      },
      onTableLeave: () => {
        netRef.current?.leaveTable();
        setTable(null);
        setChatFocus(false);
      },
    }, net);
    if (net instanceof Net) {
      game.snowplay.net = {
        online: () => net.snowOnline,
        rolling: (size) => net.snowRoll(size),
        snowmanMade: (x, y) => net.snowmanMake(x, y),
        snowmanHit: (id) => net.snowmanHit(id),
        thrown: (x, y, tx, ty) => net.snowThrow(x, y, tx, ty),
        hit: (target) => net.snowHit(target),
      };
    }
    try {
      game.setTree(treeRef.current);
      game.start(self);
      game.setOthers(others);
    } catch (err) {
      // leave gameRef empty so the offline fallback can take over
      game.destroy();
      console.error('game start failed', err);
      return;
    }
    gameRef.current = game;
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
    setPhase('play');
  }, [showToast]);

  const join = async (name: string, color: CharColor, acc: Accessory) => {
    audio.init();
    setConnecting(true);
    // props are cut from the sprite sheet, so it must be loaded before the map is built
    await Promise.all([loadSheet(), loadChars(), loadSkateArt(), loadEmoteArt(), loadRinkArt()]).catch((e) => console.error(e));
    const net = new Net({
      status: (on) => {
        setConnected(on);
        // the server unseats us when the connection drops; mirror that locally
        if (!on && tableRef.current !== null) gameRef.current?.stand();
      },
      welcome: (w) => {
        updateTree(w.tree);
        setOnline(w.online);
        gameRef.current?.destroy();
        // keep the locally chosen accessory for our own sprite (the server may not know it)
        startGame({ ...w.self, acc }, [], net);
        setTables({});
        setHosts({});
        setTable(null);
        setChat([]);
      },
      mapState: (s) => {
        gameRef.current?.setOthers(s.players);
        if (s.tables) {
          gameRef.current?.setTables(s.tables);
          setTables(s.tables);
        }
        if (s.hosts) setHosts(s.hosts);
        if (s.snowmen) gameRef.current?.snowplay.setSnowmen(s.snowmen);
      },
      snow: (e) => gameRef.current?.snowplay.onServer(e),
      tableState: (d) => {
        gameRef.current?.setTableSeats(d.table, d.seats);
        setTables((prev) => ({ ...prev, [d.table]: d.seats }));
        setHosts((prev) => ({ ...prev, [d.table]: d.host }));
      },
      tableTopic: (tp) => {
        if (tp.table !== tableRef.current) return;
        setTopic((prev) => {
          if (prev?.topic?.id !== tp.topic?.id) setMyVote(null);
          return tp;
        });
      },
      tableChat: (m) => {
        if (m.table !== tableRef.current) return;
        if (!m.system) gameRef.current?.say(m.id, m.text);
        setTableMsgs((c) => [...c.slice(-80), m]);
      },
      move: (d) => gameRef.current?.moveOther(d),
      update: (d) => gameRef.current?.moveOther(d),
      emote: (id, e) => gameRef.current?.showEmote(id, e),
      trick: (id, t) => gameRef.current?.showTrick(id, t),
      chat: (m) => {
        if (m.map !== mapRef.current?.id) return;
        if (!m.system) gameRef.current?.say(m.id, m.text);
        setChat((c) => [...c.slice(-80), m]);
      },
      treeAdded: (o) => {
        if (treeRef.current.some((x) => x.id === o.id)) return;
        updateTree([...treeRef.current, o]);
      },
      online: setOnline,
      error: showToast,
    });
    netRef.current = net;
    const nickname = name || `손님${Math.floor(100 + Math.random() * 900)}`;
    // the free backend can take up to a minute to wake up
    const slow = setTimeout(() => setJoinError('서버를 깨우는 중이에요… 최대 1분 정도 걸려요'), 4000);
    try {
      await net.join(nickname, color, acc);
      setJoinError(null);
    } catch (err) {
      net.close();
      netRef.current = null;
      if (err instanceof JoinError && err.fromServer) {
        // e.g. invalid nickname or banned word: stay on the join screen
        setJoinError(err.message);
        setConnecting(false);
        return;
      }
      // unreachable: explore alone
      setJoinError(null);
      setOffline(true);
      const self: PlayerState = { id: 'me', name: nickname, color, acc, map: 'lodge', x: 128, y: 136, dir: 'down', moving: false, sit: false, channel: 0 };
      startGame(self, [], { move() {}, changeMap() {}, emote() {}, trick() {} });
    } finally {
      clearTimeout(slow);
    }
  };

  // music follows the place / DJ channel
  useEffect(() => {
    if (!map) return;
    audio.play(map.music === 'dj' ? (channel ? `ch${channel}` : null) : map.music);
  }, [map, channel]);
  useEffect(() => audio.setMuted(muted), [muted]);
  useEffect(() => audio.setVolume(volume), [volume]);

  // DJ listener counts
  useEffect(() => {
    if (map?.id !== 'dj') return;
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!g) return;
      const c = [0, 0, 0, 0];
      for (const p of [g.me, ...g.others.values()]) c[p.channel] = (c[p.channel] ?? 0) + 1;
      setDjCounts(c);
    }, 700);
    return () => clearInterval(id);
  }, [map]);

  // block game input while typing or in a modal
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    g.inputBlocked = chatFocus || panel !== null;
    if (g.inputBlocked) g.clearKeys();
  }, [chatFocus, panel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const sendChat = (text: string) => {
    const g = gameRef.current;
    if (!g) return;
    if (netRef.current) netRef.current.chat(text);
    else {
      g.say(g.me.id, text);
      setChat((c) => [...c, { id: g.me.id, name: g.me.name, color: g.me.color, text, ts: Date.now(), map: g.me.map }]);
    }
  };
  const sendTableChat = (text: string) => {
    const g = gameRef.current;
    if (!g || tableRef.current === null) return;
    if (netRef.current) netRef.current.tableChat(text);
    else {
      g.say(g.me.id, text);
      setTableMsgs((c) => [...c, { table: tableRef.current!, id: g.me.id, name: g.me.name, color: g.me.color, text, ts: Date.now() }]);
    }
  };
  const chooseMode = async (mode: TableMode) => {
    const r = await netRef.current?.chooseMode(mode);
    if (r && !r.ok) showToast(r.error ?? '고르지 못했어요');
  };
  const vote = (c: 0 | 1) => {
    setMyVote(c);
    netRef.current?.vote(c);
  };
  const leaveTable = () => {
    // stand() fires onTableLeave, which tells the server and closes this panel
    gameRef.current?.stand();
  };
  const emote = (e: Emote) => gameRef.current?.doEmote(e);
  const pickChannel = (c: number) => {
    setChannel(c);
    gameRef.current?.setChannel(c);
    netRef.current?.channel(c);
  };
  const addOrnament = async (type: OrnamentType, message: string): Promise<string | null> => {
    const net = netRef.current;
    if (!net) {
      const g = gameRef.current!;
      updateTree([...treeRef.current, { id: String(Date.now()), type, message, name: g.me.name, u: (Math.random() - 0.5) * 0.8, v: 0.15 + Math.random() * 0.8, ts: Date.now() }]);
      showToast('🎄 트리에 장식을 달았어요 (오프라인)');
      return null;
    }
    const r = await net.addOrnament(type, message);
    if (r.ok) showToast('🎄 트리에 장식을 달았어요!');
    return r.ok ? null : r.error ?? '실패했어요';
  };

  return (
    <>
      <canvas ref={canvasRef} className="game" />
      {phase === 'join' && <JoinScreen onJoin={join} connecting={connecting} error={joinError} />}
      {phase === 'play' && map && (
        <>
          <div className="hud-left">
            <div className="pill big">📍 {map.name}</div>
            <div className="pill">
              <span className={offline ? 'dot off' : connected ? 'dot on' : 'dot off'} />
              {offline ? '오프라인 둘러보기' : `접속 ${online}명`}
            </div>
          </div>
          <div className="hud-right">
            <button className="icon-btn big" onClick={() => setMuted(!muted)} title="음악">{muted ? '🔇' : '🔊'}</button>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="vol" />
            <button className="icon-btn big" onClick={() => setHelp(!help)} title="도움말">❔</button>
          </div>
          {help && (
            <div className="panel help">
              <div className="pill">조작법</div>
              <ul>
                <li><kbd>WASD</kbd>/<kbd>방향키</kbd> 이동 · <kbd>Shift</kbd> 달리기</li>
                <li><kbd>E</kbd>(한글 <kbd>ㄷ</kbd>) 상호작용 (앉기, 트리 꾸미기, 커피 주문…)</li>
                <li><kbd>Enter</kbd> 채팅 · <kbd>Esc</kbd> 닫기</li>
                <li><kbd>1</kbd>~<kbd>6</kbd> 감정표현</li>
                <li>마을 눈밭: <kbd>Space</kbd> 누른 채 걸으면 눈 굴리기 (1초 넘게 굴리면 눈덩이 1개, 10초면 눈사람) · <kbd>Space</kbd> 톡: 보는 방향으로 던지기 (앞에 있는 사람 쪽으로 조준) · 클릭: 그곳으로 던지기 · 눈덩이가 없을 때 눈사람 옆에서 <kbd>Space</kbd> 10번: 부수기</li>
                <li>아이스링크 얼음 위: <kbd>Space</kbd> 점프 · <kbd>Z</kbd> 회전 · <kbd>X</kbd> 비행기 · <kbd>C</kbd> 기지개 · <kbd>V</kbd> 백조</li>
              </ul>
              <div className="muted small">오두막 문으로 나가면 마을 광장의 소원 트리, 카페, 음악 감상 공간, 아이스링크로 갈 수 있어요. 카페 테이블에서 E를 누르면 앉아서 테이블 사람들끼리 대화해요.</div>
            </div>
          )}
          {map.id === 'rink' && (
            <div className="panel rink-hud">
              <div className="pill">⛸ 기술</div>
              {(Object.keys(TRICK_INFO) as Trick[]).map((t) => (
                <button key={t} className="trick-btn" onClick={() => gameRef.current?.doTrick(t)}>
                  <kbd>{TRICK_INFO[t].key}</kbd> {TRICK_INFO[t].label}
                </button>
              ))}
              <div className="muted small">얼음 위에서 방향키로 미끄러져요 · Shift 가속</div>
            </div>
          )}
          {map.id === 'town' && (
            <div className="panel snow-hud">
              <div className="snow-balls" title="모아 둔 눈덩이">
                ❄ {Array.from({ length: SNOW.maxBalls }, (_, i) => (
                  <span key={i} className={i < snow.balls ? 'ball on' : 'ball'} />
                ))}
              </div>
              {snow.roll > 0 ? (
                <div className="snow-roll">
                  <div className="snow-bar"><span style={{ width: `${Math.min(100, (snow.roll / SNOW.snowmanAfter) * 100)}%` }} /></div>
                  <div className="muted small">
                    굴리는 중 {snow.roll.toFixed(1)}초 · {snow.roll < SNOW.minBall ? '1초 넘게 굴리면 눈덩이 1개' : snow.balls >= SNOW.maxBalls ? '눈덩이 가득 참' : '떼면 눈덩이 1개'} · {SNOW.snowmanAfter}초면 눈사람
                  </div>
                </div>
              ) : snow.snowmanHits !== null ? (
                <div className="muted small"><kbd>Space</kbd> 연타로 눈사람 부수기 ({snow.snowmanHits}/{SNOW.hitsToBreak})</div>
              ) : (
                <div className="muted small"><kbd>Space</kbd> 누른 채 걷기: 눈 굴리기 · <kbd>Space</kbd> 톡 / 클릭: 던지기</div>
              )}
            </div>
          )}
          {hint && !panel && (
            <div className="hint"><kbd>E</kbd> {hint}</div>
          )}
          {toast && <div className="toast">{toast}</div>}
          <ChatBox messages={chat} place={map.name} onSend={sendChat} onFocusChange={setChatFocus} onEmote={emote} enterToFocus={table === null} />
          {table !== null && gameRef.current && (
            <TableChat
              table={table}
              seats={tables[table] ?? [null, null, null, null]}
              myId={gameRef.current.me.id}
              messages={tableMsgs}
              topic={topic}
              hostId={hosts[table] ?? null}
              myVote={myVote}
              onMode={chooseMode}
              onVote={vote}
              onSend={sendTableChat}
              onLeave={leaveTable}
              onFocusChange={setChatFocus}
            />
          )}
          {map.id === 'dj' && <DjPanel channel={channel} counts={djCounts} onChannel={pickChannel} />}
          {hover && !panel && <OrnamentTip info={hover} />}
          {panel === 'tree' && <TreePanel tree={tree} onClose={() => setPanel(null)} onSubmit={addOrnament} />}
          {panel === 'rink' && <RinkModal onClose={() => setPanel(null)} />}
        </>
      )}
    </>
  );
}
