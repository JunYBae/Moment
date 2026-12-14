export function greetings(hour) {
  if (hour >= 5 && hour < 10) return ['좋은 아침입니다', '기분 좋은 하루를 시작해 볼까요?'];
  if (hour >= 10 && hour < 12) return ['좋은 오전입니다', '오늘도 나만의 속도로 시작해 보세요.'];
  if (hour >= 12 && hour < 17) return ['좋은 오후입니다', '오늘의 하루도 차근차근 채워가요.'];
  if (hour >= 17 && hour < 22) return ['좋은 저녁입니다', '오늘의 시간을 천천히 돌아보세요.'];
  return ['오늘 하루도 수고했어요', '잠시 쉬어가도 괜찮아요.'];
}
