import { useEffect, useRef, useState } from 'react';
import type { ChatMsg, Emote } from '../../shared/types';
import { EMOTES } from '../../shared/types';
import { PALETTES } from '../game/characters';

const EMOTE_ASSET: Record<Emote, string> = {
  sparkle: 'sparkle', steam: 'coffee', note: 'music', sleep: 'sleep', heart: 'heart', wow: 'alert',
};

interface Props {
  messages: ChatMsg[];
  place: string;
  onSend(text: string): void;
  onFocusChange(f: boolean): void;
  onEmote(e: Emote): void;
  /** whether Enter focuses this chat (off while a table chat is open) */
  enterToFocus?: boolean;
}

export function ChatBox({ messages, place, onSend, onFocusChange, onEmote, enterToFocus = true }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, open]);

  useEffect(() => {
    if (!enterToFocus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => input.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enterToFocus]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t) onSend(t);
    setText('');
    input.current?.blur();
  };

  return (
    <div className={open ? 'panel chat' : 'panel chat closed'}>
      <div className="chat-head">
        <span className="pill">💬 채팅 · {place}</span>
        <button className="icon-btn" onClick={() => setOpen(!open)} title={open ? '접기' : '펼치기'}>{open ? '▾' : '▴'}</button>
      </div>
      {open && (
        <div className="chat-list" ref={list}>
          {messages.length === 0 && <div className="muted small">아직 대화가 없어요. 먼저 인사해 보세요!</div>}
          {messages.map((m, i) =>
            m.system ? (
              <div key={i} className="chat-sys">{m.text}</div>
            ) : (
              <div key={i} className="chat-line">
                <span className="chat-name" style={{ color: PALETTES[m.color]?.light ?? '#fff' }}>{m.name}</span>
                <span className="chat-text">{m.text}</span>
              </div>
            ),
          )}
        </div>
      )}
      <form className="chat-input" onSubmit={send}>
        <input
          ref={input}
          value={text}
          maxLength={120}
          placeholder="Enter로 채팅하기"
          onChange={(e) => setText(e.target.value)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') input.current?.blur(); }}
        />
        <button className="btn small">전송</button>
      </form>
      <div className="emotes">
        {EMOTES.map((e, i) => (
          <button key={e} className="emote-btn" title={`${i + 1}`} onClick={() => onEmote(e)}>
            <img src={`${import.meta.env.BASE_URL}sprites/emotes/${EMOTE_ASSET[e]}.svg`} alt="" />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
