# Electron과 Windows

[main.cjs](../../src/electron/main.cjs)가 앱 수명 주기, 트레이, 전역 단축키, 파일 선택과 별도 창을 관리합니다. [preload.cjs](../../src/electron/preload.cjs)는 렌더러에 필요한 기능을 노출합니다. IPC 변경 시 호출부, 발신 창 검사와 입력 검증을 함께 확인합니다.

개발·배포 모드 모두 첫 창을 만들기 전에 기본 앱 메뉴를 제거합니다. Alt 키를 눌러도 상단 메뉴가 나타나지 않습니다. 트레이의 우클릭 메뉴는 별도로 구성합니다.

## Windows 자동 실행

| 실행 방식 | 자동 실행 설정 |
| --- | --- |
| Windows 설치형, ZIP을 푼 폴더의 `Moment.exe`, `release/build/win-unpacked/Moment.exe` | 지원 |
| `npm run dev`, `npm start` | 개발용 Electron 실행이므로 스위치 비활성화 |
| 브라우저 또는 Windows 외 환경 | 비활성화 |

실행 환경은 `app.isPackaged`로 구분한다. [패키징과 확인 방법](../releases/releasing.md#자동-실행-확인)을 참고한다.

[설정의 전체 탭](../../src/renderer/features/settings/SettingsDialog.jsx)에서 `startup:read`와 `startup:write`를 호출한다. 메인 창의 최상위 프레임만 허용하며 쓰기 요청은 불리언만 받는다. [프로필 모듈](../../src/electron/profile.cjs)은 Windows 배포본에서 [Electron 로그인 항목 API](https://www.electronjs.org/docs/latest/api/app#appsetloginitemsettingssettings-macos-windows)를 사용한다. 등록 이름은 앱 ID로 고정하고 현재 실행 파일 경로를 사용한다. 추가 인수 없이 일반 실행과 같은 창을 연다.

설정창 진입과 포커스 복귀, 변경 직후에 Windows 상태를 조회한다. 개발 환경과 다른 운영체제에서는 스위치를 비활성화한다. SQLite나 백업에 별도로 저장하지 않는다.

## 노트 조회

[렌더러 저장소](../../src/renderer/shared/records.mjs)는 [preload](../../src/electron/preload.cjs)의 `momentRecords`를 통해 동기 IPC `records:sync`를 호출합니다. [메인 프로세스](../../src/electron/records.cjs)는 메인 창의 기본 프레임인지 확인합니다.

| 작업 | 사용 시점 | 반환 범위 |
| --- | --- | --- |
| `loadIndex` | 기존 SQLite 프로필 시작 | 일반 저장 데이터와 페이지 메타데이터, 역링크 대상, 일정과 연결된 체크 상태 |
| `pageBlocks` | 페이지 본문이 처음 필요할 때 | 요청한 ID의 중첩 블록 또는 이전 형식에서 변환한 본문 |
| `pageText` | 노트 탭의 페이지·데이터베이스 검색 및 갤러리 | 요청한 페이지들의 검색용 텍스트 또는 첫 미리보기 문구 |
| `load` | 전체 백업 | 열지 않은 페이지의 블록을 포함한 저장 데이터 |

통합 검색은 렌더러의 Web Worker에서 처리하며 노트 본문을 요청하지 않습니다. 노트 탭의 검색과 미리보기에 [본문 변환 모듈](../../src/renderer/features/notion/notionContent.mjs)을 사용하므로 배포 패키지에도 포함합니다. [저장 규칙](features/data.md#노트-본문-지연-로딩)과 [화면 검증](testing.md#화면-변경)을 함께 확인합니다.

## 위젯

위젯은 `skipTaskbar: true`로 생성합니다. 최초 표시와 메인 창 포커스 시 보이는 위젯을 `moveTop()`으로 올립니다. 메인 창에 포커스가 있고 위젯이 고정되지 않았다면 메인 창을 마지막으로 올립니다. 고정 상태와 키보드 포커스는 변경하지 않습니다.

[widget-window.cjs](../../src/electron/widget-window.cjs)는 프로필의 `widget-window.json`에 제목 표시줄의 위치, 펼칠 때 사용할 크기, 접힘·방향·고정·불투명도를 저장합니다. `bounds.y`는 접힌 표시줄의 상단 좌표입니다. 위로 펼치면 창의 상단은 `bounds.y + HEADER - 실제 높이`가 됩니다. 작업 영역에 맞춰 줄인 높이는 저장된 선호 높이와 구분합니다. `widget:controls`의 `upward`로 표시줄 배치와 접기 화살표 방향을 맞춥니다. 표시 여부와 목록·달력 선택은 기존 저장소에서 관리합니다. 본체는 `widget:show`로 포커스를 요청하고, 위젯 전용 프레임은 `widget:control`로 창 설정을 변경합니다. 자동 표시와 일정 동기화는 포커스를 가져오지 않습니다. 화면 배율과 모니터 변경 시 크기 보정은 [창 설정 테스트](../../tests/electron/widget-window.test.cjs)에서 확인합니다.

위젯과 홈은 [deadlineEvents](../../src/renderer/features/events/recurrence.mjs)로 일반 마감과 반복 회차별 마감을 구분합니다. 달력의 `events`에는 실제 일정만 두고 마감이 있는 날에는 목록용 `agenda`를 추가합니다. 마감만 표시되는 항목의 조회·완료·우클릭은 `actionDate`로 실제 일정 날짜를 전달합니다. 날짜 없는 할 일은 목록 날짜를 사용합니다.

[useDesktopWidget.js](../../src/renderer/features/settings/useDesktopWidget.js)가 일정과 카테고리, 레이아웃과 테마를 전달합니다. [widget-data.mjs](../../src/electron/widget-data.mjs)가 선택 날짜의 목록과 월간 모델을 만들고 [widget.js](../../src/electron/widget.js)가 6주 데이터에서 월간·주간·작업주에 필요한 날짜와 종일 막대를 골라 그립니다. 주간·작업주 시간표는 날짜별로 구간을 자르고 메인 달력의 [layoutEvents](../../src/renderer/features/calendar/dragTime.mjs)로 겹치는 일정을 나란히 배치합니다. 표시 기간은 위젯 창에서만 유지합니다. 주 이동 시 월 경계를 넘으면 기존 `widget:month`로 다음 데이터를 요청합니다. 추가 버튼은 선택 날짜를 담은 `create` 요청을 `widget:action`으로 보냅니다. [widget-editor.cjs](../../src/electron/widget-editor.cjs)가 위젯을 부모로 하는 새 할 일 창을 하나만 엽니다. 본체는 창을 표시하지 않고 카테고리, 문서 ID·제목, 테마와 날짜를 전달합니다. [WidgetEditor.jsx](../../src/renderer/features/events/WidgetEditor.jsx)는 별도 저장소를 초기화하지 않고 [전용 preload](../../src/electron/editor-preload.cjs)를 통해 본체에 저장을 요청합니다. 본체가 SQLite 저장 성공을 알리면 팝업이 닫힙니다.

우클릭 시 위젯이 `context`로 일정 ID와 날짜를 전달하면 본체가 해당 회차와 반복 원본을 찾아 위젯의 기본 메뉴를 엽니다. 수정과 삭제 시 원본이 바뀌었으면 저장을 중단합니다. Outlook 일정은 메뉴와 저장 처리 양쪽에서 삭제를 차단합니다.

삭제 확인, 삭제 실패 안내, 편집 대상 전환에는 [공통 경고창](../../src/renderer/components/NoticeDialog.jsx)을 별도 모달 창으로 표시합니다. 위젯 옆이나 편집 창 중앙에서 현재 모니터의 작업 영역에 맞춥니다. [경고창 전용 preload](../../src/electron/notice-preload.cjs)는 테마와 표시 정보 조회, 높이 전달, 응답 전송만 허용합니다. 해당 창에서 확인 응답을 받아야 진행하며 창을 닫으면 취소합니다.

## 일정 알림

[알림 모듈](../../src/renderer/features/notifications)의 `reminders.mjs`와 `reminderScheduler.mjs`가 일정 시각과 회차를 처리합니다. [reminder.js](../../src/electron/reminder.js)는 팝업과 알림음을, [reminder-timing.js](../../src/electron/reminder-timing.js)는 남은 시간을 처리합니다. 사전 알림과 시작 알림, 다시 알림을 구분합니다. 테스트 팝업은 실제 이력에 기록하지 않습니다. `theme:sync`에서 받은 화면 모드, 강조색, 팔레트를 `reminders:theme`으로 팝업 로드 시점과 설정 변경 시점에 전달합니다. 투명 창의 알림 한 건당 높이 172px은 [스타일](../../src/electron/reminder.css)의 카드 160px과 여백 12px을 합한 값입니다.

## Outlook Classic

1. [실험실](../../src/renderer/features/settings/SettingsDialog.jsx)에서 [useOutlook.js](../../src/renderer/features/events/useOutlook.js)의 동기화를 요청합니다. 자동 조회를 켜면 앱 시작 시와 현지 날짜가 바뀔 때도 조회합니다. 주기는 5분(기본)·15분·30분·60분 중에서 선택합니다. 자동 조회를 꺼도 수동 동기화와 표시 범위 갱신은 가능합니다.
2. [preload](../../src/electron/preload.cjs)의 `momentRecords.syncOutlook()`이 비동기 IPC `outlook:sync`를 호출합니다. 메인 창의 기본 프레임만 호출할 수 있습니다. [records.cjs](../../src/electron/records.cjs)는 중복 조회와 동기화 중 연동 해제·전체 교체를 차단합니다.
3. [outlook.cjs](../../src/electron/outlook.cjs)는 [outlook.ps1](../../src/electron/outlook.ps1)을 Windows PowerShell의 STA 모드로 실행합니다. 제한 시간은 120초, 출력 한도는 64 MiB입니다. 시작 시각으로 오름차순 정렬하고 IncludeRecurrences를 켠 다음 Restrict로 현지 날짜 D−15일 0시부터 D+16일 0시 직전까지 겹치는 항목을 읽습니다. 반복 원본은 EntryID별로 한 번만 열며 예외는 이동 전 날짜에 연결합니다. 본문과 참석자 목록은 읽지 않습니다.
4. 반복 원본의 `Exceptions`에서 `Deleted`가 참이면 해당 회차의 `AppointmentItem`을 읽지 않고 원래 날짜에 삭제 예외를 기록합니다. 변경된 회차는 원래 날짜가 범위 밖이어도 이동한 일정이 조회 기간과 겹치면 포함합니다.
5. 반복을 펼친 컬렉션에는 Count를 사용하지 않습니다. 필터 범위를 벗어난 결과나 반복 원본 조회 오류가 있으면 저장하지 않습니다. 기본 저장소나 폴더가 달라져도 기존 데이터를 유지합니다. [저장과 이관](features/data.md#outlook-일정-캐시)에서 식별자 매칭 및 트랜잭션 범위를 확인합니다.

로컬 조회·편집은 동기 IPC `records:sync`의 `outlook`, `editOutlook`, `outlookInterval`, `disconnectOutlook` 작업으로 처리합니다. 연동 해제는 로컬 DB에만 적용합니다. 백업 입출력 시 `localReminders`로 Outlook 알림 이력과 활성·다시 알림을 제외합니다. 오류를 조사할 때 계정, 원본 JSON, PowerShell 오류 전문을 로그에 남기지 않습니다.

## 빌드와 업데이트

1.2.0은 수동 업데이트만 지원합니다. [업데이트 코드](../../src/electron/updates.cjs)는 테스트용으로 남아 있으며 앱 진입점과 배포 패키지에서 제외합니다. [패키징 설정](../../package.json)의 파일 목록에는 Electron이 직접 가져오는 렌더러 공통 모듈도 포함돼야 합니다. [릴리즈 검사](../../scripts/release-check.cjs)는 업데이트 활성화나 피드 추가, 서명 검증 해제를 거부합니다.
