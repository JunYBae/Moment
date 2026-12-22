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

[페이지 테스트](../../../tests/renderer/features/notion/notionPages.test.mjs)로 트리와 데이터베이스 규칙을, [연결 테스트](../../../tests/renderer/features/events/planner.test.mjs)로 중첩 체크 항목 갱신을 확인합니다.

### 사이드바에서 페이지 이동

[reorderPage](../../../src/renderer/features/notion/notionPages.mjs)는 같은 부모 안에서는 형제 순서만 바꾼다. 다른 부모로 옮길 때는 이동하는 페이지의 `parentId`와 배열 위치를 바꾼다. 최상위의 `parentId`는 `null`이다. 새 부모의 조상 경로에 이동 대상이 있으면 원래 배열을 반환해 순환과 불필요한 실행 취소 기록을 막는다.

페이지 ID와 자손의 부모 참조는 유지한다. 기존 본문의 페이지 링크는 그대로 두며 새 부모 본문에 링크를 자동으로 만들지 않는다. 부모가 바뀌는 페이지의 본문은 저장을 위해 읽을 수 있다. 읽기에 실패하면 원래 계층을 유지하고 이동 실패를 알린다. [이동 검증](../testing.md#페이지-이동)에서 연결 일정과 데이터베이스 속성의 백업·복원도 확인한다.

## 노트 본문 지연 로딩

- 기존 SQLite 프로필에서 [저장소](../../../src/electron/records.cjs)의 `loadIndex`는 페이지 목록과 속성, 링크 대상 ID, 일정에 연결된 체크 항목의 완료 여부를 전달합니다. 시작 시 페이지 메타데이터와 계층을 검증합니다. 기존 단일 문자열 본문도 목록에서 제외합니다.
- [노트 화면](../../../src/renderer/features/notion/Notion.jsx)은 처음 표시할 페이지가 정해지면 `pageBlocks`로 해당 ID의 본문을 읽습니다. 중첩 블록을 검증하고 같은 페이지 객체에서 재사용합니다. 읽기 실패 시 다시 시도할 수 있습니다. 숨긴 탭의 기본 페이지는 미리 읽지 않습니다.
- [통합 검색](../../../src/renderer/features/layout/Finder.jsx)은 문서 제목과 속성값만 Web Worker에 전달합니다. 본문 접근을 유발하는 페이지 객체 전체 복사와 `pageText` 호출을 피합니다.
- 노트 탭의 페이지 검색, 데이터베이스 검색과 갤러리는 `pageText`로 필요한 페이지의 검색용 텍스트나 미리보기를 한 번에 요청합니다. 검색어가 비어 있으면 검색용 본문을 요청하지 않습니다. 복제와 삭제 되돌리기, 체크 항목 변경에는 해당 페이지의 블록이 필요합니다.
- 일반 편집은 변경되지 않은 페이지를 건너뜁니다. 전체 백업은 `load`로 열지 않은 문서까지 읽습니다. 이관과 전체 복원은 기존의 전체 검증을 유지합니다. 브라우저 단독 실행은 기존 localStorage 경로를 사용합니다.

## 노트 데이터베이스

- `makeDatabasePage`는 최상위와 하위 데이터베이스를 같은 기본값으로 생성한다. 본문 명령은 `insertChildPage`로 부모 블록의 페이지 링크와 자식 페이지를 함께 저장한다.
- `removeDatabaseProperty`는 대상 DB의 속성 정의와 직접 연결된 모든 행의 해당 값만 한 번의 편집으로 제거한다. 복제본의 속성 ID가 같을 수 있어 부모 페이지 ID도 확인한다. 해당 열을 정렬에 사용하면 정렬을 초기화하고 첫 상태 열을 삭제하면 상태 필터를 해제한다.
- 기존 SQLite v2의 `page_databases`, `properties`, `cells`를 사용한다. 스키마와 백업 버전 변경은 없다. [저장 테스트](../../../tests/electron/records.test.mjs)는 삭제와 재시작, 별도 DB 복원, 원래 값 재저장을 검증한다.

## 강조 상자와 목차

[편집기](../../../src/renderer/features/notion/NotionBlocks.jsx)에서 강조 상자와 목차 블록을 등록합니다. [삽입 처리](../../../src/renderer/features/notion/calloutImages.mjs)는 커서 또는 드롭 위치에서 본문을 나누고 링크와 글자 서식을 유지합니다. 새 `workspaceCallout`은 첫 자식 문단에 커서를 두어 제목 단축키와 슬래시 명령이 상자 안에서 실행되도록 합니다. 자식이 있고 상자 자체의 본문이 비어 있을 때만 빈 첫 줄을 숨깁니다. 기존 상자 자체에 입력한 본문은 계속 표시합니다. 붙여넣은 블록과 하위 블록은 새 ID를 부여하고, 손잡이로 이동한 블록은 기존 ID를 유지합니다.

[제목 추출](../../../src/renderer/features/notion/notionContent.mjs)의 `documentHeadings`는 중첩 블록을 문서 순서로 순회합니다. 제목 1~3과 기존 `h1`~`h3` 형식을 읽고 빈 제목을 제외합니다. [상단 메뉴와 본문 목차](../../../src/renderer/features/notion/Outline.jsx)는 같은 목록을 사용합니다. 제목이 중복되면 블록 ID로 구분합니다. 이동할 때는 해당 제목을 감싼 접힌 블록을 펼칩니다.

- 목차는 [기존 저장 구조](erd-v3.md#저장-규칙)를 사용합니다. 상단 목차는 화면에서 계산하며, 본문에 직접 삽입한 목차만 `workspaceToc` 블록으로 저장합니다.
- 이전 앱에서 `workspaceToc`를 모르면 페이지 검증 또는 백업 불러오기가 실패할 수 있습니다. 새 블록 유형을 추가할 때는 편집기 등록, `isRichBlock` 검사, 페이지 복제와 전체 백업 복원을 함께 확인합니다.
- [편집 테스트](../../../tests/renderer/features/notion/outline.test.mjs)는 삽입 순서와 서식, 제목 변경과 복제를 검증합니다. [저장소 테스트](../../../tests/electron/records.test.mjs)는 DB 재시작과 별도 DB 복원 후 목차 블록, 이미지 참조 및 너비를 대조합니다.

## 표시 언어

기존 설정 키 저장소에 `moment.language.v1`을 `ko`, `en`, `ja` 중 하나로 저장한다. 전체 백업에 포함하고 이전 백업에서 누락되면 기본값인 한국어를 사용한다. 유효하지 않은 언어 코드는 복원 전에 거부한다. 반복 규칙과 우선순위의 저장값은 번역하지 않는다.

## 바로가기 순서

그룹 내 위치와 별도로 즐겨찾기의 `favoritePosition`을 저장합니다. 메인 화면과 위젯은 같은 정렬 결과를 사용합니다. 위젯의 `favorite-move` 요청은 이동할 카드와 기준 카드의 ID, 앞뒤 위치를 전달합니다. 메인 프로세스는 현재 즐겨찾기만 허용하고 메인 화면에서 순서를 저장한 뒤 위젯에 다시 전달합니다. 이전 백업에 순번이 없으면 그룹과 카드 순서로 표시합니다.

## 바로가기 아이콘

[바로가기 테이블](erd-v3.md#바로가기)의 `custom_icon`은 128×128 PNG를 Base64로 저장합니다. [첨부 처리](../../../src/renderer/features/shortcuts/customIcon.mjs)는 최대 5MB, 3,200만 화소의 PNG·JPEG·WebP를 지원합니다. 원본 이미지 파일이나 첨부 경로를 보관하지 않습니다.

`moment.shortcuts.v1`의 선택 속성 `customIcon`은 전체 백업에 포함됩니다. 이전 백업에 속성이 없으면 기본 아이콘을 사용합니다. 복원 전에 PNG 크기, 청크 경계 및 CRC를 확인합니다. 바로가기를 삭제하면 현재 DB에서 행과 아이콘이 함께 제거됩니다. 이미 내보낸 백업은 변경되지 않습니다.

## 백업 경계

[저장 키](../../../src/renderer/shared/storageKeys.mjs)를 변경하면 [backup.mjs](../../../src/renderer/features/settings/backup.mjs)의 대상 키와 유효성 검사, 시작 시 읽기, 복원 실패 시 원복을 함께 점검합니다. 앱 버전과 백업 형식 버전은 별개입니다.

첨부 원본은 Electron의 [library.cjs](../../../src/electron/library.cjs)가 관리합니다. [download.cjs](../../../src/electron/download.cjs)는 내려받기를 처리합니다. 외부 URL과 로컬 원본은 별도로 취급합니다. 백업 복원 검증은 실제 사용자 프로필과 분리한 예시 데이터로 진행합니다.

## SQLite 저장과 이관

[SQLite v3 통합 ERD와 이관 기준](erd-v3.md) · [기본 SQL](schema-v2.sql) · [Outlook SQL](outlook-events.sql) · [분류 SQL](category-rules.sql)

[저장소 초기화](../../../src/renderer/shared/storage.js)는 Electron의 records:sync 채널을 사용합니다. 빈 프로필은 검증한 기존 localStorage를 before-sqlite.json으로 보존합니다. v1 프로필은 [메인 프로세스](../../../src/electron/records.cjs)가 이관 전 SQLite 백업을 만듭니다. 전체 복원과 v1 이관은 커밋 전에 왕복 검증을 거칩니다. v2에서 v3로 이관할 때는 DB 사본을 만들고 외래 키와 무결성을 검사합니다. 브라우저 단독 실행은 localStorage를 사용합니다.

[렌더러 어댑터](../../../src/renderer/shared/records.mjs)는 일반 편집 시 키·헤더·최상위 블록·반복 예외의 변경분만 보냅니다. [쓰기 코드](../../../src/electron/record-writer.cjs)는 이를 실제 테이블과 중첩 블록 행으로 나누고 [읽기 코드](../../../src/electron/record-codec.cjs)는 기존 형식을 재구성합니다. extra_json에는 필드 순서, 확장 속성, 명시적 빈 값 정보를 기록합니다. settings에는 단일 설정값과 컬렉션의 존재 표시만 남기고 순서는 각 테이블의 position을 사용합니다. 첨부 원본과 알림 이력 파일은 별도입니다.

- [저장소 테스트](../../../tests/electron/records.test.mjs)는 이관 실패와 재시도, 회차와 블록 수정, 재시작, 첨부 복원을 검증합니다.
- Node 24에서 `node scripts/benchmark-storage.mjs`로 [예시 문서 3,000건 측정](../../../scripts/benchmark-storage.mjs)을 실행합니다. 전체 JSON 인코딩과 단일 편집 커밋은 IPC를 제외한 수치입니다. 기본 FTS5는 회의에서 회 한 글자를 찾지 못해 부분 문자열 검색을 유지합니다.

### Outlook 일정 캐시

[COM 조회](../../../src/electron/outlook.ps1)는 기본 캘린더의 단일 일정과 반복 원본을 가져옵니다. [변환 코드](../../../src/electron/outlook.cjs)는 저장소와 폴더가 일치할 때만 동기화합니다. 같은 캘린더의 EntryID를 우선 사용하며, 이전 EntryID가 사라지고 양쪽에 유일한 GlobalAppointmentID가 같을 때만 기존 내부 UUID를 재사용합니다. 31일 범위 조회와 변환이 성공하면 한 트랜잭션에서 추가·수정·삭제를 반영합니다.

[실행 SQL](outlook-events.sql)은 다음 데이터를 일반 일정과 분리합니다.

- outlook_calendars에는 저장소·폴더 식별자, 표시 이름, 마지막 성공 시각(Unix 밀리초), 동기화 주기(분)를 저장합니다. 0이면 자동 조회를 끕니다.
- outlook_events에는 원본 일정별 날짜·시간·장소와 변환한 반복 규칙, 원본 규칙, 회차별 변경·삭제 예외를 저장합니다. 매월·매년 특정 순서의 요일도 지원합니다. 종일 일정의 종료일은 포함하는 날짜로 변환합니다.
- outlook_settings에는 모든 회차가 공유하는 사용자 설정과 단일 일정 완료 여부를 저장합니다. 카테고리 참조가 NULL이면 기존 기본 카테고리(`violet`)를 사용합니다.
- outlook_occurrences에는 완료한 회차만 원래 날짜와 함께 기록합니다.

#### 조회에서 빠진 일정과 삭제된 회차

- **원본 전체가 누락된 경우** — 31일 조회만으로는 삭제와 범위 이탈을 구분할 수 없습니다. 동기화 성공 후에는 `synced_at`이 캘린더의 `last_sync_at`과 일치하는 원본만 표시합니다. 누락된 원본에 설정이나 완료 기록이 있으면 함께 보존하고, 둘 다 없으면 원본 행을 정리합니다. 같은 식별자로 다시 조회되면 보존한 설정을 적용합니다.
- **한 회차가 삭제·취소된 경우** — 반복 원본의 `exceptions_json`에 원래 날짜를 키로 삭제 예외를 저장합니다. [회차 계산](../../../src/renderer/features/events/recurrence.mjs)에서 해당 날짜는 완료 기록이 있어도 제외합니다. 나머지 회차와 공유 설정은 유지합니다.
- **조회가 실패한 경우** — 마지막 성공 시각과 기존 데이터를 유지합니다. 정상적으로 빈 결과가 반환되면 원본 누락 규칙을 적용합니다.

로컬 일정과 조회 결과는 화면·위젯·알림에 전달할 때 합칩니다. 네 테이블과 Outlook의 알림 이력, 활성 알림, 다시 알림은 `.moment`에 포함되지 않습니다. 연동 해제와 전체 복원은 캘린더 삭제로 관련 행을 모두 지웁니다. 복원이 실패하면 DB 변경을 롤백합니다.

## 자동 분류

기존 v2 프로필은 최초 이관 전에 `before-v3-시각.sqlite` 사본을 남긴다. 이 파일은 Outlook 캐시도 담을 수 있는 로컬 DB 사본이다. 외부 공유용 백업과 구분한다. 기본 스키마와 Outlook 캐시 위에 [v3 확장](category-rules.sql)을 적용한다.

- `category_rules`는 대상, 조건, 키워드, 제외어, 카테고리와 순서를 보관한다. `moment.categoryRules.enabled.v1`의 기본값은 false다. 켜진 규칙 중 목록에서 처음 일치한 한 건을 사용한다.
- `events`와 `outlook_settings`의 `category_source`는 default, manual, auto를 구분한다. 이전 데이터는 기본 카테고리 외의 선택을 수동으로 간주한다. 이관 전 기본 카테고리를 직접 선택했는지는 구분할 수 없다.
- 규칙 삭제 시 `category_rule_id`만 비운다. 카테고리 삭제 시 연결 규칙을 ON DELETE CASCADE로 지우고 일정과 회차 예외를 기본값으로 돌린다. 규칙, 분류 변경, Outlook 로컬 설정을 같은 저장 트랜잭션에서 처리한다.
- 전체 백업은 규칙, 활성화 설정과 일반 일정의 분류를 포함한다. 이전 형식에 규칙이 없으면 비활성 상태로 시작한다. Outlook 원본과 로컬 설정은 내보내지 않는다.

적용 대상은 일정(`local`, Outlook 포함)과 TODO(`todo`), 검색 항목은 제목과 메모다. 초기 v3의 `outlook` 대상은 읽을 때 `local`로 통합한다. 기존 장소 조건은 키워드를 보존하고 제목 조건으로 바꿔 비활성화한다. DB와 이전 백업 호환을 위해 SQL의 기존 허용 값은 유지한다.

## 카테고리 표시 설정

`categories.extra_json`에 선택 속성 `hidden`을 저장한다. true인 경우에만 숨기며, 이전 백업은 기본적으로 표시한다. 전체 백업에 포함되며 별도 스키마 이관은 없다. 캘린더와 위젯은 반복 회차를 펼친 후 해당 회차의 카테고리로 표시 여부를 판정한다. 홈, 검색, 알림, 편집 및 자동 분류에는 원본을 사용한다.
