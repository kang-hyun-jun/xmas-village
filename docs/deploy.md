# 배포 (Render)

백엔드는 Render 웹 서비스(Docker) + Render Postgres 로 배포한다.

## 1. Render Postgres 만들기
1. Render 대시보드 → **New → Postgres**
2. Name 자유, Database 예: `hackathon`, Region 은 웹 서비스와 **같은 리전**으로, Instance Type **Free**
3. 생성 후 상세 페이지의 **Connections** 에서 접속 정보를 확인한다
   - Hostname, Port, Database, Username, Password
   - Internal Database URL / External Database URL

## 2. 웹 서비스 만들기
Render 대시보드 → **New → Web Service** → GitHub 레포 연결 후:

| 항목 | 값 |
|---|---|
| Root Directory | `backend` |
| Language | `Docker` |
| Branch | `main` |
| Instance Type | `Free` |
| Health Check Path | `/api/health` (Advanced 안에 있음) |

Dockerfile 은 `backend/Dockerfile` 을 자동으로 사용한다 (Gradle 빌드 → JRE 17 런타임).

## 3. 환경 변수

| 이름 | 예시값 | 설명 |
|---|---|---|
| `PORT` | (넣지 않음) | Render 가 자동으로 지정. 앱은 `${PORT:8080}` 으로 받는다 |
| `DB_URL` | `jdbc:postgresql://dpg-abc123-a:5432/hackathon` | **jdbc: 형식**. 아래 변환 방법 참고 |
| `DB_USER` | `hackathon_user` | Render Postgres 의 Username |
| `DB_PASSWORD` | `(Render 가 준 비밀번호)` | 절대 커밋 금지. Render 환경 변수에만 입력 |
| `CORS_ORIGINS` | `https://xmas-village.vercel.app` | 배포된 프론트 주소. 여러 개면 쉼표로 구분 (`https://a.com,http://localhost:5173`). 끝에 `/` 붙이지 말 것 |

### postgres:// URL 을 Spring 용으로 바꾸기
Render 가 주는 URL 은 이런 형식이다:
```
postgres://hackathon_user:s3cr3tP4ss@dpg-abc123-a.oregon-postgres.render.com/hackathon
         └──── user ───┘ └password┘ └──────────────── host ─────────────────┘ └─ db ─┘
```
이걸 `DB_URL` 에 그대로 넣으면 Spring(JDBC)이 인식하지 못해 기동에 실패한다. 다음처럼 **세 개로 나눠서** 넣는다:

```
DB_URL=jdbc:postgresql://dpg-abc123-a.oregon-postgres.render.com:5432/hackathon
DB_USER=hackathon_user
DB_PASSWORD=s3cr3tP4ss
```
- 앞에 `jdbc:` 를 붙이고 `postgres://` → `postgresql://`
- user:password@ 부분은 빼서 `DB_USER`, `DB_PASSWORD` 로
- 포트가 URL 에 없으면 `:5432` 를 넣는다

### Internal vs External 호스트
- **Render 웹 서비스 → DB** (배포 환경): **Internal** 호스트를 쓴다. 예: `dpg-abc123-a` (도메인 없이 짧은 이름)
  `DB_URL=jdbc:postgresql://dpg-abc123-a:5432/hackathon`
- **내 컴퓨터 → Render DB** (로컬에서 확인할 때): **External** 호스트를 쓴다. 예: `dpg-abc123-a.oregon-postgres.render.com`
  `DB_URL=jdbc:postgresql://dpg-abc123-a.oregon-postgres.render.com:5432/hackathon`
  - External 접속이 SSL 오류로 실패하면 끝에 `?sslmode=require` 를 붙인다.

## 4. 배포 후 확인 순서
1. **헬스 체크**
   ```bash
   curl https://<배포 주소>/api/health
   # {"status":"ok"}
   ```
2. **로그에서 DB 연결 확인**: Render 서비스 → Logs 에서
   - `HikariPool-1 - Start completed.` 와 `Started BackendApplication` 이 보이면 정상
   - `password authentication failed` → DB_USER / DB_PASSWORD 확인
   - `UnknownHostException` → Internal/External 호스트 확인
   - `Driver claims to not accept jdbcUrl` → DB_URL 이 `jdbc:postgresql://` 로 시작하는지 확인
3. **CORS 확인**: 배포된 프론트에서 API 를 호출하고 브라우저 개발자 도구 Console 에 CORS 에러가 없는지 본다. 에러가 나면 `CORS_ORIGINS` 가 프론트 주소와 정확히 같은지(https, 끝 `/` 없음) 확인 후 저장 → 자동 재배포.

## 5. WebSocket 주소
```
wss://<배포 주소>/ws?token=<토큰>
```
(로컬은 `ws://localhost:8080/ws?token=<토큰>`). WebSocket 도 `CORS_ORIGINS` 에 있는 origin 만 허용한다.

## 6. 무료 플랜 주의사항
- **무료 웹 서비스는 15분 동안 요청이 없으면 절전**한다. 깨어나는 데 수십 초~1분 걸리므로 **시연 직전에 `/api/health` 를 호출해 깨워 둔다.**
- **무료 Postgres 는 생성 후 30일이 지나면 만료**된다. 해커톤 이후 계속 쓰려면 유료로 바꾸거나 새로 만든다.
