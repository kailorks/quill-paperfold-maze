// The eight floors of the Paperfold Maze and how each is laid out: size, candle reach, loops,
// whether a brass key locks the exit, and which tools and inkwells lie in its dead ends.
import { createRandom, shuffle } from './seeded-random.js';
import { braidLoops, carveMaze, findDeadEnds, FLOOR, GATE, tileAt, tileIndex, DIRECTIONS } from './maze-generator.js';
import { routeTo, searchFrom } from './pathfinding.js';
import { placeFolds } from './fold-levers.js';

export const FLOOR_PLANS = [
  { name: 'The Margin', cols: 7, rows: 5, light: 6.5, loops: 0.0, key: false, picks: 1, compasses: 1, inkwells: 1, oilCost: 0.6 },
  { name: 'Dog-Eared Hall', cols: 9, rows: 6, light: 6, loops: 0.04, key: false, picks: 1, compasses: 1, inkwells: 2, oilCost: 0.7 },
  { name: 'The Crease', cols: 10, rows: 7, light: 5.5, loops: 0.05, key: true, picks: 1, compasses: 1, inkwells: 2, oilCost: 0.8 },
  { name: 'Inkwell Stairs', cols: 12, rows: 8, light: 5.5, loops: 0.06, key: true, picks: 2, compasses: 1, inkwells: 3, oilCost: 0.8 },
  { name: 'The Folded Stacks', cols: 14, rows: 9, light: 5, loops: 0.07, key: true, picks: 2, compasses: 2, inkwells: 3, oilCost: 0.9 },
  { name: 'Blotted Galleries', cols: 16, rows: 10, light: 4.5, loops: 0.08, key: true, picks: 2, compasses: 2, inkwells: 4, oilCost: 0.9 },
  { name: 'Gutter Labyrinth', cols: 18, rows: 11, light: 4.2, loops: 0.09, key: true, picks: 3, compasses: 2, inkwells: 4, oilCost: 1.0 },
  { name: 'The Final Fold', cols: 20, rows: 12, light: 4, loops: 0.1, key: true, picks: 3, compasses: 2, inkwells: 5, oilCost: 1.0 },
];

const passable = (maze) => (x, y) => tileAt(maze, x, y) === FLOOR || tileAt(maze, x, y) === GATE;

/** Rooms (odd tile coordinates) of the maze. */
function rooms(maze) {
  const list = [];
  for (let y = 1; y < maze.h; y += 2) for (let x = 1; x < maze.w; x += 2) list.push([x, y]);
  return list;
}

/** Builds floor `index` of a run: the maze, its start, exit, gate, key and pickups, and its par. */
export function buildFloor(index, seed) {
  const plan = FLOOR_PLANS[index];
  const random = createRandom(seed * 31 + index * 7919 + 17);
  const maze = carveMaze(plan.cols, plan.rows, random);

  // Start in a room of the left third, exit at the dead end farthest from it.
  const leftRooms = rooms(maze).filter(([x]) => x <= Math.max(3, maze.w / 3));
  const [sx, sy] = leftRooms[Math.floor(random() * leftRooms.length)];
  const fromStart = searchFrom(maze, sx, sy, passable(maze));
  const deadEnds = findDeadEnds(maze);
  let exit = null;
  for (const [x, y] of rooms(maze)) {
    if (!deadEnds[tileIndex(maze, x, y)] || (x === sx && y === sy)) continue;
    if (!exit || fromStart.dist[tileIndex(maze, x, y)] > fromStart.dist[tileIndex(maze, exit[0], exit[1])]) exit = [x, y];
  }
  const [ex, ey] = exit;

  // Loops, but never around the exit, which stays a single doorway the gate can lock.
  const keep = new Set([tileIndex(maze, ex, ey), tileIndex(maze, sx, sy)]);
  for (const [dx, dy] of DIRECTIONS) keep.add(tileIndex(maze, ex + dx, ey + dy));
  const loopPassages = braidLoops(maze, random, plan.loops, keep);
  // Loops add choices, not free shortcuts: close the newest ones while the exit sits under 85% of its
  // loop-free distance, so every floor stays at least as long as its size promises.
  const longest = fromStart.dist[tileIndex(maze, ex, ey)];
  while (loopPassages.length > 0 && searchFrom(maze, sx, sy, passable(maze)).dist[tileIndex(maze, ex, ey)] < longest * 0.85) {
    const [lx, ly] = loopPassages.pop();
    maze.tiles[tileIndex(maze, lx, ly)] = 1;
  }

  let gate = null;
  if (plan.key) {
    for (const [dx, dy] of DIRECTIONS) {
      if (tileAt(maze, ex + dx, ey + dy) === FLOOR) gate = [ex + dx, ey + dy];
    }
    maze.tiles[tileIndex(maze, gate[0], gate[1])] = GATE;
  }

  const dead = findDeadEnds(maze);
  const reach = searchFrom(maze, sx, sy, (x, y) => tileAt(maze, x, y) === FLOOR);
  const mainRoute = routeTo(maze, searchFrom(maze, sx, sy, passable(maze)), ex, ey);
  const onRoute = new Set(mainRoute.map(([x, y]) => tileIndex(maze, x, y)));
  const offRoute = searchFrom(maze, sx, sy, passable(maze));

  // Dead-end rooms ranked by how far they lie from start and route: the key hides in a deep one.
  const corners = rooms(maze)
    .filter(([x, y]) => dead[tileIndex(maze, x, y)] && !(x === ex && y === ey) && !(x === sx && y === sy) && reach.dist[tileIndex(maze, x, y)] > 0)
    .map(([x, y]) => {
      const back = searchFrom(maze, x, y, passable(maze));
      let fromRoute = 1e9;
      for (const at of onRoute) fromRoute = Math.min(fromRoute, back.dist[at]);
      return { x, y, score: offRoute.dist[tileIndex(maze, x, y)] + fromRoute * 2 };
    })
    .sort((a, b) => b.score - a.score);

  const items = new Map();
  let key = null;
  if (plan.key && corners.length > 0) {
    const pick = corners[Math.floor(random() * Math.min(3, corners.length))];
    key = [pick.x, pick.y];
    items.set(tileIndex(maze, pick.x, pick.y), 'key');
  }
  const spare = shuffle(random, corners.filter((c) => !items.has(tileIndex(maze, c.x, c.y))));
  const loot = [];
  for (let i = 0; i < plan.inkwells; i += 1) loot.push('ink');
  if (index > 0) loot.push('pick');
  if (index > 1) loot.push('compass');
  loot.forEach((kind, i) => {
    if (spare[i]) items.set(tileIndex(maze, spare[i].x, spare[i].y), kind);
  });

  // Par: the shortest run, through the key when there is one.
  const open = (x, y) => tileAt(maze, x, y) !== 1 && tileAt(maze, x, y) !== 2;
  let par;
  if (key) {
    const toKey = searchFrom(maze, sx, sy, (x, y) => tileAt(maze, x, y) === FLOOR);
    const keyToExit = searchFrom(maze, key[0], key[1], open);
    par = toKey.dist[tileIndex(maze, key[0], key[1])] + keyToExit.dist[tileIndex(maze, ex, ey)];
  } else {
    par = searchFrom(maze, sx, sy, open).dist[tileIndex(maze, ex, ey)];
  }

  const floor = { index, plan, maze, start: [sx, sy], exit: [ex, ey], gate, key, items, deadEnds: dead, par };
  placeFolds(floor, random, loopPassages);
  return floor;
}
