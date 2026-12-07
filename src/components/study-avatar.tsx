export function StudyAvatar({ variant }: { variant: number }) {
  const shirt = ["#819a75", "#bb9974", "#8ca7ac", "#b7959c", "#c5b06f"][variant % 5];
  const hair = ["#51483b", "#77614c", "#40493e"][variant % 3];
  return <svg viewBox="0 0 80 88" className="study-avatar" aria-hidden="true">
    <ellipse cx="40" cy="80" rx="28" ry="5" fill="#d5dfc6" />
    <rect x="24" y="44" width="32" height="31" rx="9" fill={shirt} />
    <path d="M28 70v9m24-9v9" stroke="#5d6757" strokeWidth="7" strokeLinecap="round" />
    <circle cx="40" cy="29" r="16" fill="#efd6b2" />
    <path d="M24 30q-4-23 17-22 20 1 15 24l-6-13q-11 10-26 11" fill={hair} />
    <path d="M33 32h2m10 0h2" stroke="#655747" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M37 39q3 3 6 0" stroke="#be9273" strokeWidth="1.5" fill="none" />
    <rect x="10" y="58" width="60" height="8" rx="4" fill="#c3aa83" />
    <path d="M17 65v14m46-14v14" stroke="#b19b77" strokeWidth="4" />
    <path d="M23 53q8-4 17 0 9-4 17 0v10q-9-4-17 0-9-4-17 0z" fill="#fffdf2" stroke="#d5d9c5" />
    <path d="M40 53v10" stroke="#c4cbb3" />
    <path d="M27 49l3 7m24-7-4 7" stroke="#efd6b2" strokeWidth="7" strokeLinecap="round" />
  </svg>;
}
