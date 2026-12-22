# Windows x64 패키징

## 로컬 검증

Node.js 24와 PowerShell을 사용합니다. 프로젝트 루트에서 실행하고 한 단계라도 실패하면 중단합니다.

```powershell
npm ci
node scripts/release-check.cjs v1.3.1
npm audit
npm test
npm run dist:win
.\scripts\stage-release.ps1
```

[검사 스크립트](../../scripts/release-check.cjs)가 버전과 업데이트 설정을 검사하고 런타임 의존성의 라이선스를 수집합니다. [패키지 설정](../../package.json)은 업데이트 피드를 사용하지 않습니다. 업데이터와 서명 검증 비활성화 옵션을 다시 추가하지 마세요.

패키징 도구는 electron-builder 27.0.0-alpha.18로 고정했습니다. @electron/rebuild에서 node-gyp 13.2.0을 사용합니다. plist 6.0.1은 이름 있는 내보내기를 제공하므로 [빌드 전용 모듈](../../scripts/plist-compat/index.mjs)에서 기존 도구의 기본 가져오기를 지원합니다. 빌드 도구가 새 API를 지원하면 이 모듈과 plist 재정의를 함께 제거합니다. 정식 버전으로 전환할 때는 재정의 없이 npm ls tar, npm audit 및 두 패키지를 다시 검증합니다.

[정리 스크립트](../../scripts/stage-release.ps1)는 고지 파일과 버전을 확인한 뒤 설치형 EXE를 복사하고 win-unpacked 전체를 Moment 폴더 아래 ZIP으로 묶어 두 파일의 SHA-256을 계산합니다. 기존 버전 폴더를 덮어쓰지 않습니다. **release/v1.3.1/** 안의 설치형, 무설치형, SHA256SUMS.txt만 배포합니다. 같은 폴더의 Markdown은 본문용입니다. 빌드 중간 폴더에는 과거 파일이나 블록맵이 남을 수 있으므로 통째로 업로드하지 마세요.

## 자동 실행 확인

1. 실행 중인 Moment를 트레이에서 **종료**합니다. 창만 닫으면 기존 프로세스가 남아 이전 화면이 다시 열릴 수 있습니다.
2. 프로젝트 루트에서 `npm run dist:win`을 실행합니다. 위의 로컬 검증에서 동일한 소스를 이미 패키징했다면 이 단계는 생략합니다. `npm run build`는 `dist/`만 갱신하므로 기존 실행 파일에 변경 사항이 반영되지 않습니다.
3. `release/build/win-unpacked/Moment.exe`를 실행합니다. 설치 없이 **설정 → 전체** 맨 위에서 [Windows 로그인 시 자동 실행](../images/startup.png)을 확인할 수 있습니다. 버전 번호가 같아도 기능 추가 전에 만든 실행 파일이라면 다시 패키징해야 합니다.
4. [로그인 동작 검증](../development/testing.md#windows-자동-실행)은 테스트 계정에서 진행합니다. 자동 실행은 켤 때 사용한 파일 경로를 등록하므로 검증 후에는 끄고, 실제로 사용할 설치 경로나 ZIP 폴더에서 다시 켭니다.

## GitHub 초안

[Windows 워크플로](../../.github/workflows/windows-release.yml)는 `release/1.3.1` 형식의 브랜치에서 패키지를 검증합니다. 비공개 검증 중에는 태그를 만들지 않습니다. [설치 테스트](../../scripts/test-windows-install.ps1)는 GitHub가 제공하는 일회용 Windows 환경에서 새 설치, 실행, 제거와 재설치, ZIP 해제 후 모든 파일의 해시와 무설치형 실행을 확인합니다.

아티팩트 업로드와 릴리즈 초안 작성은 공개된 JunYBae/Moment에 새 버전 태그를 푸시한 경우에만 실행합니다.

1. 읽기 권한으로 태그와 잠금 파일, 보안 감사, 테스트, 패키징을 검증합니다. 높은 등급 이상의 보안 경고가 있으면 중단합니다.
2. 별도 작업이 같은 실행의 아티팩트를 내려받아 SHA-256을 다시 계산합니다. 이 작업에만 릴리즈 쓰기 권한을 주며 소스 코드나 빌드 스크립트를 실행하지 않습니다.
3. 초안을 만든 뒤 담당자가 [확인 목록](checklist.md)을 검토합니다. 자동 게시는 하지 않습니다.

## 서명 도입 전제

[Code signing policy](../../CODE_SIGNING.md)를 따릅니다. 서명 적용 시에는 최종 서명된 파일에서 체크섬을 다시 만들고 설치 및 업데이트 경로를 검증해야 합니다. 1.3.1은 SignPath에 연결하지 않습니다.
