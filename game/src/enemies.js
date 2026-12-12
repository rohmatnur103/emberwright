// The creatures of the Ashen Spire. Each enemy is a pattern of intents that repeats:
// an intent says what it will do on its turn, and the player sees it before it happens,
// so every fight is a plan, not a surprise.
//
// Intent kinds: attack {n, times?} / block {n} / buff {power, n} / debuff {kind, n} / burn {n}
//   — debuff 'weak' makes the player deal 25% less; 'vulnerable' is applied to the player
//     by nothing here (enemies use weak and burn); 'strength' raises attack damage.
export const ENEMY_DEFS = {
  'cinder-moth': {
    name: 'Cinder Moth', glyph: '✿', color: '#c98cff', hp: 18,
    intents: [
      { kind: 'attack', n: 5 },
      { kind: 'attack', n: 7 },
      { kind: 'debuff', debuff: 'weak', n: 1 },
    ],
  },
  'spark-imp': {
    name: 'Spark Imp', glyph: '♦', color: '#ff8a5e', hp: 13,
    intents: [
      { kind: 'attack', n: 4 },
      { kind: 'burn', n: 2 },
      { kind: 'attack', n: 4 },
    ],
  },
  'pebble-golem': {
    name: 'Pebble Golem', glyph: '⬢', color: '#9aa78f', hp: 28,
    intents: [
      { kind: 'attack', n: 8 },
      { kind: 'block', n: 12 },
      { kind: 'attack', n: 10 },
    ],
  },
  'ash-hound': {
    name: 'Ash Hound', glyph: '➤', color: '#b0b8c9', hp: 24,
    intents: [
      { kind: 'attack', n: 4, times: 2 },
      { kind: 'attack', n: 7 },
      { kind: 'buff', power: 'strength', n: 2 },
    ],
  },
  'ember-wisp': {
    name: 'Ember Wisp', glyph: '♨', color: '#ffb347', hp: 16,
    intents: [
      { kind: 'attack', n: 6 },
      { kind: 'burn', n: 2 },
      { kind: 'attack', n: 6 },
    ],
  },
  'molten-knight': {
    name: 'Molten Knight', glyph: '⚔', color: '#ff5e4d', hp: 48, elite: true,
    intents: [
      { kind: 'attack', n: 10 },
      { kind: 'attack', n: 7, block: 8 },
      { kind: 'buff', power: 'strength', n: 2 },
      { kind: 'attack', n: 13 },
    ],
  },
  'ashen-colossus': {
    name: 'Ashen Colossus', glyph: '♛', color: '#ff6b5e', hp: 70, boss: true,
    intents: [
      { kind: 'attack', n: 10 },
      { kind: 'attack', n: 7, block: 12 },
      { kind: 'attack', n: 6, debuff: 'weak', n: 2 },
      { kind: 'buff', power: 'strength', n: 3 },
    ],
    enragedIntents: [
      { kind: 'attack', n: 13 },
      { kind: 'attack', n: 9, block: 14 },
      { kind: 'attack', n: 8, times: 2 },
      { kind: 'buff', power: 'strength', n: 4 },
    ],
  },
};

/** Human-readable intent text, e.g. "Attack 12" or "Gain 8 Block". */
export function intentText(intent) {
  switch (intent.kind) {
    case 'attack': return `Attack ${intent.n}${intent.times ? ` ×${intent.times}` : ''}${intent.block ? ` + ${intent.block} Block` : ''}${intent.debuff ? ' + Weak' : ''}`;
    case 'block': return `Gain ${intent.n} Block`;
    case 'buff': return `+${intent.n} Strength`;
    case 'debuff': return intent.debuff === 'weak' ? `Apply ${intent.n} Weak` : `Apply ${intent.n} Burn`;
    case 'burn': return `Apply ${intent.n} Burn`;
    default: return '';
  }
}

/** Short glyph for the intent badge. */
export function intentGlyph(intent) {
  switch (intent.kind) {
    case 'attack': return '⚔';
    case 'block': return '🛡';
    case 'buff': return '✦';
    case 'debuff': return '☠';
    case 'burn': return '♨';
    default: return '?';
  }
}
