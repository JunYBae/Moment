# Windows x64 패키징

## 로컬 빌드

현재 비공개 빌드는 서명과 업데이트 서명 검증을 끄고 자동 업데이트를 사용하지 않습니다. `momentUpdates`를 활성화하기 전에 Windows 코드 서명과 업데이트 서명 검증을 구성해야 합니다.

패키징 의존성의 보안 경고를 해결하기 위해 `electron-builder`를 27.0.0-alpha.17로 고정하고 `@electron/rebuild`에서 `node-gyp` 13.2.0을 사용합니다. 정식 버전으로 전환할 때는 재정의 없이도 `npm ls tar`와 `npm audit` 결과가 정상인지 확인하고 아래 빌드를 다시 검증합니다.

Node.js 24와 PowerShell을 사용합니다. 트레이에서 앱을 종료한 뒤 프로젝트 루트에서 아래 명령을 순서대로 실행합니다. 앞 단계가 실패하면 원인을 해결한 후 진행합니다.

```powershell
npm ci
npm test
npm run dist:win
.\scripts\stage-release.ps1
```

[패키지 설정](../../package.json)의 버전과 [릴리즈 노트](release-1.0.0.md)의 파일명이 일치해야 합니다. `dist:win`은 Vite 빌드 후 electron-builder를 실행하며 업로드하지 않습니다. `release/build/`에서 생성한 두 EXE와 설치형 블록맵, `latest.yml`을 [정리 스크립트](../../scripts/stage-release.ps1)가 검사합니다.

스크립트는 `release/v1.0.0/`에 파일을 복사하고 SHA-256을 대조합니다. 같은 이름의 폴더가 있으면 덮어쓰지 않습니다. 배포 시 [확인 목록](checklist.md)을 사용하세요.

## 비공개 운영

[Windows 워크플로](../../.github/workflows/windows-release.yml)는 공개된 JunYBae/Moment에 버전 태그가 푸시된 경우에만 패키징합니다. 비공개 저장소에서는 태그만으로 릴리즈 초안이 생성되지 않습니다. 로컬 빌드에는 업데이트 활성화 플래그가 없으며 무설치형도 업데이트를 조회하지 않습니다.

비공개 릴리즈를 만들 때는 버전 태그와 소스 커밋을 확인하고 두 EXE, 블록맵, `latest.yml`, `SHA256SUMS.txt`를 첨부합니다. 본문에는 해당 버전의 릴리즈 노트를 사용합니다.
