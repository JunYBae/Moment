# Moment SQLite v3 통합 ERD

Electron 프로필의 `moment.sqlite` 한 파일에 일정, TODO, 노트, 설정, Outlook 캐시와 자동 분류 규칙, 바로가기를 저장한다. 현재 `PRAGMA user_version`은 **3**이다. [저장 경로와 전체 백업](data.md)은 별도 문서를 참고한다. 브라우저 단독 실행은 localStorage를 사용한다.

## 스키마 구성

| 실행 순서 | 정의 | 반영 내용 |
|---|---|---|
| 1 | [기본 스키마](schema-v2.sql) | categories, events, recurrence_rules, event_exceptions, pages, blocks, page_databases, properties, cells, settings |
| 2 | [Outlook 캐시](outlook-events.sql) | outlook_calendars, outlook_events, outlook_settings, outlook_occurrences |
| 3 | [자동 분류](category-rules.sql) | category_rules와 대상 인덱스, events의 분류 열 두 개, 카테고리 삭제 트리거 |
| 4 | [records.cjs](../../../src/electron/records.cjs) | ensureOutlookColumns가 outlook_settings에 분류 열 두 개를 추가한다. installRules가 무결성을 검사한 뒤 버전 3을 기록한다. |
| 5 | [바로가기](shortcuts.sql) | 기존 v3에도 shortcut_groups, shortcuts가 없으면 트랜잭션에서 생성한다. |

위 순서는 새 프로필 기준이다. 이전 DB에 SQL 파일을 직접 다시 실행하면 이미 존재하는 테이블이나 열과 충돌할 수 있다. 앱의 openRecords가 버전을 확인하고 필요한 단계만 수행한다.

## 자동 분류와 백업

| 저장 위치 | 의미 | 삭제·복원 동작 |
|---|---|---|
| category_rules.category_id | 한 규칙의 대상 카테고리 | 카테고리를 삭제하면 연결된 모든 규칙이 CASCADE로 삭제된다. |
| events 및 outlook_settings의 category_source | default는 기본값, manual은 직접 선택, auto는 규칙 적용 | 직접 선택한 기본값도 일괄 적용에서 보호한다. 카테고리가 삭제되면 기본값으로 돌아간다. |
| 두 테이블의 category_rule_id | 마지막으로 적용한 규칙의 ID | 규칙만 삭제하면 SET NULL로 참조만 지운다. 기존 카테고리는 유지한다. |
| event_exceptions.patch_json | 일반 반복 일정의 회차별 재정의 | 직접 지정한 회차를 보호한다. 삭제된 카테고리를 지정한 회차는 기본값으로 돌린다. |
| settings | 자동 분류 사용 여부와 일반 설정 | 자동 분류의 기본값은 꺼짐이다. 규칙과 사용 여부, 일반 일정의 분류 정보는 전체 백업에 포함한다. |
| Outlook 네 테이블 | 읽기 전용 원본 캐시, 로컬 설정, 회차별 완료 기록 | .moment에서 제외한다. 연동 해제와 전체 복원 시 삭제한다. 일반 분류 규칙은 연동 해제 후에도 유지된다. |

position 순으로 활성 규칙을 검사해 처음 일치한 규칙 하나를 사용한다. targets_json의 local은 Outlook을 포함한 일정, todo는 날짜 없는 할 일이다. 제목과 메모만 검사한다. 기존 장소 조건과 Outlook 대상의 변환은 [호환 처리](data.md#자동-분류)를 참고한다. 분류 결과를 일괄 저장할 때 사용자가 직접 지정한 Outlook 항목 등으로 한 건이라도 충돌하면 동일 트랜잭션의 변경을 모두 취소한다.

## 관계도

17개 테이블의 핵심 열을 표시했다. 같은 테이블의 PK 표시가 여러 개면 전체가 하나의 복합 키다. 일정과 Outlook 그림의 pages는 같은 테이블이다. 저장된 JSON이나 값에서 계산하는 열도 FK 검사에 사용한다.

### 일정과 문서

```mermaid
erDiagram
  categories ||--o{ category_rules : owns
  category_rules o|--o{ events : classifies_local
  category_rules o|--o{ outlook_settings : classifies_outlook
  category_rules {
    TEXT id PK
    TEXT category_id FK
    TEXT name
    INTEGER position
    INTEGER enabled
    TEXT targets_json
    TEXT field
    TEXT operator
    TEXT match_mode
    TEXT keywords_json
    TEXT exclude_keywords_json
    INTEGER case_sensitive
    TEXT extra_json
  }
  categories ||--o{ events : classifies
  events ||--o| recurrence_rules : repeats
  recurrence_rules ||--o{ event_exceptions : overrides
  categories o|--o{ event_exceptions : override_category
  pages o|--o{ event_exceptions : override_page
  blocks o|--o{ event_exceptions : override_block
  pages o|--o{ pages : contains
  pages ||--o{ blocks : owns
  blocks o|--o{ blocks : nests
  pages o|--o{ events : links
  blocks o|--o{ events : checks
  categories {
    TEXT id PK
    TEXT name
    TEXT color
  }
  outlook_calendars ||--o{ outlook_events : contains
  outlook_events ||--o| outlook_settings : customizes
  outlook_events ||--o{ outlook_occurrences : completes
  categories o|--o{ outlook_settings : assigns
  pages o|--o{ outlook_settings : connects
  outlook_calendars {
    INTEGER id PK
    TEXT store_id
    TEXT folder_id
    INTEGER last_sync_at
    INTEGER sync_interval
  }
  outlook_events {
    TEXT id PK
    INTEGER calendar_id FK
    TEXT entry_id
    TEXT global_id
    TEXT title
    TEXT event_date
    TEXT end_date
    TEXT recurrence_json
    TEXT exceptions_json
  }
  outlook_settings {
    TEXT event_id PK,FK
    TEXT category_id FK
    TEXT category_source
    TEXT category_rule_id FK
    TEXT page_id FK
    TEXT note
    INTEGER lead
    INTEGER done
  }
  outlook_occurrences {
    TEXT event_id PK,FK
    TEXT original_date PK
    INTEGER completed_at
  }
  events {
    TEXT id PK
    TEXT category_id FK
    TEXT category_source
    TEXT category_rule_id FK
    TEXT page_id FK
    TEXT block_id FK
    TEXT title
    TEXT event_date
    TEXT end_date
    TEXT due
    INTEGER done
  }
  recurrence_rules {
    TEXT event_id PK,FK
    TEXT unit
    INTEGER step
    TEXT until_date
  }
  event_exceptions {
    TEXT event_id PK,FK
    TEXT original_date PK
    TEXT patch_json
    TEXT category_id FK
    TEXT page_id FK
    TEXT block_id FK
  }
  pages {
    TEXT id PK
    TEXT parent_id FK
    TEXT title
    INTEGER position
    INTEGER trashed
  }
  blocks {
    TEXT page_id PK,FK
    TEXT id PK
    TEXT parent_block_id FK
    INTEGER position
    TEXT kind
    TEXT content_json
  }
  settings {
    TEXT key PK
    TEXT value
  }
```

### 노트 데이터베이스

```mermaid
erDiagram
  pages ||--o| page_databases : configures
  page_databases ||--o{ properties : defines
  properties o|--o| page_databases : sort_key
  properties o|--o{ cells : column
  pages ||--o{ cells : row
  pages o|--o{ cells : relation_target
  pages o|--o{ cells : active_parent
  pages {
    TEXT id PK
    TEXT parent_id FK
  }
  page_databases {
    TEXT page_id PK,FK
    TEXT view_kind
    TEXT view_json
    TEXT sort_property_id FK
  }
  properties {
    TEXT database_id PK,FK
    TEXT id PK
    TEXT name
    TEXT kind
    TEXT storage_class
    INTEGER position
  }
  cells {
    TEXT database_id FK
    TEXT row_page_id PK,FK
    TEXT property_id PK,FK
    TEXT storage_class FK
    TEXT value_text
    INTEGER value_bool
    TEXT target_page_id FK
  }
```

예를 들어 프로젝트 페이지 A 아래에 작업 페이지 R이 있고 상태 속성이 S라면, 완료 처리는 cells의 (A, R, S) 한 행을 갱신한다. R의 제목과 본문은 pages와 blocks에 한 번씩만 저장한다. 속성을 추가할 때는 properties에 행을 추가한다.

### 바로가기

```mermaid
erDiagram
  shortcut_groups ||--o{ shortcuts : contains
  shortcut_groups {
    TEXT id PK
    TEXT name
    INTEGER collapsed
    INTEGER position
  }
  shortcuts {
    TEXT id PK
    TEXT group_id FK
    TEXT name
    TEXT type
    TEXT target
    TEXT icon
    TEXT custom_icon "nullable, Base64 PNG"
    TEXT color
    INTEGER favorite
    INTEGER favorite_position "nullable"
    INTEGER position
  }
```

기존 v3 DB는 시작 시 `PRAGMA table_info(shortcuts)`를 확인하고 누락된 `custom_icon TEXT` 열을 트랜잭션에서 추가한다. 기본 아이콘은 `icon`에 유지하고 첨부 이미지가 없으면 `custom_icon`은 NULL이다. 이미지 교체 시 같은 열을 갱신하고 기본 아이콘을 선택하면 NULL로 되돌린다. 백업은 선택 속성 `customIcon`에 128×128 PNG의 Base64 문자열을 담는다. 원본 이미지와 첨부 경로는 저장하지 않는다.

그룹 순서와 그룹별 카드 순서는 position으로 관리한다. 전체 그룹에 걸친 즐겨찾기 순서는 0부터 시작하는 `favorite_position`으로 관리한다. 기존 v3에는 열이 없으면 추가한다. 이전 데이터는 그룹과 카드 순서로 표시하고 다음 저장 때 순번을 채운다. 즐겨찾기 해제 시 NULL로 비우고 다시 추가하면 맨 끝에 배치한다. 백업의 `favoritePosition`은 선택 속성이다. 그룹 삭제 시 소속 카드를 기본 그룹 끝에 옮긴 상태로 전체 목록을 한 트랜잭션에 저장한다. 백업 키는 `moment.shortcuts.v1`이다. 경로와 URL은 포함하고 원본 파일은 복사하지 않는다. 이전 백업에 키가 없으면 빈 기본 그룹으로 시작한다.

## 저장 규칙

| 현재 모델 | v3 매핑과 무결성 |
|---|---|
| 일정·TODO | 날짜 미정은 event_date가 NULL이다. 마감일 due는 별개다. 날짜는 현지 YYYY-MM-DD, 시각은 HH:mm으로 검증한다. 종일 일정의 종료일은 포함한다. |
| categories.extra_json | [카테고리 숨김](data.md#카테고리-표시-설정)은 선택 속성 hidden에 저장한다. 일정과 규칙의 참조는 유지한다. |
| event.color | 기본 violet을 먼저 생성한다. 이후 삭제와 ID 변경을 차단한다. 다른 카테고리를 삭제하면 SET DEFAULT로 원본 일정을, 트리거로 명시적 예외 색상을 violet에 재배정한다. 상속 중인 예외에는 색상을 추가하지 않는다. |
| recurrence, exceptions | 회차 이동 후에도 original_date는 바뀌지 않는다. patch_json에서 date 누락은 상속, 명시적 null은 일정 미정, deleted는 해당 회차 제외다. 무한 반복을 미리 펼치지 않는다. |
| pages, blocks | 페이지 순서는 기존 배열 순번, 블록 순서는 형제 내 순번이다. 블록 ID는 페이지 안에서만 유일하다. content_json은 id, type, children을 제외한 본문과 속성을 담는다. 추가·이동 시 트리거가 조상 경로를 검사하고 순환이 생긴 문장을 취소한다. |
| pageId, blockId | (page_id, block_id)는 같은 페이지에 속해야 한다. 블록만 삭제하면 페이지 연결을 유지하고 페이지 영구 삭제 시 두 연결을 모두 해제한다. 원본 일정과 명시적 예외에 적용한다. trashed 변경은 연결을 건드리지 않는다. |
| database, values | 직접 자식만 DB 행이 된다. cells는 부모와 속성 소속을 복합 FK로 검사한다. properties.kind와 셀 값에서 각각 계산한 storage_class가 같아야 한다. 체크박스는 0/1, 관계는 대상 페이지 ID, 나머지는 문자열이다. 관계 해제 시 셀을 삭제한다. 대상 페이지가 사라지면 보관 중인 관계값도 지운다. |
| 페이지 이동 | 같은 ID와 저장 형식을 가진 속성은 이동한 DB에서 이어 쓴다. 나머지는 같은 cells 행에 database_id를 NULL로 두고 보관한다. 행 페이지 ID와 속성 ID가 기본 키다. 원래 DB로 돌아오거나 일치하는 속성을 추가하면 다시 활성화한다. 저장 형식이 충돌하면 문장 전체가 실패한다. |
| DB 보기 | sort_property_id는 view_json.sortBy에서 계산한다. 빈 정렬과 제목 정렬은 NULL이다. 속성을 삭제하면 그 속성의 활성 셀을 삭제하고 해당 정렬만 초기화한다. |
| 설정·메모 | settings는 저장 키와 원래 문자열을 유지한다. 위젯, 알림 설정도 포함한다. 첨부 원본과 알림 이력은 기존 파일로 유지한다. |

### 강조 상자와 목차의 저장 예시

한 페이지에서 글 사이에 이미지를 넣고 본문 목차를 추가하면 다음과 같이 기존 `blocks` 테이블에 저장한다. ID는 설명용 예시다.

| id | kind | parent_block_id | position | 저장 내용 |
| --- | --- | --- | --- | --- |
| toc | workspaceToc | NULL | 0 | 목차 블록의 위치 |
| box | workspaceCallout | NULL | 1 | 이미지 앞의 글 |
| photo | image | box | 0 | 이미지 주소와 표시 너비 |
| tail | paragraph | box | 1 | 이미지 뒤의 글 |

이미지의 `props.url`과 `props.previewWidth`는 `content_json`에 인코딩한다. 로컬 원본은 첨부 보관소에 둔다. 목차 항목은 [문서의 제목 블록에서 계산](data.md#강조-상자와-목차)하므로 별도 행을 만들지 않는다.

### 추가·변경·삭제 시 처리 순서

1. 모든 연결에서 트랜잭션 시작 전에 foreign_keys를 켠다. 한 작업은 BEGIN IMMEDIATE로 묶고 문장 또는 COMMIT이 실패하면 ROLLBACK한다. 커밋 성공 후 앱 캐시를 갱신한다. 기존 행을 삭제하는 REPLACE는 연쇄 삭제를 일으킬 수 있으므로 UPDATE 또는 ON CONFLICT DO UPDATE를 쓴다. ID는 고정한다.
2. 카테고리·페이지·블록, DB 설정·속성·셀, 일정·반복 규칙·예외 순으로 추가한다. 페이지와 블록은 지연 FK로 자식 우선 입력도 가능하다. 트리의 여러 노드를 한꺼번에 재배치할 때는 기존 부모를 먼저 분리해 중간 순환을 피한다. 순번은 쓰기 쪽에서 재계산한다.
3. 일정 날짜·종료일·시각·종일 여부는 한 문장에서 바꾼다. 반복 기간을 뒤로 옮길 때는 종료일을 먼저 늘린다. 반복 해제는 규칙을 삭제한 뒤 일정을 변경한다. 규칙 삭제 시 예외도 삭제된다. 한 회차 취소는 deleted 패치를 저장하고 패치를 삭제하면 원래 회차가 다시 나타난다.
4. 페이지나 블록의 부모만 삭제해 자식이 고립되면 커밋이 실패한다. 사용자가 하위 문서까지 삭제한 경우 아래처럼 범위를 지정한다. 블록 트리에도 같은 규칙을 적용하고 재귀 탐색을 동일 page_id로 제한한다. 되돌리기를 위해 삭제 전 페이지·셀 외에 일정 연결과 패치도 캡처한다.

```sql
WITH RECURSIVE subtree(id) AS (
  SELECT id FROM pages WHERE id = :root
  UNION ALL
  SELECT p.id FROM pages p JOIN subtree s ON p.parent_id = s.id
)
DELETE FROM pages WHERE id IN (SELECT id FROM subtree);
```

**앱에서 검증할 범위**도 남아 있다. 예외는 원본에 합친 뒤 [validEvents](../../../src/renderer/features/settings/backup.mjs)로 검사한다. 명시적 블록 지정에는 소속 페이지를 포함하고 페이지를 바꿀 때 이전 블록을 상속하지 않도록 한다. 문자열 속성 간 변환, 선택지 유효성, 본문 안의 링크와 보기 필터는 별도 검사한다. 백업과 복제에는 활성 셀과 보관 값을 합쳐 기존 values를 구성한다. DB 자체를 제거하는 작업은 하위 페이지의 활성 셀도 지우므로 이동과 구별한다.

## 조회 최적화

[records.cjs](../../../src/electron/records.cjs)는 노트 목록과 본문을 분리해 조회한다. 기존 v2 프로필은 첫 실행에 링크 블록 전용 부분 인덱스 `blocks_page_links`를 추가한다. 이 인덱스 자체는 버전에 영향을 주지 않는다. 다른 화면의 부분 조회는 향후 계획이다.

| 화면 | 후보 조회와 인덱스 |
|---|---|
| 달력 | events_calendar로 시작일이 조회 종료일 이하인 일반 일정을 찾고, 종료일 또는 시작일이 조회 시작일 이상인지 확인한다. 긴 종일 일정도 포함한다. |
| 반복 일정 | 초기에는 모든 반복 원본과 예외를 함께 읽어 기존 expandEvents를 사용한다. 범위 밖에서 안으로 이동한 회차와 날짜가 해제된 회차를 보존한다. 규모가 커지면 예외의 실제 시작·종료일을 별도로 색인한다. |
| 미정 TODO | events_tasks로 날짜가 없는 일정의 완료 여부와 마감일을 조회한다. 반복 예외의 미정 항목도 합친다. |
| 문서 (적용) | 전체 페이지 메타데이터를 읽고 블록은 선택한 page_id로만 조회한다. 역링크는 blocks_page_links로 찾고 [검색과 백업](data.md#노트-본문-지연-로딩)은 별도 경로를 사용한다. |
| 표·보드 | cells_filter로 속성값을 찾는다. 미입력 상태도 기본 그룹에 보이도록 자식 페이지에서 LEFT JOIN한다. 숫자 문자열 정렬과 한국어 비교는 기존 비교기를 유지한다. |

기존 전체 배열을 사용하는 홈, 위젯, 알림, 백업에 화면 범위 데이터만 넘기지 않는다. 전환 전후 동일한 3천 문서 샘플에서 시작 시간, IPC 바이트, 월 조회와 한 블록 저장의 p95, DB 크기를 비교한다. EXPLAIN QUERY PLAN으로 실제 인덱스 사용을 확인한다. 노트 성능을 비교할 때는 앱 첫 화면, 노트 탭 진입, 다른 문서 열기를 따로 측정한다.

## 이관과 복구 기준

[Outlook 캐시](outlook-events.sql)는 신규 설치와 v1 이관 시 같은 트랜잭션에서 생성한다. 기존 v2는 시작 시 누락된 테이블을 추가한다. 초기 실험실의 event_json 형식은 한 트랜잭션에서 네 테이블로 변환하고 자동 조회를 끈다. 캐시 변환 시 기존 Moment 일정을 유지한다. 생성 실패 시 저장소 열기가 중단되며 원인 해결 후 다시 열어 재시도한다. [캐시와 백업 정책](data.md#outlook-일정-캐시)을 참고한다.

1. [메인 프로세스](../../../src/electron/records.cjs)가 user_version을 판별한다. 0은 렌더러의 기존 저장소 검증과 before-sqlite.json 백업을 거친다. 버전 정보가 없는 비어 있지 않은 records는 덮어쓰지 않는다.
2. v1은 BEGIN IMMEDIATE로 쓰기를 잠그고 읽기 전용 연결로 VACUUM INTO를 실행한다. 프로필에 before-v2-시각.sqlite를 만들어 WAL에 커밋된 변경까지 보관한다.
3. 같은 트랜잭션에서 v3 구조를 구성하고 [읽기 코드](../../../src/electron/record-codec.cjs)로 모든 경로와 직렬화된 값을 재구성한다. 원본과 한 값이라도 다르거나 foreign_key_check 또는 integrity_check가 실패하면 롤백한다. 성공 시에만 기존 records를 제거하고 v3 변경을 커밋한다.
4. v2는 VACUUM INTO로 before-v3-시각.sqlite를 만든 뒤 Outlook 캐시를 확인하고 트랜잭션에서 자동 분류 스키마를 설치한다. 실패하면 분류 스키마 변경을 롤백하고 v2를 유지한다. v3 재시작은 새 이관 사본을 만들지 않는다. DB 사본은 Outlook 캐시도 포함할 수 있으므로 .moment와 구별한다.
5. 이관 실패 시 원인을 해결한 후 다시 열어 재시도한다. 이전 버전으로 복구할 때는 앱을 종료하고 최신 DB와 WAL·SHM을 별도 보존한 뒤 백업 사본을 별도 프로필에서 검증한다. 이관 이후의 쓰기는 이관 전 백업에 포함되지 않는다.

백업 파일 형식은 v1을 유지한다. 전체 복원은 한 트랜잭션으로 교체하고 이관과 같은 왕복 검사 및 무결성 검사를 수행한다. 일반 편집에는 변경된 경로만 전송한다.

[스키마 테스트](../../../tests/docs/development/features/schema-v2.test.mjs)에서 제약조건과 ERD 키를, [저장소 테스트](../../../tests/electron/records.test.mjs)에서 WAL 이관·재시도·백업 복원을 확인한다.

```powershell
node --test tests/docs/development/features/schema-v2.test.mjs tests/electron/records.test.mjs
```
