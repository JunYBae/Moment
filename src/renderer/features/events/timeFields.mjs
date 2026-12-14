function parts(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return [0, 0];
  return [Number(match[1]), Number(match[2])];
}

export function timePart(value, part) {
  return parts(value)[part === 'hour' ? 0 : 1];
}

export function updateTimePart(value, part, next) {
  const index = part === 'hour' ? 0 : 1;
  const number = Number(next);
  if (!Number.isInteger(number) || number < 0 || number > (index === 0 ? 23 : 59)) return value;
  const values = parts(value);
  values[index] = number;
  return values.map((item) => String(item).padStart(2, '0')).join(':');
}
