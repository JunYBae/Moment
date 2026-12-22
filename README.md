<p align="center">
  <strong>한국어</strong> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a>
</p>

<p align="center">
  <img src="public/moment.png" alt="Moment" width="144">
</p>
<h1 align="center">Moment</h1>
<p align="center">할 일을 일정으로 옮기고 그날의 문서와 연결해 내 PC에 저장하는 Windows 데스크톱 앱</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/tag/v1.3.0"><img alt="Moment 1.3.0" src="https://img.shields.io/badge/release-1.3.0-78639f"></a>
  <a href="LICENSE"><img alt="ISC" src="https://img.shields.io/badge/License-ISC-655596"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-0078D4">
  <a href=".github/workflows/ci.yml"><img alt="Windows CI" src="https://img.shields.io/badge/CI-PR%20%2B%20main-49628d"></a>
</p>
<p align="center">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-27374D?logo=electron">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-24354A?logo=react">
  <img alt="BlockNote" src="https://img.shields.io/badge/BlockNote-0.57-7460AC">
  <img alt="Mantine" src="https://img.shields.io/badge/Mantine-9-1971C2">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-6648C4?logo=vite">
</p>

## 목차

[시작하기](#시작하기) · [홈과 일정](#홈과-일정) · [일정 알림](#일정-알림) · [Outlook Classic](#outlook-classic-연동) · [노트와 데이터베이스](#노트와-데이터베이스) · [위젯과 백업](#위젯과-백업) · [개발과 빌드](#개발과-빌드) · [문서와 라이선스](#문서와-라이선스)

![오늘 할 일, 다가오는 일정과 53주 활동 기록](docs/images/dashboard.jpg)

## 시작하기

Moment 1.3.0은 한국어·영어·일본어, Outlook Classic 연동과 일정 자동 분류를 지원합니다.

### [Moment 1.3.0 다운로드 · Windows x64](https://github.com/JunYBae/Moment/releases/tag/v1.3.0)

| 사용 방식 | 릴리즈에서 받을 파일 |
| --- | --- |
| PC에 설치 | [`Moment-Setup-1.3.0-x64.exe`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Setup-1.3.0-x64.exe) |
| 설치 없이 실행 | [`Moment-Windows-1.3.0-x64.zip`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Windows-1.3.0-x64.zip) |

기존 사용자는 설정에서 전체 백업을 만든 뒤 트레이에서 앱을 종료하세요. ZIP은 새 폴더에 모두 압축 해제한 뒤 `Moment/Moment.exe`를 실행하세요. 첫 실행 시 기존 SQLite v2 데이터를 백업하고 v3로 이전합니다. 설치형과 무설치형은 같은 Windows 계정의 데이터를 공유합니다.

### [Code signing policy](CODE_SIGNING.md)

1.3.0 설치형과 무설치형은 **미서명**이며 자동 업데이트를 제공하지 않습니다. [릴리즈 안내](docs/releases/release-1.3.0.md)에 따라 같은 빌드의 SHA-256을 확인하세요. [개인정보 처리 안내](PRIVACY.md) · [보안 신고](SECURITY.md)

1. **Ctrl+Alt+M**으로 할 일을 입력하고 Enter를 누릅니다.
2. **캘린더 → TODO**에서 할 일을 시간표로 끌어 놓습니다. 월간 날짜 칸에 놓으면 종일 일정이 됩니다.
3. **홈**에서 오늘의 할 일을 체크하거나 다음 일정을 열어 수정합니다.

**1.3.1 개발 버전**에서 완료한 TODO는 하단 [완료된 할 일](docs/guides/planner-guide.md#완료된-할-일)에 모입니다. 펼쳐서 체크를 해제하면 진행 목록으로 돌아갑니다. 오늘과 TODO 목록에서 항목을 [우클릭](docs/images/task-menu.png)하면 수정과 삭제 메뉴가 열립니다.

### Windows 로그인 시 자동 실행

**1.3.0부터 지원합니다.** 설치형과 ZIP 무설치형에서 **설정 → 전체 → Windows 로그인 시 자동 실행**을 켜면 다음 로그인부터 Moment 창이 열립니다. 기본값은 꺼짐입니다. ZIP 폴더를 옮겼다면 새 위치에서 다시 켜세요. [설정 화면과 사용법](docs/guides/planner-guide.md#자동-실행)

## 홈과 일정

홈에서 오늘 할 일과 마감, 앞으로 30일의 일정, 이번 주 진행률과 최근 문서를 확인합니다. 여러 날에 걸친 종일 일정을 완료하면 시작일부터 종료일까지 잔디가 채워집니다. **설정 → UI → 강조색**에서 [홈 상단의 원과 주변 빛 색상](docs/guides/planner-guide.md#홈-강조색-변경)을 바꿀 수 있습니다.

![작업주 시간표에서 사각 테두리로 표시한 오늘과 우선순위별 깃발](docs/images/workweek.png)

작업주·주간·월간 보기에서 [종일 일정의 양쪽 끝](docs/guides/planner-guide.md#종일-일정-기간-조절)을 끌어 시작일과 종료일을 바꿀 수 있습니다. 막대 가운데를 끌면 기간을 유지한 채 이동합니다.

캘린더는 1일, 작업주, 주간, [월간 보기](docs/images/month.jpg)를 지원합니다. 사각 테두리로 오늘을 표시합니다. 홈과 캘린더에서 **높음**은 빨간 깃발, **낮음**은 파란 삼각 깃발로 구분합니다. **보통**이거나 우선순위를 지정하지 않으면 깃발 없이 제목만 표시합니다.

카테고리마다 색과 아이콘을 지정할 수 있습니다. 카테고리가 많으면 캘린더 왼쪽 목록 위에서 마우스 휠로 스크롤하세요. **Ctrl+Shift+F**로 일정·TODO와 문서 제목·속성값을 함께 검색합니다. 노트 본문은 노트 탭에서 **Ctrl+K**로 검색하세요.

[일정 사용법](docs/guides/planner-guide.md) · [라이트 테마](docs/images/light.jpg) · [카테고리 편집](docs/images/categories.jpg)

### 일정 알림

시간을 지정한 일정은 시작 전과 시작 시에 알림을 받을 수 있습니다. **설정 → 알림 → 알림 테스트**에서 팝업 위치와 소리를 확인하세요. 열려 있는 알림에도 테마와 강조색 변경이 바로 반영됩니다.

| 사전 알림 | 시작 알림 |
| --- | --- |
| ![시작 10분 전 알림](docs/images/reminder.png) | ![일정 시작 안내](docs/images/reminder-started.png) |

메인 창을 닫아도 트레이에서 실행 중이면 알림이 표시됩니다. 완전히 종료하려면 트레이 아이콘에서 **종료**를 선택하세요. [다시 알림과 팝업 설정](docs/guides/planner-guide.md#일정-알림)

## Outlook Classic 연동

Windows용 Moment에서 **설정 → 실험실 → Outlook Classic 연동**을 누르면 Outlook Classic의 기본 캘린더를 읽습니다. 조회 범위는 **오늘을 기준으로 앞뒤 15일씩 총 31일**입니다. 취소된 회의는 제외합니다.

- **Outlook에서** 제목, 장소, 날짜, 시간, 반복 규칙을 수정하거나 일정을 삭제합니다. 반복 일정에서 한 회차만 삭제하거나 취소하면 다음 동기화 후 그 회차만 사라집니다.
- **Moment에서** 자동 분류 규칙이 적용되지 않은 새 일정은 기존 기본 카테고리(초기 이름 **미지정**)에 표시됩니다. 반복 일정은 카테고리와 메모 등 설정을 공유하고 완료 여부는 회차별로 기록합니다.
- **자동 동기화**는 기본적으로 앱을 시작할 때, 날짜가 바뀔 때, 그리고 5분마다 실행됩니다. 변경 내용을 바로 확인하려면 [실험실](docs/images/outlook.jpg)에서 **지금 동기화**를 누르고 마지막 동기화 시각을 확인하세요.

[연동 방법과 문제 해결](docs/guides/planner-guide.md#outlook-일정) · [백업 제외 범위](docs/guides/media-guide.md#다른-pc로-이전하기)

## 노트와 데이터베이스

[문서 삭제 확인창](docs/guides/notion.md#페이지-만들기)에서 문서명과 함께 삭제되는 하위 페이지 수를 확인할 수 있습니다. Esc를 누르면 취소됩니다.

사이드바에서 하위 페이지를 **페이지** 제목으로 끌면 최상위로 꺼낼 수 있습니다. 다른 페이지 가운데에 놓으면 그 아래로 이동합니다. [페이지 이동과 순서 변경](docs/guides/notion.md#페이지-이동)에서 놓는 위치별 동작을 확인하세요.

Windows 앱은 시작할 때 노트 목록을 먼저 읽고, 페이지를 열 때 해당 본문을 불러옵니다. 긴 사이드바는 화면에 보이는 항목과 주변 항목만 그립니다. **Ctrl+K**로 [열지 않은 페이지의 본문도 검색](docs/guides/notion.md#페이지-열기와-검색)할 수 있습니다.

[노트 글자색](docs/guides/notion.md#페이지-만들기)은 테마에 맞춰 밝기가 바뀝니다. 노트 탭에서 페이지를 만들고 제목 옆 아이콘을 눌러 [페이지별 이모지](docs/guides/notion.md#페이지-아이콘)를 지정할 수 있습니다. 본문에서 `./데이터베이스`를 입력하고 Enter를 누르면 [하위 데이터베이스](docs/guides/notion.md#데이터베이스)가 생성됩니다. **속성 관리**에서 열을 추가하거나 삭제할 수 있습니다. [콜아웃](docs/images/notion-callout.png) 첫 줄에서 바로 `###` 뒤에 스페이스를 눌러 제목을 만들거나 `/`로 표와 체크리스트를 추가할 수 있습니다. [체크리스트를 TODO로 보내기](docs/guides/notion.md#체크리스트를-일정과-연결하기)는 항목에 마우스를 올려 하나씩 보내거나 하단의 **체크리스트 가져오기**에서 여러 개를 선택할 수 있습니다. 일반 할 일은 문서와 완료 상태를 공유합니다.

| 하위 페이지와 체크리스트 | 상태별 보드 |
| --- | --- |
| ![노트 편집](docs/images/notion-editor.jpg) | ![데이터베이스](docs/images/notion-board.jpg) |

강조 상자에 이미지를 붙여넣고 크기를 조절하거나, `/목차`로 제목 1~3을 따라 이동할 수 있습니다. [페이지 옵션(…)](docs/images/note-options.png)을 열면 목차 위에서 페이지를 이동하거나 내보낼 수 있습니다. [문서 사용법](docs/guides/notion.md)에서 하위 페이지, 데이터베이스 보기와 Markdown 내보내기를 확인하세요.

## 바로가기

[바로가기](docs/guides/planner-guide.md#바로가기)에서 그룹 끝의 점선 **＋**로 폴더, 웹 주소, 파일을 등록하세요. 별을 누르면 상단에 고정됩니다. 바로가기 탭이나 위젯에서 즐겨찾기를 끌면 원래 그룹 순서를 유지하면서 위젯과 즐겨찾기 순서를 함께 바꿀 수 있습니다. 아이콘 줄 끝의 [점선 ＋](docs/images/shortcut-editor.png)로 5MB 이하의 PNG·JPG·WebP 이미지를 첨부할 수 있습니다. 원본 이미지를 옮겨도 아이콘은 유지됩니다. 백업에는 경로와 설정, 변환된 아이콘이 포함됩니다. 연결 대상 파일은 별도로 옮겨 주세요.

## 위젯과 백업

위젯 달력 상단의 그림과 색상은 표시 월에 따라 바뀝니다. 테마와 강조색을 변경해도 계절별 색상은 유지됩니다.

<p align="center"><img src="docs/images/widget-month-dots.png" width="540" alt="월간 바탕화면 위젯"></p>

[카테고리 관리의 눈 아이콘](docs/guides/planner-guide.md#카테고리-숨기기)으로 캘린더·오늘·TODO·위젯에서 해당 일정을 숨길 수 있습니다. 왼쪽 목록에는 카테고리가 회색으로 남고 알림은 유지됩니다.

[자동 분류](docs/guides/planner-guide.md#자동-분류)를 켜면 일반 일정, TODO, Outlook 일정에 처음 일치하는 규칙의 카테고리가 적용됩니다. 직접 선택한 카테고리는 유지됩니다. 다시 규칙에 따라 분류하려면 카테고리 메뉴에서 [반짝임 아이콘이 있는 자동 분류](docs/images/category-auto-picker.png)를 선택하고 저장하세요. [카테고리별 규칙](docs/images/category-linked-rules.png)을 편집하고 [기존 일정에 적용](docs/images/category-rule-preview.png)할 범위와 건수를 확인할 수 있습니다. 규칙을 끌면 [이동할 위치와 우선순위](docs/images/category-rule-order.png)를 미리 볼 수 있습니다.

**카테고리 관리**에서도 자동 분류를 켜거나 끈 뒤 **변경 사항 저장**을 누르면 설정에 반영됩니다. 규칙을 저장하거나 켠 뒤 [미리보기](docs/images/category-rule-offer.png)로 기존 일정의 변경 건수를 확인하거나 **나중에**를 선택할 수 있습니다.

[설정 창](docs/images/settings.jpg)의 왼쪽 탭에서 **전체**, **언어**, **UI**, **위젯**, **알림**, **자동 분류**, **백업 및 복원**, **실험실**을 선택합니다. 표시 언어는 [전체 탭과 언어 탭](docs/guides/planner-guide.md#표시-언어)에서 [한국어](docs/images/language-ko.png)(기본값), English, 日本語 중 선택합니다. 변경한 언어는 재시작 후에도 유지됩니다. 한국 공휴일은 한국어에서만 표시합니다. 탭에 포커스가 있을 때 ↑·↓로 이동하고 Home·End로 처음과 끝을 선택합니다.

오늘 목록에 마감 항목이 있으면 위젯 제목이 **오늘의 일정 · 마감**으로 바뀝니다. 목록 상단에서 [오늘 마감과 기한이 지난 미완료 항목](docs/guides/planner-guide.md#위젯에서-마감-확인하기)을 확인하고 바로 완료할 수 있습니다.

[위젯 도구 모음](docs/images/widget-header-en.png)의 보기 전환 아이콘으로 달력과 목록을 전환합니다. 월간 일정은 기본적으로 [점](docs/images/widget-month-dots.png)으로 표시됩니다. **설정 → 위젯**에서 제목 표시로 바꿀 수 있습니다.

캘린더형 위젯에서 [작업주](docs/images/widget-workweek.png)·[주간](docs/images/widget-week.png)·[월간](docs/images/widget-month.png)을 전환합니다. 왼쪽 달력에서 날짜를 선택하면 오른쪽에 그날의 일정이 표시됩니다. 작업주와 주간에서는 시간표로 일정을 확인할 수 있습니다. 위젯 하단의 **일정 및 할일 추가**를 누르면 [위젯 옆 팝업](docs/images/widget-editor.png)에서 시간 일정, 종일 일정 또는 날짜 없는 TODO를 등록할 수 있습니다. 위젯에서 일정을 우클릭하면 **수정** 또는 **삭제**를 선택할 수 있습니다. [삭제 확인창](docs/images/widget-notice.png)에서 메인 창을 열지 않고 삭제 범위를 확인하세요. [확인 및 경고창 모아보기](docs/images/README.md#확인-및-경고창)

왼쪽 메뉴 하단의 설정 버튼 위에서 **위젯** 스위치를 켜거나 트레이에서 **위젯 열기**를 선택합니다. 위젯 제목 표시줄에서 항상 위 고정, 불투명도 조절, 접기와 펼치기를 사용할 수 있습니다. 화면 아래쪽에서는 [표시줄 위로 달력이 펼쳐져](docs/images/widget-upward.png) 같은 자리에서 다시 접을 수 있습니다. 설치판에서는 `Ctrl+Alt+W`로 위젯을 표시하거나 숨깁니다.

일정과 문서, 설정, 첨부 원본은 PC에 저장됩니다. 다른 컴퓨터로 옮길 때는 **설정 → 백업 및 복원**에서 `.moment` 파일을 만드세요. 불러오면 대상 PC의 현재 데이터가 교체되고 백업 당시의 표시 언어가 적용됩니다. 언어 설정이 없는 이전 백업은 한국어로 열립니다. 기존 데이터를 보관하려면 [복원 전 확인창](docs/images/backup-keep.png)에서 **백업 저장**을 선택하세요. [백업과 복원](docs/guides/media-guide.md)

> **Outlook 관련 데이터는 백업되지 않습니다.** 연동을 해제하거나 전체 백업을 복원하면 해당 일정에 작성한 메모, 설정, 완료 기록도 삭제됩니다. 재연동하면 Outlook 원본만 다시 가져옵니다.

## 개발과 빌드

Node.js 24와 npm을 설치한 후 프로젝트 루트에서 실행합니다. [테스트](tests)는 `src/`의 하위 구조를 따릅니다. [테스트 실행 방법](docs/development/testing.md)과 [노트 로딩 측정 결과](docs/development/testing.md#노트-로딩-측정)를 참고하세요.

```powershell
npm ci
npm run dev
```

| 명령 | 결과 |
| --- | --- |
| `npm test` | Node 테스트와 [Electron 화면 자동화](docs/development/testing.md#화면-변경) 실행 |
| `npm run test:unit` | Electron을 띄우지 않고 로직·SQLite·Windows의 가상 Outlook 조회 검증 |
| `npm run test:electron` | 통합 검색·노트·위젯·Outlook 연동 화면을 예시 데이터로 검증 |
| `npm audit` | 개발 도구를 포함한 의존성의 보안 경고 확인 |
| `npm run build` | Vite 화면을 `dist/`에 생성합니다. 기존 `win-unpacked`는 그대로 유지됩니다. |
| `npm start` | 마지막으로 빌드한 화면을 Electron에서 실행 |
| `npm run dist:win` | 설치 파일과 `release/build/win-unpacked/Moment.exe`를 생성합니다. [자동 실행 확인 방법](docs/releases/releasing.md#자동-실행-확인) |
| `pwsh -File scripts/stage-release.ps1` | 설치형 EXE, 무설치형 ZIP, SHA-256 목록과 릴리즈 노트를 버전별로 정리 |

개발 실행과 로컬 빌드 미리보기는 **Moment Dev** 프로필을 공유합니다. 설치형과 동시에 실행할 수 있습니다. 개발용 빠른 추가는 **Ctrl+Alt+Shift+M**입니다. 다른 개발 창이 트레이에 남아 있다면 종료하고 다시 실행하세요.

[Dependabot](.github/dependabot.yml)은 매주 월요일 오전 9시(한국 시간)에 npm 패키지와 GitHub Actions의 새 버전을 확인합니다. 업데이트 PR은 [Windows CI](.github/workflows/ci.yml) 결과를 검토한 뒤 병합합니다.

## 문서와 라이선스

[문서 색인](docs/README.md) · [프로젝트 구조](AGENTS.md#구조) · [기능별 코드 지도](docs/development/README.md) · [배포 절차](docs/releases/releasing.md) · [1.3.0 릴리즈 노트](docs/releases/release-1.3.0.md)

[변경 이력](CHANGELOG.md) · [기여 방법](CONTRIBUTING.md) · [오픈소스 고지](THIRD_PARTY_NOTICES.md)

앱 코드는 [ISC](LICENSE)를 따릅니다. 편집기 관련 고지는 [BlockNote 안내](public/blocknote-notice.txt)에 있습니다. 의존성 범위와 실제 설치 버전은 [package.json](package.json)과 [package-lock.json](package-lock.json)을 확인하세요.
