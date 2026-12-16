<p align="center">
  <img src="public/moment.png" alt="모먼트" width="144">
</p>
<h1 align="center">Moment · 모먼트</h1>
<p align="center">할 일을 일정으로 옮기고, 그날의 문서와 연결하는 Windows 데스크톱 앱</p>
<p align="center">
  <a href="docs/releases/release-1.2.0.md"><img alt="Moment 1.2.0" src="https://img.shields.io/badge/Moment-1.2.0-78639f"></a>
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

[시작하기](#시작하기) · [홈과 일정](#홈과-일정) · [노트와 데이터베이스](#노트와-데이터베이스) · [위젯과 백업](#위젯과-백업) · [개발과 빌드](#개발과-빌드) · [문서와 라이선스](#문서와-라이선스)

![오늘 할 일, 다가오는 일정과 53주 활동 기록](docs/images/dashboard.jpg)

## 시작하기

### [Moment 1.2.0 다운로드 · Windows x64](https://github.com/JunYBae/Moment/releases/tag/v1.2.0)

| 사용 방식 | 릴리즈에서 받을 파일 |
| --- | --- |
| PC에 설치 | `Moment-Setup-1.2.0-x64.exe` |
| 설치 없이 실행 | `Moment-Windows-1.2.0-x64.zip` |

기존 사용자는 설정에서 전체 백업을 만든 뒤 트레이에서 앱을 종료하세요. ZIP은 새 폴더에 모두 압축 해제한 뒤 `Moment/모먼트.exe`를 실행하세요. 처음 실행하면 기존 기록을 SQLite v2로 이전합니다. 설치형과 무설치형은 같은 Windows 계정의 데이터를 공유합니다.

### [Code signing policy](CODE_SIGNING.md)

1.2.0 설치형과 무설치형은 **미서명**이며 자동 업데이트를 제공하지 않습니다. [릴리즈 안내](docs/releases/release-1.2.0.md)에 따라 같은 빌드의 SHA-256을 확인하세요. [개인정보 처리 안내](PRIVACY.md) · [보안 신고](SECURITY.md)

1. **Ctrl+Alt+M**으로 할 일을 입력하고 Enter를 누릅니다.
2. **캘린더 → TODO**에서 할 일을 시간표로 끌어 놓습니다. 월간 날짜 칸에 놓으면 종일 일정이 됩니다.
3. **홈**에서 오늘의 할 일을 체크하거나 다음 일정을 열어 수정합니다.

## 홈과 일정

홈에서 오늘 할 일과 마감, 앞으로 30일의 일정, 이번 주 진행률과 최근 문서를 확인합니다. 여러 날에 걸친 종일 일정을 완료하면 시작일부터 종료일까지 잔디가 채워집니다.

![작업주 시간표에서 사각 테두리로 표시한 오늘과 우선순위별 깃발](docs/images/workweek.png)

캘린더는 1일, 작업주, 주간, [월간 보기](docs/images/month.jpg)를 지원합니다. 사각 테두리로 오늘을 표시합니다. 홈과 캘린더에서 **높음**은 빨간 깃발, **낮음**은 파란 삼각 깃발로 구분합니다. **보통**이거나 우선순위를 지정하지 않으면 깃발 없이 제목만 표시합니다.

카테고리마다 색과 아이콘을 지정할 수 있습니다. **Ctrl+Shift+F**로 일정과 문서를 함께 검색합니다.

[일정 사용법](docs/guides/planner-guide.md) · [라이트 테마](docs/images/light.jpg) · [카테고리 편집](docs/images/categories.jpg)

## 노트와 데이터베이스

노트 탭에서 페이지를 만들고 제목 옆 아이콘을 눌러 [페이지별 이모지](docs/guides/notion.md#페이지-아이콘)를 지정할 수 있습니다. 본문에서 `./데이터베이스`를 입력하고 Enter를 누르면 [하위 데이터베이스](docs/guides/notion.md#데이터베이스)가 생성됩니다. **속성 관리**에서 열을 추가하거나 삭제할 수 있습니다. 체크리스트 항목을 TODO로 보내면 문서와 일정에서 완료 상태를 공유할 수 있습니다.

| 하위 페이지와 체크리스트 | 상태별 보드 |
| --- | --- |
| ![노트 편집](docs/images/notion-editor.jpg) | ![데이터베이스](docs/images/notion-board.jpg) |

강조 상자에 이미지를 붙여넣고 크기를 조절하거나, `/목차`로 제목 1~3을 따라 이동할 수 있습니다. [문서 사용법](docs/guides/notion.md)에서 하위 페이지, 데이터베이스 보기와 Markdown 내보내기를 확인하세요.

## 위젯과 백업

<p align="center"><img src="docs/images/widget-month.png" width="540" alt="월간 바탕화면 위젯"></p>

[설정 창](docs/images/settings.jpg)의 왼쪽 탭에서 **전체**, **UI**, **위젯**, **알림**, **백업 및 복원**을 선택합니다. 전체에서는 모든 옵션을 스크롤해 볼 수 있습니다. 탭에 포커스가 있을 때 ↑·↓로 이동하고 Home·End로 처음과 끝을 선택합니다.

왼쪽 메뉴 하단의 설정 버튼 위에서 **위젯** 스위치를 켜거나 트레이에서 **위젯 열기**를 선택합니다. 위젯 상단에서 항상 위 고정, 불투명도 조절, 접기와 펼치기를 사용할 수 있습니다. 설치판에서는 `Ctrl+Alt+W`로 위젯을 표시하거나 숨깁니다.

창을 닫아도 트레이에서 실행 중이면 알림을 받을 수 있습니다. 완전히 종료하려면 트레이 아이콘에서 **종료**를 선택합니다.

일정과 문서, 설정, 첨부 원본은 PC에 저장됩니다. 다른 컴퓨터로 옮길 때는 **설정 → 백업 및 복원**에서 `.moment` 파일을 만드세요. 불러오면 대상 PC의 현재 데이터가 교체됩니다. [백업과 복원](docs/guides/media-guide.md)

## 개발과 빌드

Node.js 24와 npm을 설치한 후 프로젝트 루트에서 실행합니다.

```powershell
npm ci
npm run dev
```

| 명령 | 결과 |
| --- | --- |
| `npm test` | Node 테스트와 [Electron 화면 자동화](docs/development/testing.md#화면-변경) 실행 |
| `npm run test:unit` | Electron을 띄우지 않고 로직과 SQLite 검증 |
| `npm run test:electron` | 노트 화면 자동화만 실행 |
| `npm audit` | 개발 도구를 포함한 의존성의 보안 경고 확인 |
| `npm run build` | Vite 렌더러를 `dist/`에 생성 |
| `npm start` | 마지막으로 빌드한 화면을 Electron에서 실행 |
| `npm run dist:win` | 설치형과 무설치형 원본 폴더를 `release/build/`에 생성 |
| `pwsh -File scripts/stage-release.ps1` | 설치형 EXE, 무설치형 ZIP, SHA-256 목록과 릴리즈 노트를 버전별로 정리 |

개발 실행과 로컬 빌드 미리보기는 **Moment Dev** 프로필을 공유합니다. 설치형과 동시에 실행할 수 있습니다. 개발용 빠른 추가는 **Ctrl+Alt+Shift+M**입니다. 다른 개발 창이 트레이에 남아 있다면 종료하고 다시 실행하세요.

[Dependabot](.github/dependabot.yml)은 매주 월요일 오전 9시(한국 시간)에 npm 패키지와 GitHub Actions의 새 버전을 확인합니다. 업데이트 PR은 [Windows CI](.github/workflows/ci.yml) 결과를 검토한 뒤 병합합니다.

## 문서와 라이선스

[문서 색인](docs/README.md) · [기능별 코드 지도](docs/development/README.md) · [배포 절차](docs/releases/releasing.md) · [1.2.0 릴리즈 노트](docs/releases/release-1.2.0.md)

[변경 이력](CHANGELOG.md) · [기여 방법](CONTRIBUTING.md) · [오픈소스 고지](THIRD_PARTY_NOTICES.md)

앱 코드는 [ISC](LICENSE)를 따릅니다. 편집기 관련 고지는 [BlockNote 안내](public/blocknote-notice.txt)에 있습니다. 의존성 범위와 실제 설치 버전은 [package.json](package.json)과 [package-lock.json](package-lock.json)을 확인하세요.
