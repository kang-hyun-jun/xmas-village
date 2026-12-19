# 스노우 카페 빌리지 (2D 크리스마스 메타버스)

React + Canvas 프론트엔드, Node(Express + Socket.IO) 멀티플레이 서버. 모든 그래픽은 [DESIGN_GUIDE.md](DESIGN_GUIDE.md)를 따라 코드로 그린 픽셀아트이고, BGM은 퍼블릭 도메인 캐롤을 Web Audio로 연주합니다.

## 실행

```bash
npm install
npm run dev        # 서버(3001) + Vite(5173) 동시 실행 → http://localhost:5173
npm run build      # 프로덕션 빌드 (dist/)
npm start          # 서버가 dist/를 함께 서빙 (PORT 환경변수, 기본 3001)
```

## 공간

| 맵 | 내용 |
|---|---|
| 벽난로 오두막 (스폰) | 벽난로·소파·트리. 아래 문으로 나가면 마을 |
| 눈 덮인 마을 | 어두운 밤, 눈, 가로등, 나무. 오두막/카페/DJ 라운지/광장/아이스링크(준비 중)로 이동 |
| 카페 | 테이블에 앉기, 커피 주문, 메뉴판 |
| DJ 라운지 | 채널 3개. 같은 채널끼리 서버 시계로 동기화된 같은 곡을 들음 |
| 광장 | 거대 소원 트리. 장식+메시지 달기 (서버에 저장), 장식 수에 따라 트리 3단계 성장 |

조작: WASD/방향키 이동, Shift 달리기, E 상호작용, Enter 채팅, 1~6 감정표현.

## 구조

- `shared/types.ts` — 클라이언트·서버 공용 타입
- `server/index.ts` — 접속/이동/맵 이동/채팅/감정표현/DJ 채널/트리 (트리는 `server/data/tree.json`)
- `src/game/` — `engine.ts`(루프·충돌·포털·조명), `maps.ts`(맵 배치), `art.ts`·`characters.ts`·`pix.ts`(픽셀아트), `audio.ts`·`songs.ts`(BGM), `net.ts`
- `src/ui/` — 입장 화면, 채팅, 트리/DJ 패널
