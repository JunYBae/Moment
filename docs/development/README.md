# Moment 개발 색인

[실행 구조](architecture.md) · [코드 작성](conventions.md) · [UI](design-system.md) · [테스트](testing.md) · [설계 결정](decisions/README.md) · [문서 갱신](../README.md#변경-후-갱신)

| 작업 | 소스 | 검증 |
| --- | --- | --- |
| 노트 화면 자동화 | [Electron 시나리오](../../tests/electron/notes.cjs) | [실행 방법](testing.md#화면-변경) |
| 앱 시작·화면 전환 | [main.jsx](../../src/renderer/main.jsx) → [App.jsx](../../src/renderer/app/App.jsx) → [Navigation](../../src/renderer/features/layout/Navigation.jsx) | [실행 구조](architecture.md) |
| 홈 목록·잔디 | [Home](../../src/renderer/features/home/Home.jsx), [dashboard](../../src/renderer/features/home/dashboard.mjs), [activity](../../src/renderer/features/home/activity.mjs) | [목록 범위](../../src/renderer/features/home/dashboard.test.mjs), [연속 일정](../../src/renderer/features/home/activity.test.mjs) |
| TODO·검색 | [Sidebar](../../src/renderer/features/layout/Sidebar.jsx), [Finder](../../src/renderer/features/layout/Finder.jsx), [워크스페이스](../../src/renderer/features/calendar/useCalendarWorkspace.js) | 날짜 배정과 해제, 검색 후 탭 이동 |
| 날짜·드래그 | [TimeGrid](../../src/renderer/features/calendar/TimeGrid.jsx), [MonthCalendar](../../src/renderer/features/calendar/MonthCalendar.jsx), [useCalendarDrag](../../src/renderer/features/calendar/useCalendarDrag.js) | [캘린더 모듈과 테스트](../../src/renderer/features/calendar) |
| 반복·편집·삭제 | [EventDialog](../../src/renderer/features/events/EventDialog.jsx), [useEvents](../../src/renderer/features/events/useEvents.js), [recurrence](../../src/renderer/features/events/recurrence.mjs) | [일정 규칙](features/planning.md) |
| 카테고리 | [CategoryManager](../../src/renderer/features/categories/CategoryManager.jsx), [CategoryMark](../../src/renderer/features/categories/CategoryMark.jsx), [CategoryPicker](../../src/renderer/features/categories/CategoryPicker.jsx) | 아이콘 선택, 정렬, 삭제 후 기본값 |
| 노트·페이지·DB | [페이지 목록](../../src/renderer/features/notion/NotionSidebar.jsx), [페이지](../../src/renderer/features/notion/NotionPage.jsx), [블록](../../src/renderer/features/notion/NotionBlocks.jsx), [DB](../../src/renderer/features/notion/NotionDatabase.jsx) | [저장 규칙](features/data.md) · [페이지 테스트](../../src/renderer/features/notion/notionPages.test.mjs) |
| 페이지 이모지 | [아이콘과 선택창](../../src/renderer/features/notion/PageIcon.jsx), [페이지 검증](../../src/renderer/features/notion/notionPages.mjs) | [페이지 테스트](../../src/renderer/features/notion/notionPages.test.mjs) · [재시작과 백업 복원](../../src/electron/records.test.mjs) |
| 콜아웃 이미지·목차 | [삽입 위치와 서식](../../src/renderer/features/notion/calloutImages.mjs), [목차 UI](../../src/renderer/features/notion/Outline.jsx), [제목 추출](../../src/renderer/features/notion/notionContent.mjs) | [블록 테스트](../../src/renderer/features/notion/outline.test.mjs), [저장 방식](features/data.md#강조-상자와-목차) |
| 설정·백업 | [SettingsDialog](../../src/renderer/features/settings/SettingsDialog.jsx), [backup](../../src/renderer/features/settings/backup.mjs) | [백업 테스트](../../src/renderer/features/settings/backup.test.mjs) |
| 위젯·알림·업데이트 | [Electron 진입점](../../src/electron/main.cjs), [preload](../../src/electron/preload.cjs) | [데스크톱 동작](electron.md) |
| SQLite·이관 | [저장소](../../src/electron/records.cjs), [실행 SQL](features/schema-v2.sql), [ERD](features/erd-v2.md) | [스키마](features/schema-v2.test.mjs) · [이관과 복원](../../src/electron/records.test.mjs) |
| 첨부·다운로드 | [첨부 관리](../../src/electron/library.cjs), [다운로드](../../src/electron/download.cjs) | [첨부](../../src/electron/library.test.cjs) · [다운로드](../../src/electron/download.test.cjs) |
