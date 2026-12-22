export const THEMES = [
  { id: 'dark', label: '다크', description: '차분한 기본 화면', mode: 'dark' },
  { id: 'light', label: '화이트', description: '깔끔하고 밝은 화면', mode: 'light' },
  { id: 'ocean', label: '오션', description: '깊고 차분한 푸른빛', mode: 'dark' },
  { id: 'forest', label: '포레스트', description: '편안한 숲의 초록빛', mode: 'dark' },
  { id: 'sand', label: '샌드', description: '따뜻하고 부드러운 베이지', mode: 'light' },
];

export function migrateTheme(id) {
  if (id==='seasonal') return 'light';
  if (id==='seasonal-dark') return 'dark';
  return id;
}

export function resolveTheme(id) {
  const current = migrateTheme(id);
  return THEMES.find(theme => theme.id === current) || THEMES[0];
}

export function isTheme(id) {
  return THEMES.some(theme => theme.id === id);
}
