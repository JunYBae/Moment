# Code signing policy

Moment 1.3.1의 Windows 설치형 및 무설치형은 **미서명**입니다. SignPath Foundation의 승인이나 인증서 발급을 받은 상태가 아닙니다. 자동 업데이트를 제공하지 않습니다. 배포 시 [공식 릴리즈](https://github.com/JunYBae/Moment/releases)에서 버전과 SHA-256을 대조하세요. 체크섬은 파일 일치 여부를 확인하며 게시자 신원을 인증하지 않습니다.

## Signing status and responsibilities

Moment 1.3.1 is unsigned. We intend to apply for the SignPath Foundation program. The following attribution will apply only to releases signed after approval.

> Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- Committer, reviewer and release approver — [JunYBae](https://github.com/JunYBae)
- [Privacy policy](PRIVACY.md) · [Security reports](SECURITY.md)

## 책임과 승인

- 소스 관리, 변경 검토 및 릴리즈 승인 담당은 저장소 소유자 [JunYBae](https://github.com/JunYBae)입니다. 외부 기여는 유지관리자가 검토합니다.
- 서명 도입 전에는 저장소와 서명 서비스의 다중 인증, 검토자와 승인자 권한을 확인합니다. 서명 요청마다 지정된 승인자가 소스, 태그, 빌드 이력, 대상 파일을 확인하고 직접 승인합니다.
- 서명 대상은 이 프로젝트에서 관리하는 코드로 검증 가능한 빌드에서 생성한 파일로 한정합니다. 타 프로젝트 바이너리를 자체 코드로 간주해 서명하지 않습니다.
- 향후 서명 도입 시 인증서 발급 주체와 게시자 정보를 이 문서와 릴리즈에 명시합니다. 서명 확인, 업데이트 검증과 설치 테스트를 마친 후에만 자동 업데이트를 별도로 활성화합니다.

[개인정보 처리 안내](PRIVACY.md) · [보안 신고](SECURITY.md)
