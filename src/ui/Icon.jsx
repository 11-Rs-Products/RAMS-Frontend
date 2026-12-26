// One hand-drawn set on a 20px grid, so weights and corners match throughout.
const PATHS = {
  plus: 'M10 4v12M4 10h12',
  close: 'M5 5l10 10M15 5L5 15',
  menu: 'M3 6h14M3 10h14M3 14h9',
  send: 'M10 16V4.500M5 9l5-5 5 5',
  stop: 'M6 6h8v8H6z',
  clip: 'M14.500 9.500l-5 5a3.200 3.200 0 0 1-4.500-4.500l6-6a2.200 2.200 0 0 1 3 3l-5.800 5.800a1 1 0 0 1-1.500-1.500l5-5',
  external: 'M8 5H4.500v10.500H15V12M11 4h5v5M16 4l-7 7',
  copy: 'M7.500 7.500h8v8h-8zM12.500 7.500v-3h-8v8h3',
  check: 'M4 10.500l4 4 8-9',
  up: 'M6.500 9l3-5.500c1.400 0 2 .9 1.800 2.200L11 8h4.200c.9 0 1.500.8 1.300 1.700l-1.200 5c-.2.800-.8 1.300-1.600 1.300H6.500zM3.500 9h3v7h-3z',
  down: 'M6.500 11l3 5.500c1.400 0 2-.9 1.800-2.200L11 12h4.200c.9 0 1.500-.8 1.300-1.700l-1.200-5c-.2-.8-.8-1.300-1.600-1.300H6.500zM3.500 4h3v7h-3z',
  speak: 'M3.500 8v4h3l4 3.500v-11l-4 3.500zM13.500 7.500a3.500 3.500 0 0 1 0 5M15.700 5.300a6.600 6.600 0 0 1 0 9.400',
  trash: 'M4 6h12M8 6V4h4v2M5.500 6l.8 10h7.400l.8-10',
  refresh: 'M15.500 8.500A6 6 0 0 0 4.700 7M4.500 3.500V7H8M4.500 11.500A6 6 0 0 0 15.300 13M15.500 16.500V13H12',
  more: 'M4.500 10h.01M10 10h.01M15.500 10h.01',
  chevron: 'M6 8l4 4 4-4',
  back: 'M12 5l-5 5 5 5',
  lock: 'M5 9h10v7.500H5zM7 9V6.500a3 3 0 0 1 6 0V9',
  alert: 'M10 3.500L17.500 16h-15zM10 8.500v3.500M10 14h.01',
  trail: 'M5 4v8.500a2 2 0 0 0 2 2h3M5 7.500h5M12.500 6h4v3h-4zM12.500 13h4v3h-4z',
  web: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM3 10h14M10 3c2.400 2 3.200 4.400 3.200 7s-.8 5-3.200 7c-2.400-2-3.200-4.400-3.200-7S7.600 5 10 3z',
  doc: 'M5 3h7l3.500 3.500V17H5zM12 3v3.500h3.500M7.500 10h5.500M7.500 13h5.500',
  sheet: 'M4 4h12v12H4zM4 8h12M4 12h12M8.500 8v8',
  slides: 'M3 4.500h14v9H3zM10 13.500V17M7 17h6',
  folder: 'M3 5h5l1.500 2H17v9H3z',
  person: 'M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 16.500c.6-3 3-4.500 6-4.500s5.400 1.500 6 4.500',
  path: 'M4 4v6a3 3 0 0 0 3 3h8M12 9.500l3.500 3.500-3.500 3.500',
  voice: 'M10 3a2.500 2.500 0 0 0-2.500 2.500v4a2.500 2.500 0 0 0 5 0v-4A2.500 2.500 0 0 0 10 3zM5 9.500a5 5 0 0 0 10 0M10 14.500V17',
  find: 'M9 4a5 5 0 1 0 0 10A5 5 0 0 0 9 4zM12.700 12.700L16.500 16.500',
  loop: 'M14.700 5.100C11.600 2.700 5.900 3.800 4.900 9.100c-.9 4.900 3.300 7.800 7.100 6.400 3.200-1.200 4-5.400 1.200-7-2.400-1.400-5.200.7-4.200 3 .6 1.400 2.400 1.300 2.600-.1',
}

export function Icon({ name, size = 20 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth={name === 'more' ? 2.6 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** The ram's horn: a path that curls round until it meets itself, which is where reading stops. */
export function Mark({ size = 28 }) {
  return (
    <svg className="mark-logo" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M23.500 8.200C18.600 4.400 9.200 6 7.600 14.600 6.200 22.400 13 27 19 24.800c5.200-1.900 6.400-8.700 2-11.200-3.900-2.200-8.300 1.200-6.800 4.900.9 2.200 3.900 2 4.200-.1"
        stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

const KINDS = { gdoc: 'doc', gsheet: 'sheet', sheet: 'sheet', gslides: 'slides', slides: 'slides', gfolder: 'folder', web: 'web' }
export const KindIcon = ({ kind, size = 18 }) => <Icon name={KINDS[kind] ?? 'doc'} size={size} />
