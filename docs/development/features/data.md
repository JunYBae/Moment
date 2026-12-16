# 문서와 데이터 보존

## 페이지와 블록

[노트 모듈](../../../src/renderer/features/notion)의 `useNotionWorkspace.js`가 페이지 상태를 관리합니다. `notionPages.mjs`는 페이지 ID의 고유성, 부모 참조와 순환 여부를 검사합니다. `parentId`로 하위 페이지를 구성하며 `moment.notion.pages.v1`에 저장합니다.

페이지별 선택 속성 `emoji`는 이모지 한 개를 저장합니다. 값이 없거나 `null`이면 문서·표 기본 아이콘을 표시합니다. SQLite v2의 기존 `pages.extra_json`과 전체 백업을 사용하며 스키마 이관은 필요 없습니다.

| 변경 대상 | 확인할 코드 |
| --- | --- |
| 본문과 중첩 블록 | `NotionBlocks.jsx`, `notionContent.mjs` |
| 페이지 트리와 메뉴 | `NotionSidebar.jsx`, `NotionPageMenu.jsx`, `usePageOrdering.js` |
| 데이터베이스 속성·보기 | `NotionDatabase.jsx`, `notionPages.mjs` |
| 체크 항목과 일정 동기화 | `links.mjs`, [App.jsx](../../../src/renderer/app/App.jsx) |
| Markdown 변환 | `notionMarkdown.mjs` |
| 코드 언어 선택 | `CodeLanguage.jsx` |

[페이지 테스트](../../../src/renderer/features/notion/notionPages.test.mjs)로 트리와 데이터베이스 규칙을, [연결 테스트](../../../src/renderer/features/events/planner.test.mjs)로 중첩 체크 항목 갱신을 확인합니다.

## 노트 데이터베이스

- `makeDatabasePage`는 최상위와 하위 데이터베이스를 같은 기본값으로 생성한다. 본문 명령은 `insertChildPage`로 부모 블록의 페이지 링크와 자식 페이지를 함께 저장한다.
- `removeDatabaseProperty`는 대상 DB의 속성 정의와 직접 연결된 모든 행의 해당 값만 한 번의 편집으로 제거한다. 복제본의 속성 ID가 같을 수 있어 부모 페이지 ID도 확인한다. 해당 열을 정렬에 사용하면 정렬을 초기화하고 첫 상태 열을 삭제하면 상태 필터를 해제한다.
- 기존 SQLite v2의 `page_databases`, `properties`, `cells`를 사용한다. 스키마와 백업 버전 변경은 없다. [저장 테스트](../../../src/electron/records.test.mjs)는 삭제와 재시작, 별도 DB 복원, 원래 값 재저장을 검증한다.

## 강조 상자와 목차

[편집기](../../../src/renderer/features/notion/NotionBlocks.jsx)에서 강조 상자와 목차 블록을 등록합니다. [삽입 처리](../../../src/renderer/features/notion/calloutImages.mjs)는 커서 또는 드롭 위치에서 본문을 나누고 링크와 글자 서식을 유지합니다. 상자의 첫 줄은 `workspaceCallout` 본문이며, 그 아래 이미지와 이어지는 문단은 같은 상자의 자식입니다.

[제목 추출](../../../src/renderer/features/notion/notionContent.mjs)의 `documentHeadings`는 중첩 블록을 문서 순서로 순회합니다. 제목 1~3과 기존 `h1`~`h3` 형식을 읽고 빈 제목을 제외합니다. [상단 메뉴와 본문 목차](../../../src/renderer/features/notion/Outline.jsx)는 같은 목록을 사용합니다. 제목이 중복되면 블록 ID로 구분합니다. 이동할 때는 해당 제목을 감싼 접힌 블록을 펼칩니다.

- [SQLite v2](erd-v2.md#저장-규칙)의 테이블, 인덱스, 버전과 백업 형식은 그대로입니다. 상단 목차는 화면에서 계산하며, 본문에 직접 삽입한 목차만 `workspaceToc` 블록으로 저장합니다.
- 이전 앱에서 `workspaceToc`를 모르면 페이지 검증 또는 백업 불러오기가 실패할 수 있습니다. 새 블록 유형을 추가할 때는 편집기 등록, `isRichBlock` 검사, 페이지 복제와 전체 백업 복원을 함께 확인합니다.
- [편집 테스트](../../../src/renderer/features/notion/outline.test.mjs)는 삽입 순서와 서식, 제목 변경과 복제를 검증합니다. [저장소 테스트](../../../src/electron/records.test.mjs)는 DB 재시작과 별도 DB 복원 후 목차 블록, 이미지 참조 및 너비를 대조합니다.

## 백업 경계

[저장 키](../../../src/renderer/shared/storageKeys.mjs)를 변경하면 [backup.mjs](../../../src/renderer/features/settings/backup.mjs)의 대상 키와 유효성 검사, 시작 시 읽기, 복원 실패 시 원복을 함께 점검합니다. 앱 버전과 백업 형식 버전은 별개입니다.

첨부 원본은 Electron의 [library.cjs](../../../src/electron/library.cjs)가 관리합니다. [download.cjs](../../../src/electron/download.cjs)는 내려받기를 처리합니다. 외부 URL과 로컬 원본은 별도로 취급합니다. 백업 복원 검증은 실제 사용자 프로필과 분리한 예시 데이터로 진행합니다.

## SQLite 저장과 이관

[SQLite v2 ERD와 이관 기준](erd-v2.md) · [실행 스키마](schema-v2.sql)

[저장소 초기화](../../../src/renderer/shared/storage.js)는 Electron의 records:sync 채널을 사용합니다. 빈 프로필은 검증한 기존 localStorage를 before-sqlite.json으로 보존합니다. v1 프로필은 [메인 프로세스](../../../src/electron/records.cjs)가 이관 전 SQLite 백업을 만듭니다. 전체 복원과 이관은 커밋 전에 왕복 검증을 거칩니다. 브라우저 단독 실행은 localStorage를 사용합니다.

[렌더러 어댑터](../../../src/renderer/shared/records.mjs)는 일반 편집 시 키·헤더·최상위 블록·반복 예외의 변경분만 보냅니다. [쓰기 코드](../../../src/electron/record-writer.cjs)는 이를 실제 테이블과 중첩 블록 행으로 나누고 [읽기 코드](../../../src/electron/record-codec.cjs)는 기존 형식을 재구성합니다. extra_json에는 필드 순서, 확장 속성, 명시적 빈 값 정보를 기록합니다. settings에는 단일 설정값과 컬렉션의 존재 표시만 남기고 순서는 각 테이블의 position을 사용합니다. 첨부 원본과 알림 이력 파일은 별도입니다.

- [저장소 테스트](../../../src/electron/records.test.mjs)는 이관 실패와 재시도, 회차와 블록 수정, 재시작, 첨부 복원을 검증합니다.
- Node 24에서 `node scripts/benchmark-storage.mjs`로 [예시 문서 3,000건 측정](../../../scripts/benchmark-storage.mjs)을 실행합니다. 전체 JSON 인코딩과 단일 편집 커밋은 IPC를 제외한 수치입니다. 기본 FTS5는 회의에서 회 한 글자를 찾지 못해 부분 문자열 검색을 유지합니다.
