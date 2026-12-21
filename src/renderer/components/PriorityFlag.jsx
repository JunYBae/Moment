import { t } from '../shared/i18n.mjs';
import './priority-flag.css';

const flag = 'M4 4Q7 2 10 4T17 4V12Q14 14 10 12T4 12Z';

export default function PriorityFlag({ priority: level }) {
  if (level !== '높음' && level !== '낮음') return null;
  const label = t("우선순위 {}", t(level));
  return (
    <svg className="priority-flag" data-priority={level} role="img" aria-label={label}
      width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <title>{label}</title>
      <path d="M4 3v15" />
      <path d={level === '낮음' ? 'M4 4L17 8L4 12Z' : flag}
        fill={level === '높음' ? 'currentColor' : 'none'} />
    </svg>
  );
}
