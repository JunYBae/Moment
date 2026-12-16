# 실행 구조

[package.json](../../package.json)의 Electron 진입점은 [main.cjs](../../src/electron/main.cjs)입니다. 개발 모드에서는 로컬 Vite 서버를, 빌드 모드에서는 `dist/index.html`을 엽니다. 설치형과 무설치형은 기존 moment 프로필을 유지합니다. 개발 서버와 npm start는 moment-dev 프로필과 단일 인스턴스 잠금을 공유합니다. 기존 개발 데이터는 자동 복사하지 않습니다. 개발 위젯은 기본으로 꺼져 있고 활성화하면 왼쪽에 표시됩니다. 설정 상단에서 모드와 앱 버전을 확인합니다.

## 렌더러

1. [index.html](../../index.html)에서 [main.jsx](../../src/renderer/main.jsx)를 로드합니다. 시작 시 저장소를 이관하고 백업 형식으로 검증합니다. 실패하면 자동 저장을 중단하고 원본 내보내기와 복원 화면을 표시합니다.
2. [App.jsx](../../src/renderer/app/App.jsx)가 일정·문서·카테고리와 대화상자를 연결합니다. 초기 화면은 캘린더입니다. 노트 편집 상태를 확인할 때는 숨김 처리와 페이지 선택 요청도 함께 봅니다.
3. 날짜 변환은 [date.mjs](../../src/renderer/shared/date.mjs), 저장 키는 [storageKeys.mjs](../../src/renderer/shared/storageKeys.mjs)를 사용합니다. 날짜 키는 로컬 달력 기준입니다.

## 화면 스타일

[스타일 폴더](../../src/renderer/styles)에서 홈 기본 요소는 `home-page.css`, 홈의 배치·일정 행·검색은 `planner.css`가 담당합니다. 캘린더는 `calendar.css`, 카테고리는 `categories.css`와 `navigation.css`에서 수정합니다. 테마를 변경하면 `theme-light.css`, `theme-palettes.css`, `accent.css`도 확인합니다.

공통 화면 아이콘은 [Icon.jsx](../../src/renderer/components/Icon.jsx), Windows 실행 파일과 트레이는 [moment.ico](../../public/moment.ico), README와 HTML은 [moment.png](../../public/moment.png)를 사용합니다. 위젯과 알림은 [별도 창](electron.md)입니다.
