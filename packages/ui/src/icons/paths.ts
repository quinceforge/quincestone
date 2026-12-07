/*
 * Quincestone icon set. 24 x 24 grid, 1.5 stroke, butt caps, mitre joins, 2 px optical inset.
 * Straight terminals and 45-degree cuts echo the Cornerstone Q; no rounded line ends.
 * Each entry is SVG path data drawn as a stroke (fill: none).
 */
const circle = (cx: number, cy: number, r: number) => `M${cx + r} ${cy}a${r} ${r} 0 1 1-${2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0Z`;
const ring = circle(12, 12, 8.25);

export const ICONS = {
  // navigation and actions
  search: `${circle(10.5, 10.5, 6.25)} M15 15l5.25 5.25`,
  menu: "M3.75 7h16.5 M3.75 12h16.5 M3.75 17h16.5",
  close: "M6 6l12 12 M18 6L6 18",
  "chevron-down": "M6.5 9.5l5.5 5.5 5.5-5.5",
  "chevron-up": "M6.5 14.5L12 9l5.5 5.5",
  "chevron-right": "M9.5 6.5l5.5 5.5-5.5 5.5",
  "chevron-left": "M14.5 6.5L9 12l5.5 5.5",
  "arrow-right": "M4.5 12h15 M13.5 6l6 6-6 6",
  "arrow-left": "M19.5 12h-15 M10.5 6l-6 6 6 6",
  external: "M9 6.5h8.5V15 M17.5 6.5l-11 11",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  more: `${circle(6, 12, 0.75)} ${circle(12, 12, 0.75)} ${circle(18, 12, 0.75)}`,
  filter: "M4 6.5h16 M7 12h10 M10 17.5h4",
  sort: "M8 4.5v15 M4.5 16l3.5 3.5 3.5-3.5 M16 19.5v-15 M12.5 8L16 4.5 19.5 8",
  "sort-asc": "M12 19.5v-15 M7 9.5l5-5 5 5",
  "sort-desc": "M12 4.5v15 M7 14.5l5 5 5-5",
  sliders: "M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4",
  edit: "M14.5 5.5l4 4L9 19H5v-4Z M12.5 7.5l4 4",
  trash: "M4.5 7h15 M9.5 7V4.5h5V7 M6.5 7l1 13h9l1-13 M10.25 11v5.5 M13.75 11v5.5",
  copy: "M8.5 8.5h11v11h-11Z M15.5 8.5v-4h-11v11h4",
  link: "M10 14l4-4 M8.5 11.5l-2.25 2.25a3.18 3.18 0 0 0 4.5 4.5L13 16 M11 8l2.25-2.25a3.18 3.18 0 0 1 4.5 4.5L15.5 12.5",
  download: "M12 4v11 M7.5 10.5L12 15l4.5-4.5 M4.5 19.5h15",
  upload: "M12 15V4 M7.5 8.5L12 4l4.5 4.5 M4.5 19.5h15",
  eye: `M2.75 12c2-4 5.25-6.25 9.25-6.25s7.25 2.25 9.25 6.25c-2 4-5.25 6.25-9.25 6.25S4.75 16 2.75 12Z ${circle(12, 12, 3)}`,
  grid: "M4.5 4.5h6v6h-6Z M13.5 4.5h6v6h-6Z M4.5 13.5h6v6h-6Z M13.5 13.5h6v6h-6Z",
  list: "M8.5 6.5h11 M8.5 12h11 M8.5 17.5h11 M4.5 6.5h1.5 M4.5 12h1.5 M4.5 17.5h1.5",
  globe: `${ring} M3.75 12h16.5 M12 3.75c2.25 2.25 3.25 5 3.25 8.25S14.25 18 12 20.25C9.75 18 8.75 15.25 8.75 12S9.75 6 12 3.75Z`,
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z",
  sun: `${circle(12, 12, 3.75)} M12 2.75v2 M12 19.25v2 M2.75 12h2 M19.25 12h2 M5.46 5.46l1.41 1.41 M17.13 17.13l1.41 1.41 M5.46 18.54l1.41-1.41 M17.13 6.87l1.41-1.41`,
  // status
  info: `${ring} M12 11v5.5 M12 7.75v1.5`,
  success: `${ring} M8.25 12.25l2.5 2.5 5-5`,
  warning: "M12 4l8.5 15.5h-17Z M12 10v4.5 M12 16.25v1.5",
  error: `${ring} M9.25 9.25l5.5 5.5 M14.75 9.25l-5.5 5.5`,
  clock: `${ring} M12 7.5V12l3 2`,
  lock: "M5.5 10.5h13v9.5h-13Z M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5",
  shield: "M12 3.75l7 2.75v5.25c0 4.25-3 7.25-7 8.5-4-1.25-7-4.25-7-8.5V6.5Z",
  "shield-check": "M12 3.75l7 2.75v5.25c0 4.25-3 7.25-7 8.5-4-1.25-7-4.25-7-8.5V6.5Z M9 12l2.25 2.25L15.5 10",
  bell: "M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5Z M10 20.25h4",
  // people, places, work
  user: `${circle(12, 7.5, 3.5)} M4.75 20.25c.75-4 3.5-6 7.25-6s6.5 2 7.25 6`,
  users: `${circle(9, 8, 3)} M3.5 19c.5-3.25 2.5-5 5.5-5s5 1.75 5.5 5 M15 5.25a3 3 0 0 1 0 5.5 M16.5 14.25c2.25.5 3.5 2 4 4.75`,
  review: `${circle(10.5, 7.5, 3.5)} M3.5 19.5c.6-3.5 3-5.25 7-5.25 M14.5 17.25l2 2 4-4`,
  workspace: "M5 20.25V4.5h9v15.75 M14 9h5v11.25 M3.5 20.25h17 M8 8h3 M8 11.5h3 M8 15h3",
  home: "M4 10.5L12 4l8 6.5v9.75H4Z M9.5 20.25v-5.5h5v5.5",
  pin: `M12 20.5s6-5.25 6-10.5a6 6 0 0 0-12 0c0 5.25 6 10.5 6 10.5Z ${circle(12, 10, 2.25)}`,
  card: "M3.5 6h17v12h-17Z M3.5 10h17 M6.5 14.5h4",
  heart: "M12 19.5S4 14.5 4 9.25A4 4 0 0 1 12 7.5a4 4 0 0 1 8 1.75C20 14.5 12 19.5 12 19.5Z",
  support: `${ring} M9.75 9.5a2.25 2.25 0 1 1 3.25 2c-.75.4-1 .9-1 1.75 M12 16.25v1.5`,
  // commerce
  bag: "M5 8h14l-1 12.25H6Z M8.75 8V6.5a3.25 3.25 0 0 1 6.5 0V8",
  tag: `M3.75 12.4V3.75h8.65l8.1 8.1-8.75 8.75Z ${circle(8.5, 8.5, 0.75)}`,
  truck: `M3 6.5h11v9.5H3Z M14 10h4l3 3v3h-2.5 M10 16h4.5 ${circle(7.25, 17.75, 1.75)} ${circle(17.25, 17.75, 1.75)}`,
  return: "M9 5.5L5 9.5l4 4 M5 9.5h9.5a4.5 4.5 0 0 1 0 9H9",
  package: "M4 7.5L12 3.75l8 3.75v9L12 20.25 4 16.5Z M4 7.5l8 3.75 8-3.75 M12 11.25v9",
  // operations and governance
  document: "M6 3.75h8l4 4v12.5H6Z M14 3.75v4h4 M9 12.5h6 M9 16h6",
  agreement: "M6 3.75h8l4 4v12.5H6Z M14 3.75v4h4 M9 14l2 2 4-4",
  exchange: "M4.5 8.5h13 M14 5l3.5 3.5L14 12 M19.5 15.5h-13 M10 12l-3.5 3.5L10 19",
  inbox: "M4 13.5l2.5-8.25h11L20 13.5v6.25H4Z M4 13.5h4.5l1 2h5l1-2H20",
  chart: "M4.5 19.5h15 M7 16.5V11 M11 16.5v-10 M15 16.5v-4 M19 16.5v-8",
  signal: "M3.5 12h4l2.5-6 4 12 2.5-6h4",
  flag: "M5.5 20.5V4 M5.5 4.75h11.5l-2.5 4 2.5 4H5.5",
  audit: "M7.5 4.5h-2v16h13v-16h-2 M9 3.5h6v2.5H9Z M9 11h6 M9 15h6",
  policy: "M12 4v16 M7 20h10 M5 7.5h14 M5 7.5l-2.5 6a2.5 2.5 0 0 0 5 0Z M19 7.5l-2.5 6a2.5 2.5 0 0 0 5 0Z",
  workflow: "M4.5 4.5h5v5h-5Z M14.5 14.5h5v5h-5Z M7 9.5v3.5a1.5 1.5 0 0 0 1.5 1.5h6",
  integration: "M9 3.5v4 M15 3.5v4 M6.5 7.5h11v3.5a5.5 5.5 0 0 1-11 0Z M12 16.5v4",
  layers: "M12 4l8.5 4.25L12 12.5 3.5 8.25Z M3.5 12.25L12 16.5l8.5-4.25 M3.5 16.25L12 20.5l8.5-4.25",
  // Shop departments
  drive: `${ring} ${circle(12, 12, 2.25)} M3.9 10.5l5.9 1 M20.1 10.5l-5.9 1 M12 14.25v6`,
  living: "M4.5 11V8.5h15V11 M3.5 11h3v4h11v-4h3v6.5h-17Z M5.5 17.5v2 M18.5 17.5v2",
  travel: "M4.5 8h15v11h-15Z M9 8V5h6v3 M8.5 8v11 M15.5 8v11",
  work: "M3.75 8h16.5v11.25H3.75Z M9 8V5.25h6V8 M3.75 13h7.25 M13 13h7.25 M11 11.75h2v2.5h-2Z",
  tech: "M7 7h10v10H7Z M10 10h4v4h-4Z M9.5 3.5V7 M14.5 3.5V7 M9.5 17v3.5 M14.5 17v3.5 M3.5 9.5H7 M3.5 14.5H7 M17 9.5h3.5 M17 14.5h3.5",
} as const;

export type IconName = keyof typeof ICONS;
