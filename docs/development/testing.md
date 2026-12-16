# 변경 범위별 검증

Windows와 Node.js 24에서 저장소 루트를 기준으로 실행한다. 새 환경이나 잠금 파일 변경 시 먼저 `npm ci`를 실행한다.

| 변경 | 먼저 실행할 예시 |
| --- | --- |
| 홈 집계 | `node --test src/renderer/features/home/dashboard.test.mjs` |
| 노트와 목차 | `node --test src/renderer/features/notion/outline.test.mjs` |
| 위젯 창 | `node --test src/electron/widget-window.test.cjs` |
| 첨부 다운로드 | `node --test src/electron/download.test.cjs` |
| SQLite와 백업 | `node --test docs/development/features/schema-v2.test.mjs src/electron/records.test.mjs src/renderer/features/settings/backup.test.mjs` |

버그는 실패 조건을 먼저 재현하고 회귀 테스트로 남긴다. 간헐적 실패는 같은 조건으로 반복 검증한다. 코드 변경 후 `npm test`와 `npm run build`를 실행한다. [Windows CI](../../.github/workflows/ci.yml)는 main 대상 PR과 main 푸시에서 각각 실행된다.

## 데이터 변경

- 임시 프로필에서 빈 DB와 기존 데이터의 이관을 각각 확인한다. 실패 시 원본 보존과 재시도를 검증한다.
- 편집 후 재시작하고 다른 임시 DB에 백업을 복원한다. 변경한 필드, 순서, 참조, 첨부 원본과 이전 형식의 기본값을 비교한다.
- 실행 스키마와 이관 경로를 모두 확인한다. [스키마 테스트](features/schema-v2.test.mjs)는 외래 키와 무결성도 검사한다.

## 화면 변경

- `npm test`는 [Electron 화면 테스트](../../tests/electron/notes.test.mjs)도 실행한다. 화면만 확인할 때는 `npm run test:electron`, 로직과 SQLite만 빠르게 확인할 때는 `npm run test:unit`을 사용한다. 별도 개발 서버나 사전 빌드는 필요 없다.
- 임시 폴더에 렌더러를 한 번 빌드한다. [각 시나리오](../../tests/electron/notes.cjs)는 독립된 프로필과 SQLite, 실제 preload를 사용한다. CPU 환경에 따라 최대 4개를 병렬 실행하므로 전체 시간은 마지막 `duration_ms`로 확인한다. 테스트가 끝나면 임시 폴더를 정리한다.
- 다크·라이트 모드에서 이모지 선택, 검색, 하위 페이지, 재로드와 초기화를 검증한다. 데이터베이스 명령과 부모 링크, 속성 추가·삭제·되돌리기도 확인한다. 삭제 확인창은 테스트에서 취소와 승인 응답을 대신 전달한다.
- `npm run dev`로 확인한다. `npm start`는 마지막 빌드를 사용하므로 먼저 다시 빌드한다. 두 명령은 같은 개발 프로필을 사용한다.
- 예시 데이터로 다크·라이트, 좁은 창, 긴 텍스트, 빈 상태와 키보드 조작을 확인한다. 별도 창은 표시, 포커스, 닫기와 재실행도 확인한다.

## 문서와 배포

- 문서만 바꿨다면 상대 링크, 예시 경로, 명령어와 `git diff --check`를 확인한다. `docs/` 안의 SQL과 테스트 수정은 코드 변경으로 취급한다.
- 패키징 변경에는 [Windows 빌드·설치 검증](../releases/releasing.md)을 적용한다. 실행하지 못한 항목과 이유를 보고한다.
