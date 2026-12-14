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

## SQLite 저장과 이관

[저장소 초기화](../../../src/renderer/shared/storage.js)에서 Electron 프로필의 SQLite를 먼저 확인합니다. 최초 실행 시 기존 키를 읽기 전용으로 조회해 백업 형식으로 검증합니다. [메인 프로세스](../../../src/electron/records.cjs)가 같은 프로필에 before-sqlite.json을 저장하고 moment.sqlite의 데이터와 스키마 버전을 한 트랜잭션에서 기록합니다. 실패 시 원본을 유지하고 다음 시작 때 다시 시도합니다. 이관이 끝나면 이전 localStorage는 갱신하지 않습니다. 브라우저 단독 미리보기는 localStorage를 사용합니다.

[어댑터](../../../src/renderer/shared/records.mjs)는 일정, 페이지, 카테고리의 ID 순서와 본문을 분리합니다. 반복 예외와 최상위 블록은 각각 별도 행입니다. 중첩 블록은 상위 블록에, DB 속성과 링크는 소유 항목에 포함됩니다. 객체 참조를 비교하므로 변경한 항목은 새 객체로 전달합니다. 메인 프레임에서 변경분을 동기 IPC로 전송하며 저장 성공 후 캐시를 교체합니다. 설정과 백업 복원도 같은 SQLite 트랜잭션 경계를 사용합니다. 첨부 원본과 알림 이력 파일은 별도입니다.

- [저장소 테스트](../../../src/electron/records.test.mjs)는 이관 실패와 재시도, 회차와 블록 수정, 재시작, 첨부 복원을 검증합니다.
- Node 24에서 `node scripts/benchmark-storage.mjs`로 [예시 문서 3,000건 측정](../../../scripts/benchmark-storage.mjs)을 실행합니다. 전체 JSON 인코딩과 단일 편집 커밋은 IPC를 제외한 수치입니다. 기본 FTS5는 회의에서 회 한 글자를 찾지 못해 부분 문자열 검색을 유지합니다.
