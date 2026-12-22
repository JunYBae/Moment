# Moment 작업 지침

Windows 일정·노트 앱 · Electron + React + Vite · SQLite · Node.js 24

## 필요한 문서만 읽기

- 작업 위치가 명확하면 해당 코드와 `tests/` 아래 같은 경로의 테스트부터 본다. 예를 들어 `src/renderer/features/events/recurrence.mjs`의 테스트는 `tests/renderer/features/events/recurrence.test.mjs`다. 모르면 [개발 색인](docs/development/README.md)에서 해당 행만 찾는다. 사용법은 [문서 색인](docs/README.md)을 참고한다.
- [코드·IPC·저장 규칙](docs/development/conventions.md) · [UI](docs/development/design-system.md) · [검증](docs/development/testing.md) · [설계 근거](docs/development/decisions/README.md) 중 필요한 부분만 읽는다. 문서와 실제 동작이 다르면 코드와 테스트로 확인한다.

## 구조

```text
Moment/
├── README.md                 한국어 소개·언어 선택
├── README.en.md              영어 소개·사용법
├── README.ja.md              일본어 소개·사용법
├── .github/workflows/        Windows CI·배포
├── docs/
│   ├── development/
│   │   ├── decisions/        설계 결정
│   │   └── features/         일정·저장·ERD
│   │       ├── erd-v3.md         SQLite v3 통합 ERD·백업·이관
│   │       ├── schema-v2.sql      Moment 기본 스키마
│   │       ├── shortcuts.sql      바로가기 그룹·카드·첨부 아이콘
│   │       ├── category-rules.sql 자동 분류 v3 이관
│   │       └── outlook-events.sql Outlook 연동 테이블
│   ├── guides/               사용법
│   ├── images/               화면 예시·확인 및 경고창
│   └── releases/             배포 절차·기록
├── public/                   아이콘·정적 파일
├── scripts/                  성능·배포 검증
│   └── benchmark-classification.mjs 분류·일괄 저장·Outlook 예시 부하 측정
├── tests/                    src의 하위 경로를 그대로 사용
│   ├── electron/             메인 프로세스·노트·위젯·Outlook 화면
│   │   ├── notes.e2e.mjs    임시 프로필에서 Electron 화면 테스트 실행
│   │   ├── notes.cjs        노트 메뉴·위젯·언어 전환·백업 복원 시나리오
│   │   ├── docs-screens.cjs    문서용 예시 데이터와 화면 촬영
│   │   ├── outlook-fixture.ps1  가상 COM 캘린더
│   │   ├── outlook.test.mjs     PowerShell 조회 검증
│   │   ├── language.test.cjs 번역 문구와 치환값 검증
│   │   ├── profile.test.cjs  실행 환경·시작 프로그램 등록 검증
│   │   ├── reminder.test.cjs 알림 시간·다시 알림·음량 검증
│   │   ├── records.test.mjs     저장·동기화·백업 검증
│   │   ├── widget-data.test.mjs 날짜별 일정·겹침·자정 경계 검증
│   │   ├── widget-editor.test.cjs 편집 창 배치·메뉴 검증
│   │   ├── widget-view.test.mjs 보기 전환·날짜 선택·일정 동작 검증
│   │   └── widget-window.test.cjs 창 위치·크기·접힘 검증
│   ├── renderer/
│   │   ├── features/         기능별 단위 테스트
│   │   └── shared/           공통 모듈 테스트
│   └── docs/development/features/  SQL 스키마·ERD 검증
├── src/
│   ├── electron/             main.cjs·preload.cjs·별도 창
│   │   ├── language.js       한국어·영어·일본어 공통 문구
│   │   ├── shortcuts.cjs    바로가기 경로 검증·열기
│   │   ├── profile.cjs       실행 환경·Windows 로그인 시 자동 실행
│   │   ├── records.cjs       SQLite 초기화·이관·본문 조회·저장 IPC
│   │   ├── record-codec.cjs  목록과 전체 백업의 데이터 변환
│   │   ├── record-writer.cjs 변경분 저장·블록 순서 유지
│   │   ├── widget.html       왼쪽 달력·오른쪽 일정 목록
│   │   ├── seasons/          위젯 상단 계절별 SVG
│   │   ├── widget.css        위젯 배치·좁은 창 대응
│   │   ├── widget.js         월간 달력·주간 및 작업주 시간표
│   │   ├── widget-data.mjs   날짜별 일정·시간 구간·종일 막대 계산
│   │   ├── widget-editor.cjs 위젯 일정·즐겨찾기 우클릭 메뉴와 편집·저장
│   │   ├── editor-preload.cjs 위젯 일정·바로가기 편집 창 전용 IPC
│   │   ├── reminder.html     알림창과 아이콘
│   │   ├── reminder-preload.cjs 테마·알림 수신과 닫기·다시 알림 IPC
│   │   ├── reminder-timing.js 다시 알림 시간 계산
│   │   ├── reminder.js       알림 카드·남은 시간·다시 알림·닫기
│   │   ├── reminder.css      알림창 테마와 배치
│   │   ├── notice-preload.cjs 위젯 경고창 전용 IPC
│   │   ├── widget-window.cjs 위젯 창 위치·크기·접힘 상태
│   │   ├── outlook.ps1       Outlook Classic 기본 캘린더 COM 조회
│   │   └── outlook.cjs       일정 변환·동기화·로컬 설정
│   └── renderer/             main.jsx
│       ├── app/              App.jsx
│       ├── components/       공통 UI
│       │   └── NoticeDialog.jsx  확인·경고창과 취소 처리
│       ├── features/
│       │   ├── calendar/     캘린더
│       │   │   ├── holidays.mjs 한국어 화면의 한국 공휴일 계산
│       │   │   ├── AllDayBar.jsx 종일 일정 막대·시작일 및 종료일 손잡이
│       │   │   ├── allDayLayout.mjs 종일 일정 배치·기간 미리보기
│       │   │   ├── useCalendarDrag.js 드래그·키보드 조절·취소 처리
│       │   │   └── dragTime.mjs 일정 겹침 배치·시간과 종일 기간 계산
│       │   ├── categories/   카테고리
│       │   │   ├── CategoryPicker.jsx 수동 지정·자동 분류 선택 표시
│       │   │   ├── CategoryManager.jsx 카테고리별 규칙 목록·편집
│       │   │   ├── rules.mjs 규칙 검사·우선순위 판정
│       │   │   ├── useClassification.js 자동 분류·일괄 저장
│       │   │   └── RuleSettings.jsx 규칙 편집·정렬
│       │   ├── events/       일정·반복
│       │   │   ├── WidgetEditor.jsx 위젯 일정 추가·수정 팝업
│       │   │   ├── categoryVisibility.mjs 캘린더·위젯 회차별 표시 필터
│       │   │   ├── recurrence.mjs 반복 회차·Outlook 표시 범위
│       │   │   ├── useEvents.js   로컬 일정 저장·통합 표시
│       │   │   └── useOutlook.js  연동 상태·동기화 주기
│       │   ├── home/         홈·잔디
│       │   ├── layout/       탐색·검색·TODO
│       │   │   ├── Sidebar.jsx        오늘·TODO 우클릭 메뉴·완료 목록 가상 스크롤
│       │   │   ├── Finder.jsx         통합 검색 결과 가상 스크롤·빠른 추가
│       │   │   ├── finder.worker.js   비동기 검색 요청 처리
│       │   │   └── finderSearch.mjs   검색 대상과 일치 조건
│       │   ├── notifications/ 알림
│       │   ├── notion/       노트·블록·DB
│       │   │   ├── ChecklistTransfer.jsx 체크리스트 선택·일괄 전송 팝업
│       │   │   ├── links.mjs          체크리스트 연결·중복 방지·완료 동기화
│       │   │   ├── NotionPage.jsx     문서 도구 모음·페이지 옵션·내보내기
│       │   │   ├── Outline.jsx        고정 목차 메뉴·본문 목차
│       │   │   ├── NotionBlocks.jsx   노트 편집기·슬래시 명령
│       │   │   ├── calloutImages.mjs  콜아웃 블록 삽입·복사·이동
│       │   │   ├── Notion.jsx         페이지 선택·본문 읽기 재시도
│       │   │   ├── notionPages.mjs    계층·본문 검증·검색
│       │   │   ├── NotionSidebar.jsx  페이지·검색·즐겨찾기 가상 스크롤
│       │   │   ├── usePageOrdering.js 드래그 위치·취소·키보드 정렬
│       │   │   └── sidebarTree.mjs    계층별 행 위치·표시 범위
│       │   ├── shortcuts/   바로가기·위젯 공용 편집창
│       │   │   ├── customIcon.mjs 이미지 첨부·128×128 PNG 변환
│       │   │   └── shortcuts.mjs 바로가기·아이콘 검증과 정렬
│       │   └── settings/     설정·실험실·백업
│       │       ├── themes.mjs          테마 목록·이전 사계절 설정 호환
│       │       ├── SettingsDialog.jsx 전체·언어 탭과 백업 진행 상태
│       │       └── backup.mjs         전체 백업 검증·이전 버전 호환
│       ├── shared/           날짜·저장 키
│       │   ├── i18n.mjs     렌더러 표시 언어와 지역 형식
│       │   └── records.mjs   노트 본문 지연 로딩·변경분 저장
│       └── styles/           CSS
└── package.json              명령·의존성·패키징
```

## 표시 언어와 화면 검증

- [언어 전환](docs/development/testing.md#표시-언어)은 전체·언어 탭에서 같은 설정을 사용한다. 사용자 입력과 우선순위 등 저장값은 유지한다. 위젯이 사용하는 `shared/date.mjs`와 `shared/i18n.mjs`는 Windows 패키지에 함께 포함한다.
- [언어별 백업 검증](docs/development/testing.md#언어별-내보내기와-복원)에서 복원 시점의 완료 기록, 첨부 원본, 내보내기 취소와 언어 전환 후 상태 문구를 확인한다.
- [페이지 옵션과 위젯](docs/development/testing.md#화면-변경)은 `page options stay`와 `widget fold`로 확인한다. 노트의 페이지 옵션이 목차보다 앞에서 클릭을 받아야 하며, 영어 위젯의 달력 전환 아이콘은 고정 버튼을 가리지 않아야 한다.

## Windows 자동 실행

[자동 실행 검증](docs/development/testing.md#windows-자동-실행)은 테스트용 계정에서 진행한다. `npm run build`는 기존 실행 파일을 갱신하지 않는다. `npm run dist:win`으로 만든 [win-unpacked 실행 파일](docs/releases/releasing.md#자동-실행-확인)을 사용한다.

## 캘린더

- [TODO 완료 목록](docs/development/testing.md#todo-완료-목록)은 Sidebar에서만 분리한다. 완료 시 기존 toggleEvent를 즉시 호출하고 저장·검색·노트 연결에 필요한 원본을 유지한다.

- [종일 일정 기간 조절](docs/development/testing.md#종일-일정-기간-조절)은 메인 작업주·주간·월간에서 실제 시작일과 종료일에만 손잡이를 표시한다. 양 끝 날짜를 포함해 최소 하루를 유지한다. 반복 회차는 `updateOccurrence`로 저장하고 Outlook 날짜는 읽기 전용으로 유지한다.

## 노트 로딩과 이동

- [페이지 이동](docs/development/testing.md#페이지-이동)은 `usePageOrdering.js`에서 놓는 위치를 판별하고 `notionPages.mjs`의 `reorderPage`에서 순서와 부모를 변경한다. 자손과 본문 링크의 ID를 유지하고 순환을 막는다. 이동 중 다른 페이지의 본문을 일괄 조회하지 않는다.

- 기존 SQLite 프로필은 시작 시 `loadIndex`로 목록과 연결 정보를 읽는다. 페이지를 열 때 `pageBlocks`로 해당 본문만 읽고 재선택 시 재사용한다. 사이드바와 역링크를 그릴 때 모든 페이지의 `blocks`에 접근하지 않는다.
- 통합 검색은 노트 제목·속성값만 전달한다. 페이지 객체를 펼치거나 통째로 복사하면 본문을 읽게 되므로 피한다.
- 노트 탭 검색·갤러리의 `pageText`와 전체 백업의 `load`는 [본문 조회 경로](docs/development/features/data.md#노트-본문-지연-로딩)와 구분한다. 열지 않은 페이지도 검색·백업·복원·삭제 되돌리기 대상이다.
- [화면 검증](docs/development/testing.md#화면-변경)에서 `lazy pages`와 `virtual sidebar`를 확인한다. [부하 비교](docs/development/testing.md#노트-로딩-측정)는 같은 예시 데이터로 첫 화면, 탭 진입, 페이지 전환을 따로 측정한다.

## 바로가기

- `shortcuts.sql`과 공용 `shortcuts.mjs`를 패키지에 포함한다. 위젯은 즐겨찾기 ID만 보내고 메인 프로세스가 현재 즐겨찾기 목록, 경로와 유형을 검사한다. 백업에는 경로와 표시 설정, 변환된 PNG 아이콘을 담는다. 연결 대상 파일과 첨부 원본은 제외한다.

## 자동 분류

- [자동 분류 부하 측정](docs/development/testing.md#자동-분류-부하-측정)은 임시 프로필에서 화면 응답, 규칙 판정, SQLite 저장과 Outlook 동기화를 구분한다.

- [저장 규칙](docs/development/features/data.md#자동-분류)에 따라 수동 지정을 보호하고 카테고리 삭제 시 연결된 모든 규칙을 같은 트랜잭션에서 정리한다. [v3 이관 SQL](docs/development/features/category-rules.sql)과 공용 rules.mjs를 패키지에 포함한다.

## Outlook Classic 연동

- [실행 경로](docs/development/electron.md#outlook-classic)와 [저장 규칙](docs/development/features/data.md#outlook-일정-캐시)을 함께 확인한다. COM은 기본 캘린더 읽기 전용이다. Moment에서 편집한 설정은 로컬에만 저장한다.
- PC 현지 날짜 기준 오늘과 앞뒤 15일씩 총 31일을 조회한다. 조회에서 빠진 원본은 범위 이탈일 수 있으므로 설정·완료 기록을 보존한다. 명시적으로 삭제·취소된 회차는 원래 날짜의 예외로 처리한다.
- 기존 기본 카테고리(초기 이름 **미지정**)를 재사용한다. 반복 일정의 설정은 공유하고 완료 여부는 회차별로 기록한다.
- 연동 정보, 일정, 사용자 설정, 회차별 완료 기록과 알림은 모두 `.moment`에서 제외한다. 연동 해제·전체 복원 시 삭제 범위와 [예시 데이터 테스트](docs/development/testing.md#outlook-연동)를 확인한다.

## 작업 절차

요청한 단계까지만 진행한다. 기존 이슈·PR은 이어서 작업한다. 최종 확인 요청이 있으면 합의한 시점에 멈춘다. 푸시, PR, 병합, [배포](docs/releases/releasing.md)는 구분한다.

1. **이슈** — `JunYBae/Moment`에서 중복을 확인한다. 한국어로 배경, 검증 가능한 체크리스트, 기대 효과를 적는다. 버그는 재현 조건과 실제·기대 동작을 포함한다. 기존 유형·영역 라벨을 붙인다. 개인정보는 제외하고 [보안 신고](SECURITY.md)는 비공개로 한다.
2. **브랜치** — `git status -sb`와 원격을 확인하고 다른 변경을 보존한다. 새 작업은 깨끗한 트리에서 `git switch main` → `git pull --ff-only origin main` 후 [feat/번호-설명 또는 fix/번호-설명](CONTRIBUTING.md)으로 분기한다.
3. **구현** — 기존 모듈을 재사용하고 변경 범위를 제한한다. IPC와 저장 키는 양쪽을 추적한다. DB 변경 시 [통합 ERD](docs/development/features/erd-v3.md)를 갱신하고 원본을 보존하며 이관·재시작·백업 복원을 검증한다. [schema-v2.sql](docs/development/features/schema-v2.sql), [outlook-events.sql](docs/development/features/outlook-events.sql), [category-rules.sql](docs/development/features/category-rules.sql), [shortcuts.sql](docs/development/features/shortcuts.sql)은 모두 실행 코드다.
4. **검증** — 버그는 재현 후 회귀 테스트를 추가한다. 단위 테스트는 `tests/**/*.test.cjs` 또는 `tests/**/*.test.mjs`에 두고 Electron 화면 테스트는 `tests/electron/notes.e2e.mjs`에서 실행한다. `node --test <파일>` 후 코드 변경은 `npm test`, `npm run build`로 확인한다. UI는 예시 데이터로 검증한다.
5. **문서** — 커밋 여부와 관계없이 개발 완료와 리뷰 수정 때마다 [문서 갱신 기준](docs/README.md#변경-후-갱신)을 적용한다. 구조 변경 시 위 트리도 맞춘다.
6. **커밋·푸시** — 이슈에 완료 항목, 브랜치, 변경·검증 결과와 남은 일을 반영한다. 관련 파일만 스테이징하고 `git diff --cached`와 `git diff --cached --check`를 검토한다. 예시 `feat(notes): 자동 목차 추가 (#16)`. 푸시 후 원격 커밋을 대조한다.
7. **PR·리뷰** — main 대상 PR에 이슈 라벨을 복사하고 변경 이유·검증 범위·호환성을 적는다. 완결은 `Closes #16`, 일부는 `Refs #16`으로 연결한다. 회귀·데이터 손실·리뷰 의견을 검토하고 최신 커밋의 [Windows CI](.github/workflows/ci.yml)를 확인한다.
8. **병합** — 요청받은 경우 검토한 커밋과 CI 통과를 확인해 병합 커밋을 만든다. 이슈 상태와 main CI를 확인한다. 해당 브랜치나 main에서 작업 트리가 깨끗하면 main으로 전환해 fast-forward로 동기화한다.

결과에는 변경점, 갱신 문서, 검증 결과와 미확인 범위, 해당하는 이슈·PR·커밋과 로컬 상태를 간결하게 남긴다.
