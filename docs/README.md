# Moment 문서 색인

사용법과 개발 문서는 현재 소스 기준이다. 배포된 버전의 동작과 설치 조건은 [릴리즈 기록](releases/README.md)에서 확인한다.

| 목적 | 안내 |
| --- | --- |
| 프로젝트 소개 | [한국어](../README.md) · [English](../README.en.md) · [日本語](../README.ja.md) |
| 앱 설치와 실행 | [시작하기](../README.md#시작하기) |
| 표시 언어 | [한국어·영어·일본어 선택](guides/planner-guide.md#표시-언어) |
| TODO | [완료 목록 확인과 체크 해제](guides/planner-guide.md#완료된-할-일) |
| 카테고리 | [숨기기와 다시 표시](guides/planner-guide.md#카테고리-숨기기) |
| 자동 분류 | [규칙 순서와 수동 지정](guides/planner-guide.md#자동-분류) |
| Windows 로그인 시 자동 실행 | [켜기와 끄기](guides/planner-guide.md#자동-실행) |
| 일정 배치, 반복, 위젯 | [홈과 캘린더](guides/planner-guide.md) · [위젯 보기 전환](guides/planner-guide.md#바탕화면-위젯) |
| 알림 테스트, 팝업 위치, 다시 알림 | [일정 알림](guides/planner-guide.md#일정-알림) |
| Outlook Classic 연결·동기화·해제 | [실험실 사용법](guides/planner-guide.md#outlook-일정) · [회차 삭제와 범위 이탈](guides/planner-guide.md#동기화-후-일정이-달라지는-경우) · [백업 제외 범위](guides/media-guide.md#다른-pc로-이전하기) |
| 글 작성, 페이지 관리, 일정 연결 | [노트](guides/notion.md) · [페이지 옵션과 목차](guides/notion.md#강조-상자와-목차) · [페이지 열기와 검색](guides/notion.md#페이지-열기와-검색) |
| 노트 로딩과 성능 검증 | [본문 지연 로딩](development/features/data.md#노트-본문-지연-로딩) · [측정 조건과 결과](development/testing.md#노트-로딩-측정) |
| 파일 첨부, PC 이전 | [백업과 복원](guides/media-guide.md) |
| 실제 화면 확인 | [기능별 화면](images/README.md) |
| 프로젝트 구조와 테스트 찾기 | [구조](../AGENTS.md#구조) · [개발 색인](development/README.md) |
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
| 저장 형식, 백업 | [데이터 문서](development/features/data.md), [v3 통합 ERD](development/features/erd-v3.md), 이관·복구 기준과 이전 백업 호환성 |
| 장기적인 설계 선택 | [결정 기록](development/decisions/README.md)에 이유와 영향 기록 |
| 빌드, 설치, 배포 정책 | [배포 절차](releases/releasing.md)와 [체크리스트](releases/checklist.md). 이전 버전의 릴리즈 노트는 당시 기록으로 보존 |

메인 README를 변경하면 한국어·영어·일본어판의 버전, 사용법, 배포 파일명과 상단 언어 링크를 함께 확인한다. 추가·이동·삭제한 문서의 색인과 상대 링크를 확인한다. 변경한 예시 경로와 명령을 대조하고 문서 영향이 없다면 그 이유만 보고한다.
