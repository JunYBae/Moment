# 화면과 스타일

[스타일 진입점](../../src/renderer/styles/global.css)의 import 순서와 해당 컴포넌트의 적용 규칙을 함께 확인한다. 같은 화면의 간격, 모서리, 글자 크기와 상태 표현을 재사용한다.

| 대상 | 수정 위치 |
| --- | --- |
| 전역 글꼴·포커스·배치 | `base.css`, `layout.css`, `responsive.css` |
| 탐색·사이드바 | `navigation.css`, `sidebar.css` |
| 홈·검색 | `home-page.css`, `planner.css` |
| 캘린더·카테고리·일정 편집 | `calendar.css`, `categories.css`, `event-dialog.css` |
| 설정·공통 대화상자·노트 | `settings.css`, `dialogs.css`, `notion.css` |
| 테마·강조색·움직임 | `theme-light.css`, `theme-palettes.css`, `accent.css`, `motion.css` |

위 파일은 [렌더러 스타일 폴더](../../src/renderer/styles)에 있다. [위젯](../../src/electron/widget.css)과 [알림](../../src/electron/reminder.css)은 별도 창이므로 각각 확인한다.

- 기존 테마 변수와 강조색을 사용한다. 선택, 포커스, 비활성 상태를 구분하고 색 외에 글자나 아이콘으로 의미를 전달한다.
- [공통 아이콘](../../src/renderer/components/Icon.jsx)과 [우선순위 표시](../../src/renderer/components/PriorityFlag.jsx)를 재사용한다. 아이콘 전용 버튼에는 접근 가능한 이름을 붙인다. 키보드 이동과 닫은 뒤 포커스 복귀를 확인한다.
- 화면에는 **홈, 캘린더, 노트, TODO**를 사용한다. `notion/`은 노트의 내부 경로다.
- Windows 앱·트레이는 [ICO](../../public/moment.ico), README·HTML은 [PNG](../../public/moment.png)를 쓴다.
- [화면 검증](testing.md#화면-변경) 후 달라진 [예시 화면](../images/README.md)만 교체한다.
