// Every card in Emberwright. A card is data: its effects are a small list the combat
// engine applies in order, so a new card is a few lines here and nothing else changes.
// `up` is the upgraded form (what a smithing rest site forges it into).
//
// Effect kinds:
//   damage {n, times?, all?, pierce?} — pierce ignores the target's block
//   block {n} / burn {n, all?} / draw {n} / heal {n}
//   weak {n} / vulnerable {n} — statuses on the target
//   power {power, n} — a power that lasts the combat (energy, block, strength)
export const CARD_DEFS = {
  'ember-strike': {
    name: 'Ember Strike', cost: 1, type: 'attack', glyph: '⚔',
    text: 'Deal 7 damage.',
    effect: [{ kind: 'damage', n: 7 }],
    up: { text: 'Deal 10 damage.', effect: [{ kind: 'damage', n: 10 }] },
  },
  'heavy-spark': {
    name: 'Heavy Spark', cost: 2, type: 'attack', glyph: '✦',
    text: 'Deal 13 damage.',
    effect: [{ kind: 'damage', n: 13 }],
    up: { text: 'Deal 17 damage.', effect: [{ kind: 'damage', n: 17 }] },
  },
  'twin-sparks': {
    name: 'Twin Sparks', cost: 1, type: 'attack', glyph: '✧',
    text: 'Deal 4 damage twice.',
    effect: [{ kind: 'damage', n: 4, times: 2 }],
    up: { text: 'Deal 5 damage twice.', effect: [{ kind: 'damage', n: 5, times: 2 }] },
  },
  'fan-flames': {
    name: 'Fan the Flames', cost: 1, type: 'attack', glyph: '♨',
    text: 'Deal 5 damage. +6 if the target is Burning.',
    effect: [{ kind: 'damage', n: 5, bonusVsBurn: 6 }],
    up: { text: 'Deal 7 damage. +8 if the target is Burning.', effect: [{ kind: 'damage', n: 7, bonusVsBurn: 8 }] },
  },
  'cinder-burst': {
    name: 'Cinder Burst', cost: 2, type: 'attack', glyph: '❋',
    text: 'Deal 9 damage to ALL enemies.',
    effect: [{ kind: 'damage', n: 9, all: true }],
    up: { text: 'Deal 12 damage to ALL enemies.', effect: [{ kind: 'damage', n: 12, all: true }] },
  },
  'piercing-ember': {
    name: 'Piercing Ember', cost: 1, type: 'attack', glyph: '➤',
    text: 'Deal 6 damage. Pierces Block.',
    effect: [{ kind: 'damage', n: 6, pierce: true }],
    up: { text: 'Deal 9 damage. Pierces Block.', effect: [{ kind: 'damage', n: 9, pierce: true }] },
  },
  guard: {
    name: 'Guard', cost: 1, type: 'skill', glyph: '▣',
    text: 'Gain 6 Block.',
    effect: [{ kind: 'block', n: 6 }],
    up: { text: 'Gain 9 Block.', effect: [{ kind: 'block', n: 9 }] },
  },
  stonewall: {
    name: 'Stonewall', cost: 2, type: 'skill', glyph: '▣',
    text: 'Gain 14 Block.',
    effect: [{ kind: 'block', n: 14 }],
    up: { text: 'Gain 18 Block.', effect: [{ kind: 'block', n: 18 }] },
  },
  kindle: {
    name: 'Kindle', cost: 1, type: 'skill', glyph: '♨',
    text: 'Apply 3 Burn to an enemy.',
    effect: [{ kind: 'burn', n: 3 }],
    up: { text: 'Apply 5 Burn to an enemy.', effect: [{ kind: 'burn', n: 5 }] },
  },
  stoke: {
    name: 'Stoke', cost: 0, type: 'skill', glyph: '↻',
    text: 'Draw 2 cards.',
    effect: [{ kind: 'draw', n: 2 }],
    up: { text: 'Draw 3 cards.', effect: [{ kind: 'draw', n: 3 }] },
  },
  'ember-ward': {
    name: 'Ember Ward', cost: 1, type: 'skill', glyph: '❖',
    text: 'Gain 7 Block. Apply 2 Burn to ALL enemies.',
    effect: [{ kind: 'block', n: 7 }, { kind: 'burn', n: 2, all: true }],
    up: { text: 'Gain 10 Block. Apply 3 Burn to ALL enemies.', effect: [{ kind: 'block', n: 10 }, { kind: 'burn', n: 3, all: true }] },
  },
  'ashen-feast': {
    name: 'Ashen Feast', cost: 1, type: 'skill', glyph: '♥',
    text: 'Heal 4 HP. Deal 6 damage.',
    effect: [{ kind: 'heal', n: 4 }, { kind: 'damage', n: 6 }],
    up: { text: 'Heal 6 HP. Deal 9 damage.', effect: [{ kind: 'heal', n: 6 }, { kind: 'damage', n: 9 }] },
  },
  'soot-veil': {
    name: 'Soot Veil', cost: 1, type: 'skill', glyph: '☁',
    text: 'Apply 2 Weak to an enemy.',
    effect: [{ kind: 'weak', n: 2 }],
    up: { text: 'Apply 3 Weak to an enemy.', effect: [{ kind: 'weak', n: 3 }] },
  },
  shatter: {
    name: 'Shatter', cost: 1, type: 'attack', glyph: '✕',
    text: 'Apply 2 Vulnerable. Deal 3 damage.',
    effect: [{ kind: 'vulnerable', n: 2 }, { kind: 'damage', n: 3 }],
    up: { text: 'Apply 3 Vulnerable. Deal 5 damage.', effect: [{ kind: 'vulnerable', n: 3 }, { kind: 'damage', n: 5 }] },
  },
  'ember-heart': {
    name: 'Ember Heart', cost: 2, type: 'power', glyph: '◆',
    text: 'Gain +1 Energy every turn.',
    effect: [{ kind: 'power', power: 'energy', n: 1 }],
    up: { cost: 1, text: 'Gain +1 Energy every turn.', effect: [{ kind: 'power', power: 'energy', n: 1 }] },
  },
  'iron-hide': {
    name: 'Iron Hide', cost: 1, type: 'power', glyph: '⬢',
    text: 'Gain 5 Block at the start of each turn.',
    effect: [{ kind: 'power', power: 'block', n: 5 }],
    up: { text: 'Gain 8 Block at the start of each turn.', effect: [{ kind: 'power', power: 'block', n: 8 }] },
  },
  whetstone: {
    name: 'Whetstone', cost: 1, type: 'power', glyph: '▲',
    text: 'Your attacks deal +2 damage.',
    effect: [{ kind: 'power', power: 'strength', n: 2 }],
    up: { text: 'Your attacks deal +3 damage.', effect: [{ kind: 'power', power: 'strength', n: 3 }] },
  },
};

/** The starter deck: what every run begins with. */
export const STARTER_DECK = [
  'ember-strike', 'ember-strike', 'ember-strike', 'ember-strike',
  'guard', 'guard', 'guard',
  'kindle', 'kindle',
  'cinder-burst',
];

/** Cards a reward may offer (the whole pool). */
export const REWARD_POOL = Object.keys(CARD_DEFS);

/** One card instance in a deck, hand or pile. */
export function makeCard(id, up = false) {
  return { id, up };
}

/** The definition a card instance plays with (upgraded form when forged). */
export function cardDef(card) {
  const def = CARD_DEFS[card.id];
  if (!card.up || !def.up) return def;
  return { ...def, ...def.up, cost: def.up.cost ?? def.cost };
}

/** Short label for a card, used in the deck list and the log. */
export function cardLabel(card) {
  return cardDef(card).name + (card.up ? '+' : '');
}
