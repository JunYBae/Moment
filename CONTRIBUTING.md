# 기여 안내

1. 기존 이슈를 확인하고 재현 방법이나 제안할 동작을 적습니다. 보안 문제는 [별도 절차](SECURITY.md)를 사용합니다.
2. main에서 `feat/번호-설명` 또는 `fix/번호-설명` 브랜치를 만듭니다.
3. Windows와 Node.js 24에서 `npm ci`, `npm test`, `npm run build`를 실행합니다. 화면을 확인할 때는 `npm run dev`와 예시 데이터를 사용합니다.
4. 관련 이슈, 변경 이유, 검증 범위를 PR에 적습니다. 변경된 화면은 가상 데이터로 캡처하고 관련 가이드를 갱신합니다.

[개발 색인](docs/development/README.md) · [릴리즈 검증](docs/releases/checklist.md)
