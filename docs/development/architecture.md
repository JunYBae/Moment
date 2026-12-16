# 실행 구조

[package.json](../../package.json)의 Electron 진입점은 [main.cjs](../../src/electron/main.cjs)입니다. 개발 모드에서는 로컬 Vite 서버를, 빌드 모드에서는 `dist/index.html`을 엽니다. 설치형과 무설치형은 기존 moment 프로필을 유지합니다. 개발 서버와 npm start는 moment-dev 프로필과 단일 인스턴스 잠금을 공유합니다. 기존 개발 데이터는 자동 복사하지 않습니다. 개발 위젯은 기본으로 꺼져 있고 활성화하면 왼쪽에 표시됩니다. 설정 상단에서 모드와 앱 버전을 확인합니다.

## 렌더러

1. [index.html](../../index.html)에서 [main.jsx](../../src/renderer/main.jsx)를 로드합니다. 시작 시 저장소를 이관하고 백업 형식으로 검증합니다. 실패하면 자동 저장을 중단하고 원본 내보내기와 복원 화면을 표시합니다.
2. [App.jsx](../../src/renderer/app/App.jsx)가 일정·문서·카테고리와 대화상자를 연결합니다. 초기 화면은 캘린더입니다. 노트 편집 상태를 확인할 때는 숨김 처리와 페이지 선택 요청도 함께 봅니다.
3. 날짜 변환은 [date.mjs](../../src/renderer/shared/date.mjs), 저장 키는 [storageKeys.mjs](../../src/renderer/shared/storageKeys.mjs)를 사용합니다. 날짜 키는 로컬 달력 기준입니다.

## 프로세스 경계

- 화면과 테마는 [렌더러](design-system.md)가 관리합니다. 창 제어, 로컬 파일과 DB 접근은 [Electron](electron.md)이 담당합니다.
- 저장 흐름은 [렌더러 어댑터](../../src/renderer/shared/records.mjs) → [preload](../../src/electron/preload.cjs)의 `records:sync` → [SQLite 저장소](../../src/electron/records.cjs) 순서입니다. [저장과 복원](features/data.md)에서 이관 경로를 확인합니다.
- [개발 프로필 분리](decisions/0001-profiles.md)와 [변경분 저장](decisions/0002-sqlite.md)의 배경은 설계 결정 기록에 있습니다.
