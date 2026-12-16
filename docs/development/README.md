# Moment 1.1.0 개발 색인

작업할 기능에 해당하는 행부터 확인합니다. 화면과 저장 로직이 따로 있는 경우 양쪽을 함께 검토합니다.

| 작업 | 소스 | 검증 |
| --- | --- | --- |
| 앱 시작·화면 전환 | [main.jsx](../../src/renderer/main.jsx) → [App.jsx](../../src/renderer/app/App.jsx) → [Navigation](../../src/renderer/features/layout/Navigation.jsx) | [실행 구조](architecture.md) |
| 홈 목록·잔디 | [Home](../../src/renderer/features/home/Home.jsx), [dashboard](../../src/renderer/features/home/dashboard.mjs), [activity](../../src/renderer/features/home/activity.mjs) | [목록 범위](../../src/renderer/features/home/dashboard.test.mjs), [연속 일정](../../src/renderer/features/home/activity.test.mjs) |
| TODO·검색 | [Sidebar](../../src/renderer/features/layout/Sidebar.jsx), [Finder](../../src/renderer/features/layout/Finder.jsx), [워크스페이스](../../src/renderer/features/calendar/useCalendarWorkspace.js) | 날짜 배정과 해제, 검색 후 탭 이동 |
| 날짜·드래그 | [TimeGrid](../../src/renderer/features/calendar/TimeGrid.jsx), [MonthCalendar](../../src/renderer/features/calendar/MonthCalendar.jsx), [useCalendarDrag](../../src/renderer/features/calendar/useCalendarDrag.js) | [캘린더 모듈과 테스트](../../src/renderer/features/calendar) |
| 반복·편집·삭제 | [EventDialog](../../src/renderer/features/events/EventDialog.jsx), [useEvents](../../src/renderer/features/events/useEvents.js), [recurrence](../../src/renderer/features/events/recurrence.mjs) | [일정 규칙](features/planning.md) |
| 카테고리 | [CategoryManager](../../src/renderer/features/categories/CategoryManager.jsx), [CategoryMark](../../src/renderer/features/categories/CategoryMark.jsx), [CategoryPicker](../../src/renderer/features/categories/CategoryPicker.jsx) | 아이콘 선택, 정렬, 삭제 후 기본값 |
| 문서·DB | [NotionPage](../../src/renderer/features/notion/NotionPage.jsx), [NotionBlocks](../../src/renderer/features/notion/NotionBlocks.jsx), [NotionDatabase](../../src/renderer/features/notion/NotionDatabase.jsx) | [문서와 저장](features/data.md) |
| 콜아웃 이미지·목차 | [삽입 위치와 서식](../../src/renderer/features/notion/calloutImages.mjs), [목차 UI](../../src/renderer/features/notion/Outline.jsx), [제목 추출](../../src/renderer/features/notion/notionContent.mjs) | [블록 테스트](../../src/renderer/features/notion/outline.test.mjs), [저장 방식](features/data.md#강조-상자와-목차) |
| 설정·백업 | [SettingsDialog](../../src/renderer/features/settings/SettingsDialog.jsx), [backup](../../src/renderer/features/settings/backup.mjs) | [백업 테스트](../../src/renderer/features/settings/backup.test.mjs) |
| 위젯·알림·업데이트 | [Electron 진입점](../../src/electron/main.cjs), [preload](../../src/electron/preload.cjs) | [데스크톱 동작](electron.md) |

## 작업 확인

```powershell
node --test src/renderer/features/home/dashboard.test.mjs
npm test
npm run build
```

화면을 수정했다면 [예시 화면](../images/README.md)과 비교하고 다크·라이트, 좁은 창, 데이터가 없는 상태를 확인합니다. 설치 파일은 [배포 절차](../releases/releasing.md)를 따릅니다.

## 브랜치와 검토

기능은 `feat/번호-설명`, 버그 수정은 `fix/번호-설명` 형식으로 main에서 분기합니다. PR 본문에 관련 이슈와 재현·검증 결과를 적습니다. [Windows CI](../../.github/workflows/ci.yml)는 main 대상 PR과 main 푸시에서 의존성 설치, 테스트, 렌더러 빌드를 실행합니다. 배포 태그는 생성하지 않습니다.
