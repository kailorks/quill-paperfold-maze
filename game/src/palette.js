// Bookbinding chapter themes and shared ink colours. Pure vermilion is reserved exclusively
// for the exit archway, beacon and map star so the way out reads instantly on every floor.

export const CHAPTER_THEMES = [
  {
    name: 'The Margin',
    wallTop: '#2c3d72', wallFront: '#182348', wallEdge: '#5b73b8', wallTrim: '#c9a66b',
    paper: '#f4e8cd', paperAlt: '#ecddb8', paperGrid: 'rgba(110, 84, 48, 0.14)',
    fogBg: '#0f162b', fogLine: 'rgba(104, 134, 198, 0.12)', memoryTint: 'rgba(20, 30, 62, 0.34)',
  },
  {
    name: 'Dog-Eared Hall',
    wallTop: '#235266', wallFront: '#122f3c', wallEdge: '#4d8ca4', wallTrim: '#d8b46d',
    paper: '#f3ebd4', paperAlt: '#e8dec0', paperGrid: 'rgba(72, 92, 86, 0.14)',
    fogBg: '#0c1922', fogLine: 'rgba(84, 152, 178, 0.12)', memoryTint: 'rgba(14, 34, 46, 0.34)',
  },
  {
    name: 'Brass & Binding',
    wallTop: '#383b7c', wallFront: '#1d1e4a', wallEdge: '#6b70c4', wallTrim: '#e5be66',
    paper: '#f5e9ce', paperAlt: '#ebdcb8', paperGrid: 'rgba(95, 78, 56, 0.14)',
    fogBg: '#111229', fogLine: 'rgba(122, 126, 206, 0.12)', memoryTint: 'rgba(22, 24, 58, 0.34)',
  },
  {
    name: 'Botanical Press',
    wallTop: '#265347', wallFront: '#132e27', wallEdge: '#4f8f7c', wallTrim: '#e0bc6f',
    paper: '#f2edd6', paperAlt: '#e6e0c2', paperGrid: 'rgba(66, 94, 72, 0.14)',
    fogBg: '#0d1b18', fogLine: 'rgba(86, 156, 132, 0.12)', memoryTint: 'rgba(16, 36, 32, 0.34)',
  },
  {
    name: 'The Gilded Folio',
    wallTop: '#4c3269', wallFront: '#27173b', wallEdge: '#8560b0', wallTrim: '#f0c45e',
    paper: '#f5e7cb', paperAlt: '#ebd8b3', paperGrid: 'rgba(116, 84, 52, 0.14)',
    fogBg: '#140f24', fogLine: 'rgba(150, 114, 198, 0.12)', memoryTint: 'rgba(28, 18, 52, 0.34)',
  },
  {
    name: 'Blotted Galleries',
    wallTop: '#5c2c4a', wallFront: '#321427', wallEdge: '#9b5882', wallTrim: '#e8bc68',
    paper: '#f3e5cb', paperAlt: '#e9d6b3', paperGrid: 'rgba(112, 76, 62, 0.14)',
    fogBg: '#180d19', fogLine: 'rgba(168, 98, 138, 0.12)', memoryTint: 'rgba(34, 16, 36, 0.34)',
  },
  {
    name: 'Nocturne Blueprint',
    wallTop: '#1d4468', wallFront: '#0e253c', wallEdge: '#4789bf', wallTrim: '#efb65a',
    paper: '#ede8d6', paperAlt: '#e0dac2', paperGrid: 'rgba(54, 88, 126, 0.16)',
    fogBg: '#0a1626', fogLine: 'rgba(88, 162, 224, 0.15)', memoryTint: 'rgba(12, 30, 52, 0.34)',
  },
  {
    name: 'The Grand Binding',
    wallTop: '#3e294f', wallFront: '#1e1229', wallEdge: '#7a5899', wallTrim: '#f2c357',
    paper: '#f4e6c7', paperAlt: '#e9d7b0', paperGrid: 'rgba(104, 76, 54, 0.14)',
    fogBg: '#120c1d', fogLine: 'rgba(148, 116, 184, 0.13)', memoryTint: 'rgba(26, 18, 44, 0.34)',
  },
];

export const UI_COLORS = {
  night: '#0c1021',
  panelDark: '#12182f',
  panelDeep: '#0c1124',
  exit: '#ff4d2e',
  exitGlow: 'rgba(255, 92, 54, 0.62)',
  brass: '#f3c14b',
  brassDark: '#9e6c1e',
  foldTop: '#e6a642',
  foldLight: '#f8d288',
  foldFront: '#9c5d18',
  compass: '#32e6cc',
  shearGold: '#f5be4f',
  flareGlow: '#ff9642',
  inkTrail: '#2f62d6',
  draftCool: '#5b8dff',
  danger: '#e04235',
  okGreen: '#6be89a',
  text: '#f6ecd6',
  textDim: 'rgba(246, 236, 214, 0.65)',
  parchment: '#f1e3c0',
  parchmentRim: '#c2a978',
  parchmentInk: '#1c2654',
};

export function chapterThemeFor(floorIndex) {
  return CHAPTER_THEMES[floorIndex % CHAPTER_THEMES.length];
}
