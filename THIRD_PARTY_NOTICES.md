# 오픈소스 고지

Moment 자체 코드는 ISC 라이선스를 따릅니다. 각 구성 요소에는 해당 프로젝트의 조건이 적용됩니다.

| 구성 요소 | 고지 및 소스 |
| --- | --- |
| Electron, Chromium | 앱 폴더의 LICENSE.electron.txt 및 LICENSES.chromium.html |
| BlockNote Core, React, Mantine, Code Block 0.57.1 | MPL-2.0. 수정 없이 사용한 패키지의 소스 주소와 라이선스는 [BlockNote 고지](public/blocknote-notice.txt)에 있습니다. |
| React, Mantine 및 런타임 npm 의존성 | 설치된 버전, 패키지 주소, 라이선스 및 고지 전문을 빌드할 때 notices.txt로 모읍니다. |

Windows 패키지의 resources 폴더에서 LICENSE, notices.txt 및 blocknote-notice.txt를 확인할 수 있습니다. 무설치형은 실행 중 임시 폴더에 파일을 풉니다. 소스에서 `npm ci` 후 `node scripts/release-check.cjs`를 실행하면 동일한 npm 고지를 release/notices.txt에서 확인할 수 있습니다.
