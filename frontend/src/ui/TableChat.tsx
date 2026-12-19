import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type SeatInfo, type TableChatMsg, type TableMode, type TableTopic } from '../../shared/types';
import { TOPIC_CAT_LABEL } from '../../shared/topics';
import { PALETTES } from '../game/characters';
import { serverNow } from '../game/net';

interface Props {
  table: number;
  seats: SeatInfo[];
  myId: string;
  messages: TableChatMsg[];
  topic: TableTopic | null;
  /** player id of the table host (first to sit) */
  hostId: string | null;
  myVote: 0 | 1 | null;
  onMode(m: TableMode): void;
  onVote(c: 0 | 1): void;
  onSend(text: string): void;
  onLeave(): void;
  onFocusChange(f: boolean): void;
}

/** Chat window shared only by the people sitting at the same cafe table. */
export function TableChat({ table, seats, myId, messages, topic, hostId, myVote, onMode, onVote, onSend, onLeave, onFocusChange }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const count = seats.filter(Boolean).length;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages]);

  // Enter focuses this chat while seated (the room chat yields to it)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (e.key === 'Enter' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t) onSend(t);
    setText('');
  };

  return (
    <div className="panel table-chat">
      <div className="chat-head">
        <span className="pill">☕ 테이블 {table} · {count}/4명</span>
        <button className="btn small" onClick={onLeave}>일어나기</button>
      </div>
      <div className="seats">
        {seats.map((s, i) => (
          <div key={i} className={s ? 'seat on' : 'seat'}>
            {s ? (
              <>
                <span className="seat-dot" style={{ background: PALETTES[s.color]?.base }} />
                <span className="seat-name">{s.id === hostId ? '👑 ' : ''}{s.name}{s.id === myId ? ' (나)' : ''}</span>
              </>
            ) : (
              <span className="muted">빈 자리</span>
            )}
          </div>
        ))}
      </div>
      {createPortal(
        <div className="topic-stage">
          <TopicCard topic={topic} people={count} isHost={hostId === myId} hostName={seats.find((s) => s?.id === hostId)?.name} myVote={myVote} onMode={onMode} onVote={onVote} />
        </div>,
        document.body,
      )}
      <div className="chat-list" ref={list}>
        {messages.length === 0 && <div className="muted small">이 테이블에 앉은 사람끼리만 보이는 대화예요.</div>}
        {messages.map((m, i) =>
          m.system ? (
            <div key={i} className="chat-sys">{m.text}</div>
          ) : (
            <div key={i} className={m.id === myId ? 'chat-line mine' : 'chat-line'}>
              <span className="chat-name" style={{ color: PALETTES[m.color]?.light ?? '#fff' }}>{m.name}</span>
              <span className="chat-text">{m.text}</span>
            </div>
          ),
        )}
      </div>
      <form className="chat-input" onSubmit={send}>
        <input
          ref={input}
          value={text}
          maxLength={80}
          placeholder="테이블 사람들에게 말하기"
          onChange={(e) => setText(e.target.value)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') input.current?.blur(); }}
        />
        <button className="btn small">전송</button>
      </form>
    </div>
  );
}

/** Host's choice between a balance game and a topic suggestion. */
function ModeButtons({ again, onMode }: { again: boolean; onMode(m: TableMode): void }) {
  return (
    <div className="topic-modes">
      <button className="btn small" onClick={() => onMode('balance')}>⚖️ {again ? '다른 ' : ''}밸런스 게임</button>
      <button className="btn small" onClick={() => onMode('topic')}>🎁 {again ? '다른 ' : ''}주제 추천</button>
    </div>
  );
}

/** Shared conversation topic for the table. The host picks the kind; a balance game has a timed vote. */
function TopicCard({ topic, people, isHost, hostName, myVote, onMode, onVote }: {
  topic: TableTopic | null; people: number; isHost: boolean; hostName?: string; myVote: 0 | 1 | null; onMode(m: TableMode): void; onVote(c: 0 | 1): void;
}) {
  const [, tick] = useState(0);
  const deadline = topic?.deadline ?? null;
  const closed = !!topic?.closed;
  useEffect(() => {
    if (!deadline || closed) return;
    const id = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(id);
  }, [deadline, closed]);

  const t = topic?.topic;
  if (!t) {
    if (people < 2) return <div className="topic empty">☕ 한 명 더 앉으면 대화를 시작할 수 있어요</div>;
    return isHost ? (
      <div className="topic empty">
        <div>👑 방장이에요! 어떻게 이야기할까요?</div>
        <ModeButtons again={false} onMode={onMode} />
      </div>
    ) : (
      <div className="topic empty">☕ 방장{hostName ? ` ${hostName}님` : ''}이 대화 방식을 고르고 있어요…</div>
    );
  }
  const total = topic!.votes[0] + topic!.votes[1];
  const left = deadline ? Math.max(0, Math.ceil((deadline - serverNow()) / 1000)) : 0;
  const ended = closed || (!!deadline && left === 0);
  const winner = ended && total > 0 && topic!.votes[0] !== topic!.votes[1] ? (topic!.votes[0] > topic!.votes[1] ? 0 : 1) : null;
  return (
    <div className="topic" key={t.id}>
      <div className="topic-head">
        <span className={`topic-cat cat-${t.cat}`}>{TOPIC_CAT_LABEL[t.cat]}</span>
        <span className="topic-depth" title={`깊이 ${t.depth}/3`}>{'●'.repeat(t.depth)}{'○'.repeat(3 - t.depth)}</span>
        {t.options && deadline && <span className={ended ? 'topic-timer done' : left <= 5 ? 'topic-timer hurry' : 'topic-timer'}>{ended ? '투표 끝' : `⏱ ${left}초`}</span>}
      </div>
      <div className="topic-text">{t.text}</div>
      {t.options && (
        <div className="vote">
          {t.options.map((o, i) => {
            const n = topic!.votes[i];
            const pct = total ? Math.round((n / total) * 100) : 0;
            const cls = ['vote-btn', myVote === i ? 'on' : '', winner === i ? 'win' : ''].filter(Boolean).join(' ');
            return (
              <button key={i} className={cls} disabled={ended} onClick={() => onVote(i as 0 | 1)}>
                {ended && <span className="vote-fill" style={{ width: `${pct}%` }} />}
                <span className="vote-label">{winner === i ? '🏆 ' : ''}{o}</span>
                {/* counts stay hidden until the vote is over */}
                <span className="vote-count">{ended ? `${n}표 · ${pct}%` : myVote === i ? '내 선택' : ''}</span>
              </button>
            );
          })}
        </div>
      )}
      {t.options && !ended && <div className="vote-wait">🤫 {total}명 골랐어요 · 결과는 투표가 끝나면 공개돼요</div>}
      {isHost && <ModeButtons again onMode={onMode} />}
    </div>
  );
}
