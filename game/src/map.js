// The branching map of a run: 12 floors from the Spire Gate to the Ashen Colossus.
// Each floor holds 1-3 rooms; a room links to the rooms of the next floor near it, so
// every run is a road with real choices, and the road always ends at the boss.
import { randInt, randPick } from './random.js';
import { MAP_FLOORS } from './config.js';

export const ROOM_TYPES = {
  battle: { label: 'Battle', glyph: '⚔', color: '#ff8a5e' },
  elite: { label: 'Elite', glyph: '♛', color: '#ff5e4d' },
  rest: { label: 'Rest', glyph: '♥', color: '#7ee2a0' },
  treasure: { label: 'Treasure', glyph: '◆', color: '#ffd94d' },
  boss: { label: 'Boss', glyph: '♛', color: '#ff6b5e' },
};

const FLOOR_PLAN = [
  ['battle', 'battle'],
  ['battle', 'battle', 'treasure'],
  ['battle', 'rest', 'battle'],
  ['elite', 'battle'],
  ['battle', 'treasure', 'battle'],
  ['rest', 'battle'],
  ['battle', 'elite', 'battle'],
  ['battle', 'treasure', 'battle'],
  ['rest', 'battle'],
  ['battle', 'elite'],
  ['battle', 'battle', 'treasure'],
  ['boss'],
];

/** Build the map for a seed. Floors are rows; rooms sit in columns 0..2. */
export function generateMap(random) {
  const floors = [];
  for (let f = 0; f < MAP_FLOORS; f += 1) {
    const types = FLOOR_PLAN[f];
    const nodes = types.map((type, i) => ({
      id: `f${f}n${i}`,
      floor: f,
      col: types.length === 1 ? 1 : i === 0 ? 0 : i === types.length - 1 ? 2 : 1,
      type,
      next: [],
    }));
    floors.push(nodes);
  }
  // Link each room to rooms of the next floor near its column, then make sure every
  // room has at least one road in.
  for (let f = 0; f < MAP_FLOORS - 1; f += 1) {
    for (const node of floors[f]) {
      const near = floors[f + 1].filter((n) => Math.abs(n.col - node.col) <= 1);
      const pick = randPick(random, near);
      node.next.push(pick.id);
      if (near.length > 1 && random() < 0.5) {
        const other = randPick(random, near.filter((n) => n.id !== pick.id));
        if (other) node.next.push(other.id);
      }
    }
    for (const next of floors[f + 1]) {
      const hasIn = floors[f].some((n) => n.next.includes(next.id));
      if (!hasIn) {
        const from = floors[f].reduce((best, n) => (Math.abs(n.col - next.col) < Math.abs(best.col - next.col) ? n : best), floors[f][0]);
        from.next.push(next.id);
      }
    }
  }
  return { floors, floorCount: MAP_FLOORS };
}

/** Find a room by id. */
export function findRoom(map, id) {
  for (const floor of map.floors) {
    for (const node of floor) if (node.id === id) return node;
  }
  return null;
}

/** The rooms the player may enter next (floor 0 when the run starts). */
export function nextRooms(map, currentId) {
  if (!currentId) return map.floors[0].slice();
  const cur = findRoom(map, currentId);
  if (!cur) return [];
  const floor = map.floors[cur.floor + 1];
  if (!floor) return [];
  return floor.filter((n) => cur.next.includes(n.id));
}

/** Column x positions for the map drawing (three columns across the board). */
export function roomX(col) {
  return [430, 640, 850][col] ?? 640;
}

/** Row y for a floor (floor 0 at the bottom, the boss at the top). */
export function roomY(floor, floorCount) {
  const top = 158;
  const bottom = 625;
  if (floorCount <= 1) return bottom;
  return bottom - ((bottom - top) * floor) / (floorCount - 1);
}
