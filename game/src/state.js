// The whole game, as pure rules: the run, the map, the combat, the rewards. The
// renderer only paints this state and the input only calls these methods, so the same
// code can be driven headlessly — a full run can be simulated in Node to prove the
// game is winnable before a screenshot is ever taken.
//
// Statuses: Burn ticks at the start of the bearer's turn and then fades by 1 (it
// ignores Block). Weak makes the bearer deal 25% less damage. Vulnerable makes the
// bearer take 50% more. Strength raises attack damage. Block absorbs damage and
// resets at the start of its bearer's next turn.
import { PLAYER, REST } from './config.js';
import { CARD_DEFS, REWARD_POOL, STARTER_DECK, cardDef, makeCard } from './cards.js';
import { ENEMY_DEFS } from './enemies.js';
import { generateMap, nextRooms } from './map.js';
import { randInt, randPick, shuffle } from './random.js';

export const EVENT_PLAY = 'play';
export const EVENT_HIT = 'hit';
export const EVENT_BLOCK = 'block';
export const EVENT_HEAL = 'heal';
export const EVENT_DEATH = 'death';
export const EVENT_WIN = 'win';
export const EVENT_OVER = 'over';
export const EVENT_DRAW = 'draw';
export const EVENT_TURN = 'turn';

const BATTLE_POOL_EARLY = ['cinder-moth', 'spark-imp', 'ember-wisp'];
const BATTLE_POOL_LATE = ['pebble-golem', 'ash-hound', 'cinder-moth', 'ember-wisp'];

function encounterFor(random, type, floor) {
  if (type === 'boss') return ['ashen-colossus'];
  if (type === 'elite') return floor >= 7 ? ['molten-knight', 'spark-imp'] : ['molten-knight'];
  if (floor < 3) {
    if (random() < 0.45) return [randPick(random, BATTLE_POOL_EARLY)];
    return [randPick(random, BATTLE_POOL_EARLY), randPick(random, ['spark-imp', 'ember-wisp'])];
  }
  if (floor < 6) {
    if (random() < 0.4) return [randPick(random, BATTLE_POOL_LATE)];
    return [randPick(random, BATTLE_POOL_LATE), randPick(random, BATTLE_POOL_EARLY)];
  }
  if (random() < 0.55) return [randPick(random, BATTLE_POOL_LATE), randPick(random, BATTLE_POOL_EARLY)];
  return [randPick(random, BATTLE_POOL_LATE), randPick(random, BATTLE_POOL_EARLY), 'spark-imp'];
}

export function createGame(random, seed) {
  const game = {
    seed,
    screen: 'title',
    overlay: null, // 'deck' when the deck view is open over map/combat
    restMode: null, // 'upgrade' when smithing at a rest site
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    map: generateMap(random),
    currentRoomId: null,
    visited: [],
    drawPile: [],
    discardPile: [],
    exhaustPile: [],
    hand: [],
    energy: 0,
    energyMax: PLAYER.energy,
    block: 0,
    weak: 0,
    vulnerable: 0,
    burn: 0,
    combat: null,
    reward: null,
    selected: -1,
    events: [],
    floaters: [],
    message: '',
    stats: { turns: 0, cardsPlayed: 0, damageDealt: 0, enemiesSlain: 0, roomsCleared: 0, battlesWon: 0 },
    best: 0,
  };

  function emit(kind, target, text, color) {
    game.events.push({ kind, target, text, color });
    if (target !== null && target !== undefined && text) {
      game.floaters.push({ target, text, color: color ?? '#f5eedd', life: 1 });
    }
  }

  function aliveEnemies() {
    return (game.combat?.enemies ?? []).filter((e) => e.hp > 0);
  }

  function scaleHp(base, floor) {
    return Math.round(base * (1 + floor * 0.05));
  }

  function attackBonus(floor) {
    return Math.floor(floor / 4);
  }

  function buildEnemy(id, floor) {
    const def = ENEMY_DEFS[id];
    const hp = scaleHp(def.hp, floor);
    const enemy = {
      id, def, hp, maxHp: hp, block: 0, burn: 0, weak: 0, vulnerable: 0,
      strength: 0, patternIdx: randInt(random, def.intents.length),
      intent: null, enraged: false, attackBonus: attackBonus(floor),
    };
    chooseIntent(enemy);
    return enemy;
  }

  function chooseIntent(enemy) {
    const def = enemy.def;
    const list = enemy.enraged && def.enragedIntents ? def.enragedIntents : def.intents;
    enemy.intent = list[enemy.patternIdx % list.length];
  }

  function advanceIntent(enemy) {
    enemy.patternIdx += 1;
    chooseIntent(enemy);
  }

  function damageToEnemy(enemy, raw, opts = {}) {
    let n = raw + (game.combat.powers.strength || 0);
    if (game.weak > 0) n = Math.floor(n * 0.75);
    if (enemy.vulnerable > 0) n = Math.round(n * 1.5);
    n = Math.max(0, n);
    if (!opts.pierce && enemy.block > 0) {
      const absorbed = Math.min(enemy.block, n);
      enemy.block -= absorbed;
      n -= absorbed;
    }
    if (n > 0) {
      enemy.hp = Math.max(0, enemy.hp - n);
      game.stats.damageDealt += n;
      emit(EVENT_HIT, `enemy:${enemy.slot}`, `-${n}`, '#ff6b5e');
    } else {
      emit(EVENT_BLOCK, `enemy:${enemy.slot}`, 'Blocked', '#7fc4ff');
    }
    if (enemy.hp <= 0) {
      game.stats.enemiesSlain += 1;
      emit(EVENT_DEATH, `enemy:${enemy.slot}`, enemy.def.name + ' falls!', '#ffd94d');
    }
    return n;
  }

  function damageToPlayer(raw, opts = {}) {
    let n = raw;
    if (game.vulnerable > 0) n = Math.round(n * 1.5);
    n = Math.max(0, n);
    if (!opts.pierce && game.block > 0) {
      const absorbed = Math.min(game.block, n);
      game.block -= absorbed;
      n -= absorbed;
    }
    if (n > 0) {
      game.hp = Math.max(0, game.hp - n);
      emit(EVENT_HIT, 'player', `-${n}`, '#ff6b5e');
    } else {
      emit(EVENT_BLOCK, 'player', 'Blocked', '#7fc4ff');
    }
    return n;
  }

  function drawCards(n) {
    for (let i = 0; i < n; i += 1) {
      if (game.drawPile.length === 0) {
        if (game.discardPile.length === 0) return;
        game.drawPile = shuffle(random, game.discardPile.splice(0));
      }
      game.hand.push(game.drawPile.pop());
    }
  }

  function startTurn() {
    const c = game.combat;
    c.turn += 1;
    game.stats.turns += 1;
    game.block = c.powers.block || 0;
    game.energy = game.energyMax + (c.powers.energy || 0);
    if (game.burn > 0) {
      const tick = game.burn;
      game.hp = Math.max(0, game.hp - tick);
      emit(EVENT_HIT, 'player', `Burn -${tick}`, '#ff8a3d');
      game.burn = Math.max(0, game.burn - 1);
      if (game.hp <= 0) return endRun(false);
    }
    if (game.weak > 0) game.weak -= 1;
    if (game.vulnerable > 0) game.vulnerable -= 1;
    drawCards(PLAYER.handSize);
    emit(EVENT_TURN, null, `Turn ${c.turn}`, null);
  }

  function startCombat(room) {
    const ids = encounterFor(random, room.type, room.floor);
    const enemies = ids.map((id, i) => {
      const e = buildEnemy(id, room.floor);
      e.slot = i;
      return e;
    });
    game.combat = {
      room, enemies, turn: 0, powers: { energy: 0, block: 0, strength: 0 },
    };
    game.drawPile = shuffle(random, game.deck.map((c) => ({ ...c })));
    game.discardPile = [];
    game.exhaustPile = [];
    game.hand = [];
    game.block = 0;
    game.weak = 0;
    game.vulnerable = 0;
    game.burn = 0;
    game.selected = -1;
    game.screen = 'combat';
    game.message = `Floor ${room.floor + 1}: ${enemies.map((e) => e.def.name).join(' and ')} bar the way!`;
    startTurn();
  }

  function checkCombatEnd() {
    if (aliveEnemies().length === 0) return winCombat();
    if (game.hp <= 0) return endRun(false);
    return false;
  }

  function winCombat() {
    const room = game.combat.room;
    game.stats.battlesWon += 1;
    game.stats.roomsCleared += 1;
    game.combat = null;
    game.hand = [];
    game.block = 0;
    emit(EVENT_WIN, null, 'Victory!', '#ffd94d');
    if (room.type === 'boss') return endRun(true);
    const kind = room.type === 'treasure' ? 'treasure' : 'battle';
    game.reward = { kind, cards: rollReward() };
    if (room.type === 'elite') {
      game.hp = Math.min(game.maxHp, game.hp + 10);
      emit(EVENT_HEAL, 'player', '+10 HP', '#7ee2a0');
    } else if (room.type === 'battle') {
      game.hp = Math.min(game.maxHp, game.hp + 6);
      emit(EVENT_HEAL, 'player', '+6 HP', '#7ee2a0');
    }
    if (kind === 'treasure') {
      game.hp = Math.min(game.maxHp, game.hp + REST.treasureHeal);
      emit(EVENT_HEAL, 'player', `+${REST.treasureHeal} HP`, '#7ee2a0');
    }
    game.screen = 'reward';
    game.message = kind === 'treasure'
      ? 'Treasure! Take a card, and catch your breath.'
      : 'Victory! Choose a card to add to your deck.';
    return true;
  }

  function rollReward() {
    const pool = REWARD_POOL.slice();
    const picks = [];
    while (picks.length < 3 && pool.length > 0) {
      picks.push(pool.splice(randInt(random, pool.length), 1)[0]);
    }
    return picks;
  }

  function endRun(won) {
    game.combat = null;
    game.hand = [];
    game.screen = won ? 'victory' : 'defeat';
    game.message = won
      ? 'The Ashen Colossus crumbles. The Spire is yours, Emberwright.'
      : 'The embers gutter out. The Spire keeps its secrets — this time.';
    emit(won ? EVENT_WIN : EVENT_OVER, null, won ? 'Run complete!' : 'Run over', won ? '#ffd94d' : '#ff6b5e');
    return true;
  }

  function enemyPhase() {
    const c = game.combat;
    if (!c) return;
    for (const enemy of c.enemies) {
      if (enemy.hp <= 0) continue;
      // Burn ticks at the start of the enemy's turn, then fades.
      if (enemy.burn > 0) {
        const tick = enemy.burn;
        enemy.hp = Math.max(0, enemy.hp - tick);
        game.stats.damageDealt += tick;
        emit(EVENT_HIT, `enemy:${enemy.slot}`, `Burn -${tick}`, '#ff8a3d');
        enemy.burn = Math.max(0, enemy.burn - 1);
        if (enemy.hp <= 0) {
          game.stats.enemiesSlain += 1;
          emit(EVENT_DEATH, `enemy:${enemy.slot}`, enemy.def.name + ' falls!', '#ffd94d');
          continue;
        }
      }
      if (enemy.block > 0) enemy.block = 0; // block resets at the start of its turn
      if (enemy.weak > 0) enemy.weak -= 1;
      if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
      // The boss enrages below half health: harder intents, +2 strength.
      if (enemy.def.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
        enemy.enraged = true;
        enemy.strength += 2;
        emit(EVENT_PLAY, `enemy:${enemy.slot}`, 'The Colossus ENRAGES!', '#ff6b5e');
        chooseIntent(enemy);
      }
      const intent = enemy.intent;
      if (!intent) continue;
      if (intent.kind === 'attack') {
        const times = intent.times ?? 1;
        for (let t = 0; t < times; t += 1) {
          if (game.hp <= 0) break;
          let n = intent.n + enemy.attackBonus + enemy.strength;
          if (enemy.weak > 0) n = Math.floor(n * 0.75);
          damageToPlayer(n);
        }
        if (intent.block) {
          enemy.block += intent.block;
          emit(EVENT_BLOCK, `enemy:${enemy.slot}`, `+${intent.block} Block`, '#7fc4ff');
        }
        if (intent.debuff === 'weak') {
          game.weak += intent.n ?? 2;
          emit(EVENT_PLAY, 'player', 'Weakened!', '#c98cff');
        }
      } else if (intent.kind === 'block') {
        enemy.block += intent.n;
        emit(EVENT_BLOCK, `enemy:${enemy.slot}`, `+${intent.n} Block`, '#7fc4ff');
      } else if (intent.kind === 'buff') {
        enemy.strength += intent.n;
        emit(EVENT_PLAY, `enemy:${enemy.slot}`, `+${intent.n} Strength`, '#ffd94d');
      } else if (intent.kind === 'debuff') {
        if (intent.debuff === 'weak') {
          game.weak += intent.n;
          emit(EVENT_PLAY, 'player', 'Weakened!', '#c98cff');
        }
      } else if (intent.kind === 'burn') {
        game.burn += intent.n;
        emit(EVENT_PLAY, 'player', `Burn ${intent.n}`, '#ff8a3d');
      }
      if (game.hp <= 0) return endRun(false);
      advanceIntent(enemy);
    }
    if (aliveEnemies().length === 0) return winCombat();
    if (game.screen === 'combat') startTurn();
  }

  function applyEffect(effect, target) {
    const c = game.combat;
    switch (effect.kind) {
      case 'damage': {
        const times = effect.times ?? 1;
        for (let t = 0; t < times; t += 1) {
          let n = effect.n;
          if (effect.bonusVsBurn && target && target.burn > 0) n += effect.bonusVsBurn;
          if (effect.all) {
            for (const e of aliveEnemies()) damageToEnemy(e, n, { pierce: effect.pierce });
          } else if (target) {
            damageToEnemy(target, n, { pierce: effect.pierce });
          }
        }
        break;
      }
      case 'block':
        game.block += effect.n;
        emit(EVENT_BLOCK, 'player', `+${effect.n} Block`, '#7fc4ff');
        break;
      case 'burn':
        if (effect.all) {
          for (const e of aliveEnemies()) {
            e.burn += effect.n;
            emit(EVENT_PLAY, `enemy:${e.slot}`, `Burn ${effect.n}`, '#ff8a3d');
          }
        } else if (target) {
          target.burn += effect.n;
          emit(EVENT_PLAY, `enemy:${target.slot}`, `Burn ${effect.n}`, '#ff8a3d');
        }
        break;
      case 'draw':
        drawCards(effect.n);
        emit(EVENT_DRAW, null, `Draw ${effect.n}`, null);
        break;
      case 'heal':
        game.hp = Math.min(game.maxHp, game.hp + effect.n);
        emit(EVENT_HEAL, 'player', `+${effect.n} HP`, '#7ee2a0');
        break;
      case 'weak':
        if (target) {
          target.weak += effect.n;
          emit(EVENT_PLAY, `enemy:${target.slot}`, `Weak ${effect.n}`, '#c98cff');
        }
        break;
      case 'vulnerable':
        if (target) {
          target.vulnerable += effect.n;
          emit(EVENT_PLAY, `enemy:${target.slot}`, `Vulnerable ${effect.n}`, '#ffd94d');
        }
        break;
      case 'power': {
        c.powers[effect.power] = (c.powers[effect.power] ?? 0) + effect.n;
        if (effect.power === 'energy') game.energy += effect.n;
        if (effect.power === 'block') game.block += effect.n;
        emit(EVENT_PLAY, 'player', `${CARD_DEFS[effect.power === 'energy' ? 'ember-heart' : effect.power === 'block' ? 'iron-hide' : 'whetstone'].name}!`, '#ffd94d');
        break;
      }
      default:
        break;
    }
  }

  /** Does this card need an enemy target? */
  function cardNeedsTarget(card) {
    const def = cardDef(card);
    return def.effect.some((e) => ['damage', 'burn', 'weak', 'vulnerable'].includes(e.kind) && !e.all);
  }

  function playCard(handIndex, targetIndex) {
    if (game.screen !== 'combat' || !game.combat) return false;
    const card = game.hand[handIndex];
    if (!card) return false;
    const def = cardDef(card);
    if (def.cost > game.energy) return false;
    let target = null;
    if (cardNeedsTarget(card)) {
      const alive = aliveEnemies();
      target = alive[targetIndex ?? 0] ?? alive[0] ?? null;
      if (!target) return false;
    }
    game.energy -= def.cost;
    game.stats.cardsPlayed += 1;
    emit(EVENT_PLAY, null, def.name, null);
    for (const effect of def.effect) applyEffect(effect, target);
    game.hand.splice(handIndex, 1);
    game.discardPile.push(card);
    game.selected = -1;
    return checkCombatEnd() || true;
  }

  function endTurn() {
    if (game.screen !== 'combat' || !game.combat) return false;
    game.discardPile.push(...game.hand.splice(0));
    game.selected = -1;
    enemyPhase();
    return true;
  }

  function enterRoom(roomId) {
    if (game.screen !== 'map') return false;
    const available = nextRooms(game.map, game.currentRoomId).map((n) => n.id);
    if (!available.includes(roomId)) return false;
    const room = game.map.floors.flat().find((n) => n.id === roomId);
    if (!room) return false;
    game.currentRoomId = roomId;
    game.visited.push(roomId);
    if (room.type === 'rest') {
      game.restMode = null;
      game.screen = 'rest';
      game.message = 'A quiet hearth. Rest and mend, or smith a card sharper.';
      return true;
    }
    startCombat(room);
    return true;
  }

  function chooseReward(cardId) {
    if (game.screen !== 'reward' || !game.reward) return false;
    if (cardId) {
      game.deck.push(makeCard(cardId));
      emit(EVENT_PLAY, null, `${CARD_DEFS[cardId].name} joins the deck!`, '#7ee2a0');
    }
    game.reward = null;
    game.screen = 'map';
    game.message = 'Choose your next room.';
    return true;
  }

  function restHeal() {
    if (game.screen !== 'rest') return false;
    const healed = Math.min(REST.heal, game.maxHp - game.hp);
    game.hp += healed;
    emit(EVENT_HEAL, 'player', `+${healed} HP`, '#7ee2a0');
    game.screen = 'map';
    game.message = 'Rested. Choose your next room.';
    return true;
  }

  function upgradeCard(deckIndex) {
    if (game.screen !== 'rest' || game.restMode !== 'upgrade') return false;
    const card = game.deck[deckIndex];
    if (!card || card.up) return false;
    card.up = true;
    game.restMode = null;
    game.screen = 'map';
    game.message = `${cardDef(card).name}+ forged. Choose your next room.`;
    return true;
  }

  function startRun() {
    game.hp = PLAYER.maxHp;
    game.deck = STARTER_DECK.map((id) => makeCard(id));
    game.map = generateMap(random);
    game.currentRoomId = null;
    game.visited = [];
    game.drawPile = [];
    game.discardPile = [];
    game.exhaustPile = [];
    game.hand = [];
    game.combat = null;
    game.reward = null;
    game.selected = -1;
    game.overlay = null;
    game.restMode = null;
    game.stats = { turns: 0, cardsPlayed: 0, damageDealt: 0, enemiesSlain: 0, roomsCleared: 0, battlesWon: 0 };
    game.screen = 'map';
    game.message = 'The Spire Gate stands open. Choose your first room.';
  }

  function restart() {
    startRun();
  }

  return {
    game,
    emit,
    aliveEnemies,
    cardNeedsTarget,
    playCard,
    endTurn,
    enterRoom,
    chooseReward,
    restHeal,
    upgradeCard,
    startRun,
    restart,
    nextRooms: () => nextRooms(game.map, game.currentRoomId),
    // Exposed for the autopilot and headless tests.
    _drawCards: drawCards,
    _startCombat: startCombat,
    _checkCombatEnd: checkCombatEnd,
  };
}
