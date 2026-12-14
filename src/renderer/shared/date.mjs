export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const shift = (date, amount) => { const result = new Date(date); result.setDate(result.getDate() + amount); return result; };
export function monthGridDates(anchor) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  return Array.from({ length: 42 }, (_, index) => shift(first, index - first.getDay()));
}
export const mins = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const displayTime = (time) => { const [h, m] = time.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(m)}`; };
