import React from "react";

const PATHS = {
  home: <path d="M3 11 12 3l9 8v9h-6v-7H9v7H3z" />,
  game: <><rect x="3" y="7" width="18" height="13" rx="5" /><path d="M7 10v6m-3-3h6m6-1h.01m3 3h.01" /></>,
  map: <><circle cx="12" cy="12" r="9" /><path d="m16 8-2 6-6 2 2-6z" /></>,
  paw: <><path d="M12 12c-3 0-7 4-7 6s2 3 4 2l3-1 3 1c2 1 4 0 4-2s-4-6-7-6Z" /><ellipse cx="5" cy="9" rx="2" ry="3" /><ellipse cx="10" cy="5" rx="2" ry="3" /><ellipse cx="15" cy="5" rx="2" ry="3" /><ellipse cx="20" cy="9" rx="2" ry="3" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /><circle cx="12" cy="12" r="8" /></>,
  book: <path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1zm0 0v15" />,
  spark: <path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 17h.01" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}
