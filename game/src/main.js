// Boot and the one loop: input is read every frame, floaters age, events become
// sounds, and the renderer paints what is there. The game moves between screens:
// title, map, combat, reward, rest, victory and defeat, with a deck overlay over
// map and combat.
//
// ?seed=N fixes the run. ?shot=map|combat|reward|victory (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame, EVENT_BLOCK, EVENT_DEATH, EVENT_DRAW, EVENT_HEAL, EVENT_HIT, EVENT_OVER, EVENT_PLAY, EVENT_TURN, EVENT_WIN } from './state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const api = createGame(createRandom(seed), seed);
const game = api.game;
const renderer = createRenderer(canvas);
const audio = createAudio();
game.muted = false;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

game.best = readBest();

function announce(text) {
  status.textContent = text;
}

function drainEvents() {
  for (const event of game.events.splice(0)) {
    if (event.kind === EVENT_PLAY) audio.play();
    else if (event.kind === EVENT_HIT) audio.hit();
    else if (event.kind === EVENT_BLOCK) audio.block();
    else if (event.kind === EVENT_HEAL) audio.heal();
    else if (event.kind === EVENT_DEATH) audio.death();
    else if (event.kind === EVENT_WIN) audio.win();
    else if (event.kind === EVENT_OVER) audio.over();
    else if (event.kind === EVENT_TURN) audio.turn();
    else if (event.kind === EVENT_DRAW) audio.draw();
    if (event.text) announce(event.text);
  }
}

function recordBest() {
  if (game.stats.roomsCleared > game.best) {
    game.best = game.stats.roomsCleared;
    saveBest(game.best);
  }
}

/** Click a hand card: targetless cards play at once, others wait for a target. */
function clickCard(index) {
  if (game.screen !== 'combat' || game.overlay) return;
  const card = game.hand[index];
  if (!card) return;
  if (game.selected === index) {
    game.selected = -1;
    return;
  }
  if (api.cardNeedsTarget(card)) {
    game.selected = index;
    announce(`${card.name}: choose a target`);
    return;
  }
  audio.unlock();
  api.playCard(index, 0);
  drainEvents();
  recordBest();
}

function clickEnemy(slot) {
  if (game.screen !== 'combat' || game.overlay) return;
  if (game.selected < 0) return;
  const alive = game.combat.enemies.filter((e) => e.hp > 0);
  const targetIndex = alive.findIndex((e) => e.slot === slot);
  if (targetIndex < 0) return;
  audio.unlock();
  api.playCard(game.selected, targetIndex);
  drainEvents();
  recordBest();
}

function selectHandCard(index) {
  if (game.screen !== 'combat' || game.overlay) return;
  clickCard(index);
}

function playSelectedOnFirst() {
  if (game.selected < 0) return false;
  audio.unlock();
  api.playCard(game.selected, 0);
  drainEvents();
  recordBest();
  return true;
}

function endTurn() {
  if (game.screen !== 'combat' || game.overlay) return;
  audio.unlock();
  api.endTurn();
  drainEvents();
  recordBest();
}

function toggleDeck() {
  if (game.screen !== 'map' && game.screen !== 'combat') return;
  if (game.overlay === 'deck') {
    game.overlay = null;
    game.restMode = null;
  } else {
    game.overlay = 'deck';
  }
}

function onRegion(hit) {
  audio.unlock();
  const { action, data } = hit;
  if (action === 'start') {
    api.startRun();
  } else if (action === 'card') {
    clickCard(data.index);
  } else if (action === 'enemy') {
    clickEnemy(data.slot);
  } else if (action === 'endTurn') {
    endTurn();
  } else if (action === 'deck') {
    toggleDeck();
  } else if (action === 'mute') {
    game.muted = audio.toggleMute();
  } else if (action === 'room') {
    if (!game.overlay) api.enterRoom(data.id);
  } else if (action === 'reward') {
    api.chooseReward(data.id);
  } else if (action === 'skip') {
    api.chooseReward(null);
  } else if (action === 'rest-heal') {
    api.restHeal();
  } else if (action === 'rest-smith') {
    game.restMode = 'upgrade';
    game.overlay = 'deck';
  } else if (action === 'deck-card') {
    if (game.restMode === 'upgrade') {
      api.upgradeCard(data.index);
      game.overlay = null;
    }
  } else if (action === 'close-overlay') {
    game.overlay = null;
    game.restMode = null;
  } else if (action === 'restart') {
    api.restart();
  }
  drainEvents();
  recordBest();
}

function onKey(code) {
  audio.unlock();
  if (code === 'KeyM') {
    game.muted = audio.toggleMute();
    return;
  }
  if (code === 'Escape') {
    game.overlay = null;
    game.restMode = null;
    game.selected = -1;
    return;
  }
  if (game.overlay === 'deck') {
    if (code === 'KeyD') toggleDeck();
    return;
  }
  if (game.screen === 'title') {
    if (code === 'Enter' || code === 'Space') api.startRun();
    return;
  }
  if (game.screen === 'victory' || game.screen === 'defeat') {
    if (code === 'KeyR') api.restart();
    return;
  }
  if (game.screen === 'combat') {
    if (code === 'KeyE' || code === 'Space') {
      if (!playSelectedOnFirst()) endTurn();
      return;
    }
    if (code === 'Enter') {
      if (!playSelectedOnFirst()) endTurn();
      return;
    }
    if (code === 'KeyD') {
      toggleDeck();
      return;
    }
    const num = Number.parseInt(code.replace('Digit', ''), 10);
    if (code.startsWith('Digit') && num >= 1 && num <= 7) selectHandCard(num - 1);
    return;
  }
  if (game.screen === 'map' && code === 'KeyD') toggleDeck();
}

const input = createInput(canvas, {
  onRegion,
  onKey,
  onHover: () => {},
});

function runShot(name) {
  const scene = stageShot(name, api);
  game.floaters.length = 0;
  game.events.length = 0;
  let painted = 0;
  function paint() {
    const regions = renderer.draw(game, 1200, null);
    input.setRegions(regions);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runLive() {
  let last = performance.now();
  let hover = null;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const f of game.floaters) f.life -= dt * 0.8;
    game.floaters = game.floaters.filter((f) => f.life > 0);
    hover = input.hover;
    const regions = renderer.draw(game, now, hover);
    input.setRegions(regions);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runLive();
