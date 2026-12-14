# 문서와 데이터 보존

## 페이지와 블록

[노션 모듈](../../../src/renderer/features/notion)의 `useNotionWorkspace.js`가 페이지 상태를 관리합니다. `notionPages.mjs`는 페이지 ID의 고유성, 부모 참조와 순환 여부를 검사합니다. `parentId`로 하위 페이지를 구성하며 `moment.notion.pages.v1`에 저장합니다.

| 변경 대상 | 확인할 코드 |
| --- | --- |
| 본문과 중첩 블록 | `NotionBlocks.jsx`, `notionContent.mjs` |
| 페이지 트리와 메뉴 | `NotionSidebar.jsx`, `NotionPageMenu.jsx`, `usePageOrdering.js` |
| 데이터베이스 속성·보기 | `NotionDatabase.jsx`, `notionPages.mjs` |
| 체크 항목과 일정 동기화 | `links.mjs`, [App.jsx](../../../src/renderer/app/App.jsx) |
| Markdown 변환 | `notionMarkdown.mjs` |
| 코드 언어 선택 | `CodeLanguage.jsx` |

[페이지 테스트](../../../src/renderer/features/notion/notionPages.test.mjs)로 트리와 데이터베이스 규칙을, [연결 테스트](../../../src/renderer/features/events/planner.test.mjs)로 중첩 체크 항목 갱신을 확인합니다.

## 백업 경계

[저장 키](../../../src/renderer/shared/storageKeys.mjs)를 변경하면 [backup.mjs](../../../src/renderer/features/settings/backup.mjs)의 대상 키와 유효성 검사, 시작 시 읽기, 복원 실패 시 원복을 함께 점검합니다. 앱 버전과 백업 형식 버전은 별개입니다.

첨부 원본은 Electron의 [library.cjs](../../../src/electron/library.cjs)가 관리합니다. [download.cjs](../../../src/electron/download.cjs)는 내려받기를 처리합니다. 외부 URL과 로컬 원본은 별도로 취급합니다. 백업 복원 검증은 실제 사용자 프로필과 분리한 예시 데이터로 진행합니다.
