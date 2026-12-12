// The autopilot: it plays Emberwright with the real rules, one greedy decision at a
// time. The screenshot scenes are staged by playing forward from a fresh run, so every
// frame is what real play looks like — and the same code proves headlessly that a run
// can be won. The autopilot is deliberately simple: a human who plans beats it.
import { cardDef } from './cards.js';

function incomingDamage(game) {
  if (!game.combat) return 0;
  let total = 0;
  for (const e of game.combat.enemies) {
    if (e.hp <= 0 || !e.intent) continue;
    if (e.intent.kind === 'attack') {
      total += (e.intent.n + e.attackBonus + e.strength) * (e.intent.times ?? 1);
    }
  }
  return total;
}

function lowestHpEnemy(game) {
  const alive = game.combat.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0) return null;
  return alive.reduce((a, b) => (b.hp < a.hp ? b : a), alive[0]);
}

function highestHpEnemy(game) {
  const alive = game.combat.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0) return null;
  return alive.reduce((a, b) => (b.hp > a.hp ? b : a), alive[0]);
}

/** Score one playable card; -1 means "do not play it now". */
function scoreCard(api, index) {
  const game = api.game;
  const card = game.hand[index];
  const def = cardDef(card);
  if (def.cost > game.energy) return -1;
  const incoming = incomingDamage(game);
  const enemies = game.combat.enemies.filter((e) => e.hp > 0);
  switch (card.id) {
    case 'ember-heart':
    case 'iron-hide':
    case 'whetstone':
      return 90;
    case 'guard':
    case 'stonewall':
      if (incoming <= game.block) return -1;
      return incoming > game.block + 4 ? 80 : 15;
    case 'ember-ward':
      if (incoming <= game.block) return 35;
      return incoming > game.block + 4 ? 78 : 35;
    case 'kindle': {
      const target = highestHpEnemy(game);
      if (!target) return -1;
      return target.burn === 0 ? 75 : -1;
    }
    case 'fan-flames': {
      const target = lowestHpEnemy(game);
      return target && target.burn > 0 ? 85 : 40;
    }
    case 'stoke':
      return game.hand.length <= 3 ? 70 : 25;
    case 'cinder-burst':
      return enemies.length >= 2 ? 72 : 45;
    case 'soot-veil':
    case 'shatter':
      return 55;
    case 'ashen-feast':
      return game.hp < game.maxHp ? 65 : 50;
    default:
      return 60 + (def.effect.find((e) => e.kind === 'damage')?.n ?? 0);
  }
}

/** Play the best card in hand, or null when nothing is worth playing. */
function playBestCard(api) {
  const game = api.game;
  let best = -1;
  let bestScore = -1;
  for (let i = 0; i < game.hand.length; i += 1) {
    let s = scoreCard(api, i);
    if (s < 0) continue;
    // A card that finishes the weakest enemy now is worth playing first.
    const card = game.hand[i];
    const def = cardDef(card);
    const dmg = def.effect.find((e) => e.kind === 'damage');
    const target = lowestHpEnemy(game);
    if (dmg && target && !dmg.all && target.hp <= dmg.n + (game.combat.powers.strength || 0)) s = 95;
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  if (best < 0) return false;
  const card = game.hand[best];
  let target = 0;
  if (api.cardNeedsTarget(card)) {
    const alive = game.combat.enemies.filter((e) => e.hp > 0);
    const pick = card.id === 'kindle' ? highestHpEnemy(game) : lowestHpEnemy(game);
    target = alive.indexOf(pick);
    if (target < 0) target = 0;
  }
  return api.playCard(best, target);
}

/** Play one combat turn to its end (or until the combat ends). */
export function autoplayCombatTurn(api) {
  const game = api.game;
  let guard = 0;
  while (game.screen === 'combat' && guard < 60) {
    guard += 1;
    if (!playBestCard(api)) break;
  }
  if (game.screen === 'combat') api.endTurn();
}

/** Pick the next room: rest when hurt, treasure when offered, elite only when strong. */
export function chooseRoom(api) {
  const game = api.game;
  const options = api.nextRooms();
  if (options.length === 0) return null;
  const hurt = game.hp < game.maxHp * 0.55;
  const strong = game.hp > game.maxHp * 0.8;
  const byType = (t) => options.find((n) => n.type === t);
  if (hurt && byType('rest')) return byType('rest');
  if (byType('treasure')) return byType('treasure');
  if (strong && byType('elite')) return byType('elite');
  if (byType('battle')) return byType('battle');
  if (byType('rest')) return byType('rest');
  return options[0];
}

export function autoplayReward(api) {
  const game = api.game;
  const prefer = ['kindle', 'fan-flames', 'cinder-burst', 'ember-heart', 'stonewall', 'heavy-spark'];
  const pick = game.reward.cards.find((id) => prefer.includes(id)) ?? game.reward.cards[0];
  api.chooseReward(pick);
}

export function autoplayRest(api) {
  const game = api.game;
  if (game.hp < game.maxHp * 0.6) {
    api.restHeal();
    return;
  }
  game.restMode = 'upgrade';
  const idx = game.deck.findIndex((c) => !c.up && ['ember-strike', 'guard', 'kindle', 'fan-flames'].includes(c.id));
  if (idx >= 0) api.upgradeCard(idx);
  else api.restHeal();
}

/** Play a whole run with the autopilot. Returns 'victory', 'defeat' or 'stuck'. */
export function playFullRun(api, maxActions = 600) {
  const game = api.game;
  let actions = 0;
  while (actions < maxActions) {
    actions += 1;
    if (game.screen === 'victory' || game.screen === 'defeat') return game.screen;
    if (game.screen === 'map') {
      const room = chooseRoom(api);
      if (!room) return 'stuck';
      api.enterRoom(room.id);
    } else if (game.screen === 'combat') {
      autoplayCombatTurn(api);
    } else if (game.screen === 'reward') {
      autoplayReward(api);
    } else if (game.screen === 'rest') {
      autoplayRest(api);
    } else {
      return 'stuck';
    }
  }
  return 'stuck';
}

/**
 * Stage a screenshot scene from a fresh run and return the screen to draw.
 * Scenes: map (the branching road), combat (mid-fight, turn 3), reward (a card
 * choice after a won fight), victory (a full run played to the boss's fall).
 */
export function stageShot(name, api) {
  const game = api.game;
  api.startRun();
  if (name === 'map') {
    return { screen: 'map' };
  }
  if (name === 'combat') {
    let guard = 0;
    while (guard < 400) {
      guard += 1;
      if (game.screen === 'victory' || game.screen === 'defeat') break;
      if (game.screen === 'map') {
        const room = chooseRoom(api);
        if (!room) break;
        api.enterRoom(room.id);
      } else if (game.screen === 'reward') autoplayReward(api);
      else if (game.screen === 'rest') autoplayRest(api);
      else if (game.screen === 'combat') {
        if (game.combat.turn >= 3 && game.hand.length >= 2) break;
        // Play one card or end the turn, then re-check.
        if (!playBestCard(api)) api.endTurn();
      } else break;
    }
    return { screen: 'combat' };
  }
  if (name === 'reward') {
    let guard = 0;
    while (guard < 400) {
      guard += 1;
      if (game.screen === 'reward') break;
      if (game.screen === 'victory' || game.screen === 'defeat') break;
      if (game.screen === 'map') {
        const room = chooseRoom(api);
        if (!room) break;
        api.enterRoom(room.id);
      } else if (game.screen === 'combat') autoplayCombatTurn(api);
      else if (game.screen === 'rest') autoplayRest(api);
      else break;
    }
    return { screen: game.screen === 'reward' ? 'reward' : 'combat' };
  }
  // victory: play the whole run.
  const result = playFullRun(api);
  return { screen: result === 'victory' ? 'victory' : result === 'defeat' ? 'defeat' : 'map' };
}
