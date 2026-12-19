# CLAUDE.md

솔로 크리스마스 마을 (해커톤 프로젝트)

## 폴더 담당
- `backend/` : 나 (Spring Boot 3.x, Java 17, Gradle, PostgreSQL)
- `frontend/` : 팀원. **Claude는 frontend/ 를 수정하지 않는다.**
- `docs/` : 공용 문서

## 기준 문서
- API 명세의 기준은 `docs/api.md`. 코드와 다르면 api.md 를 먼저 맞추고 팀원에게 알린다.
- 배포 절차는 `docs/deploy.md`.

## 규칙
- 비밀번호, 키, 토큰은 커밋 금지. 설정은 환경 변수로 받는다 (`DB_PASSWORD` 등). `.env`, `application-local.yml` 은 .gitignore 대상.
- 커밋은 작게, 자주.
- 새 의존성을 추가하면 무엇을 왜 추가했는지 알려줄 것.
- 요청 범위 밖의 기능 추가나 리팩터링은 하지 않는다.

## 백엔드 실행
```bash
cd backend
DB_PASSWORD=... ./gradlew bootRun
curl localhost:8080/api/health   # {"status":"ok"}
```
JDK 17 필요 (기본 java 가 다른 버전이면 `JAVA_HOME` 을 17로 지정).
