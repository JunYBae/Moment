<p align="center">
  <img src="public/moment.png" width="112" alt="Moment">
</p>
<h1 align="center">Moment</h1>
<p align="center">
  <strong>할 일에서 일정으로, 일정에서 노트로.</strong><br>
  계정 가입이나 클라우드 동기화 없이 업무 일정과 노트를 내 PC에 저장하는 Windows 앱
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/tag/v1.3.1"><img alt="Release 1.3.1" src="https://img.shields.io/badge/Release-1.3.1-B47C55"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-607C87">
  <a href="https://github.com/JunYBae/Moment/actions/workflows/ci.yml"><img alt="Windows CI" src="https://github.com/JunYBae/Moment/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="License ISC" src="https://img.shields.io/badge/License-ISC-827064"></a>
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Setup-1.3.1-x64.exe"><strong>설치형 다운로드</strong></a>　·　
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Windows-1.3.1-x64.zip"><strong>무설치 ZIP 다운로드</strong></a>
  <br><a href="CODE_SIGNING.md">Code signing policy</a>
</p>
<p align="center"><strong>한국어</strong> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a></p>

![오늘 할 일과 다가오는 일정, 최근 문서와 활동 기록](docs/images/readme/dashboard.jpg)

<p align="center"><em>Moment 1.3.1 · 샌드 테마 · 예시 데이터</em><br><a href="#새로운-기능">1.3.1 새 기능 보기</a></p>

<p align="center">
  <a href="#기록은-어디에-저장되나요">저장과 보안</a>　·　<a href="#시작하기">시작하기</a>　·　<a href="#홈과-일정">일정</a>　·　<a href="#노트와-데이터베이스">노트</a>　·　<a href="#바탕화면-위젯">위젯</a>　·　<a href="#개발과-빌드">개발</a>
</p>

## 기록은 어디에 저장되나요?

일정과 할 일, 노트, 첨부 파일은 **내 Windows 계정의 `%APPDATA%\moment` 폴더**에 저장됩니다. Moment는 이 기록을 자체 서버로 보내지 않습니다.

| 💻 내 PC에 저장 | 📝 오프라인 작성 | 🔑 가입 없이 시작 |
| :--- | :--- | :--- |
| 설치형과 무설치형이 같은 기록을 사용합니다. | 인터넷 연결 없이 일정과 회의록을 작성하고 조회할 수 있습니다. | 별도 Moment 계정이나 클라우드 연결이 필요 없습니다. |

> [!IMPORTANT]
> **회사 PC에서 사용하기 전에**<br>
> v1.3.1 설치형과 무설치형은 모두 미서명입니다. 사내 소프트웨어 실행 정책과 업무 자료의 로컬 저장 허용 여부를 확인하세요.

<details>
<summary><strong>IT·보안 담당자용 안내</strong>　외부 통신, Outlook 연동, 백업과 삭제</summary>

| 항목 | 확인할 내용 |
| --- | --- |
| 외부 통신 | 자체 분석 서버나 자동 업데이트 조회를 사용하지 않습니다. 웹 링크를 열거나 외부 콘텐츠를 불러오면 해당 사이트에 요청이 전달될 수 있습니다. |
| Outlook Classic | 직접 연결하면 PowerShell과 로컬 COM API로 기본 캘린더를 읽습니다. 참석자 목록과 본문은 가져오지 않습니다. Outlook의 서버 연결은 계정 설정을 따릅니다. |
| 화면 공유 | 알림과 위젯에 일정 제목과 시간이 표시될 수 있습니다. 화면 공유 전 표시 범위를 확인하세요. |
| 백업 | 전체 백업에는 첨부 원본이 포함됩니다. 회사에서 허용한 위치에 보관하세요. Outlook 연동 일정과 해당 일정의 메모는 제외됩니다. |
| 삭제 | 앱을 제거해도 로컬 기록과 별도 백업 파일이 남을 수 있습니다. |

[개인정보 처리 안내](PRIVACY.md) · [SHA-256 확인 방법](docs/releases/release-1.3.1.md) · [보안 신고](SECURITY.md)

</details>

## 시작하기

| 01　할 일 입력 | 02　시간 정하기 | 03　완료 표시 |
| --- | --- | --- |
| <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd>을 누르고 **주간 회의 준비**를 입력하세요. | 캘린더의 **TODO**에서 원하는 시간으로 끌어 놓으세요. | 준비를 마치면 **홈**에서 해당 일정을 체크하세요. |

<details>
<summary>처음 설치하거나 다른 PC로 옮길 때</summary>

- **무설치 ZIP**은 새 폴더에 모두 압축 해제한 뒤 `Moment/Moment.exe`를 실행하세요. ZIP이나 실행 폴더만 복사하면 기록은 옮겨지지 않습니다.
- **업데이트 전** 설정에서 전체 백업을 만들고 트레이에서 앱을 종료하세요. 첫 실행 시 SQLite v2 데이터를 백업하고 v3로 이전합니다. 자동 업데이트는 지원하지 않습니다.
- **다른 PC로 이전**하려면 설정에서 **백업 및 복원**을 열어 `.moment` 파일을 내보내세요. 복원하면 현재 기록이 교체됩니다. Outlook 연결 해제나 전체 복원 시 연동 일정의 로컬 메모·설정·완료 기록도 삭제됩니다.

**제거 방법**　트레이에서 Moment를 종료하세요. 설치형은 Windows 설정의 **앱 → 설치된 앱**에서 Moment를 제거하고, 무설치형은 압축을 푼 앱 폴더를 삭제하세요. 사용자 기록과 별도 백업은 남을 수 있습니다.

[백업과 복원](docs/guides/media-guide.md) · [Windows 로그인 시 자동 실행](docs/guides/planner-guide.md#자동-실행)

</details>

## 홈과 일정

**오늘 할 일을 정하고, 이번 주 빈 시간에 배치하세요.** 홈에서 다가오는 일정을 확인하고 캘린더에서 하루, 작업주, 주간, 월간 보기로 전환하세요. 오늘은 사각 테두리로, 높은 우선순위와 낮은 우선순위는 깃발로 구분합니다.

![작업주 시간표와 오늘 표시, 일정별 우선순위](docs/images/readme/workweek.png)

[TODO를 일정으로 옮기기](docs/guides/planner-guide.md#todo를-일정으로-배치하기) · [자동 분류](docs/guides/planner-guide.md#자동-분류) · [Outlook Classic 연동](docs/guides/planner-guide.md#outlook-일정)

<details>
<summary><strong>일정 알림</strong>　시작 전과 시작 시점의 알림 보기</summary>

| 일정 시작 전 | 일정 시작 시 |
| --- | --- |
| ![디자인 리뷰 사전 알림](docs/images/readme/reminder.png) | ![주간 프로젝트 회의 시작 알림](docs/images/readme/reminder-started.png) |

트레이에서 Moment가 실행 중이면 알림을 받을 수 있습니다. [반복과 알림 설정](docs/guides/planner-guide.md#반복과-알림)

</details>

## 노트와 데이터베이스

**회의록에 결정 사항을 적고, 후속 작업은 보드로 관리하세요.** 긴 노트는 `/목차`로 제목을 따라 이동하고, 관련 자료는 하위 페이지로 묶을 수 있습니다.

| 노트 · 워크숍 준비 | 데이터베이스 · 프로젝트 보드 |
| :---: | :---: |
| ![목차와 강조 상자가 있는 워크숍 노트](docs/images/readme/notion-editor.jpg) | ![예정, 진행 중, 완료로 나눈 프로젝트 보드](docs/images/readme/notion-board.jpg) |

[노트 사용법](docs/guides/notion.md) · [페이지 이동](docs/guides/notion.md#페이지-이동)

## 바탕화면 위젯

왼쪽 메뉴에서 설정 위의 **위젯** 스위치를 켜세요. 달력으로 한 달을 살펴보거나 목록으로 오늘 일정만 띄워 둘 수 있습니다. 항상 위 고정과 투명도도 조절할 수 있습니다.

<table>
<tr><th width="67%">월간 달력</th><th width="33%">오늘 일정</th></tr>
<tr><td><img src="docs/images/readme/widget-month-dots.png" alt="월간 달력과 선택한 날짜의 일정"></td><td><img src="docs/images/readme/widget-list.png" alt="목록형 위젯"></td></tr>
</table>

[위젯 설정과 사용법](docs/guides/planner-guide.md#바탕화면-위젯)

## 새로운 기능

**Moment 1.3.1** · 바로가기, 위젯 즐겨찾기와 일정 관리 개선

- **[바로가기](docs/guides/planner-guide.md#바로가기)** — 파일, 폴더, 웹 주소를 그룹으로 정리하고 즐겨찾기를 위젯에서 엽니다.
- **[캘린더](docs/guides/planner-guide.md#카테고리-숨기기)** — 카테고리별 일정을 숨기고 자동 분류 규칙을 적용하기 전에 변경 건수를 확인합니다.
- **[TODO](docs/guides/planner-guide.md#완료된-할-일)** — 완료한 항목을 다시 열고 삭제 직후 5초 동안 취소할 수 있습니다.
- **위젯** — 계절별 배경과 월간 일정의 점·제목 표시를 지원합니다.

| 바로가기 그룹 | 위젯 즐겨찾기 |
| :---: | :---: |
| ![그룹별로 정리한 바로가기](docs/images/readme/shortcuts.png) | ![왼쪽에 즐겨찾기가 있는 달력 위젯](docs/images/readme/widget-calendar-favorites.png) |

[전체 변경 이력](CHANGELOG.md) · [기능별 화면](docs/images/README.md)

## 개발과 빌드

**Electron** · React · BlockNote · Mantine · Vite · SQLite

Node.js 24와 npm을 설치한 후 프로젝트 루트에서 실행합니다. [테스트](tests)는 `src/`의 하위 구조를 따릅니다. [테스트 실행 방법](docs/development/testing.md)과 [노트 로딩 측정 결과](docs/development/testing.md#노트-로딩-측정)를 참고하세요.

```powershell
npm ci
npm run dev
```

<details>
<summary>테스트와 배포 명령 보기</summary>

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

</details>

## 문서와 라이선스

[문서 색인](docs/README.md) · [프로젝트 구조](AGENTS.md#구조) · [기능별 코드 지도](docs/development/README.md) · [배포 절차](docs/releases/releasing.md) · [1.3.1 릴리즈 노트](docs/releases/release-1.3.1.md)

[변경 이력](CHANGELOG.md) · [기여 방법](CONTRIBUTING.md) · [오픈소스 고지](THIRD_PARTY_NOTICES.md)

앱 코드는 [ISC](LICENSE)를 따릅니다. 편집기 관련 고지는 [BlockNote 안내](public/blocknote-notice.txt)에 있습니다. 의존성 범위와 실제 설치 버전은 [package.json](package.json)과 [package-lock.json](package-lock.json)을 확인하세요.
