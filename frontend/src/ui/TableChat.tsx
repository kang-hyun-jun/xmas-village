import { useEffect, useRef, useState } from 'react';
import { type SeatInfo, type TableChatMsg, type TableTopic } from '../../shared/types';
import { TOPIC_CAT_LABEL } from '../../shared/topics';
import { PALETTES } from '../game/characters';

interface Props {
  table: number;
  seats: SeatInfo[];
  myId: string;
  messages: TableChatMsg[];
  topic: TableTopic | null;
  myVote: 0 | 1 | null;
  onVote(c: 0 | 1): void;
  onSend(text: string): void;
  onLeave(): void;
  onFocusChange(f: boolean): void;
}

/** Chat window shared only by the people sitting at the same cafe table. */
export function TableChat({ table, seats, myId, messages, topic, myVote, onVote, onSend, onLeave, onFocusChange }: Props) {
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
                <span className="seat-name">{s.name}{s.id === myId ? ' (나)' : ''}</span>
              </>
            ) : (
              <span className="muted">빈 자리</span>
            )}
          </div>
        ))}
      </div>
      <TopicCard topic={topic} people={count} myVote={myVote} onVote={onVote} />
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

/** Shared conversation topic for the table, with a balance-game vote when it has two options. */
function TopicCard({ topic, people, myVote, onVote }: { topic: TableTopic | null; people: number; myVote: 0 | 1 | null; onVote(c: 0 | 1): void }) {
  const t = topic?.topic;
  if (!t) {
    return (
      <div className="topic empty">
        ☕ {people < 2 ? '한 명 더 앉으면 대화 주제가 도착해요' : '주제를 준비하고 있어요…'}
      </div>
    );
  }
  const total = topic!.votes[0] + topic!.votes[1];
  return (
    <div className="topic" key={t.id}>
      <div className="topic-head">
        <span className={`topic-cat cat-${t.cat}`}>{TOPIC_CAT_LABEL[t.cat]}</span>
        <span className="topic-depth" title={`깊이 ${t.depth}/3`}>{'●'.repeat(t.depth)}{'○'.repeat(3 - t.depth)}</span>
      </div>
      <div className="topic-text">{t.text}</div>
      {t.options && (
        <div className="vote">
          {t.options.map((o, i) => {
            const n = topic!.votes[i];
            const pct = total ? Math.round((n / total) * 100) : 0;
            return (
              <button key={i} className={myVote === i ? 'vote-btn on' : 'vote-btn'} onClick={() => onVote(i as 0 | 1)}>
                <span className="vote-fill" style={{ width: `${pct}%` }} />
                <span className="vote-label">{o}</span>
                <span className="vote-count">{n}표</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
