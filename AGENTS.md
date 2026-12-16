# Moment 작업 지침

Windows 일정·노트 앱 · Electron + React + Vite · SQLite · Node.js 24

## 필요한 문서만 읽기

- 작업 위치가 명확하면 해당 코드와 인접 테스트부터 본다. 모르면 [개발 색인](docs/development/README.md)에서 해당 행만 찾는다. 사용법은 [문서 색인](docs/README.md)을 참고한다.
- [코드·IPC·저장 규칙](docs/development/conventions.md) · [UI](docs/development/design-system.md) · [검증](docs/development/testing.md) · [설계 근거](docs/development/decisions/README.md) 중 필요한 부분만 읽는다. 문서와 실제 동작이 다르면 코드와 테스트로 확인한다.

## 구조

```text
Moment/
├── .github/workflows/        Windows CI·배포
├── docs/
│   ├── development/
│   │   ├── decisions/        설계 결정
│   │   └── features/         일정·저장·ERD·실행 SQL
│   ├── guides/               사용법
│   ├── images/               화면 예시
│   └── releases/             배포 절차·기록
├── public/                   아이콘·정적 파일
├── scripts/                  성능·배포 검증
├── tests/electron/           노트 화면 자동화
├── src/
│   ├── electron/             main.cjs·preload.cjs·records.cjs·별도 창
│   └── renderer/             main.jsx
│       ├── app/              App.jsx
│       ├── components/       공통 UI
│       ├── features/
│       │   ├── calendar/     캘린더
│       │   ├── categories/   카테고리
│       │   ├── events/       일정·반복
│       │   ├── home/         홈·잔디
│       │   ├── layout/       탐색·검색·TODO
│       │   ├── notifications/ 알림
│       │   ├── notion/       노트·블록·DB
│       │   └── settings/     설정·백업
│       ├── shared/           날짜·저장 키
│       └── styles/           CSS
└── package.json              명령·의존성·패키징
```

## 작업 절차

요청한 단계까지만 진행한다. 기존 이슈·PR은 이어서 작업한다. 최종 확인 요청이 있으면 합의한 시점에 멈춘다. 푸시, PR, 병합, [배포](docs/releases/releasing.md)는 구분한다.

1. **이슈** — `JunYBae/Moment`에서 중복을 확인한다. 한국어로 배경, 검증 가능한 체크리스트, 기대 효과를 적는다. 버그는 재현 조건과 실제·기대 동작을 포함한다. 기존 유형·영역 라벨을 붙인다. 개인정보는 제외하고 [보안 신고](SECURITY.md)는 비공개로 한다.
2. **브랜치** — `git status -sb`와 원격을 확인하고 다른 변경을 보존한다. 새 작업은 깨끗한 트리에서 `git switch main` → `git pull --ff-only origin main` 후 [feat/번호-설명 또는 fix/번호-설명](CONTRIBUTING.md)으로 분기한다.
3. **구현** — 기존 모듈을 재사용하고 변경 범위를 제한한다. IPC와 저장 키는 양쪽을 추적한다. DB 변경 시 원본을 보존하고 이관·재시작·백업 복원을 검증한다. `docs/development/features/schema-v2.sql`은 실행 코드다.
4. **검증** — 버그는 재현 후 회귀 테스트를 추가한다. `node --test <파일>` 후 코드 변경은 `npm test`, `npm run build`로 확인한다. UI는 예시 데이터로 검증한다.
5. **문서** — 커밋 여부와 관계없이 개발 완료와 리뷰 수정 때마다 [문서 갱신 기준](docs/README.md#변경-후-갱신)을 적용한다. 구조 변경 시 위 트리도 맞춘다.
6. **커밋·푸시** — 이슈에 완료 항목, 브랜치, 변경·검증 결과와 남은 일을 반영한다. 관련 파일만 스테이징하고 `git diff --cached`와 `git diff --cached --check`를 검토한다. 예시 `feat(notes): 자동 목차 추가 (#16)`. 푸시 후 원격 커밋을 대조한다.
7. **PR·리뷰** — main 대상 PR에 이슈 라벨을 복사하고 변경 이유·검증 범위·호환성을 적는다. 완결은 `Closes #16`, 일부는 `Refs #16`으로 연결한다. 회귀·데이터 손실·리뷰 의견을 검토하고 최신 커밋의 [Windows CI](.github/workflows/ci.yml)를 확인한다.
8. **병합** — 요청받은 경우 검토한 커밋과 CI 통과를 확인해 병합 커밋을 만든다. 이슈 상태와 main CI를 확인한다. 해당 브랜치나 main에서 작업 트리가 깨끗하면 main으로 전환해 fast-forward로 동기화한다.

결과에는 변경점, 갱신 문서, 검증 결과와 미확인 범위, 해당하는 이슈·PR·커밋과 로컬 상태를 간결하게 남긴다.
