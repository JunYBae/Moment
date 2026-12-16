# Electron과 Windows

[main.cjs](../../src/electron/main.cjs)가 앱 수명 주기, 트레이, 전역 단축키, 파일 선택과 별도 창을 관리합니다. [preload.cjs](../../src/electron/preload.cjs)는 렌더러에 필요한 기능을 노출합니다. IPC 변경 시 호출부, 발신 창 검사와 입력 검증을 함께 확인합니다.

개발·배포 모드 모두 첫 창을 만들기 전에 기본 앱 메뉴를 제거합니다. Alt 키를 눌러도 상단 메뉴가 나타나지 않습니다. 트레이의 우클릭 메뉴는 별도로 구성합니다.

## 위젯

위젯은 `skipTaskbar: true`로 생성합니다. 최초 표시와 메인 창 포커스 시 보이는 위젯을 `moveTop()`으로 올립니다. 메인 창에 포커스가 있고 위젯이 고정되지 않았다면 메인 창을 마지막으로 올립니다. 고정 상태와 키보드 포커스는 변경하지 않습니다.

[widget-window.cjs](../../src/electron/widget-window.cjs)는 프로필의 `widget-window.json`에 펼친 창의 좌표·크기와 접힘·고정·불투명도를 저장합니다. 표시 여부와 목록·달력 선택은 기존 저장소에서 관리합니다. 본체는 `widget:show`로 포커스를 요청하고, 위젯 전용 프레임은 `widget:control`로 창 설정을 변경합니다. 자동 표시와 일정 동기화는 포커스를 가져오지 않습니다. 화면 배율과 모니터 변경 시 크기 보정은 [창 설정 테스트](../../src/electron/widget-window.test.cjs)에서 확인합니다.

[useDesktopWidget.js](../../src/renderer/features/settings/useDesktopWidget.js)가 일정과 카테고리, 레이아웃과 테마를 전달합니다. [widget-data.mjs](../../src/electron/widget-data.mjs)가 선택 날짜의 목록과 월간 모델을 만들고 [widget.js](../../src/electron/widget.js)가 DOM을 갱신합니다. 위젯에서 완료, 상세 보기, 날짜 이동, 추가를 실행한 뒤 본체 상태와 비교합니다.

## 일정 알림

[알림 모듈](../../src/renderer/features/notifications)의 `reminders.mjs`와 `reminderScheduler.mjs`가 일정 시각과 회차를 처리합니다. [reminder.js](../../src/electron/reminder.js)는 팝업과 알림음을, [reminder-timing.js](../../src/electron/reminder-timing.js)는 남은 시간을 처리합니다. 사전 알림과 시작 알림, 다시 알림을 구분합니다. 테스트 팝업은 실제 이력에 기록하지 않습니다.

## 빌드와 업데이트

1.1.0은 수동 업데이트만 지원합니다. [업데이트 코드](../../src/electron/updates.cjs)는 테스트용으로 남아 있으며 앱 진입점과 배포 패키지에서 제외합니다. [패키징 설정](../../package.json)의 파일 목록에는 Electron이 직접 가져오는 렌더러 공통 모듈도 포함돼야 합니다. [릴리즈 검사](../../scripts/release-check.cjs)는 업데이트 활성화나 피드 추가, 서명 검증 해제를 거부합니다.
