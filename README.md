<p align="center">
  <img src="public/moment.png" alt="모먼트" width="144">
</p>
<h1 align="center">Moment · 모먼트</h1>
<p align="center">할 일을 일정으로 옮기고, 그날의 문서와 연결하는 Windows 데스크톱 앱</p>
<p align="center">
  <a href="docs/releases/release-1.0.0.md"><img alt="Moment 1.0.0" src="https://img.shields.io/badge/Moment-1.0.0-78639f"></a>
  <a href="LICENSE"><img alt="ISC" src="https://img.shields.io/badge/License-ISC-655596"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-0078D4">
  <a href=".github/workflows/windows-release.yml"><img alt="CI 공개 태그 전용" src="https://img.shields.io/badge/CI-public%20tags%20only-49628d"></a>
</p>
<p align="center">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-27374D?logo=electron">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-24354A?logo=react">
  <img alt="BlockNote" src="https://img.shields.io/badge/BlockNote-0.57-7460AC">
  <img alt="Mantine" src="https://img.shields.io/badge/Mantine-9-1971C2">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-6648C4?logo=vite">
</p>

## 목차

[시작하기](#시작하기) · [홈과 일정](#홈과-일정) · [문서와 데이터베이스](#문서와-데이터베이스) · [위젯과 백업](#위젯과-백업) · [개발과 빌드](#개발과-빌드) · [문서와 라이선스](#문서와-라이선스)

![오늘 할 일, 다가오는 일정과 53주 활동 기록](docs/images/dashboard.jpg)

## 시작하기

Windows x64에서 설치하려면 `Moment-Setup-1.0.0-x64.exe`를, 설치 없이 실행하려면 `Moment-Portable-1.0.0-x64.exe`를 사용합니다. 두 파일은 [로컬 빌드](#개발과-빌드)로 만들 수 있습니다. 비공개 빌드는 수동으로 업데이트합니다.

1. **Ctrl+Alt+M**으로 할 일을 입력하고 Enter를 누릅니다.
2. **캘린더 → TODO**에서 할 일을 시간표로 끌어 놓습니다. 월간 날짜 칸에 놓으면 종일 일정이 됩니다.
3. **홈**에서 오늘의 할 일을 체크하거나 다음 일정을 열어 수정합니다.

## 홈과 일정

홈에서 오늘 할 일과 마감, 앞으로 30일의 일정, 이번 주 진행률과 최근 문서를 확인합니다. 여러 날에 걸친 종일 일정을 완료하면 시작일부터 종료일까지 잔디가 채워집니다.

![작업주 시간표와 오늘 날짜의 강조 막대](docs/images/workweek.png)

캘린더는 1일, 작업주, 주간, 월간 보기를 지원합니다. 카테고리마다 색과 아이콘을 지정할 수 있습니다. **Ctrl+Shift+F**로 일정과 문서를 함께 검색합니다.

[일정 사용법](docs/guides/planner-guide.md) · [라이트 테마](docs/images/light.jpg) · [카테고리 편집](docs/images/categories.jpg)

## 문서와 데이터베이스

노션 탭에서 페이지를 만들고 `/`로 블록을 추가합니다. 체크리스트 항목을 TODO로 보내면 문서와 일정에서 완료 상태를 공유할 수 있습니다.

| 하위 페이지와 체크리스트 | 상태별 보드 |
| --- | --- |
| ![문서 편집](docs/images/notion-editor.jpg) | ![데이터베이스](docs/images/notion-board.jpg) |

[문서 사용법](docs/guides/notion.md)에서 하위 페이지, 데이터베이스 보기와 Markdown 내보내기를 확인하세요.

## 위젯과 백업

<p align="center"><img src="docs/images/widget-month.png" width="540" alt="월간 바탕화면 위젯"></p>

창을 닫아도 트레이에서 실행 중이면 알림을 받을 수 있습니다. 완전히 종료하려면 트레이 아이콘에서 **종료**를 선택합니다.

일정과 문서, 설정, 첨부 원본은 PC에 저장됩니다. 다른 컴퓨터로 옮길 때는 **설정 → 전체 백업**에서 `.moment` 파일을 만드세요. 불러오면 대상 PC의 현재 데이터가 교체됩니다. [백업과 복원](docs/guides/media-guide.md)

## 개발과 빌드

Node.js 24와 npm을 설치한 후 프로젝트 루트에서 실행합니다.

```powershell
npm ci
npm run dev
```

| 명령 | 결과 |
| --- | --- |
| `npm test` | Node 테스트 실행 |
| `npm run build` | Vite 렌더러를 `dist/`에 생성 |
| `npm start` | 마지막으로 빌드한 화면을 Electron에서 실행 |
| `npm run dist:win` | 설치형과 무설치형을 `release/build/`에 생성 |

예전 UI가 보이면 트레이에서 실행 중인 모먼트를 종료한 뒤 `npm run dev`를 실행합니다. 앱은 한 번에 한 인스턴스만 실행하며, 개발 서버는 `127.0.0.1:5173`을 사용합니다. 실행 직후 **홈**을 선택해 대시보드를 확인하세요.

## 문서와 라이선스

[문서 색인](docs/README.md) · [기능별 코드 지도](docs/development/README.md) · [배포 절차](docs/releases/releasing.md) · [1.0.0 릴리즈 노트](docs/releases/release-1.0.0.md)

앱 코드는 [ISC](LICENSE)를 따릅니다. 편집기 관련 고지는 [BlockNote 안내](public/blocknote-notice.txt)에 있습니다. 의존성 범위와 실제 설치 버전은 [package.json](package.json)과 [package-lock.json](package-lock.json)을 확인하세요.
