// Paints Emberwright on a 1280x720 canvas and reports what can be clicked.
// The game is turn-based, so the renderer is a pure function of the state: the same
// state always paints the same frame (the drifting embers are seeded, and the clock
// only moves them — a staged screenshot fixes the clock).
import { FIELD, PALETTE } from './config.js';
import { cardDef } from './cards.js';
import { intentGlyph, intentText } from './enemies.js';
import { ROOM_TYPES, nextRooms, roomX, roomY } from './map.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

const W = FIELD.width;
const H = FIELD.height;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

/** Card back colours by type. */
function cardColors(type) {
  if (type === 'attack') return { bg: '#3d1f1a', edge: '#a5553a', band: '#5a2a22' };
  if (type === 'power') return { bg: '#3d2f16', edge: '#c9a13b', band: '#4d3a1e' };
  return { bg: '#1d2f42', edge: '#5a8ab5', band: '#22384f' };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let regions = [];
  let embers = null;
  let emberSeed = -1;

  function region(x, y, w, h, action, data) {
    regions.push({ x, y, w, h, action, data });
  }

  function ensureEmbers(seed) {
    if (emberSeed === seed && embers) return;
    emberSeed = seed;
    let a = (seed ^ 0x9e3779b9) | 0;
    const rnd = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    embers = [];
    for (let i = 0; i < 42; i += 1) {
      embers.push({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.6, s: 6 + rnd() * 18, drift: rnd() * 12, hue: rnd() });
    }
  }

  function drawBackground(game, now) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ensureEmbers(game.seed);
    const t = now / 1000;
    for (const e of embers) {
      const y = ((e.y - t * e.s) % H + H) % H;
      const x = e.x + Math.sin(t * 0.4 + e.drift) * 8;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + e.drift));
      ctx.fillStyle = e.hue > 0.6 ? PALETTE.emberCore : PALETTE.ember;
      ctx.beginPath();
      ctx.arc(x, y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTopBar(game, now) {
    ctx.fillStyle = 'rgba(10, 7, 14, 0.85)';
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 55, W, 1);
    text(ctx, 'EMBERWRIGHT', 24, 29, 22, PALETTE.ember, 'left', '800');
    // HP bar.
    const hpX = 250;
    const hpW = 260;
    ctx.fillStyle = '#241a20';
    rr(ctx, hpX, 18, hpW, 20, 10);
    ctx.fill();
    const hpFrac = Math.max(0, game.hp / game.maxHp);
    ctx.fillStyle = hpFrac > 0.35 ? '#c94f43' : '#e05a4e';
    if (hpFrac > 0) {
      rr(ctx, hpX, 18, Math.max(20, hpW * hpFrac), 20, 10);
      ctx.fill();
    }
    if (game.block > 0) {
      ctx.fillStyle = PALETTE.block;
      ctx.beginPath();
      ctx.arc(hpX + hpW + 16, 28, 13, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, String(game.block), hpX + hpW + 16, 28, 14, '#0a070e', 'center', '800');
    }
    text(ctx, `${game.hp} / ${game.maxHp} HP`, hpX + hpW / 2, 28, 14, '#fff', 'center', '700');
    const floor = game.currentRoomId ? `Floor ${Number(game.currentRoomId.split('n')[0].slice(1)) + 1} / 12` : 'The Spire Gate';
    text(ctx, floor, 640, 29, 15, PALETTE.muted, 'center', '600');
    text(ctx, `Deck ${game.deck.length}`, 900, 29, 14, PALETTE.muted, 'center', '600');
    // Deck + sound buttons.
    ctx.fillStyle = PALETTE.panelLight;
    rr(ctx, 1000, 10, 110, 36, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, '▤  Deck', 1055, 29, 14, PALETTE.text);
    region(1000, 10, 110, 36, 'deck');
    ctx.fillStyle = PALETTE.panelLight;
    rr(ctx, 1120, 10, 110, 36, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, game.muted ? '♪  Muted' : '♪  Sound', 1175, 29, 14, PALETTE.text);
    region(1120, 10, 110, 36, 'mute');
  }

  function drawMessage(game, y = 478) {
    if (!game.message) return;
    text(ctx, game.message, W / 2, y, 15, PALETTE.muted, 'center', '500');
  }

  function drawCard(card, x, y, w, h, opts = {}) {
    const def = cardDef(card);
    const colors = cardColors(def.type);
    const lift = opts.selected ? -26 : opts.hover ? -14 : 0;
    const cy = y + lift;
    ctx.save();
    if (opts.dim) ctx.globalAlpha = 0.45;
    ctx.fillStyle = colors.bg;
    rr(ctx, x, cy, w, h, 12);
    ctx.fill();
    ctx.lineWidth = opts.selected ? 3 : 1.5;
    ctx.strokeStyle = opts.selected ? PALETTE.victory : colors.edge;
    ctx.stroke();
    // Cost orb.
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(x + 22, cy + 22, 15, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(def.cost), x + 22, cy + 23, 17, '#241207', 'center', '800');
    // Name, fitted between the cost orb and the card's right edge.
    const name = def.name + (card.up ? '+' : '');
    let nameSize = 15;
    ctx.font = `700 ${nameSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    while (ctx.measureText(name).width > w - 52 && nameSize > 10) {
      nameSize -= 1;
      ctx.font = `700 ${nameSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    }
    text(ctx, name, x + 44 + (w - 50) / 2, cy + 22, nameSize, PALETTE.text, 'center', '700');
    // Type band.
    ctx.fillStyle = colors.band;
    ctx.fillRect(x + 8, cy + 42, w - 16, 18);
    text(ctx, def.type.toUpperCase(), x + w / 2, cy + 51, 10, PALETTE.muted, 'center', '700');
    // Glyph art.
    ctx.fillStyle = colors.edge;
    ctx.beginPath();
    ctx.arc(x + w / 2, cy + 100, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.font = '34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, x + w / 2, cy + 101);
    // Rules text.
    wrapText(ctx, def.text, x + w / 2, cy + 152, w - 20, 12.5, PALETTE.text, 16);
    ctx.restore();
    return { x, y: cy, w, h };
  }

  /** Hand layout: returns the rect of each hand card. */
  function handRects(n) {
    if (n === 0) return [];
    const w = 148;
    const h = 196;
    const spacing = Math.min(158, 1040 / Math.max(1, n));
    const total = spacing * (n - 1) + w;
    const x0 = (W - total) / 2 + 40;
    const rects = [];
    for (let i = 0; i < n; i += 1) {
      rects.push({ x: x0 + i * spacing, y: 508, w, h });
    }
    return rects;
  }

  function drawEnemy(enemy, cx, now) {
    const w = 216;
    const h = 236;
    const x = cx - w / 2;
    const y = 138;
    const def = enemy.def;
    // Intent badge above the enemy.
    const intent = enemy.intent;
    const itext = intent ? intentText(intent) : '';
    const badgeW = Math.max(120, ctx.measureText(itext).width + 56);
    ctx.fillStyle = 'rgba(20, 14, 28, 0.92)';
    rr(ctx, cx - badgeW / 2, 92, badgeW, 34, 17);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = intent && intent.kind === 'attack' ? PALETTE.danger : PALETTE.mapNext;
    ctx.stroke();
    text(ctx, `${intentGlyph(intent)}  ${itext}`, cx, 110, 14, intent && intent.kind === 'attack' ? '#ffb0a8' : PALETTE.text, 'center', '700');
    // Body panel.
    ctx.fillStyle = PALETTE.enemyPanel;
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.lineWidth = enemy.def.boss ? 3 : 1.5;
    ctx.strokeStyle = enemy.def.boss || enemy.def.elite ? PALETTE.danger : PALETTE.enemyEdge;
    ctx.stroke();
    // Creature: a glowing sigil disc with the glyph.
    const bob = Math.sin(now / 700 + enemy.slot * 1.7) * 3;
    ctx.fillStyle = def.color;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(cx, y + 96 + bob, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx, y + 96 + bob, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.font = '44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, cx, y + 97 + bob);
    // Name + tags.
    text(ctx, def.name + (enemy.enraged ? ' — ENRAGED' : ''), cx, y + 168, 16, PALETTE.text, 'center', '700');
    const tags = [];
    if (enemy.def.elite) tags.push('ELITE');
    if (enemy.def.boss) tags.push('BOSS');
    if (enemy.strength > 0) tags.push(`STR +${enemy.strength}`);
    if (enemy.burn > 0) tags.push(`BURN ${enemy.burn}`);
    if (enemy.weak > 0) tags.push(`WEAK ${enemy.weak}`);
    if (enemy.vulnerable > 0) tags.push(`VULN ${enemy.vulnerable}`);
    text(ctx, tags.join('  ·  '), cx, y + 192, 11.5, enemy.strength > 0 ? PALETTE.gold : PALETTE.muted, 'center', '600');
    // HP bar.
    ctx.fillStyle = '#241a20';
    rr(ctx, x + 16, y + 206, w - 32, 14, 7);
    ctx.fill();
    const frac = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = '#c94f43';
    if (frac > 0) {
      rr(ctx, x + 16, y + 206, Math.max(14, (w - 32) * frac), 14, 7);
      ctx.fill();
    }
    text(ctx, `${enemy.hp} / ${enemy.maxHp}`, cx, y + 213, 11, '#fff', 'center', '700');
    if (enemy.block > 0) {
      ctx.fillStyle = PALETTE.block;
      ctx.beginPath();
      ctx.arc(x + w - 18, y + 18, 13, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, String(enemy.block), x + w - 18, y + 19, 13, '#0a070e', 'center', '800');
    }
    region(x, y, w, h, 'enemy', { slot: enemy.slot });
    return { x, y, w, h, cx };
  }

  function drawPlayer(game, now) {
    const cx = 150;
    const cy = 400;
    // The emberwright: a hooded figure with a glowing ember heart.
    ctx.fillStyle = '#3a2f52';
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 62);
    ctx.quadraticCurveTo(cx - 46, cy - 10, cx, cy - 58);
    ctx.quadraticCurveTo(cx + 46, cy - 10, cx + 42, cy + 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#221a33';
    ctx.beginPath();
    ctx.arc(cx, cy - 34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberCore;
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 36, 3.5, 0, Math.PI * 2);
    ctx.arc(cx + 8, cy - 36, 3.5, 0, Math.PI * 2);
    ctx.fill();
    const pulse = 0.7 + 0.3 * Math.sin(now / 350);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, 'Wren, Emberwright', cx, cy + 84, 13, PALETTE.muted, 'center', '600');
    // Statuses.
    const statuses = [];
    if (game.weak > 0) statuses.push(`WEAK ${game.weak}`);
    if (game.vulnerable > 0) statuses.push(`VULN ${game.vulnerable}`);
    if (game.burn > 0) statuses.push(`BURN ${game.burn}`);
    if (statuses.length > 0) text(ctx, statuses.join('  ·  '), cx, cy + 106, 12, '#c98cff', 'center', '700');
    // Powers.
    if (game.combat) {
      const p = game.combat.powers;
      const powers = [];
      if (p.energy) powers.push(`+${p.energy} Energy`);
      if (p.block) powers.push(`+${p.block} Block/turn`);
      if (p.strength) powers.push(`+${p.strength} Attack`);
      if (powers.length > 0) text(ctx, powers.join('  ·  '), cx, cy + 126, 12, PALETTE.gold, 'center', '600');
    }
    return { x: cx - 46, y: cy - 58, w: 92, h: 120 };
  }

  function drawPiles(game) {
    // Draw pile, bottom left.
    ctx.fillStyle = PALETTE.cardBack;
    rr(ctx, 18, 540, 64, 88, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cardEdge;
    ctx.stroke();
    text(ctx, 'DRAW', 50, 560, 10, PALETTE.muted, 'center', '700');
    text(ctx, String(game.drawPile.length), 50, 596, 22, PALETTE.text, 'center', '800');
    // Discard pile, bottom right.
    ctx.fillStyle = PALETTE.cardBack;
    rr(ctx, 1198, 540, 64, 88, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cardEdge;
    ctx.stroke();
    text(ctx, 'DISCARD', 1230, 560, 9, PALETTE.muted, 'center', '700');
    text(ctx, String(game.discardPile.length), 1230, 596, 22, PALETTE.text, 'center', '800');
  }

  function drawEnergy(game) {
    const cx = 78;
    const cy = 668;
    ctx.fillStyle = '#2b1f3d';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = game.energy > 0 ? PALETTE.ember : PALETTE.faint;
    ctx.stroke();
    text(ctx, '⚡', cx, cy - 12, 18, PALETTE.ember, 'center', '700');
    text(ctx, `${game.energy}`, cx, cy + 14, 24, PALETTE.text, 'center', '800');
  }

  function drawCombat(game, now, hover) {
    const c = game.combat;
    const enemies = c.enemies.filter((e) => e.hp > 0);
    const n = enemies.length;
    const centers = n === 1 ? [640] : n === 2 ? [520, 770] : [430, 640, 850];
    enemies.forEach((e, i) => drawEnemy(e, centers[i], now));
    drawPlayer(game, now);
    // Turn + energy.
    text(ctx, `TURN ${c.turn}`, 640, 76, 14, PALETTE.muted, 'center', '700');
    drawEnergy(game);
    drawPiles(game);
    // End Turn button.
    ctx.fillStyle = game.energy > 0 ? '#4a2c14' : PALETTE.ember;
    rr(ctx, 1050, 640, 190, 52, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ember;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, 'END TURN  ⏎', 1145, 667, 17, game.energy > 0 ? PALETTE.ember : '#241207', 'center', '800');
    region(1050, 640, 190, 52, 'endTurn');
    // Hand.
    const rects = handRects(game.hand.length);
    game.hand.forEach((card, i) => {
      const r = rects[i];
      const playable = cardDef(card).cost <= game.energy;
      const rect = drawCard(card, r.x, r.y, r.w, r.h, {
        selected: game.selected === i,
        hover: hover && hover.action === 'card' && hover.data.index === i,
        dim: !playable,
      });
      region(rect.x, rect.y, rect.w, rect.h, 'card', { index: i });
    });
    if (game.selected >= 0) {
      text(ctx, 'Choose a target — click an enemy, or press Enter for the first one', 640, 500, 14, PALETTE.victory, 'center', '600');
    }
    drawMessage(game);
  }

  function drawMap(game, now, hover) {
    text(ctx, 'THE ASHEN SPIRE', 640, 92, 30, PALETTE.text, 'center', '800');
    text(ctx, 'Choose your next room — every road ends at the Ashen Colossus', 640, 122, 15, PALETTE.muted, 'center', '500');
    const next = nextRooms(game.map, game.currentRoomId);
    const nextIds = new Set(next.map((n) => n.id));
    // Edges.
    ctx.strokeStyle = PALETTE.mapLine;
    ctx.lineWidth = 2;
    for (const floor of game.map.floors) {
      for (const node of floor) {
        for (const id of node.next) {
          const target = game.map.floors.flat().find((n) => n.id === id);
          if (!target) continue;
          ctx.beginPath();
          ctx.moveTo(roomX(node.col), roomY(node.floor, game.map.floorCount));
          ctx.lineTo(roomX(target.col), roomY(target.floor, game.map.floorCount));
          ctx.stroke();
        }
      }
    }
    // Nodes.
    for (const floor of game.map.floors) {
      for (const node of floor) {
        const x = roomX(node.col);
        const y = roomY(node.floor, game.map.floorCount);
        const type = ROOM_TYPES[node.type];
        const isCurrent = game.currentRoomId === node.id;
        const isNext = nextIds.has(node.id);
        const isVisited = game.visited.includes(node.id);
        ctx.fillStyle = isCurrent ? PALETTE.mapCurrent : isNext ? '#1d2f22' : isVisited ? '#241d33' : PALETTE.mapNode;
        ctx.beginPath();
        ctx.arc(x, y, isNext ? 24 : 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = isNext ? 3 : 2;
        ctx.strokeStyle = isCurrent ? PALETTE.victory : isNext ? PALETTE.mapNext : type.color;
        ctx.stroke();
        ctx.fillStyle = isVisited ? PALETTE.faint : type.color;
        ctx.font = '20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isVisited ? '✓' : type.glyph, x, y + 1);
        if (isNext) {
          text(ctx, type.label, x, y - 34, 12, PALETTE.mapNext, 'center', '700');
          region(x - 26, y - 26, 52, 52, 'room', { id: node.id });
        }
        if (isCurrent) text(ctx, 'YOU', x, y + 36, 11, PALETTE.victory, 'center', '800');
      }
    }
    // Left sidebar: run stats.
    ctx.fillStyle = 'rgba(23, 18, 33, 0.9)';
    rr(ctx, 24, 150, 210, 210, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, 'THE RUN', 129, 176, 14, PALETTE.muted, 'center', '700');
    text(ctx, `HP  ${game.hp} / ${game.maxHp}`, 129, 208, 15, PALETTE.text, 'center', '600');
    text(ctx, `Deck  ${game.deck.length} cards`, 129, 236, 15, PALETTE.text, 'center', '600');
    text(ctx, `Rooms cleared  ${game.stats.roomsCleared}`, 129, 264, 15, PALETTE.text, 'center', '600');
    text(ctx, `Foes slain  ${game.stats.enemiesSlain}`, 129, 292, 15, PALETTE.text, 'center', '600');
    text(ctx, `Damage dealt  ${game.stats.damageDealt}`, 129, 320, 15, PALETTE.text, 'center', '600');
    // Legend, right side.
    ctx.fillStyle = 'rgba(23, 18, 33, 0.9)';
    rr(ctx, 1046, 150, 210, 210, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, 'ROOMS', 1151, 176, 14, PALETTE.muted, 'center', '700');
    Object.entries(ROOM_TYPES).forEach(([key, t], i) => {
      const y = 208 + i * 30;
      ctx.fillStyle = t.color;
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.glyph, 1080, y);
      text(ctx, t.label, 1100, y, 14, PALETTE.text, 'left', '600');
    });
    drawMessage(game, 694);
  }

  function drawReward(game, now, hover) {
    ctx.fillStyle = 'rgba(8, 5, 12, 0.72)';
    ctx.fillRect(0, 56, W, H - 56);
    text(ctx, game.reward.kind === 'treasure' ? 'TREASURE' : 'VICTORY — CHOOSE A CARD', 640, 120, 28, PALETTE.victory, 'center', '800');
    text(ctx, game.reward.kind === 'treasure' ? 'A cache of embers, and a card to take with you.' : 'Your deck grows. Pick one card — or skip.', 640, 152, 15, PALETTE.muted, 'center', '500');
    const w = 210;
    const h = 290;
    const gap = 40;
    const total = w * 3 + gap * 2;
    game.reward.cards.forEach((id, i) => {
      const x = (W - total) / 2 + i * (w + gap);
      const y = 200;
      const rect = drawCard({ id, up: false }, x, y, w, h, {
        hover: hover && hover.action === 'reward' && hover.data.index === i,
      });
      region(rect.x, rect.y, rect.w, rect.h, 'reward', { id, index: i });
    });
    ctx.fillStyle = PALETTE.panelLight;
    rr(ctx, 565, 540, 150, 48, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, 'Skip', 640, 565, 17, PALETTE.text, 'center', '700');
    region(565, 540, 150, 48, 'skip');
    drawMessage(game, 622);
  }

  function drawRest(game, now, hover) {
    text(ctx, 'A QUIET HEARTH', 640, 130, 30, PALETTE.text, 'center', '800');
    text(ctx, 'The Spire lets you breathe. Rest, or smith a card sharper.', 640, 164, 15, PALETTE.muted, 'center', '500');
    const panels = [
      { key: 'rest-heal', title: '♥  Rest by the fire', body: `Heal ${REST.heal} HP`, sub: `You have ${game.hp} / ${game.maxHp} HP` },
      { key: 'rest-smith', title: '◆  Smith a card', body: 'Upgrade one card in your deck', sub: 'Its numbers grow — Strike 6 becomes 9' },
    ];
    panels.forEach((p, i) => {
      const x = 340 + i * 340;
      const y = 230;
      const w = 300;
      const h = 190;
      ctx.fillStyle = PALETTE.panel;
      rr(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = hover && hover.action === p.key ? PALETTE.victory : PALETTE.panelEdge;
      ctx.stroke();
      text(ctx, p.title, x + w / 2, y + 56, 20, PALETTE.text, 'center', '700');
      text(ctx, p.body, x + w / 2, y + 100, 16, PALETTE.ember, 'center', '600');
      text(ctx, p.sub, x + w / 2, y + 136, 13, PALETTE.muted, 'center', '500');
      region(x, y, w, h, p.key);
    });
    drawMessage(game);
  }

  function drawDeckOverlay(game, now, hover) {
    ctx.fillStyle = 'rgba(8, 5, 12, 0.88)';
    ctx.fillRect(0, 0, W, H);
    const title = game.restMode === 'upgrade' ? 'SMITH A CARD — click one to forge it +' : `YOUR DECK — ${game.deck.length} cards`;
    text(ctx, title, 640, 60, 24, PALETTE.text, 'center', '800');
    const w = 132;
    const h = 176;
    const perRow = 7;
    const gapX = 18;
    const gapY = 18;
    const rows = Math.ceil(game.deck.length / perRow);
    const totalW = perRow * w + (perRow - 1) * gapX;
    const x0 = (W - totalW) / 2;
    const totalH = rows * h + (rows - 1) * gapY;
    const y0 = (H - totalH) / 2 + 10;
    game.deck.forEach((card, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = x0 + col * (w + gapX);
      const y = y0 + row * (h + gapY);
      const rect = drawCard(card, x, y, w, h, {
        hover: hover && hover.action === 'deck-card' && hover.data.index === i,
        dim: game.restMode === 'upgrade' && card.up,
      });
      region(rect.x, rect.y, rect.w, rect.h, 'deck-card', { index: i });
    });
    ctx.fillStyle = PALETTE.panelLight;
    rr(ctx, 565, 660, 150, 44, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, game.restMode === 'upgrade' ? 'Cancel' : 'Close  (D)', 640, 683, 16, PALETTE.text, 'center', '700');
    region(565, 660, 150, 44, 'close-overlay');
  }

  function drawTitle(game, now, hover) {
    text(ctx, 'EMBERWRIGHT', 640, 210, 72, PALETTE.ember, 'center', '800');
    text(ctx, 'A roguelike deckbuilder on the Ashen Spire', 640, 268, 22, PALETTE.text, 'center', '500');
    text(ctx, 'Forge a deck from living embers. Fight room by room. Slay the Ashen Colossus.', 640, 306, 16, PALETTE.muted, 'center', '500');
    const lines = [
      '⚔  Click a card, then click an enemy — or press 1–7 and Enter',
      '⚡  Energy refills every turn ·  🛡  Block fades at your next turn',
      '♨  Burn ticks each turn ·  ◆  Powers last the whole fight',
      '♥  Rest sites heal or forge a card +  ·  ♛  The boss waits on floor 12',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 380 + i * 30, 15, PALETTE.muted, 'center', '500'));
    const pulse = 0.65 + 0.35 * Math.sin(now / 400);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.ember;
    rr(ctx, 500, 540, 280, 60, 12);
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, 'BEGIN THE CLIMB  ⏎', 640, 571, 20, '#241207', 'center', '800');
    region(500, 540, 280, 60, 'start');
    if (game.best > 0) text(ctx, `Best run: ${game.best} rooms cleared`, 640, 640, 14, PALETTE.muted, 'center', '500');
  }

  function drawEnd(game, won, now, hover) {
    const title = won ? 'THE SPIRE IS YOURS' : 'THE EMBERS GUTTER OUT';
    text(ctx, title, 640, 170, 44, won ? PALETTE.victory : PALETTE.danger, 'center', '800');
    text(ctx, game.message, 640, 220, 17, PALETTE.text, 'center', '500');
    const s = game.stats;
    const rows = [
      ['Rooms cleared', `${s.roomsCleared}`],
      ['Foes slain', `${s.enemiesSlain}`],
      ['Cards played', `${s.cardsPlayed}`],
      ['Turns fought', `${s.turns}`],
      ['Damage dealt', `${s.damageDealt}`],
      ['Deck size', `${game.deck.length} cards`],
    ];
    ctx.fillStyle = 'rgba(23, 18, 33, 0.9)';
    rr(ctx, 440, 260, 400, 40 + rows.length * 34, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    rows.forEach(([k, v], i) => {
      const y = 296 + i * 34;
      text(ctx, k, 470, y, 15, PALETTE.muted, 'left', '500');
      text(ctx, v, 810, y, 15, PALETTE.text, 'right', '700');
    });
    ctx.fillStyle = PALETTE.ember;
    rr(ctx, 500, 560, 280, 56, 12);
    ctx.fill();
    text(ctx, 'CLIMB AGAIN  (R)', 640, 589, 18, '#241207', 'center', '800');
    region(500, 560, 280, 56, 'restart');
  }

  function drawFloaters(game) {
    // Floaters rise from their target; the newest few are shown, fading as they age.
    const shown = game.floaters.slice(-8);
    shown.forEach((f, i) => {
      const pos = floaterPos(game, f.target);
      if (!pos) return;
      const age = 1 - f.life;
      ctx.globalAlpha = Math.max(0, 1 - age * 1.4);
      text(ctx, f.text, pos.x, pos.y - age * 46 - i * 2, 17, f.color, 'center', '800');
    });
    ctx.globalAlpha = 1;
  }

  function floaterPos(game, target) {
    if (!target) return null;
    if (target === 'player') return { x: 150, y: 330 };
    if (target.startsWith('enemy:')) {
      const slot = Number(target.split(':')[1]);
      const enemies = (game.combat?.enemies ?? []).filter((e) => e.hp > 0 || e.slot === slot);
      const idx = enemies.findIndex((e) => e.slot === slot);
      if (idx < 0) return { x: 640, y: 200 };
      const n = enemies.length;
      const centers = n === 1 ? [640] : n === 2 ? [520, 770] : [430, 640, 850];
      return { x: centers[idx], y: 150 };
    }
    return null;
  }

  function draw(game, now, hover) {
    regions = [];
    ctx.clearRect(0, 0, W, H);
    drawBackground(game, now);
    const screen = game.screen;
    if (screen === 'title') {
      drawTitle(game, now, hover);
    } else {
      drawTopBar(game, now);
      if (screen === 'map') drawMap(game, now, hover);
      else if (screen === 'combat') drawCombat(game, now, hover);
      else if (screen === 'reward') drawReward(game, now, hover);
      else if (screen === 'rest') drawRest(game, now, hover);
      else if (screen === 'victory') drawEnd(game, true, now, hover);
      else if (screen === 'defeat') drawEnd(game, false, now, hover);
      if (screen === 'combat') drawFloaters(game);
    }
    if (game.overlay === 'deck') drawDeckOverlay(game, now, hover);
    return regions;
  }

  return { draw, handRects };
}
