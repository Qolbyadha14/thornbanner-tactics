// Thornbanner input and frame loop: mouse + keyboard, activation flow
// (move -> strike/mend/wait, rider Canto), enemy turns with slide and
// strike animation, damage numbers, and the staged screenshot mode.

import {
  newBattle, activeUnit, unitById, unitAt, livingUnits, reachableTiles,
  pathTo, tilesInRange, canHitFrom, forecast, resolveAttack, resolveHeal,
  moveUnit, endActivation, runAiActivation, key,
} from "./world.js";
import { HEAL_AMOUNT } from "./config.js";
import { drawScene, pixelToTile, tileCenter, BUTTONS } from "./render.js";
import { stageShot } from "./shots.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = params.get("seed") || "thornbanner-1";
const shotName = params.get("shot");

let state = newBattle(seed);
let title = !shotName;
let phase = "move"; // move | action | canto | busy | enemy
let reachable = null;
let preMove = null; // {x, y, cost} for undo
let moveCostUsed = 0;
let cursor = null;
let hoverTile = null;
let cardUnit = null;
let forecastInfo = null;
let healInfo = null;
let hint = null;
let fx = []; // {kind, x, y, t, born, dur, ...}
let slides = new Map(); // unitId -> {fromPx, toPx, born, dur, px, py}
let busyUntil = 0;
let enemyTimer = 0;
let shotView = null;

if (shotName) {
  shotView = stageShot(state, shotName);
  phase = "busy";
  if (shotView?.pathDest && shotView.reachable) {
    shotView.path = pathTo(shotView.reachable, shotView.pathDest.x, shotView.pathDest.y);
  }
  requestAnimationFrame(() => { window.__shotReady = true; });
}

function attackTilesFor(unit, x = unit.x, y = unit.y) {
  const set = new Set(tilesInRange(unit, x, y).map((t) => key(t.x, t.y)));
  // Also ring every foe strikeable after moving, without washing the board.
  if (phase === "move" && reachable) {
    for (const foe of livingUnits(state, "enemy")) {
      for (const tile of reachable.values()) {
        if (canHitFrom(unit, tile.x, tile.y, foe)) { set.add(key(foe.x, foe.y)); break; }
      }
    }
  }
  return set;
}

function healTilesFor(unit) {
  if (!unit.healer) return null;
  const set = new Set();
  for (const ally of livingUnits(state, "player")) {
    if (ally.id === unit.id || ally.hp >= ally.maxHp) continue;
    const d = Math.abs(ally.x - unit.x) + Math.abs(ally.y - unit.y);
    if (d >= 1 && d <= 2) set.add(key(ally.x, ally.y));
  }
  return set.size ? set : null;
}

function setupPlayerActivation() {
  const unit = activeUnit(state);
  phase = "move";
  preMove = null;
  moveCostUsed = 0;
  forecastInfo = null;
  healInfo = null;
  cardUnit = unit;
  reachable = unit ? reachableTiles(state, unit) : null;
  cursor = unit ? { x: unit.x, y: unit.y } : null;
  hint = unit?.healer
    ? "Move on blue, then click a wounded ally in green to Mend — or a foe to strike."
    : "Move on blue tiles, then strike a red foe. Hover a foe for the forecast.";
}

function beginNextActivation() {
  if (state.phase !== "battle") {
    phase = "busy";
    reachable = null;
    sfx.horn(state.phase === "won");
    return;
  }
  const unit = activeUnit(state);
  if (!unit) return;
  cardUnit = unit;
  if (unit.side === "player") {
    setupPlayerActivation();
    sfx.turn();
  } else {
    phase = "enemy";
    reachable = null;
    forecastInfo = null;
    healInfo = null;
    hint = `${unit.name} is deciding…`;
    enemyTimer = performance.now() + 620;
  }
}

function spawnEventFx(events, attacker) {
  const now = performance.now();
  for (const e of events) {
    if (e.type === "hit" || e.type === "crit" || e.type === "miss" || e.type === "splash" || e.type === "heal") {
      const defender = unitById(state, e.defenderId);
      if (!defender) continue;
      const striker = unitById(state, e.attackerId) || attacker;
      if (striker && e.type !== "heal" && e.type !== "splash") {
        const dist = Math.abs(striker.x - defender.x) + Math.abs(striker.y - defender.y);
        if (dist > 1) {
          fx.push({
            kind: "arrow", x: striker.x, y: striker.y, tx: defender.x, ty: defender.y,
            born: now, dur: 340, color: striker.magic ? "#ffb35c" : "#f2e3b3",
          });
        } else {
          fx.push({ kind: "slash", x: defender.x, y: defender.y, born: now, dur: 380, color: "#ffe9a8" });
        }
      }
      const label = e.type === "miss" ? "MISS"
        : e.type === "heal" ? `+${e.dmg}`
        : e.type === "crit" ? `CRIT -${e.dmg}` : `-${e.dmg}`;
      fx.push({
        kind: "number", x: defender.x, y: defender.y, born: now + 160, dur: 950,
        text: label, big: e.type === "crit",
        color: e.type === "miss" ? "#cfd8e6" : e.type === "heal" ? "#7df0ae" : "#ffd97a",
      });
      if (e.type !== "miss" && e.type !== "heal") {
        fx.push({ kind: "burst", x: defender.x, y: defender.y, born: now + 140, dur: 420, color: "#ffb35c" });
      }
      if (e.type === "miss") sfx.miss();
      else if (e.type === "heal") sfx.heal();
      else if (striker?.magic) sfx.ember();
      else if (striker && striker.range[1] >= 3) sfx.bow();
      else sfx.steel();
    }
    if (e.type === "death") sfx.death();
  }
}

function finishPlayerAction(unit, attacked) {
  forecastInfo = null;
  healInfo = null;
  if (state.phase !== "battle") { beginNextActivation(); return; }
  if (attacked && unit.canto && unit.alive) {
    const remaining = unit.move - moveCostUsed;
    if (remaining > 0) {
      phase = "canto";
      reachable = reachableTiles(state, unit, remaining);
      hint = "Canto! Rowan may ride again — click a blue tile, or Wait.";
      return;
    }
  }
  endActivation(state);
  beginNextActivation();
}

function playerAttack(unit, foe) {
  phase = "busy";
  reachable = null;
  const events = resolveAttack(state, unit, foe);
  spawnEventFx(events, unit);
  busyUntil = performance.now() + 780;
  setTimeout(() => finishPlayerAction(unit, true), 800);
}

function playerHeal(unit, ally) {
  phase = "busy";
  reachable = null;
  const events = resolveHeal(state, unit, ally);
  spawnEventFx(events, unit);
  busyUntil = performance.now() + 700;
  setTimeout(() => finishPlayerAction(unit, false), 720);
}

// Best tile to strike `foe` from after moving: most expected damage,
// least counter, best ground. Used for click-a-foe and its forecast.
function bestTileForTarget(unit, foe) {
  let best = null;
  for (const tile of reachable.values()) {
    if (!canHitFrom(unit, tile.x, tile.y, foe)) continue;
    const f = forecast(state, unit, foe, tile.x, tile.y);
    let score = (f.dmg * f.hit) / 100 - tile.cost * 0.1;
    if (f.counter && !f.lethal) score -= (f.counter.dmg * f.counter.hit) / 130;
    if (!best || score > best.score) best = { tile, f, score };
  }
  return best;
}

function slideUnit(unit, from, to, dur = 420) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  slides.set(unit.id, { ax: a.px, ay: a.py, bx: b.px, by: b.py, born: performance.now(), dur, px: a.px, py: a.py });
}

function doMove(unit, tile) {
  const node = reachable.get(key(tile.x, tile.y));
  preMove = { x: unit.x, y: unit.y };
  moveCostUsed = node ? node.cost : 0;
  const from = moveUnit(state, unit, tile.x, tile.y);
  slideUnit(unit, from, tile, 300);
  sfx.move();
  phase = "action";
  reachable = null;
  hint = unit.healer
    ? "Click a foe in red to strike, a wounded ally in green to Mend, or Wait."
    : "Click a foe in red to strike — hover reads the forecast — or Wait.";
}

function undoMove() {
  const unit = activeUnit(state);
  if (!unit || phase !== "action" || !preMove) return;
  unit.x = preMove.x;
  unit.y = preMove.y;
  preMove = null;
  moveCostUsed = 0;
  phase = "move";
  reachable = reachableTiles(state, unit);
  forecastInfo = null;
  healInfo = null;
  sfx.select();
}

function waitAction() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== "player") return;
  if (phase === "move" || phase === "action" || phase === "canto") {
    phase = "busy";
    reachable = null;
    endActivation(state);
    beginNextActivation();
  }
}

function restart() {
  state = newBattle(seed + "-" + Math.floor(performance.now() / 1000));
  fx = [];
  slides.clear();
  title = false;
  shotView = null;
  beginNextActivation();
}

function runEnemy() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== "enemy") { beginNextActivation(); return; }
  const from = { x: unit.x, y: unit.y };
  const events = runAiActivation(state);
  const move = events.find((e) => e.type === "move");
  if (move && (move.to.x !== from.x || move.to.y !== from.y)) {
    slideUnit(unit, from, move.to, 460);
    sfx.move();
  }
  setTimeout(() => spawnEventFx(events, unit), 470);
  phase = "busy";
  setTimeout(beginNextActivation, 1250);
}

function updateHover(tile) {
  hoverTile = tile;
  forecastInfo = null;
  healInfo = null;
  const unit = activeUnit(state);
  if (!tile || !unit || unit.side !== "player" || title) return;
  if (phase !== "move" && phase !== "action") return;
  const occupant = unitAt(state, tile.x, tile.y);
  if (occupant && occupant.side === "enemy") {
    cardUnit = occupant;
    if (phase === "action" && canHitFrom(unit, unit.x, unit.y, occupant)) {
      forecastInfo = { attacker: unit, defender: occupant, f: forecast(state, unit, occupant) };
    } else if (phase === "move" && reachable) {
      const best = bestTileForTarget(unit, occupant);
      if (best) forecastInfo = { attacker: unit, defender: occupant, f: best.f };
    }
  } else if (occupant && occupant.side === "player") {
    cardUnit = occupant;
    if (unit.healer && occupant.id !== unit.id && occupant.hp < occupant.maxHp && phase === "action") {
      const d = Math.abs(occupant.x - unit.x) + Math.abs(occupant.y - unit.y);
      if (d >= 1 && d <= 2) {
        healInfo = { healer: unit, ally: occupant, amount: Math.min(HEAL_AMOUNT, occupant.maxHp - occupant.hp) };
      }
    }
  } else {
    cardUnit = unit;
  }
}

function clickTile(tile) {
  if (title) { title = false; beginNextActivation(); sfx.horn(true); return; }
  if (state.phase !== "battle") { restart(); return; }
  const unit = activeUnit(state);
  if (!unit || unit.side !== "player" || phase === "busy" || phase === "enemy") return;
  cursor = tile;
  const occupant = unitAt(state, tile.x, tile.y);

  if (phase === "move") {
    if (occupant && occupant.side === "enemy" && reachable) {
      const best = bestTileForTarget(unit, occupant);
      if (best) {
        if (best.tile.x !== unit.x || best.tile.y !== unit.y) doMove(unit, best.tile);
        else { phase = "action"; reachable = null; }
        playerAttack(unit, occupant);
        return;
      }
      cardUnit = occupant;
      hint = `${occupant.name} is out of reach this turn — move closer or pick another foe.`;
      return;
    }
    if (reachable && reachable.has(key(tile.x, tile.y)) && !occupant) {
      doMove(unit, tile);
      updateHover(tile);
      return;
    }
    if (occupant) { cardUnit = occupant; sfx.select(); }
    return;
  }

  if (phase === "action") {
    if (occupant && occupant.side === "enemy" && canHitFrom(unit, unit.x, unit.y, occupant)) {
      playerAttack(unit, occupant);
      return;
    }
    if (occupant && occupant.side === "player" && unit.healer && occupant.id !== unit.id
      && occupant.hp < occupant.maxHp) {
      const d = Math.abs(occupant.x - unit.x) + Math.abs(occupant.y - unit.y);
      if (d >= 1 && d <= 2) { playerHeal(unit, occupant); return; }
    }
    if (occupant && occupant.id === unit.id) { waitAction(); return; }
    if (occupant) cardUnit = occupant;
    return;
  }

  if (phase === "canto") {
    if (reachable && reachable.has(key(tile.x, tile.y)) && !occupant) {
      const from = moveUnit(state, unit, tile.x, tile.y);
      slideUnit(unit, from, tile, 300);
      sfx.move();
      phase = "busy";
      reachable = null;
      setTimeout(() => { endActivation(state); beginNextActivation(); }, 340);
    }
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: ((event.clientX - rect.left) / rect.width) * 1280,
    py: ((event.clientY - rect.top) / rect.height) * 720,
  };
}

canvas.addEventListener("mousemove", (event) => {
  const { px, py } = canvasPos(event);
  const tile = pixelToTile(px, py);
  if (tile) { cursor = tile; updateHover(tile); }
});
canvas.addEventListener("click", (event) => {
  const { px, py } = canvasPos(event);
  for (const btn of BUTTONS) {
    if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
      if (btn.id === "wait") waitAction();
      if (btn.id === "undo") undoMove();
      if (btn.id === "restart") restart();
      if (btn.id === "sound") setMuted(!isMuted());
      return;
    }
  }
  const tile = pixelToTile(px, py);
  if (tile) clickTile(tile);
  else if (title) clickTile({ x: 0, y: 0 });
  else if (state.phase !== "battle") restart();
});

window.addEventListener("keydown", (event) => {
  const k = event.key.toLowerCase();
  if (k === "m") { setMuted(!isMuted()); return; }
  if (k === "r" && !title) { restart(); return; }
  if (title && (k === "enter" || k === " ")) { title = false; beginNextActivation(); return; }
  if (state.phase !== "battle") return;
  const unit = activeUnit(state);
  if (!cursor && unit) cursor = { x: unit.x, y: unit.y };
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k] && cursor) {
    cursor = {
      x: Math.max(0, Math.min(11, cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(8, cursor.y + moves[k][1])),
    };
    updateHover(cursor);
    event.preventDefault();
  } else if (k === "enter" || k === " ") {
    if (cursor) clickTile(cursor);
    event.preventDefault();
  } else if (k === "e") {
    waitAction();
  } else if (k === "escape") {
    undoMove();
  } else if (k === "tab") {
    event.preventDefault();
    const units = livingUnits(state);
    const idx = cardUnit ? units.findIndex((u) => u.id === cardUnit.id) : -1;
    cardUnit = units[(idx + 1) % units.length];
    cursor = { x: cardUnit.x, y: cardUnit.y };
    sfx.select();
  }
});

function frame(now) {
  // Advance slides and effects.
  for (const [id, slide] of slides) {
    const t = Math.min(1, (now - slide.born) / slide.dur);
    const ease = 1 - (1 - t) * (1 - t);
    slide.px = slide.ax + (slide.bx - slide.ax) * ease;
    slide.py = slide.ay + (slide.by - slide.ay) * ease - Math.sin(t * Math.PI) * 7;
    if (t >= 1) slides.delete(id);
  }
  fx = fx.filter((f) => now - f.born < f.dur);
  for (const f of fx) f.t = Math.max(0, Math.min(1, (now - f.born) / f.dur));

  if (phase === "enemy" && now >= enemyTimer && !shotName) runEnemy();

  const unit = activeUnit(state);
  const view = shotView ? {
    state, time: now, title: false, muted: isMuted(),
    reachable: shotView.reachable || null,
    attackTiles: shotView.attackTiles || null,
    healTiles: null,
    path: shotView.path || null,
    cursor: shotView.cursor || null,
    cardUnit: shotView.cardUnit || null,
    forecastInfo: shotView.forecastInfo || null,
    healInfo: null,
    hint: shotView.hint || null,
    fx: shotView.fx || [],
    slides: new Map(),
  } : {
    state, time: now, title, muted: isMuted(),
    reachable: (phase === "move" || phase === "canto") ? reachable : null,
    attackTiles: unit && unit.side === "player" && (phase === "move" || phase === "action")
      ? attackTilesFor(unit) : null,
    healTiles: unit && phase === "action" ? healTilesFor(unit) : null,
    path: phase === "move" && reachable && hoverTile && reachable.has(key(hoverTile.x, hoverTile.y))
      ? pathTo(reachable, hoverTile.x, hoverTile.y) : null,
    cursor, cardUnit, forecastInfo, healInfo, hint, fx, slides,
  };
  drawScene(ctx, view);
  requestAnimationFrame(frame);
}

if (!shotName) {
  // Title screen over the live board; battle begins on click/Enter.
  cardUnit = activeUnit(state);
  cursor = { x: 1, y: 4 };
}
requestAnimationFrame(frame);
void busyUntil;
