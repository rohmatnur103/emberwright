// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// "Emberwright": Wren the emberwright climbs the Ashen Spire, forging living cards from
// embers to face what waits at the top. A run is a branching map of rooms that ends in
// a boss; every fight is won or lost with the deck you built along the way.
export const FIELD = { width: 1280, height: 720 };

/** Player's starting health and energy. */
export const PLAYER = { maxHp: 70, energy: 3, handSize: 5 };

/** Rest site: heal this much, or upgrade one card instead. */
export const REST = { heal: 28, treasureHeal: 12 };

/** The map: 12 floors, the last one the boss. */
export const MAP_FLOORS = 12;

export const PALETTE = {
  backdrop: '#0d0a12',
  backdropTop: '#1c1226',
  backdropBottom: '#0a070e',
  emberGlow: '#ff9d2e',
  ember: '#ffb347',
  emberCore: '#fff3c4',
  flame: '#ff6b35',
  ash: '#8a7f96',
  panel: '#171221',
  panelEdge: '#3a2f52',
  panelLight: '#221a33',
  text: '#f5eedd',
  muted: '#a89cc0',
  faint: '#6f6584',
  danger: '#ff6b5e',
  heal: '#7ee2a0',
  block: '#7fc4ff',
  gold: '#ffd94d',
  cardBack: '#2b1f3d',
  cardAttack: '#5a2a22',
  cardSkill: '#22384f',
  cardPower: '#4d3a1e',
  cardEdge: '#8a6f3f',
  enemyPanel: '#1d1428',
  enemyEdge: '#4a3560',
  mapLine: '#5a4a78',
  mapNode: '#3a2f52',
  mapCurrent: '#ffd94d',
  mapNext: '#7ee2a0',
  mapBoss: '#ff6b5e',
  victory: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberwright.best';
