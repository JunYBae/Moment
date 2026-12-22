# Windows 배포

[**1.3.0 다운로드**](https://github.com/JunYBae/Moment/releases/tag/v1.3.0) · [릴리즈 노트](release-1.3.0.md) · [SHA-256](https://github.com/JunYBae/Moment/releases/download/v1.3.0/SHA256SUMS.txt)

[1.2.0](release-1.2.0.md)부터 미서명 설치형 EXE와 무설치형 ZIP을 제공합니다.

[1.1.0](release-1.1.0.md)은 무설치형 EXE를 제공했습니다. [1.0.0](release-1.0.0.md)은 이전 비공개 배포 기록입니다. 새 빌드에는 별도 태그와 릴리즈를 사용합니다.

## 1.3.1 개발 중

[1.3.1 릴리즈 노트 초안](release-1.3.1.md)에 1.3.0 이후 변경 사항을 기록합니다.

## 배포 절차

[빌드와 파일 검증](releasing.md) · [자동 실행 확인](releasing.md#자동-실행-확인) · [배포 확인 목록](checklist.md)

- 배포를 준비할 때 변경 범위에 따라 버전을 제안한다. 호환되는 오류 수정은 패치, 호환되는 기능 추가는 마이너, 기존 호환성을 깨는 변경은 메이저로 구분한다. 일반 기능 PR에서는 배포 버전을 임의로 올리지 않는다.
- 버전 확정 후 [패키지](../../package.json)와 [잠금 파일](../../package-lock.json)의 앱 버전, [변경 이력](../../CHANGELOG.md), 릴리즈 노트, 산출물 이름과 태그를 대조한다. DB 스키마 버전은 앱 버전과 별도로 관리한다.
- 공개된 태그를 덮어쓰지 않는다. 배포가 확인되면 README의 다운로드 링크와 이 색인을 갱신한다.
