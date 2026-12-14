# Electron과 Windows

[main.cjs](../../src/electron/main.cjs)가 앱 수명 주기, 트레이, 전역 단축키, 파일 선택과 별도 창을 관리합니다. [preload.cjs](../../src/electron/preload.cjs)는 렌더러에 필요한 기능을 노출합니다. IPC 변경 시 호출부, 발신 창 검사와 입력 검증을 함께 확인합니다.

## 위젯

[useDesktopWidget.js](../../src/renderer/features/settings/useDesktopWidget.js)가 일정과 카테고리, 레이아웃과 테마를 전달합니다. [widget-data.mjs](../../src/electron/widget-data.mjs)가 선택 날짜의 목록과 월간 모델을 만들고 [widget.js](../../src/electron/widget.js)가 DOM을 갱신합니다. 위젯에서 완료, 상세 보기, 날짜 이동, 추가를 실행한 뒤 본체 상태와 비교합니다.

## 일정 알림

[알림 모듈](../../src/renderer/features/notifications)의 `reminders.mjs`와 `reminderScheduler.mjs`가 일정 시각과 회차를 처리합니다. [reminder.js](../../src/electron/reminder.js)는 팝업과 알림음을, [reminder-timing.js](../../src/electron/reminder-timing.js)는 남은 시간을 처리합니다. 사전 알림과 시작 알림, 다시 알림을 구분합니다. 테스트 팝업은 실제 이력에 기록하지 않습니다.

## 빌드와 업데이트

[업데이트 코드](../../src/electron/updates.cjs)는 패키징된 Windows 설치형에서 `momentUpdates`가 참일 때만 연결합니다. 비공개 로컬 빌드에서는 이 플래그를 켜지 않습니다. [패키징 설정](../../package.json)의 파일 목록에는 Electron이 직접 가져오는 렌더러 공통 모듈도 포함돼야 합니다.
