export const shapes = [
  ['square', '네모', <rect x="3" y="3" width="18" height="18" rx="4" />],
  ['circle', '원', <circle cx="12" cy="12" r="9" />],
  ['diamond', '마름모', <path d="M12 2 22 12 12 22 2 12Z" />],
  ['star', '별', <path d="m12 2 3 6.6 7 1-5.1 5 1.2 7-6.1-3.4-6.1 3.4 1.2-7-5.1-5 7-1Z" />],
  ['heart', '하트', <path d="M12 21 4 13C-2 6 6 -1 12 6 18 -1 26 6 20 13Z" />],
  ['flag', '깃발', <path d="M5 22V3Q8 1 12 3T21 3V14Q17 16 12 14T5 14" />],
];

export default function CategoryMark({ category }) {
  const [, , icon] = shapes.find(([id]) => id === category.shape) ?? shapes[0];
  return <svg className="category-mark" aria-hidden="true" viewBox="0 0 24 24"
    style={{ color: category.color }} fill="currentColor" stroke="currentColor"
    strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{icon}</svg>;
}
