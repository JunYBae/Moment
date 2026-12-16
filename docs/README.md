# Moment 문서 색인

사용법과 개발 문서는 현재 소스 기준이다. 배포된 버전의 동작과 설치 조건은 [릴리즈 기록](releases/README.md)에서 확인한다.

| 목적 | 안내 |
| --- | --- |
| 앱 설치와 실행 | [시작하기](../README.md#시작하기) |
| 일정 배치, 반복, 알림, 위젯 | [홈과 캘린더](guides/planner-guide.md) |
| 글 작성, 페이지 관리, 일정 연결 | [노트](guides/notion.md) |
| 파일 첨부, PC 이전 | [백업과 복원](guides/media-guide.md) |
| 실제 화면 확인 | [기능별 화면](images/README.md) |
| 수정 위치와 테스트 찾기 | [개발 색인](development/README.md) |
| 개발 기준 | [코드 작성](development/conventions.md) · [화면 디자인](development/design-system.md) · [테스트](development/testing.md) · [설계 결정](development/decisions/README.md) |
| Windows 패키지 생성과 검증 | [배포](releases/README.md) |
| 데이터와 보안 | [개인정보 처리 안내](../PRIVACY.md) · [보안 신고](../SECURITY.md) |
| 배포 정책 | [Code signing policy](../CODE_SIGNING.md) · [오픈소스 고지](../THIRD_PARTY_NOTICES.md) |
| 프로젝트 참여 | [기여 방법](../CONTRIBUTING.md) · [변경 이력](../CHANGELOG.md) |

## 변경 후 갱신

개발과 검증을 마친 뒤, 리뷰에서 동작이 바뀐 뒤에 아래 표를 확인한다. 해당하는 문서를 코드와 함께 갱신한다.

| 변경 내용 | 갱신 대상 |
| --- | --- |
| 사용법, 옵션, 화면 | 해당 가이드와 [README](../README.md)의 관련 설명. 달라진 화면만 예시 데이터로 촬영해 [이미지 색인](images/README.md)과 본문에 반영 |
| 코드 위치, 테스트, 실행 경계 | [개발 색인](development/README.md)과 해당 기술 문서. 폴더·진입점 변경 시 [프로젝트 트리](../AGENTS.md#구조)도 확인 |
| 저장 형식, 백업 | [데이터 문서](development/features/data.md), [ERD](development/features/erd-v2.md), 이관·복구 기준과 이전 백업 호환성 |
| 장기적인 설계 선택 | [결정 기록](development/decisions/README.md)에 이유와 영향 기록 |
| 빌드, 설치, 배포 정책 | [배포 절차](releases/releasing.md)와 [체크리스트](releases/checklist.md). 이전 버전의 릴리즈 노트는 당시 기록으로 보존 |

추가·이동·삭제한 문서의 색인과 상대 링크를 확인한다. 변경한 예시 경로와 명령을 대조하고 문서 영향이 없다면 그 이유만 보고한다.
