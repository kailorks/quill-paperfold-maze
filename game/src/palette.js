// Colours: cream paper corridors, ink walls whose hue deepens floor by floor, and one vermilion
// reserved for the exit so the way out always stands apart from everything else.
export const PAPER = '#efe2c4';
export const PAPER_SHADE = '#d9c9a5';
export const PAPER_LINE = 'rgba(120, 96, 60, 0.13)';
export const NIGHT = '#0a0d1a';
export const EXIT = '#ff5a36';
export const EXIT_GLOW = 'rgba(255, 110, 60, 0.55)';
export const BRASS = '#f2c14e';
export const INK_BLUE = '#3d8bff';
export const COMPASS = '#38e0c8';
export const CHALK = '#fffaf0';
export const TEXT = '#f4ead2';
export const TEXT_DIM = 'rgba(244, 234, 210, 0.62)';

/** Wall colours per floor: [top face, front face, top edge]. */
const WALLS = [
  ['#33407a', '#1b2248', '#5465a8'],
  ['#2f4f7a', '#182b48', '#4f78a8'],
  ['#3b3f86', '#1f2150', '#6165b8'],
  ['#4a3b7e', '#271e4a', '#7663b0'],
  ['#2f6f8a', '#173d4c', '#5fb0cc'],
  ['#5a3866', '#311d3a', '#8a5c98'],
  ['#2e3a5a', '#161d33', '#56658f'],
  ['#3a2f55', '#1d1730', '#64568a'],
];

export function wallColours(floorIndex) {
  return WALLS[floorIndex % WALLS.length];
}
