// A small line-icon set, drawn on a 24 x 24 grid. Icons are decorative: the
// text beside them, or the label of the button, carries the meaning.
const PATHS = {
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  scan: 'M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M8 8h3v3H8zM13 13h3v3h-3zM14.5 8.500h1M8.5 14.500h1',
  calendar: 'M5 6h14a1 1 0 011 1v12a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1zM4 10.500h16M8 3.500V7M16 3.500V7',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  users: 'M9 11.500a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.4-3.6 3-5.5 6.5-5.500s6.1 1.9 6.5 5.500M16 4.800a3.5 3.5 0 010 6.400M18 14.900c2 .8 3.2 2.5 3.5 5.1',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.500c.6-4 3.5-6 7.5-6s6.9 2 7.5 6',
  book: 'M12 6.500C10 5 7.5 4.5 4 4.500v13.500c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4.500c-3.5 0-6 .5-8 2zM12 6.500V20',
  layers: 'M12 4l8.5 4.500L12 13 3.5 8.500zM3.5 12.500L12 17l8.5-4.500M3.5 16.500L12 21l8.5-4.5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM9 19.500a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  clock: 'M12 20.500a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 7.500V12l3 2',
  check: 'M5 12.500l4.5 4.500L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 4L2.8 19.500h18.400zM12 10v4.500M12 17h.01',
  info: 'M12 20.500a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 11v5M12 8h.01',
  signOut: 'M14 4.500H6a1 1 0 00-1 1v13a1 1 0 001 1h8M10 12h10M16.5 8.500L20 12l-3.5 3.5',
  key: 'M8 16.500a4 4 0 100-8 4 4 0 000 8zM12 12.500h8.500V16M17 12.500v2.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  camera: 'M4 8h3.500L9 5.500h6L16.5 8H20a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 16.500a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  chart: 'M4 20h16M7 16.500V11M12 16.500V5M17 16.500V8.5',
  inbox: 'M4 13l2.5-8h11L20 13v6H4zM4 13h4.500l1.5 2.500h4l1.5-2.500H20',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  shield: 'M12 3.500l7.5 3v5c0 4.5-3 7.7-7.5 9-4.5-1.3-7.5-4.5-7.5-9v-5zM8.5 12l2.5 2.5 4.5-4.5',
  play: 'M8 5.500v13l10.5-6.500z',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
