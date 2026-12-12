// Headless balance check: play full runs with the autopilot across seeds.
import { createRandom } from '../game/src/random.js';
import { createGame } from '../game/src/state.js';
import { playFullRun } from '../game/src/shots.js';

const seeds = process.argv[2] ? [Number(process.argv[2])] : Array.from({ length: 30 }, (_, i) => i + 1);
let wins = 0;
const rows = [];
for (const seed of seeds) {
  const api = createGame(createRandom(seed), seed);
  api.startRun();
  const result = playFullRun(api);
  const g = api.game;
  rows.push({ seed, result, hp: g.hp, rooms: g.stats.roomsCleared, battles: g.stats.battlesWon, slain: g.stats.enemiesSlain, deck: g.deck.length, turns: g.stats.turns, dmg: g.stats.damageDealt });
  if (result === 'victory') wins += 1;
}
console.table(rows);
console.log(`wins ${wins}/${seeds.length}`);
