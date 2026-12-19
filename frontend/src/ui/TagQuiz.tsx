import { useState } from 'react';
import { API_URL } from '../config';

/**
 * 성향 테스트: 고정 질문에 답하면 서버(Gemini)가 답만 보고 태그를 추천한다.
 * hints 는 AI 가 실패했을 때 서버가 규칙 기반으로 추천할 때만 쓴다.
 */
interface Option { label: string; hints: string[] }
interface Question { q: string; balance?: boolean; options: Option[] }

const QUESTIONS: Question[] = [
  { q: '크리스마스 이브, 나는?', options: [
    { label: '이불 속에서 영화·드라마 정주행', hints: ['영화', '드라마', '집콕'] },
    { label: '반짝이는 거리와 마켓 구경', hints: ['크리스마스덕후', '사진', '여행'] },
    { label: '친구들과 맛집 탐방', hints: ['맛집', '카페투어', '수다쟁이'] },
  ] },
  { q: '새벽 3시까지 깨어 있기 vs 아침 7시에 상쾌하게 일어나기', balance: true, options: [
    { label: '새벽 3시까지 깨어 있기', hints: ['야행성', '게임'] },
    { label: '아침 7시에 상쾌하게', hints: ['아침형', '운동'] },
  ] },
  { q: '쉬는 날 제일 먼저 손이 가는 건?', options: [
    { label: '게임기·컴퓨터', hints: ['게임'] },
    { label: '읽다 만 책', hints: ['독서'] },
    { label: '요리·베이킹 재료', hints: ['요리'] },
    { label: '스케치북이나 카메라', hints: ['그림', '사진'] },
  ] },
  { q: '모임에서 나는?', options: [
    { label: '먼저 말을 거는 분위기 메이커', hints: ['수다쟁이'] },
    { label: '이야기를 잘 들어 주는 사람', hints: ['경청러'] },
  ] },
  { q: '함께 겨울을 보내고 싶은 동물은?', options: [
    { label: '골골송 부르는 고양이', hints: ['고양이'] },
    { label: '꼬리 흔드는 강아지', hints: ['강아지'] },
    { label: '지금은 나 혼자로도 충분해', hints: ['집콕'] },
  ] },
  { q: '요즘 플레이리스트는?', options: [
    { label: '아이돌 노래', hints: ['아이돌', '음악'] },
    { label: '애니 OST', hints: ['애니', '음악'] },
    { label: '잔잔한 캐롤과 인디', hints: ['음악', '크리스마스덕후'] },
  ] },
  { q: '12월의 나는?', options: [
    { label: '올해를 차분히 돌아보는 중', hints: ['연말회고', '독서'] },
    { label: '벌써 내년 계획을 세우는 중', hints: ['새해다짐', '운동'] },
    { label: '지금 이 순간 크리스마스를 즐기는 중', hints: ['크리스마스덕후'] },
  ] },
  { q: '훌쩍 떠나는 즉흥 여행 vs 집 근처 단골 카페', balance: true, options: [
    { label: '훌쩍 떠나는 즉흥 여행', hints: ['여행', '사진'] },
    { label: '집 근처 단골 카페', hints: ['카페투어', '집콕'] },
  ] },
];

export interface QuizResult { tags: { tag: string; reason: string }[]; summary: string | null; source: 'ai' | 'rule' }

export function TagQuizModal({ onApply, onClose }: { onApply(r: QuizResult): void; onClose(): void }) {
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const analyzing = step >= QUESTIONS.length && !result && !error;

  const analyze = async (all: number[]) => {
    setError(null);
    const answers = QUESTIONS.map((q, i) => ({ question: q.q, answer: q.options[all[i]].label, hints: q.options[all[i]].hints }));
    try {
      const res = await fetch(`${API_URL}/api/profile/suggest-tags`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setResult(await res.json());
    } catch {
      setError('분석하지 못했어요. 잠시 뒤 다시 해 보거나, 아래에서 태그를 직접 골라 주세요.');
    }
  };
  const choose = (i: number) => {
    const next = [...picks.slice(0, step), i];
    setPicks(next);
    setStep(step + 1);
    if (step + 1 >= QUESTIONS.length) void analyze(next);
  };
  const restart = () => { setStep(0); setPicks([]); setResult(null); setError(null); };

  const q = QUESTIONS[step];
  return (
    <div className="modal-bg guide-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel modal quiz">
        <div className="modal-head">
          <span className="pill">🔮 성향 테스트 · AI 태그 추천</span>
          <button type="button" className="icon-btn" onClick={onClose}>✕</button>
        </div>
        {q && (
          <>
            <div className="quiz-progress">
              {QUESTIONS.map((_, i) => <span key={i} className={i < step ? 'done' : i === step ? 'now' : ''} />)}
            </div>
            <div className="quiz-step muted small">{step + 1} / {QUESTIONS.length}{q.balance ? ' · ⚖️ 밸런스 게임' : ''}</div>
            <div className="quiz-q">{q.q}</div>
            <div className={q.balance ? 'quiz-options balance' : 'quiz-options'}>
              {q.options.map((o, i) => (
                <button type="button" key={o.label} className={picks[step] === i ? 'quiz-opt on' : 'quiz-opt'} onClick={() => choose(i)}>{o.label}</button>
              ))}
            </div>
            {step > 0 && <button type="button" className="btn small quiz-back" onClick={() => setStep(step - 1)}>← 이전 질문</button>}
          </>
        )}
        {analyzing && (
          <div className="quiz-loading">
            <div className="quiz-orb">🔮</div>
            <div>AI가 당신의 답변을 읽고 있어요…</div>
            <div className="muted small">어울리는 태그를 고르는 중</div>
          </div>
        )}
        {error && (
          <div className="quiz-loading">
            <div>{error}</div>
            <div className="row-gap">
              <button type="button" className="btn" onClick={() => void analyze(picks)}>다시 분석</button>
              <button type="button" className="btn" onClick={onClose}>직접 고를게요</button>
            </div>
          </div>
        )}
        {result && (
          <div className="quiz-result">
            <div className="quiz-result-head">{result.source === 'ai' ? '✨ AI가 고른 당신의 태그' : '✨ 답변으로 고른 당신의 태그'}</div>
            {result.summary && <div className="quiz-summary">“{result.summary}”</div>}
            <ul className="quiz-tags">
              {result.tags.map((t) => (
                <li key={t.tag}><span className="tag-chip common">#{t.tag}</span><span className="muted small">{t.reason}</span></li>
              ))}
            </ul>
            <div className="muted small">적용한 뒤에도 입장 화면에서 태그를 빼거나 더할 수 있어요.</div>
            <div className="row-gap">
              <button type="button" className="btn" onClick={restart}>다시 하기</button>
              <button type="button" className="btn primary" onClick={() => onApply(result)}>이 태그로 할게요</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
