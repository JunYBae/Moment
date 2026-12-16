export default function Icon({ name, size = 18 }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></>,
    grid: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />,
    display: <><rect x="2" y="4" width="20" height="14" rx="3" /><path d="M12 18v3M8 21h8" /></>,
    bell: <path d="M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 21a3 3 0 0 0 4 0" />,
    backup: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" /></>,
    widget: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18M8 9v11" /></>,
    outline: <path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11" />,
    note: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M10 4v16" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.2-.9Z" />,
    edit: <><path d="m4 16-1 5 5-1L20 8l-4-4Z" /><path d="m14 6 4 4" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 4H6a2 2 0 0 0-2 2v10" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></>,
    settings: <><path d="M10.5 2h3l.5 2.4 1.3.6 2.1-1.3 2.9 2.9L19 8.7l.6 1.3 2.4.5v3l-2.4.5-.6 1.3 1.3 2.1-2.9 2.9-2.1-1.3-1.3.6-.5 2.4h-3l-.5-2.4-1.3-.6-2.1 1.3-2.9-2.9L5 15.3 4.4 14 2 13.5v-3l2.4-.5L5 8.7 3.7 6.6l2.9-2.9L8.7 5l1.3-.6L10.5 2Z" /><circle cx="12" cy="12" r="3" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    left: <path d="m14 6-6 6 6 6" />,
    right: <path d="m10 6 6 6-6 6" />,
    up: <path d="m6 14 6-6 6 6" />,
    down: <path d="m6 10 6 6 6-6" />,
    close: <path d="M5 5l14 14M19 5 5 19" />,
    check: <path d="m5 12 4 4L19 6" />,
    trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
