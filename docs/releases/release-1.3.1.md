# Moment 1.3.1 · Windows x64

## 다운로드

| 사용 방식 | 파일 | 실행 방법 |
| --- | --- | --- |
| 설치형 | `Moment-Setup-1.3.1-x64.exe` | 설치 프로그램을 실행합니다. |
| 무설치형 | `Moment-Windows-1.3.1-x64.zip` | 새 폴더에 압축을 모두 풀고 `Moment\Moment.exe`를 실행합니다. |

두 배포본은 같은 Windows 계정의 기록을 공유합니다. ZIP에는 개인 데이터가 포함되지 않습니다. 실행 파일만 따로 옮기지 마세요.

**제거 방법**　트레이에서 Moment를 종료하세요. 설치형은 Windows 설정의 **앱 → 설치된 앱**에서 Moment를 제거하고, 무설치형은 압축을 푼 앱 폴더를 삭제하세요. 사용자 기록과 별도 백업은 남을 수 있습니다.

## 업데이트 전 확인

1.3.0에서 업데이트하기 전에 설정에서 전체 백업을 만들고 트레이에서 Moment를 종료하세요. 설치 후 기존 기록과 자동 실행 경로를 확인하세요. SQLite v3를 유지하면서 바로가기 그룹과 항목을 저장하는 테이블을 추가합니다.

**복원은 현재 기록을 교체합니다.** 바로가기가 없는 이전 백업을 복원하면 바로가기 목록도 비워집니다. Outlook 연동 일정과 해당 메모·완료 기록은 백업되지 않으며 연동 해제나 복원 시 삭제됩니다.

## 파일 확인

두 배포본 모두 **미서명**이며 Windows에서 경고가 표시될 수 있습니다. 자동 업데이트는 제공하지 않습니다. PowerShell에서 다운로드한 파일의 `Get-FileHash -Algorithm SHA256 파일명` 결과를 함께 제공하는 `SHA256SUMS.txt`와 대조하세요. 값이 다르면 실행하지 마세요.

[Code signing policy](https://github.com/JunYBae/Moment/blob/v1.3.1/CODE_SIGNING.md) · [개인정보 처리 안내](https://github.com/JunYBae/Moment/blob/v1.3.1/PRIVACY.md)

## 완료한 할 일 정리

[캘린더 → TODO](https://github.com/JunYBae/Moment/blob/v1.3.1/docs/guides/planner-guide.md#완료된-할-일)에서 체크한 항목은 진행 목록에서 사라지고 하단의 **완료된 할 일**에 모입니다. 실수로 체크했다면 목록을 펼쳐 체크를 해제하세요. 원래 우선순위와 마감일에 따라 다시 정렬됩니다.

![완료 목록 화면](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/todo-history.png)

완료 기록과 연결된 노트는 유지됩니다. 오늘 탭과 캘린더 일정은 기존 방식으로 표시됩니다.

## 일정 우클릭 메뉴

오늘, TODO, 완료된 할 일 목록에서 항목을 우클릭해 수정하거나 삭제할 수 있습니다. [우클릭 메뉴 사용법](https://github.com/JunYBae/Moment/blob/v1.3.1/docs/guides/planner-guide.md#목록에서-수정과-삭제)

일정 삭제 알림은 5초 뒤에 사라집니다. 실수로 삭제했다면 알림이 닫히기 전에 **실행 취소**를 누르세요.

## 위젯 달력

**설정 → 위젯**에서 월간 일정 표시를 [제목](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-month.png) 또는 [점](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-month-dots.png)으로 바꿀 수 있습니다. 기본값은 점이며 기존 표시 설정은 유지됩니다. [목록형](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-list-favorites.png)과 [달력형](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-calendar-favorites.png) 모두 창을 줄여도 즐겨찾기가 왼쪽에 남습니다. 위젯에서도 즐겨찾기를 위아래로 끌어 순서를 바꿀 수 있습니다. 위젯 왼쪽 점선 **＋**로 바로가기를 추가할 수 있습니다. 즐겨찾기를 우클릭하면 위젯에서 [수정](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-shortcut-edit.png)하거나 삭제할 수 있습니다. 삭제하면 메인 앱에서도 바로가기가 사라지며 원본 파일과 폴더는 유지됩니다.

목록과 달력을 전환할 때 기존 크기를 유지합니다. 달력형의 최소 크기는 800×460px입니다. 더 작은 목록에서 달력으로 전환하면 화면 여유 공간 안에서 최소 크기까지 커집니다.

위젯 상단 그림과 색상은 표시 월에 따라 함께 바뀝니다. 테마와 강조색을 변경해도 상단은 계절별 색상을 유지합니다. 월간은 표시 월, 주간과 작업주는 선택한 날짜를 기준으로 합니다.

## 위젯 즐겨찾기

[위젯](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-favorites.png)에서 즐겨찾기를 열 수 있습니다. 설정 → 위젯에서 표시 여부와 불투명도를 조절하세요. 도구 모음 버튼의 간격을 넓혔습니다. 왼쪽 점선 ＋로 즐겨찾기를 추가하고 깔때기 아이콘으로 미완료 항목만 볼 수 있습니다.

## 바로가기

[그룹 끝의 점선 ＋](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/readme/shortcuts.png)를 누르고 [폴더 및 파일 또는 URL](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/shortcut-editor.png)을 선택하세요. 기본 아이콘을 선택하거나 아이콘 줄 끝의 점선 **＋**로 5MB 이하의 PNG·JPG·WebP 이미지를 붙일 수 있습니다. 메인 앱과 위젯에 같은 아이콘이 표시됩니다. 카드나 그룹 제목을 끌면 강조색 안내선으로 놓을 위치를 확인할 수 있습니다. 자주 쓰는 항목은 즐겨찾기에 고정할 수 있습니다. 즐겨찾기에서 카드를 끌어 순서를 바꾸면 위젯에도 반영되고 원래 그룹 순서는 유지됩니다. 백업에는 경로, 설정, 변환된 아이콘이 담깁니다. 연결 대상 파일은 별도로 옮겨 주세요.

## 자동 분류 설정과 순서 변경

메인 앱과 위젯의 **카테고리 관리**에서 자동 분류를 켜거나 끄고 **변경 사항 저장**을 누르세요. 설정 화면에도 같은 값이 반영됩니다.

규칙을 끌면 주변 카드가 움직이고 [놓을 위치와 우선순위](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/category-rule-order.png)가 표시됩니다. 드래그하거나 화살표로 순서를 바꾸면 이동한 규칙이 잠시 강조됩니다.

## 일정 편집창 정리

[메인 앱](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/edit.jpg)과 [위젯](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/widget-editor.png)의 일정·TODO 편집창에서 링크 입력과 열기를 제거했습니다. 이전 일정의 링크 값은 유지되며 통합 검색에서 제외됩니다. 노트 연결은 계속 사용할 수 있습니다.

## 분류 규칙 삭제

[규칙 수정 창](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/category-rule-edit.png) 왼쪽 아래에서 규칙을 삭제할 수 있습니다. 이미 분류된 일정의 카테고리는 그대로 유지됩니다.

## 카테고리 숨기기

카테고리 관리에서 눈 아이콘을 누르고 **변경 사항 저장**을 선택하면 왼쪽 목록에 카테고리가 회색과 빗금 친 눈 아이콘으로 표시되고 캘린더·오늘·TODO·위젯에서 해당 일정과 마감이 숨겨집니다. 홈·통합 검색·알림은 유지됩니다. [다시 표시하는 방법](https://github.com/JunYBae/Moment/blob/v1.3.1/docs/guides/planner-guide.md#카테고리-숨기기)

## 기존 일정 자동 분류

활성 규칙을 저장하거나 켜면 [기존 일정에도 적용할지](https://raw.githubusercontent.com/JunYBae/Moment/v1.3.1/docs/images/category-rule-offer.png) 묻습니다. **나중에**를 선택하면 규칙만 저장됩니다. **미리보기**에서 변경 건수를 확인하고 적용할 수 있으며 직접 선택한 카테고리는 유지됩니다.
