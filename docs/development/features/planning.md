# 일정과 카테고리

## 날짜와 반복

[일정 모듈](../../../src/renderer/features/events)의 `useEvents.js`에서 저장과 편집을, `dateRange.mjs`에서 날짜 포함 여부를 확인합니다. `moment.events.v1`의 각 항목에는 ID, 제목, 완료 상태와 카테고리 ID인 `color`가 있습니다.

| 유형 | 처리 |
| --- | --- |
| TODO | 날짜가 없는 항목입니다. 마감일 `due`와 우선순위는 별도입니다. |
| 시간 지정 | `date`와 `start`, `end`를 사용합니다. 날짜는 YYYY-MM-DD, 시간은 HH:mm 형식입니다. |
| 종일 | `allDay`가 참이며 시작일과 종료일을 모두 포함합니다. 종료일이 없으면 하루입니다. |
| 반복 | `recurrence.mjs`의 `expandEvents`로 요청 범위만 펼칩니다. 원래 회차 날짜를 기준으로 수정·이동·삭제 예외를 적용합니다. |

[캘린더](../../../src/renderer/features/calendar)의 `calendarViews.mjs`가 날짜 범위를 계산합니다. 작업주는 월~금, 주간은 일~토, 월간은 42일입니다. `dragTime.mjs`는 시간 간격과 중첩 배치, 종일 일정의 기간 계산을, `allDayLayout.mjs`는 종일 막대를 처리합니다. 오늘은 시간표 머리글과 월간 날짜 칸에 `aria-current="date"`를 설정하고 사각 테두리로 표시합니다.

홈, 사이드바, 시간표, 월간 보기는 [PriorityFlag](../../../src/renderer/components/PriorityFlag.jsx)를 공유합니다. `priority`가 높음 또는 낮음일 때만 SVG를 렌더링합니다. 보통과 미지정 항목은 아이콘 공간도 차지하지 않습니다.

## 종일 일정 기간 조절

[AllDayBar](../../../src/renderer/features/calendar/AllDayBar.jsx)는 작업주·주간·월간에서 실제 시작일과 종료일이 보이는 구간에만 손잡이를 표시합니다. `resizeAllDay`는 반대쪽 날짜를 고정하고 최소 하루를 유지합니다. 드래그 중 `allDayBars`는 원본 자리에 미리보기를 표시합니다. 마우스를 놓거나 방향키로 조절할 때 반복 일정은 `updateOccurrence`로 해당 회차에만 저장합니다. [검증 절차](../testing.md#종일-일정-기간-조절)

## Outlook 일정

[Outlook 조회 결과](data.md#outlook-일정-캐시)는 `moment.events.v1`과 분리합니다. [편집창](../../../src/renderer/features/events/EventDialog.jsx)은 제목과 일정 정보를 읽기 전용으로 표시하고 삭제 버튼을 숨깁니다. [드래그 처리](../../../src/renderer/features/calendar/useCalendarDrag.js)에서는 이동과 키보드 시간 조정을 막습니다.

- [MeetingStatus](https://learn.microsoft.com/en-us/office/vba/api/outlook.olmeetingstatus)가 5 또는 7인 원본은 동기화 대상에서 제외합니다. 취소된 회차는 원래 날짜에 삭제 예외를 적용합니다. 제목만으로 취소 여부를 판단하지 않습니다.
- 반복 원본의 카테고리·메모·우선순위·마감일·알림·연결 문서는 모든 회차에 적용합니다. 완료 여부는 이동 전 날짜를 기준으로 회차마다 기록합니다.
- 매월·매년 특정 순서의 요일은 `weekdays`와 `instance`로 계산합니다. 5는 마지막을 뜻합니다. 변경·삭제·취소된 회차는 원래 날짜를 키로 `exceptions`에 기록합니다. [원본 누락과 회차 삭제](data.md#조회에서-빠진-일정과-삭제된-회차)는 별도로 처리합니다.
- 자정을 넘기는 시간 일정은 원본의 시작일과 종료일을 보존합니다. 시간표에는 날짜별로 잘라 표시하고, 종료 시각이 00시이면 종료일에 별도 구간을 만들지 않습니다.

## 홈 집계

[dashboard.mjs](../../../src/renderer/features/home/dashboard.mjs)는 오늘 6일 전부터 30일 뒤까지 회차를 계산합니다. TODO는 날짜를 해제한 반복 회차도 포함합니다. 회차에 직접 지정한 마감은 조회 기간 밖에서도 확인합니다. 오늘과 마감 목록은 ID로 중복을 제거합니다. 다가오는 일정은 내일부터 시작하는 미완료 회차입니다. [Home.jsx](../../../src/renderer/features/home/Home.jsx)는 두 목록을 각각 세 건씩 넘깁니다. 오늘 요약 수에는 마감만 있는 TODO가 포함되지 않습니다.

[activity.mjs](../../../src/renderer/features/home/activity.mjs)는 완료한 연속 종일 일정의 시작일부터 종료일까지 활동량을 반영합니다. 53주 차트는 전체 완료 건수를 따로 표시하지 않습니다.

## 카테고리

`moment.categories.v1`에 ID, 이름, 색상, 선택한 모양을 저장합니다. [CategoryMark.jsx](../../../src/renderer/features/categories/CategoryMark.jsx)는 모양 값이 없거나 잘못된 경우 네모를 표시합니다. 기본 ID `violet`은 삭제할 수 없습니다. 삭제한 카테고리를 참조하는 로컬 일정과 반복 예외가 기본 카테고리로 옮겨지는지 [App.jsx](../../../src/renderer/app/App.jsx)에서 확인합니다.

Outlook 일정도 카테고리 참조가 없거나 삭제되면 기존 기본 카테고리 `violet`을 사용합니다. 연동 시 별도 카테고리를 추가하지 않습니다.

기존 일정의 `link` 값은 백업 호환을 위해 보존한다. 1.3.1부터 일정과 TODO 편집창에 URL 입력과 열기 버튼을 표시하지 않으며 통합 검색에서도 전용 URL 필드를 제외한다. 문서 연결은 기존 `pageId`를 사용한다.
