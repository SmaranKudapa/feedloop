/** The dashboard's one icon set: 24px grid, 2px round strokes, drawn in the current text colour. */
const PATHS = {
  home: 'M4 11 12 4l8 7M6 9.5V20h12V9.5',
  hq: 'M4 13a8 8 0 1 1 16 0M12 13l4-4M4 13v3M20 13v3M8 19h8',
  queue: 'M4 6h11M4 12h11M4 18h7M19 9v9M16 15l3 3 3-3',
  videos: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM10 9v6l5-3z',
  strategy: 'M12 21a9 9 0 1 1 9-9M12 16a4 4 0 1 1 4-4M12 12l8-8M20 4v4M20 4h-4',
  characters: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  growth: 'M3 17l6-6 4 4 8-9M15 6h6v6',
  usage: 'M12 3a9 9 0 1 0 9 9M12 3v9h9M16 3.5A9 9 0 0 1 20.5 8',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  updates: 'M14 6a4.5 4.5 0 0 0 5.6 5.6L21 13a6 6 0 0 1-7.5 1L7 20.500a2.100 2.100 0 0 1-3-3L10.500 11A6 6 0 0 1 12 3.300z',
  references: 'M6 3h12v18l-6-4.500L6 21z',
  accounts: 'M9.500 14.500l5-5M8 11l-2.500 2.500a3.900 3.900 0 0 0 5.500 5.500L13.500 16.500M10.500 7.500 13 5a3.900 3.900 0 0 1 5.500 5.500L16 13',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  copy: 'M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM4 14V6a2 2 0 0 1 2-2h8',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  alert: 'M12 4 2.500 20h19zM12 10v4.500M12 17.300v.01',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'M6 9l6 6 6-6',
  external: 'M8 16 17 7M9 7h8v8',
  play: 'M8 5v14l11-7z',
  pause: 'M8 5v14M16 5v14',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z',
  render: 'M4 10h16v10H4zM4 10l1-4.500L20 3l.5 3.500zM9.500 5l2 3.500M14.500 4l2 3.500',
  send: 'M21 3 3 10.500l7 3 3 7zM10 13.500 21 3',
  pin: 'M9 3h6l-1 6 3.500 4h-11L10 9zM12 13v8',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.500v.01',
  eye: 'M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.900l-5.300 2.800 1.100-5.900L3.500 9.700l5.900-.8z',
  sync: 'M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5',
  rules: 'M6 3h9l4 4v14H6zM14 3v5h5M9.500 12.500h6M9.500 16.500h4',
  palette: 'M12 21a9 9 0 1 1 9-9c0 2.500-2 3-3.500 3H15a2 2 0 0 0-1.500 3.300c.6.900.1 2.700-1.500 2.700zM7.500 12v.01M10 7.500v.01M15 8v.01',
  voice: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5.500 12a6.500 6.500 0 0 0 13 0M12 18.500V21',
  shuffle: 'M4 6h3l9 12h4M4 18h3l3-4M14 9l2-3h4M18 3.500 20.500 6 18 8.500M18 15.500l2.500 2.500-2.500 2.500',
  trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13',
  archive: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
  logout: 'M14 4H5v16h9M10 12h11M17.500 8.500 21 12l-3.500 3.500',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, fill = false }: { name: IconName; size?: number; fill?: boolean }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'more' ? 3.2 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
