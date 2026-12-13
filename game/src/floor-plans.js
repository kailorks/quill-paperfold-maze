// The eight escalating bookbinding chapters of the Paperfold Maze: each introduces larger
// chambers, tighter candlelight, brass key gates, origami fold levers, wax flares and smudges.
import { createSeededRandom, shuffleInPlace } from './seeded-random.js';
import { DIRECTIONS, FLOOR, GATE, WALL, braidStrategicLoops, carvePaperfoldMaze, findDeadEndTiles, tileAt, tileIndex } from './maze-generator.js';
import { reconstructRoute, searchShortestPaths } from './pathfinding.js';
import { placePaperFolds } from './fold-mechanics.js';
import { analyzeDeadEndBranches } from './dead-end-sense.js';

export const FLOOR_CHAPTERS = [
  { name: 'The Margin', cols: 7, rows: 5, light: 6.4, loops: 0.0, key: false, shears: 1, compasses: 1, flares: 1, inkwells: 1, oilCost: 0.34 },
  { name: 'Dog-Eared Hall', cols: 9, rows: 6, light: 6.0, loops: 0.04, key: false, shears: 2, compasses: 1, flares: 1, inkwells: 2, oilCost: 0.38 },
  { name: 'Brass & Binding', cols: 11, rows: 7, light: 5.6, loops: 0.05, key: true, shears: 2, compasses: 1, flares: 1, inkwells: 2, oilCost: 0.42 },
  { name: 'Botanical Press', cols: 12, rows: 8, light: 5.4, loops: 0.06, key: true, shears: 2, compasses: 1, flares: 2, inkwells: 3, oilCost: 0.44 },
  { name: 'The Gilded Folio', cols: 14, rows: 9, light: 5.0, loops: 0.07, key: true, shears: 2, compasses: 2, flares: 2, inkwells: 3, oilCost: 0.46 },
  { name: 'Blotted Galleries', cols: 16, rows: 10, light: 4.6, loops: 0.08, key: true, shears: 2, compasses: 2, flares: 2, inkwells: 4, oilCost: 0.48 },
  { name: 'Nocturne Blueprint', cols: 18, rows: 11, light: 4.3, loops: 0.09, key: true, shears: 3, compasses: 2, flares: 2, inkwells: 4, oilCost: 0.50 },
  { name: 'The Grand Binding', cols: 20, rows: 12, light: 4.1, loops: 0.1, key: true, shears: 3, compasses: 2, flares: 3, inkwells: 5, oilCost: 0.52 },
];

export function buildChapterFloor(index, seed) {
  const plan = FLOOR_CHAPTERS[index];
  const rng = createSeededRandom(seed * 37 + index * 7919 + 29);
  const maze = carvePaperfoldMaze(plan.cols, plan.rows, rng);
  const passable = (x, y) => tileAt(maze, x, y) === FLOOR || tileAt(maze, x, y) === GATE;

  const rooms = listRoomCoords(maze);
  const leftWing = rooms.filter(([x]) => x <= Math.max(3, maze.w / 3));
  const [sx, sy] = leftWing[Math.floor(rng() * leftWing.length)];
  const fromStart = searchShortestPaths(maze, sx, sy, passable);
  const initialDead = findDeadEndTiles(maze);

  let exit = null;
  for (const [x, y] of rooms) {
    if (!initialDead[tileIndex(maze, x, y)] || (x === sx && y === sy)) continue;
    if (!exit || fromStart.dist[tileIndex(maze, x, y)] > fromStart.dist[tileIndex(maze, exit[0], exit[1])]) {
      exit = [x, y];
    }
  }
  const [ex, ey] = exit;

  const keep = new Set([tileIndex(maze, ex, ey), tileIndex(maze, sx, sy)]);
  for (const [dx, dy] of DIRECTIONS) keep.add(tileIndex(maze, ex + dx, ey + dy));
  const rawLoops = braidStrategicLoops(maze, rng, plan.loops, keep);
  const spanningDist = fromStart.dist[tileIndex(maze, ex, ey)];
  const loopPassages = [];
  // Keep every braided loop that preserves at least 86% of the spanning distance to exit.
  for (const [lx, ly] of rawLoops) maze.tiles[tileIndex(maze, lx, ly)] = WALL;
  for (const [lx, ly] of rawLoops) {
    maze.tiles[tileIndex(maze, lx, ly)] = FLOOR;
    if (searchShortestPaths(maze, sx, sy, passable).dist[tileIndex(maze, ex, ey)] >= spanningDist * 0.86) {
      loopPassages.push([lx, ly]);
    } else {
      maze.tiles[tileIndex(maze, lx, ly)] = WALL;
    }
  }

  let gate = null;
  if (plan.key) {
    for (const [dx, dy] of DIRECTIONS) {
      if (tileAt(maze, ex + dx, ey + dy) === FLOOR) gate = [ex + dx, ey + dy];
    }
    maze.tiles[tileIndex(maze, gate[0], gate[1])] = GATE;
  }

  const deadEnds = findDeadEndTiles(maze);
  const floorOnly = (x, y) => tileAt(maze, x, y) === FLOOR;
  const reach = searchShortestPaths(maze, sx, sy, floorOnly);
  const mainRoute = reconstructRoute(maze, searchShortestPaths(maze, sx, sy, passable), ex, ey);
  const onMain = new Set(mainRoute.map(([x, y]) => tileIndex(maze, x, y)));
  const offDist = searchShortestPaths(maze, sx, sy, passable);

  const pockets = rooms
    .filter(([x, y]) => deadEnds[tileIndex(maze, x, y)] && !(x === ex && y === ey) && !(x === sx && y === sy) && reach.dist[tileIndex(maze, x, y)] > 0)
    .map(([x, y]) => {
      const back = searchShortestPaths(maze, x, y, passable);
      let branchLen = 1e9;
      for (const at of onMain) branchLen = Math.min(branchLen, back.dist[at]);
      return { x, y, score: offDist.dist[tileIndex(maze, x, y)] + branchLen * 2.2 };
    })
    .sort((a, b) => b.score - a.score);

  const items = new Map();
  let key = null;
  if (plan.key && pockets.length > 0) {
    const picked = pockets[Math.floor(rng() * Math.min(3, pockets.length))];
    key = [picked.x, picked.y];
    items.set(tileIndex(maze, picked.x, picked.y), 'key');
  }

  const spare = shuffleInPlace(rng, pockets.filter((p) => !items.has(tileIndex(maze, p.x, p.y))));
  const loot = [];
  for (let i = 0; i < plan.inkwells; i += 1) loot.push('ink');
  if (index > 0) loot.push('shears');
  if (index > 1) loot.push('compass');
  if (index > 2) loot.push('flare');
  loot.forEach((kind, idx) => {
    if (spare[idx]) items.set(tileIndex(maze, spare[idx].x, spare[idx].y), kind);
  });

  const openAny = (x, y) => tileAt(maze, x, y) !== WALL && tileAt(maze, x, y) !== 2;
  let par;
  if (key) {
    const toKey = searchShortestPaths(maze, sx, sy, floorOnly);
    const toExit = searchShortestPaths(maze, key[0], key[1], openAny);
    par = toKey.dist[tileIndex(maze, key[0], key[1])] + toExit.dist[tileIndex(maze, ex, ey)];
  } else {
    par = searchShortestPaths(maze, sx, sy, openAny).dist[tileIndex(maze, ex, ey)];
  }

  const floor = { index, plan, maze, start: [sx, sy], exit: [ex, ey], gate, key, items, deadEnds, par };
  placePaperFolds(floor, rng, loopPassages);
  analyzeDeadEndBranches(floor);
  return floor;
}

function listRoomCoords(maze) {
  const out = [];
  for (let y = 1; y < maze.h; y += 2) {
    for (let x = 1; x < maze.w; x += 2) out.push([x, y]);
  }
  return out;
}
