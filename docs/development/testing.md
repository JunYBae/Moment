# 변경 범위별 검증

Windows와 Node.js 24에서 저장소 루트를 기준으로 실행한다. 새 환경이나 잠금 파일 변경 시 먼저 `npm ci`를 실행한다.

테스트는 [tests](../../tests)에 모은다. 소스 파일 경로의 `src/`를 `tests/`로 바꾸고 파일 이름에 `.test`를 넣는다. SQL과 ERD 테스트는 [tests/docs/development/features](../../tests/docs/development/features)에 둔다.

- `npm run test:unit`은 tests 아래의 모든 `*.test.cjs`와 `*.test.mjs`를 실행한다.
- `npm run test:electron`은 [화면 테스트](../../tests/electron/notes.e2e.mjs)를 실행한다. `npm test`는 두 범위를 함께 실행한다.
- 다운로드가 중단되면 출력 스트림이 닫힌 뒤 임시 파일이 사라지는지 확인한다. 위젯에서 창을 닫는 버튼은 실제 창 종료 이벤트까지 검증한다. Outlook 모의 조회의 PowerShell 실행 제한은 로컬 15초, GitHub Actions 45초다.

| 변경 | 먼저 실행할 예시 |
| --- | --- |
| 홈 집계 | `node --test tests/renderer/features/home/dashboard.test.mjs` |
| 노트와 목차 | `node --test tests/renderer/features/notion/outline.test.mjs` |
| 위젯 창 | `node --test tests/electron/widget-window.test.cjs` |
| 첨부 다운로드 | `node --test tests/electron/download.test.cjs` |
| SQLite와 백업 | `node --test tests/docs/development/features/schema-v2.test.mjs tests/electron/records.test.mjs tests/renderer/features/settings/backup.test.mjs` |

버그는 실패 조건을 먼저 재현하고 회귀 테스트로 남긴다. 간헐적 실패는 같은 조건으로 반복 검증한다. 코드 변경 후 `npm test`와 `npm run build`를 실행한다. [Windows CI](../../.github/workflows/ci.yml)는 main 대상 PR과 main 푸시에서 각각 실행된다.

## 데이터 변경

- 임시 프로필에서 빈 DB와 기존 데이터의 이관을 각각 확인한다. 실패 시 원본 보존과 재시도를 검증한다.
- 편집 후 재시작하고 다른 임시 DB에 백업을 복원한다. 변경한 필드, 순서, 참조, 첨부 원본과 이전 형식의 기본값을 비교한다.
- 실행 스키마와 이관 경로를 모두 확인한다. [스키마 테스트](../../tests/docs/development/features/schema-v2.test.mjs)는 외래 키와 무결성도 검사한다.

## 화면 변경

[기능별 화면](../images/README.md)은 임시 프로필과 예시 데이터로 촬영한다. 아래 명령은 홈, 캘린더, 노트, 설정, Outlook, 알림, 통합 검색과 위젯 이미지를 갱신한다. [예시 데이터와 촬영 순서](../../tests/electron/docs-screens.cjs)를 수정했다면 편집창과 설정창을 닫은 뒤 다음 화면이 가려지지 않는지 확인한다. 일반 테스트에서는 문서용 촬영을 실행하지 않는다.

```powershell
$env:MOMENT_CAPTURE_APP = "1"
$env:MOMENT_CAPTURE_WIDGET = "1"
$env:MOMENT_CAPTURE_DEADLINES = "1"
$env:MOMENT_CAPTURE_FINDER = "1"
try {
  node --test --test-name-pattern="documentation screenshots|reminder popup|Outlook sync|widget fold|widget create|finder skips" tests/electron/notes.e2e.mjs
} finally {
  Remove-Item Env:MOMENT_CAPTURE_APP, Env:MOMENT_CAPTURE_WIDGET, Env:MOMENT_CAPTURE_DEADLINES, Env:MOMENT_CAPTURE_FINDER
}
```

[확인 및 경고창](../images/README.md#확인-및-경고창) 이미지를 갱신할 때만 아래 명령을 실행한다. 임시 프로필의 예시 데이터로 메인 앱과 위젯에서 각각 다섯 장을 촬영한다.

```powershell
$env:MOMENT_CAPTURE_WARNING = "1"
$env:MOMENT_CAPTURE_WIDGET_NOTICE = "1"
try {
  node --test --test-name-pattern="warning dialog|database property|backup completion|Outlook sync|widget create" tests/electron/notes.e2e.mjs
} finally {
  Remove-Item Env:MOMENT_CAPTURE_WARNING, Env:MOMENT_CAPTURE_WIDGET_NOTICE
}
```

- `node --test --test-name-pattern="calendar category" tests/electron/notes.e2e.mjs`로 작은 창에 카테고리 60개를 표시하고 스크롤바 숨김, 휠 이동, 마지막 항목 선택, 첫 항목으로 포커스 복귀와 관리·위젯·설정 버튼 위치를 확인한다.
- `node --test tests/renderer/features/notion/links.test.mjs`로 동일 제목, 중첩 항목, 중복 방지와 100개 전송 순서를 확인한다. `node --test --test-name-pattern="checklist transfer" tests/electron/notes.e2e.mjs`로 마우스 전송, 전체 선택, 완료 항목 필터, 취소, 체크 동기화와 재시작 후 연결을 확인한다. [팝업 예시](../images/checklist-transfer.png)를 갱신할 때만 `MOMENT_CAPTURE_CHECKLIST=1`을 설정한다.
- `node --test --test-name-pattern="home circle" tests/electron/notes.e2e.mjs`로 다섯 테마에서 주황색과 파란색을 선택해 홈 중앙 원의 그라데이션·그림자·테두리와 바깥쪽 두 원의 색이 바뀌는지 확인한다. 기본색 복원 후 처음 색과 일치해야 한다. [홈 예시 화면](../images/home-accent.png)을 갱신할 때만 `MOMENT_CAPTURE_HOME_ACCENT=1`을 설정한다.

- `node --test --test-name-pattern="fresh callout|callout holds|note text colors" tests/electron/notes.e2e.mjs`로 새 콜아웃 첫 줄에서 제목 3, 체크리스트 명령, 데이터베이스 연결, 서식과 여러 줄 붙여넣기를 검증한다. BlockNote 0.58의 목록 접근성 요소를 건너뛰고 첫 콘텐츠 블록의 종류·문구·간격을 확인한다. 다섯 테마에서 각 글자색의 대비는 4.5 이상이어야 한다.
- `node --test --test-name-pattern="callout holds" tests/electron/notes.e2e.mjs`로 콜아웃에서 체크리스트·표 추가, 서식과 여러 줄 붙여넣기, 블록 이동 후 다시 열기를 확인한다. 화면 예시를 갱신할 때만 `MOMENT_CAPTURE_CALLOUT=1`을 사용한다.

- `node --test --test-name-pattern="note text colors" tests/electron/notes.e2e.mjs`로 설정에서 다섯 테마를 전환해 노트의 9가지 글자색이 서로 구분되고 기본 본문 배경과의 대비가 각각 4.5 이상인지 확인한다. 예시 화면을 갱신할 때만 `MOMENT_CAPTURE_COLORS=1`을 지정한다.

- `npm test`는 [Electron 화면 테스트](../../tests/electron/notes.e2e.mjs)도 실행한다. 화면만 확인할 때는 `npm run test:electron`, 로직과 SQLite만 빠르게 확인할 때는 `npm run test:unit`을 사용한다. 별도 개발 서버나 사전 빌드는 필요 없다.
- 임시 폴더에 렌더러를 한 번 빌드한다. [각 시나리오](../../tests/electron/notes.cjs)는 독립된 프로필과 SQLite, 실제 preload를 사용한다. CPU 환경에 따라 최대 4개를 병렬 실행하므로 전체 시간은 마지막 `duration_ms`로 확인한다. 테스트가 끝나면 임시 폴더를 정리한다.
- `node --test --test-name-pattern="finder" tests/renderer/features/layout/finderSearch.test.mjs tests/electron/notes.e2e.mjs`로 통합 검색을 검증한다. 노트 본문 조회 없이 제목·속성값과 일정을 검색하고 500개 결과의 마지막 행 이동, 연속 입력 후 Enter와 페이지 열기를 확인한다. `MOMENT_CAPTURE_FINDER=1`은 [예시 화면](../images/search.jpg)을 갱신할 때만 지정한다.
- 노트 사이드바의 페이지 트리, 검색 결과와 즐겨찾기는 행 높이 31px과 간격 3px을 기준으로 보이는 범위 앞뒤에 8행을 더 그린다. 트리는 상위 페이지, 인접 형제와 드래그 중인 행도 유지한다. [본문 지연 로딩](features/data.md#노트-본문-지연-로딩)과 별도로 검증한다.
- `node --test --test-name-pattern="lazy pages" tests/electron/records.test.mjs tests/electron/notes.e2e.mjs`로 재시작 후 초기 본문 요청 0건, 첫 문서 열기와 다른 문서 선택 시 각 1건, 재선택 시 추가 요청 0건을 확인한다. 역링크·검색·갤러리, 미열람 문서의 백업·삭제·되돌리기, 구버전 인덱스 추가와 복원도 검사한다.
- `node --test tests/renderer/features/notion/sidebarTree.test.mjs`로 1만 행의 범위 계산과 DB 하위 페이지 묶음을 확인한다. `node --test --test-name-pattern="virtual sidebar" tests/electron/notes.e2e.mjs`로 하위 페이지 접기, 목록 끝 이동, 페이지 열기, 키보드 정렬과 검색을 검증한다.
- `node --test --test-name-pattern="widget create" tests/electron/notes.e2e.mjs`로 본체를 숨긴 채 위젯 팝업이 하나만 열리는지, 일정 추가 시 선택한 날짜가 표시되는지, 시간 일정·종일 일정·날짜 없는 TODO가 저장되는지 확인한다. 같은 테스트에서 수정, 삭제 취소와 확정, 반복 회차 수정과 개별·전체 삭제를 검증한다. Windows 우클릭 메뉴만 테스트 대역을 사용한다. 실제 위젯 경고창에서 취소 버튼의 초기 포커스, 전환 창을 닫을 때 작성 중인 내용 유지, 원본이 변경된 일정의 삭제 실패 안내를 확인한다.
- `node --test tests/electron/widget-data.test.mjs tests/electron/widget-view.test.mjs tests/renderer/features/home/dashboard.test.mjs`로 마감과 일정 중복, 날짜 전환, 반복 예외, 완료 필터와 실제 일정 날짜로 전달되는 동작을 확인한다. 목록형과 캘린더형 모두 마감 항목이 먼저 표시되어도 가장 가까운 미완료 시간 일정에 **다음**이 붙는지 확인한다. 아래 화면 테스트에서 [위젯 마감 예시](../images/widget-deadlines.png)를 갱신할 때만 `MOMENT_CAPTURE_DEADLINES=1`을 설정한다.
- `node --test --test-name-pattern="widget deadline title" tests/electron/widget-view.test.mjs`로 [위젯 제목](../guides/planner-guide.md#위젯에서-마감-확인하기)의 날짜·마감 표시와 완료 개수를 확인한다. 목록형과 캘린더형에서 마지막 마감 추가·변경·삭제, 미완료 필터, 연말 자정 이월을 검사한다. 캘린더형에서는 보기 전환과 오늘 복귀, 기한이 지난 오늘 일정을 완료한 뒤의 표시도 확인한다.
- `node --test --test-name-pattern="page options stay|widget fold" tests/electron/notes.e2e.mjs`로 목차와 페이지 옵션이 겹치는 위치의 클릭 대상, 메뉴를 닫은 뒤 목차 열기, 위젯 너비 300~720px에서 영어 달력 전환 아이콘과 고정 버튼의 간격을 확인한다. 두 예시 이미지를 갱신할 때는 `MOMENT_CAPTURE_MENU_FIX=1`을 지정한다.
- `node --test --test-name-pattern="widget fold" tests/electron/notes.e2e.mjs`로 즐겨찾기 표시·숨김·ID 전달, 점선 추가 버튼과 즐겨찾기 기본 선택, 도구 모음 클릭 영역과 간격, 미완료 필터 전환, 사계절 SVG 로딩과 월간 800×600에서 하루 세 일정 표시, 목록·달력 전환과 재시작 후 사용자 지정 크기 유지, 위·아래 펼침 시 접기 버튼 좌표, 작업주·주간·월간의 왼쪽 달력과 오른쪽 일정 목록 배치, 시간표의 시작 위치·길이·현재 시각선과 스크롤 유지, 날짜 선택에 따른 목록 갱신, 연도 경계 이동, 오늘 복귀와 좁은 창을 확인한다. [예시 화면](../images/widget-upward.png)을 갱신할 때만 환경 변수 `MOMENT_CAPTURE_WIDGET=1`을 지정한다.
- 다크·라이트 모드에서 이모지 선택, 검색, 하위 페이지, 재로드와 초기화를 검증한다. 데이터베이스 명령과 부모 링크, 속성 추가·삭제·되돌리기도 확인한다. 속성 삭제 시 실제 확인창에서 값 개수를 확인하고 취소와 삭제를 각각 실행한다.
- `warning dialog`는 문서명과 하위 페이지 수, 취소 버튼 초기 포커스, Esc 취소, 삭제 후 되돌리기를 확인한다. `backup completion`은 복원 전 보관 여부를 묻는 창을 닫으면 복원이 중단되고 **백업 없이 계속**을 누르면 복원되는지 확인한다.
- `npm run dev`로 확인한다. `npm start`는 마지막 빌드를 사용하므로 먼저 다시 빌드한다. 두 명령은 같은 개발 프로필을 사용한다.
- 예시 데이터로 다크·라이트, 좁은 창, 긴 텍스트, 빈 상태와 키보드 조작을 확인한다. 별도 창은 표시, 포커스, 닫기와 재실행도 확인한다.

### 종일 일정 기간 조절

```powershell
node --test --test-name-pattern="all-day resize" tests/electron/notes.e2e.mjs tests/renderer/features/calendar/dragTime.test.mjs tests/renderer/features/calendar/allDayLayout.test.mjs
```

- [날짜 계산](../../tests/renderer/features/calendar/dragTime.test.mjs)과 [배치](../../tests/renderer/features/calendar/allDayLayout.test.mjs)에서 양끝 조절, 최소 하루, 윤일과 연도 경계, 반복 회차의 완료 상태, Outlook 변경 차단과 주를 넘는 미리보기를 확인한다.
- [Electron 화면 테스트](../../tests/electron/notes.cjs)의 `resizeDays`는 작업주·주간·월간에서 손잡이 조절, 가운데 이동, 키보드 조작, 취소, 완료 표시와 다시 열기를 검증한다. [가이드 화면](../images/all-day-resize.png)을 갱신할 때만 `MOMENT_CAPTURE_ALL_DAY=1`을 설정한다.

### 페이지 이동

저장소 루트에서 다음 명령으로 [사이드바 이동](../guides/notion.md#페이지-이동)을 검증한다.

```powershell
node --test --test-name-pattern="sidebar drag|virtual sidebar|page move" tests/electron/notes.e2e.mjs tests/electron/records.test.mjs tests/renderer/features/notion/notionPages.test.mjs
```

- [계층 테스트](../../tests/renderer/features/notion/notionPages.test.mjs)는 같은 제목을 가진 4단계 트리에서 원본 8개, 목적지 9개(최상위 포함), 놓는 위치 3개를 조합한 216가지 경우를 확인한다. 순환과 중복을 막고 이동에 관계없는 형제 순서를 유지해야 한다.
- [SQLite 테스트](../../tests/electron/records.test.mjs)는 DB 행 이동 후 기존 부모 삭제와 되돌리기, 재시작, 백업 복원에서 속성값·즐겨찾기·본문 링크·일정 연결을 확인한다. 본문 조회 실패 후 재시도도 검증한다.
- [Electron 화면 테스트](../../tests/electron/notes.cjs)는 최상위와 접힌 부모로 이동, 취소와 창 포커스 이탈, 실행 취소·다시 실행, 본문 읽기 오류 안내, 선택한 페이지 유지와 가상 스크롤 중 이동을 검증한다. Electron 드래그 입력은 마우스 이동 시 `leftbuttondown`을 지정해 포인터 캡처를 유지한다. 목록을 스크롤한 뒤 대상 행에 삽입 표시가 나타나는지 확인하고 버튼을 놓은 다음 실제 순서를 검증한다. [가이드 화면](../images/notion-move.png)을 갱신할 때만 `MOMENT_CAPTURE_PAGE_MOVE=1`을 설정한다.

## 노트 로딩 측정

1.3.0 개발 소스에서 사이드바 가상 스크롤을 유지한 채 본문 지연 로딩 적용 전후를 비교했다. 임시 SQLite 프로필에 최상위 페이지마다 한글 약 270자의 텍스트 블록 하나를 넣었다. 프로덕션 빌드를 1320×860 크기의 숨겨진 Electron 창에서 하드웨어 가속을 끄고 실행했다.

| 페이지 수 | 첫 화면 전 → 후 | 노트 탭 진입 전 → 후 | 두 번째 페이지 클릭 전 → 후 |
| ---: | ---: | ---: | ---: |
| 100 | 310 → 309 ms | 362 → 373 ms | 50 → 49 ms |
| 1,000 | 357 → 314 ms | 350 → 365 ms | 50 → 50 ms |
| 3,000 | 389 → 333 ms | 350 → 363 ms | 49 → 49 ms |
| 5,000 | 470 → 352 ms | 348 → 363 ms | 50 → 50 ms |
| 10,000 | 573 → 354 ms | 362 → 354 ms | 50 → 49 ms |

각 열은 3회 측정의 중앙값이다. 첫 화면은 렌더러 탐색 시작부터 노트 탭 버튼이 나타날 때까지, 탭 진입과 페이지 전환은 클릭부터 편집기에 대상 본문이 나타날 때까지 측정했다. 각 구간 끝에 애니메이션 프레임 두 번을 기다렸다. 프로세스 실행 시간, 이미지와 첨부 파일 로드 시간은 제외했다.

1만 페이지에서 초기 조회 결과의 JSON 크기는 8,831,158바이트에서 1,275,630바이트로 줄었다. 이 수치는 메모리 사용량이나 실제 IPC 전송 바이트와 다르다. 시간은 단일 PC의 참고값이다. 회귀 검증은 [화면 테스트](#화면-변경)에서 실제 본문 요청 횟수를 확인한다.

## Outlook 연동

저장소 루트에서 아래 두 명령을 실행한다. 화면 자동화는 COM 조회 함수만 예시 데이터로 교체하므로 Outlook 계정 없이 실행할 수 있다.

```powershell
node --test --test-name-pattern=Outlook tests/electron/outlook.test.mjs tests/electron/records.test.mjs tests/electron/widget-data.test.mjs tests/renderer/features/events/recurrence.test.mjs tests/renderer/features/calendar/allDayLayout.test.mjs
node --test --test-name-pattern="Outlook" tests/electron/notes.e2e.mjs
```

- Windows에서는 [PowerShell 가상 캘린더](../../tests/electron/outlook-fixture.ps1)로 날짜 필터, 비어 있는 결과와 조회 실패, 반복 원본 중복 조회와 누락을 검사한다. Outlook 실행 코드와 실제 계정은 사용하지 않는다. 다른 운영체제에서는 이 세 테스트를 건너뛴다.
- 날짜와 위젯 테스트에서 윤일, 연말, 자정 종료, 범위 안팎으로 이동한 회차, 종일 막대의 표시 범위를 확인한다.
- 저장소 테스트에서 동기화 실패 시 롤백, 반복 예외·회차별 완료, 설정 유지, 연동 해제와 복원을 확인한다. 실제 `.moment` 파일에 원본, 식별자, 사용자 메모와 알림이 없는지도 검사한다.
- [화면 시나리오](../../tests/electron/notes.cjs)는 실험실 연결, 자동 동기화 끄기, 읽기 전용 일정, 카테고리·메모 수정, 재동기화, 해제 취소와 승인을 확인한다.
- [조회 범위 이탈과 삭제 테스트](../../tests/electron/records.test.mjs)는 `node --test --test-name-pattern="Outlook absence" tests/electron/records.test.mjs`로 따로 실행한다. 가상 원본에서 일반 일정을 D+16으로 이동하거나 삭제하면 31일 조회 결과가 같다. 두 경우 모두 화면에서 숨기고 기존 설정을 보존한다. 같은 제목·날짜의 새 일정에는 설정을 넘기지 않는다. 반복 회차의 명시적 삭제 예외는 범위 재진입 후에도 적용한다.
- 실제 COM 확인은 Windows와 Outlook Classic이 있는 환경에서 [연동 가이드](../guides/planner-guide.md#outlook-일정)를 따른다. 기본 캘린더에 조회 범위 안에서 세 번 반복하는 예시 일정을 만들고 동기화한다. Moment에서 메모를 입력하고 가운데 회차를 완료한 뒤 Outlook에서 그 회차만 삭제한다. **지금 동기화** 후 마지막 동기화 시각이 갱신되고 양옆 회차와 공유 메모만 남는지 확인한다. 해제·복원 검증에는 폐기 가능한 프로필을 사용한다.

## 문서와 배포

- 문서만 바꿨다면 상대 링크, 예시 경로, 명령어와 `git diff --check`를 확인한다. `docs/` 안의 SQL과 테스트 수정은 코드 변경으로 취급한다.
- 패키징 변경에는 [Windows 빌드·설치 검증](../releases/releasing.md)을 적용한다. 실행하지 못한 항목과 이유를 보고한다.

## 일정 알림

- `node --test tests/electron/main.test.cjs tests/electron/reminder.test.cjs`로 알림 위치, 테마 전달, 소리, 남은 시간과 다시 알림 경계를 확인한다.
- `node --test --test-name-pattern="reminder popup" tests/electron/notes.e2e.mjs`로 다섯 테마, 강조색 전환, 긴 제목, 여러 카드의 스크롤, 다시 알림과 닫기 요청을 검증한다. 테스트 알림에는 다시 알림 버튼이 없어야 한다.
- [사전 알림](../images/reminder.png)과 [시작 알림](../images/reminder-started.png)을 다시 촬영할 때는 [화면 변경](#화면-변경)의 `MOMENT_CAPTURE_APP=1`을 사용한다. 실제 Windows 환경에서는 **설정 → 알림 → 알림 테스트**로 위치와 음량을 확인한다.

## 표시 언어

`node --test tests/electron/language.test.cjs tests/renderer/features/calendar/holidays.test.mjs tests/renderer/features/settings/backup.test.mjs`로 번역 누락, 치환값, 백업 호환성을 확인한다. `node --test --test-name-pattern="language selection|widget fold|reminder popup" tests/electron/notes.e2e.mjs`로 임시 프로필에서 언어 전환과 재시작을 검증한다. `MOMENT_CAPTURE_LANGUAGE=1`로 실행하면 세 언어의 설정 화면이 저장된다.

- 같은 언어를 연속 선택하거나 한국어·영어·일본어를 번갈아 선택해도 선택 표시가 하나만 남고 문서 언어와 일치해야 한다.
- 영어로 저장한 다국어 제목·메모와 우선순위를 일본어로 다시 열고, 한국어 전환 뒤 SQLite 저장값을 대조한다.
- 노트 즐겨찾기와 일반 목록의 제목 없는 페이지, 표의 상태 문구는 열린 화면에서 즉시 바뀌고 상태 값은 유지되어야 한다.
- 고정하고 접은 위젯의 버튼 설명과 접근성 이름이 일치해야 한다. 소리가 켜진 미리보기는 언어 전환 시 소리를 다시 내지 않고 안내만 번역한다.
- 전체 탭과 언어 탭에서 같은 선택이 표시되는지 확인한다. 일본어로 창 너비를 1320, 900, 760px로 조절해 위젯 스위치가 31×18px로 유지되는지 확인한다.
- 공휴일이 겹친 날짜와 연휴, 대체공휴일이 한국어에서만 보이는지 같은 연도 캐시에서 확인한다. 백업은 이전 버전, 잘못된 언어 코드, 반복 일정의 완료·삭제 예외를 검증한다.

### 언어별 내보내기와 복원

`node --test --test-name-pattern="language backup matrix|language Markdown" tests/electron/notes.e2e.mjs`로 임시 프로필에서 실행한다. 파일 선택은 테스트 경로로 대체하고 실제 백업 파일과 SQLite를 사용한다.

- 세 언어로 내보낸 파일을 세 언어에서 각각 복원한다. 복원 전에 TODO 완료를 해제하고, 복원 후 완료 상태와 언어, 다시 내보낸 일정·카테고리·노트, 첨부 원본을 대조한다. 별도 보관본은 복원 직전 상태여야 한다.
- 언어 키가 없는 파일은 한국어로 복원한다. 취소, 잘못된 언어, 잘린 파일, 첨부 손상 시 기존 DB를 유지한다.
- Markdown은 한국어 → 영어 → 일본어 → 한국어 순으로 가져오고 내보내며 제목, 본문, 완료·미완료 체크리스트를 확인한다.
- 백업 후 언어를 바꾸면 이전 언어의 결과가 사라지고, 세 언어 모두 저장을 취소하면 진행 문구가 사라져야 한다.

## Windows 자동 실행

- `npm start`와 `npm run dev`에서는 스위치가 비활성화되어야 한다. [최신 패키지의 실행 파일](../releases/releasing.md#자동-실행-확인)로 전환한 뒤 스위치가 활성화되는지 확인한다.

- `node --test tests/electron/profile.test.cjs tests/electron/main.test.cjs`로 개발판 차단, 등록 경로, 입력값과 요청 창 검증, Windows에서 비활성화한 경우를 확인한다.
- `node --test --test-name-pattern="startup switch" tests/electron/notes.e2e.mjs`는 Windows 등록을 모의 처리하고 스위치 변경, 재진입, 포커스 복귀, 등록 차단 안내를 검사한다. [설정 예시](../images/startup.png)를 갱신할 때만 `MOMENT_CAPTURE_STARTUP=1`을 사용한다.
- 실제 로그인 검증은 테스트용 Windows 계정에서 배포본으로 진행한다. 켜고 다시 로그인하면 메인 창이 한 번 열리는지, 끈 뒤에는 실행되지 않는지 확인한다. ZIP 경로를 바꾼 경우 새 위치에서 켠 뒤 이전 경로가 중복 실행되지 않는지 확인한다.

## 자동 분류

- `rule offer and global switch`에서 카테고리 관리의 취소·활성화·안내 닫기·비활성화와 재시작 후 설정값을 확인한다. `widget create`에서는 위젯에서 켠 직후 메뉴와 편집 창을 다시 열었을 때의 상태를 검사한다. 저장 실패 시 규칙과 활성화 상태가 함께 롤백되어야 한다.

기존 일정 적용 확인창은 임시 프로필에서 다음 명령으로 검증한다.

```powershell
node --test --test-name-pattern="rule offer|category rules creation" tests/electron/notes.e2e.mjs
```

| 조건 | 기대 결과 |
|---|---|
| 저장된 일정과 TODO가 없는 경우 | 규칙을 켜거나 수정해도 확인창이 열리지 않는다. |
| 수동으로 지정한 기본 카테고리와 다른 카테고리만 존재 | 확인창을 생략하고 수동 지정을 유지한다. |
| 전체 자동 분류를 끄고 규칙을 추가한 뒤 기능을 켬 | 기능을 켤 때 묻는다. 닫기 후 재시작해도 규칙은 남고 기존 일정은 유지된다. |
| 비활성 규칙을 수정하고 일치 항목이 없는 상태로 켬 | 수정 시 묻지 않는다. 켠 뒤 미리보기에서 적용 버튼은 비활성화된다. |
| 카테고리 관리에서 여러 규칙을 추가 | 취소하면 원본을 유지한다. 최종 저장 후 한 번만 묻고, 미리보기에서는 저장하지 않는다. 적용 후 재시작해 우선순위, 반복 일정 한 건 집계, 완료 및 수동 지정 보존을 확인한다. |

- `category rules creation`에서 활성 규칙 추가·수정·재활성화, 전체 기능 켜기, 카테고리 관리 최종 저장 후의 확인창을 검사한다. 나중에 선택과 미리보기 취소 시 기존 일정이 보존되고 순서 변경·비활성화·카테고리 관리 취소 시 확인창이 뜨지 않아야 한다.

- 기존 규칙 편집 시에만 삭제 버튼을 표시한다. 삭제 확인 취소, 카테고리 관리의 변경 취소와 저장, 설정에서의 즉시 삭제, 기존 일정의 분류 유지를 `category rules creation`에서 검사한다.

- [규칙 이동](../images/category-rule-order.png)은 `node --test tests/renderer/features/categories/order.test.mjs`로 높이가 다른 행의 경계와 양방향 순서를 검증한다. Electron의 `category rules creation`에서 드래그 이벤트로 미리보기 위치, 취소 시 원래 순서 유지, 위아래 이동 후 DB 저장을 확인한다. 동작 줄이기 설정에서는 위치와 순위만 바뀌고 카드 이동 효과는 생략한다.

- [카테고리 선택 메뉴](../images/category-auto-picker.png)에서 자동 분류를 선택하면 일반 카테고리와 같은 크기의 반짝임 아이콘과 체크가 표시되는지 확인한다. 직접 미지정을 선택한 항목은 일괄 분류해도 유지되어야 한다. 자동 분류를 다시 선택하고 저장하면 일치한 카테고리 이름과 반짝임 아이콘이 표시되어야 한다.

- `node --test tests/renderer/features/categories/rules.test.mjs tests/electron/records.test.mjs`로 조건 조합, 수동 보호, 반복 예외, 이전 DB 이관과 Outlook 분류를 검증한다.
- `node --test --test-name-pattern="category rules creation" tests/electron/notes.e2e.mjs`로 예시 프로필에서 규칙 생성, 복제, 정렬, 일괄 적용, 수동 지정, 재시작, 카테고리별 규칙 편집 취소, 대소문자 스위치, 신규 카테고리와 규칙 동시 저장 및 연결 규칙 삭제를 확인한다. MOMENT_CAPTURE_RULES=1로 [화면](../images/category-rules.png)을 다시 촬영한다.
- 일반 일정 전용 규칙을 만들고 제목이 일치하는 TODO를 달력으로 옮겨 확인한다. 직접 지정한 카테고리는 같은 작업 후에도 유지해야 한다.
- 일괄 적용 창에서 기존 자동 분류 포함 스위치를 켜고 끄며 건수 변화를 확인한다. 취소 후 다시 열면 꺼져 있어야 한다. 적용 후 같은 조건으로 재실행하면 0건이며, 직접 지정한 항목과 완료 기록은 유지한다.
- [SQLite v3 통합 ERD](features/erd-v3.md)는 `node --test tests/docs/development/features/schema-v2.test.mjs tests/electron/records.test.mjs`로 검증한다. v2 예시 DB를 앱에서 이관한 뒤 테이블 수, PK, FK와 관계를 비교한다. 분류 이관 실패 후 재시도, 과거 백업의 규칙 변환, 수동으로 바뀐 Outlook 항목과 비활성 규칙 충돌 시 일괄 저장 롤백도 검사한다.

## 자동 분류 부하 측정

실제 사용자 프로필과 분리한 임시 SQLite DB를 사용한다. 두 명령을 차례대로 실행한다. Electron 시험은 환경 변수를 설정할 때만 추가된다.

```powershell
node scripts/benchmark-classification.mjs
$env:MOMENT_BENCH_RULES='1'
try {
  node --test --test-name-pattern="category classification benchmark" tests/electron/notes.e2e.mjs
} finally {
  Remove-Item Env:MOMENT_BENCH_RULES
}
```

### Electron 화면

2026-12-21 Windows 로컬 실행 결과다. 각 조합을 새 프로필에서 3회 실행한 중앙값이다. 단위는 ms다. 각 버튼 클릭부터 애니메이션 프레임 두 번까지 측정하므로 화면 갱신 대기가 포함된다. 앱 시작과 설정 탭 진입은 제외했다.

| 일정·TODO 합계 | 규칙 | 미리보기 열기 | 기존 자동 분류 포함 | 적용 및 화면 갱신 |
|---:|---:|---:|---:|---:|
| 1,000 | 10 | 34 | 33 | 37 |
| 10,000 | 10 | 33 | 33 | 250 |
| 10,000 | 100 | 134 | 149 | 283 |
| 10,000 | 500 | 567 | 750 | 384 |

일정과 TODO를 반씩 생성한다. 첫 규칙 일치, 마지막 규칙 일치, 불일치, 과거 자동 분류, 수동 미지정을 20%씩 섞는다. 규칙마다 제목 키워드 두 개와 제외어 한 개를 사용하며 대소문자를 구분하지 않는다. 미리보기 40%, 토글 후 60%인지 검사한다. 저장 후 모든 항목을 DB에서 다시 읽어 카테고리와 완료 여부, 수동 지정 보호를 검증한다. 네 조건을 합쳐 12회 실행했다.

### 분류와 저장 분리 측정

[측정 스크립트](../../scripts/benchmark-classification.mjs)를 Node 26.14.0에서 실행했다. 각 조건을 한 번 예열한 뒤 5회 측정한 중앙값이다. 분류는 컴파일된 규칙으로 1,000건을 처리한 시간이다. 저장은 렌더러 저장 어댑터와 SQLite 커밋을 포함하며 IPC와 화면 갱신은 제외한다. 별도 실행 결과이므로 화면 측정값에서 직접 빼지 않는다.

| 규칙 | 첫 규칙 일치(ms) | 마지막 규칙 일치(ms) | 불일치(ms) |
|---:|---:|---:|---:|
| 10 | 0.42 | 1.94 | 1.99 |
| 100 | 0.24 | 19.91 | 21.06 |
| 500 | 0.36 | 130.43 | 133.35 |

규칙 10개에서 1,000건 중 600건의 분류를 저장하면 12.56ms, 10,000건 중 6,000건은 138.11ms였다.

### Outlook 예시 데이터

종일 일정 1,000건 중 절반은 마지막 규칙에 일치하고 나머지는 일치하지 않는다. 동기화 함수의 변환, 분류, SQLite 저장과 결과 조회를 포함한다. Outlook Classic 실행과 COM 조회는 제외했다. 최초 동기화는 캐시를 비운 후, 재동기화는 동일 데이터로 측정했다.

| 규칙 | 최초 꺼짐 / 켜짐(ms) | 재동기화 꺼짐 / 켜짐(ms) |
|---:|---:|---:|
| 10 | 10.48 / 18.33 | 12.54 / 12.62 |
| 100 | 14.72 / 62.32 | 16.03 / 25.66 |
| 500 | 14.64 / 136.07 | 14.79 / 30.84 |

규칙이 많을 때 마지막 일치와 불일치 비용이 증가한다. 현재 미리보기는 토글할 때마다 전체 대상의 규칙을 다시 검사한다. 후속 최적화는 동일한 제목의 정규화 중복과 두 범위의 중복 판정을 줄인 뒤 같은 조건으로 비교한다. 이 측정은 긴 메모와 대량 반복 회차의 렌더링 부하를 포함하지 않는다.

## TODO 완료 목록

`node --test --test-name-pattern="TODO completion|backup completion|language backup matrix" tests/electron/notes.e2e.mjs`로 검증한다. MOMENT_CAPTURE_TODO=1로 [예시 화면](../images/todo-history.png)을 갱신한다.

- 일반 동작과 동작 줄이기, 빠른 체크 해제와 연속 체크, 검색 결과가 한 건일 때 마지막 완료 해제를 확인한다.
- 완료 5,004건을 넣고 처음에는 완료 행이 없고 펼치면 최대 9개 행만 렌더링되는지 확인한다. 끝까지 스크롤해 완료를 해제하고 재시작 후 접힘과 개수를 검사한다.
- 오늘 탭은 완료 항목을 그대로 표시한다. 백업 복원과 언어 변경 후에는 TODO 완료 목록을 펼쳐 체크 상태를 확인한다.

## 일정 우클릭 메뉴

연이어 일정을 삭제하면 첫 번째 알림의 만료 시점에도 마지막 알림이 남아 있어야 한다. 마지막 삭제 알림은 5초 뒤 자동으로 닫히고 삭제한 항목은 그대로 삭제된 상태여야 한다.

`node --test --test-name-pattern="sidebar context menu|Outlook sync" tests/electron/notes.e2e.mjs`로 오늘과 TODO의 수정·삭제, 취소와 복구, 반복 회차와 전체 삭제, 완료 목록의 화면 경계, Outlook의 삭제 제한을 확인한다. MOMENT_CAPTURE_TASK_MENU=1로 [예시 이미지](../images/task-menu.png)를 갱신한다.

## 카테고리 숨기기

- `node --test --test-name-pattern="category visibility" tests/electron/notes.e2e.mjs`로 변경 취소, 숨긴 카테고리의 순서와 회색 표시 유지, 강조 해제, 달력과 오늘·TODO·완료 목록, 재시작과 다시 표시를 확인한다. MOMENT_CAPTURE_RULES=1로 [화면](../images/category-visibility.png)을 갱신한다.
- `node --test tests/electron/widget-data.test.mjs tests/electron/records.test.mjs`에서 위젯의 일정, 마감, Outlook, 기본값, 반복 예외와 백업 호환성을 확인한다.

## 바로가기

- `node --test --test-name-pattern="widget favorite order" tests/electron/notes.e2e.mjs`는 두 그룹의 즐겨찾기 세 개를 위젯에서 재정렬하고 설정 화면으로 실제 `.moment` 파일을 내보낸다. 파일에 저장된 순번을 확인한 뒤 위젯에서 순서를 다시 바꾸고 백업을 불러온다. 복원 직후와 같은 임시 프로필로 Electron을 재실행한 후 메인 앱과 위젯의 순서가 백업 시점과 같고 원래 그룹별 카드 순서가 유지되는지 검사한다. 파일 선택과 두 창 사이의 IPC 전달은 테스트용으로 대체한다.

- `widget fold`에서 달력형과 목록형의 즐겨찾기 드래그 방향, 가로 안내선, 취소와 놓기 이후 정리, 추가 버튼 제외를 확인한다. `main.test.cjs`는 해제·삭제된 ID와 잘못된 이동 요청을 거부하는지 검사한다. `shortcuts grouped`에서 위젯의 정렬 요청을 받은 후 메인 화면과 위젯에 전달되는 순서가 일치하는지 확인한다.

- `shortcuts grouped`에서 카드 좌우와 그룹 상하에 표시되는 강조색 안내선을 검사한다. 그룹을 다른 그룹의 카드 위로 끌 때 가로선이 유지되고, 놓으면 안내선이 사라지고 표시된 위치로 이동하는지 확인한다. 서로 다른 그룹의 즐겨찾기를 양방향으로 끌어 삽입 표시, 원본 그룹 순서, 위젯 전달 순서와 다시 열었을 때의 순서를 검사한다. `shortcuts.test.mjs`와 `records.test.mjs`에서 별 해제·재등록, 기존 DB 이관, 백업 복원 및 잘못된 순번 거부를 확인한다.

- `shortcuts grouped`에서 PNG·JPEG·WebP의 128×128 변환과 여백 투명도, 기본 아이콘 복귀, 용량 초과·위장 파일·손상 파일 거부와 기존 미리보기 유지를 검사한다. 임시 프로필에 만든 PNG를 실제 파일로 첨부한 뒤 원본을 삭제하고 화면을 다시 불러와 카드와 즐겨찾기의 이미지가 저장 당시와 일치하는지 확인한다. `widget create`와 `widget fold`에서 편집창 저장과 즐겨찾기 이미지 표시를 검사한다.
- `node --test --test-name-pattern="shortcut icon" tests/electron/records.test.mjs`로 v3 열 추가, 재시작, 잘못된 PNG 백업 거부, 전체 복원과 첨부 해제를 확인한다. 바로가기 삭제 후 DB에 아이콘이 남지 않는지, 삭제 전 백업으로 복원되는지도 검사한다.

- `shortcuts grouped` 시나리오는 검색창의 강조색 커서와 단일 포커스 테두리, 입력 시에만 표시되는 지우기 버튼과 클릭 후 입력 포커스 유지, 공통 스크롤바, 두 가지 등록 탭, 기본 아이콘·사용자 색상 유지, 점선 카드의 그룹 선택, 위험한 주소 거부, 즐겨찾기, 재시작, 통합 검색과 삭제를 확인한다.
- `shortcuts.test.cjs`는 실제 외부 프로그램을 실행하지 않고 파일 종류와 경로, 열기 요청을 검사한다. `records.test.mjs`에서 전체 백업 복원과 이전 백업 호환을 검증한다.
- Windows에서 탐색기로부터 폴더와 파일을 놓고 연결 프로그램, 파일 위치 열기, 원본 이동 후 경로 변경을 확인한다.

## 위젯 배치와 월간 표시

`widget create`에서 메인 창을 열지 않고 즐겨찾기를 추가·수정한다. 추가 취소 시 항목이 생기지 않고 저장 시 위젯에 전달한 즐겨찾기와 저장값이 일치하는지 검사한다. 삭제를 취소하면 항목이 유지되고 확인하면 사라지는지 검사한다. `widget fold`에서 긴 즐겨찾기 이름과 공백 없는 이름의 줄바꿈, 다음 버튼과의 겹침 여부, 목록형 폭 300~540px과 달력형 폭 800~1000px과 위·아래 펼침 시 왼쪽 즐겨찾기 및 도구 모음 배치를 검사한다. 월간 점 표시의 원형 크기, 날짜 선택, 우클릭, 주간 전환과 제목 복귀를 확인한다. `widget-window.test.cjs`에서 창이 닫혀 있을 때도 설정이 저장되는지 검증한다.

달력형 최소 크기 800×460px에서 즐겨찾기를 표시하고 한국어·영어·일본어로 월간·주간·작업주 전환 시 상단 버튼과 날짜가 겹치지 않고 한 줄로 유지되는지 확인한다. 목록형으로 돌아가면 300×300px까지 줄일 수 있다.

## 위젯 계절 전환

`themes.test.mjs`와 `backup.test.mjs`에서 기존 사계절 설정과 백업이 밝기에 따라 화이트 또는 다크로 이전되는지 검사한다. `home circle`에서 테마 저장과 강조색을 확인한다. `widget fold`에서 월간 기본 점 표시와 제목 전환을, `widget-window.test.cjs`에서 제목 설정의 재시작 후 유지를 확인한다.

`node --test tests/electron/widget-view.test.mjs`로 2월부터 다음 해 1월까지 표시 월과 주간·작업주 선택일에 따른 계절 변화를 검증한다. Electron의 `widget fold`에서 계절별 실제 배경 파일을 디코딩한다. 다섯 테마에 사용자 강조색을 적용해도 같은 계절의 상단 그림·버튼·연월·해 색상이 유지되는지 비교하고 오늘 복귀, 작업주·주간, 좁은 창 배치를 함께 확인한다.
