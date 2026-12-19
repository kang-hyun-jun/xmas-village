# 스노우 카페 빌리지 (2D 크리스마스 메타버스)

React + Canvas 프론트엔드. 멀티플레이는 팀 Spring 백엔드(REST + WebSocket, 명세는 `docs/api.md`)에 붙습니다. 모든 그래픽은 [DESIGN_GUIDE.md](DESIGN_GUIDE.md)를 따라 코드로 그린 픽셀아트이고, BGM은 퍼블릭 도메인 캐롤을 Web Audio로 연주합니다.

## 실행

```bash
npm install
npm run dev        # Vite(5173) → http://localhost:5173 (배포 백엔드에 연결)
npm run build      # 프로덕션 빌드 (dist/)
```

백엔드 주소는 `VITE_API_URL`로 바꿀 수 있습니다 (기본 `https://xmas-village-api.onrender.com`). 로컬 백엔드에 붙이려면 `.env.example`을 `.env.local`로 복사해서 쓰세요. 서버에 연결하지 못하면 혼자 둘러보는 오프라인 모드로 들어갑니다.

`server/`는 예전 Node(Socket.IO) 서버로, 지금 클라이언트는 쓰지 않습니다 (`npm run dev:server`). 아이스링크와 '책' 소품은 아직 백엔드에 없어서 내 화면에서만 보입니다.

## 공간

| 맵 | 내용 |
|---|---|
| 벽난로 오두막 (스폰) | 벽난로·소파·트리. 아래 문으로 나가면 마을 |
| 눈 덮인 마을 | 어두운 밤, 눈, 가로등. 중앙 광장에 거대 소원 트리(장식+메시지, 3단계 성장). 트리 사방 어디서든 가까이 가서 E로 꾸미기. 오두막/카페/음악 감상 공간/아이스링크로 이동 |
| 카페 | 테이블 5개 × 의자 4개. 테이블 근처에서 E로 앉으면 그 테이블 사람끼리만 대화하는 채팅창이 열림. 2명 이상이면 방장(먼저 앉은 사람 👑)이 밸런스 게임(30초 투표) 또는 주제 추천(시간 제한 없음)을 골라 카드를 받음. 주제는 5개 분류·깊이 3단계. 커피 주문, 벽난로 |
| 아이스링크 | 마을 아래 게이트로 입장. 얼음 위에서는 관성으로 미끄러지고 벽에 튕김. 기술 5종(Space 점프 · Z 회전 · X 비행기 · C 기지개 · V 백조). 다른 사람의 위치와 기술도 서버로 동기화. 점프 외 기술은 팀 시트(`public/sprites/skate.png`) 프레임 사용. 스케이트 대여소·핫초코 카트·벤치 |
| 음악 감상 공간 | 채널 3개. 같은 채널끼리 서버 시계로 동기화된 같은 곡을 들음 |

캐릭터: 파랑(안경)·주황(목도리)·노랑(책) 3명 중 선택 (`public/sprites/chars.png`, 서 있는 4방향).

조작: WASD/방향키 이동, Shift 달리기, E(한글 ㄷ) 상호작용, Enter 채팅, 1~6 감정표현.

## 구조

- `shared/types.ts` — 클라이언트·서버 공용 타입
- `public/sprites/xmas.png` + `src/game/sheet.ts` — 크리스마스 에셋 시트(배경 제거)와 스프라이트 위치표. 나무·가로등·벤치·울타리·트리 장식 등은 여기서 잘라 씀
- `shared/topics.ts` — 카페 테이블 대화 주제 목록과 고르는 규칙
- `server/index.ts` — 접속/이동/맵 이동/채팅/감정표현/DJ 채널/트리 (트리는 `server/data/tree.json`)
- `src/game/` — `engine.ts`(루프·충돌·포털·조명), `maps.ts`(맵 배치), `art.ts`·`characters.ts`·`pix.ts`(픽셀아트), `audio.ts`·`songs.ts`(BGM), `net.ts`
- `src/ui/` — 입장 화면, 채팅, 트리/DJ 패널
