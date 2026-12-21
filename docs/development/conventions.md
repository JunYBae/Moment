# 코드 작성과 변경 범위

## 구현 위치

- [개발 색인](README.md)에서 기능의 진입점과 테스트를 찾는다. 같은 기능의 기존 모듈과 파일 형식, 이름, 내보내기 방식을 따른다. 요청과 무관한 파일의 서식이나 이름은 유지한다.
- React 컴포넌트는 화면과 입력을 담당한다. 상태 연결은 기능별 훅에 두고 날짜 계산, 반복 판정, 데이터 변환처럼 독립 검증이 필요한 규칙은 순수 함수로 분리한다. 날짜 키는 [로컬 날짜 유틸리티](../../src/renderer/shared/date.mjs)를 쓴다.
- 창·파일·SQLite 작업은 [메인 프로세스](../../src/electron/main.cjs)에서 처리한다. [preload](../../src/electron/preload.cjs)에 필요한 동작만 노출하고 IPC 수신부에서 발신 창과 입력을 검증한다. 위젯과 알림 창에는 각각의 전용 브리지를 쓴다.

## 저장과 오류 처리

1. [저장 키](../../src/renderer/shared/storageKeys.mjs)에서 읽기·쓰기, 기본값, 백업 검증, 복원까지 추적한다. 화면 이름을 바꿀 때도 기존 데이터 식별자는 유지한다.
2. [저장 방식](features/data.md)과 [v3 통합 ERD](features/erd-v3.md)를 확인한다. [schema-v2.sql](features/schema-v2.sql), [outlook-events.sql](features/outlook-events.sql), [category-rules.sql](features/category-rules.sql)은 앱에서 실행하고 패키지에 포함하는 파일이다. 기존 DB에도 적용할 이관 경로와 실패 시 복구 방법을 함께 설계한다.
3. 읽기 실패와 빈 데이터를 구분한다. 로드나 검증에 실패한 원본을 기본값으로 덮어쓰지 않는다. 저장 취소와 실제 장애를 구분하고, 복구 가능한 동작을 사용자에게 알린다. 로그에 노트 본문, 일정, 첨부 원본을 남기지 않는다.
4. [저장·복원 테스트](testing.md#데이터-변경)를 수행한다. 기존 환경에 영향을 주는 선택은 [설계 결정](decisions/README.md)에 남긴다.

## 의존성과 배포

- 기존 모듈과 플랫폼 API를 먼저 확인한다. 새 패키지가 필요하면 도입 이유, 라이선스, 배포 크기, Electron 호환성을 검토하고 의존성 변경과 잠금 파일을 함께 반영한다.
- Electron에서 새 파일을 직접 읽으면 [패키징 목록](../../package.json)에 포함되는지 확인한다. 빌드와 설치 검증은 [배포 절차](../releases/releasing.md)를 따른다.
