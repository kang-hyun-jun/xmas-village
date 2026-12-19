import { useEffect, useRef, useState } from 'react';

/**
 * 첫 화면(입장 화면) 위에 뜨는 소개 영상 팝업. 오른쪽 위 X 로 닫는다.
 * 브라우저가 소리 있는 자동 재생을 막으면 소리 없이 재생하고 '소리 켜기' 버튼을 보여 준다.
 */
export function IntroVideo({ onClose }: { onClose(): void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => {});
    });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const unmute = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    v.play().catch(() => {});
  };
  return (
    <div className="intro-video-bg">
      <div className="intro-video-title">🎬 마을에 들어가기 전, 영상을 확인해 주세요</div>
      <div className="intro-video-box">
        <button type="button" className="intro-video-close" onClick={onClose} title="닫기" aria-label="닫기">✕</button>
        <video ref={ref} src={`${import.meta.env.BASE_URL}intro.mp4`} controls playsInline autoPlay preload="auto" />
        {muted && <button type="button" className="btn intro-video-unmute" onClick={unmute}>🔊 소리 켜기</button>}
      </div>
    </div>
  );
}
