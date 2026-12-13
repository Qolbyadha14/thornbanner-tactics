// Thornbanner battle logic — pure and testable, no DOM, no clock.
// Initiative turn order: every unit acts once per round, fastest first,
// so the turn-order ribbon is the heart of the plan. Terrain changes
// movement cost, defence, evasion and healing; hills extend bow range.

import {
  COLS, ROWS, MAP_ROWS, TERRAIN, PLAYER_ROSTER, ENEMY_ROSTER,
  HEAL_AMOUNT, SPLASH_DAMAGE,
} from "./config.js";
import { makeRng } from "./random.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(x, y) {
  return TERRAIN[MAP_ROWS[y][x]];
}
export function terrainCharAt(x, y) {
  return MAP_ROWS[y][x];
}

export function newBattle(seed = "thornbanner-1") {
  const units = [...PLAYER_ROSTER, ...ENEMY_ROSTER].map((u) => ({
    ...u, maxHp: u.hp, alive: true, acted: false, kills: 0, dealt: 0,
  }));
  const state = {
    seed, rng: makeRng(seed), units, round: 1,
    queue: [], activeId: null, phase: "battle", // battle | won | lost
    log: [], stats: { playerDamage: 0, enemyDamage: 0, heals: 0 },
  };
  startRound(state);
  pushLog(state, "Round 1 — Wisp is fastest. Cross the bridge, or shoot across the river.");
  return state;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}
export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (!side || u.side === side));
}
export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function activeUnit(state) {
  return unitById(state, state.activeId);
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Initiative: speed decides, the player's unit wins ties, then roster order.
export function initiativeOrder(state) {
  return livingUnits(state)
    .slice()
    .sort((a, b) =>
      b.spd - a.spd ||
      (a.side === b.side ? 0 : a.side === "player" ? -1 : 1) ||
      state.units.indexOf(a) - state.units.indexOf(b));
}

function startRound(state) {
  for (const u of state.units) {
    u.acted = false;
    if (u.alive && terrainAt(u.x, u.y).heal > 0 && state.round > 1) {
      const healed = Math.min(terrainAt(u.x, u.y).heal, u.maxHp - u.hp);
      if (healed > 0) {
        u.hp += healed;
        pushLog(state, `${u.name} rests on ${terrainAt(u.x, u.y).name.toLowerCase()} ground: +${healed} HP.`);
      }
    }
  }
  state.queue = initiativeOrder(state).map((u) => u.id);
  advanceQueue(state);
}

function advanceQueue(state) {
  while (state.queue.length && !unitById(state, state.queue[0])?.alive) state.queue.shift();
  state.activeId = state.queue[0] || null;
}

// Called after the active unit finishes. Returns the next active unit.
export function endActivation(state) {
  const u = activeUnit(state);
  if (u) u.acted = true;
  state.queue.shift();
  checkEnd(state);
  if (state.phase !== "battle") { state.activeId = null; return null; }
  advanceQueue(state);
  if (!state.activeId) {
    // Queue drained (the rest fell before their turns): next round.
    state.round += 1;
    pushLog(state, `— Round ${state.round} —`);
    startRound(state);
  }
  return activeUnit(state);
}

export function checkEnd(state) {
  if (state.phase !== "battle") return state.phase;
  const leader = state.units.find((u) => u.leader);
  if (!leader.alive) {
    state.phase = "lost";
    pushLog(state, "Serah has fallen. The thornbanner dips into the river mud.");
  } else if (!livingUnits(state, "enemy").length) {
    state.phase = "won";
    pushLog(state, "Morvain's company is routed. The Hollow Vale is yours.");
  } else if (!livingUnits(state, "player").length) {
    state.phase = "lost";
    pushLog(state, "No banner-bearer remains standing.");
  }
  return state.phase;
}

// Dijkstra over terrain costs. Enemies block passage; allies may be
// passed through but not stopped on. Returns Map key -> {x,y,cost,from}.
export function reachableTiles(state, unit, movePoints = unit.move) {
  const dist = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, from: null };
  dist.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terrain = terrainAt(nx, ny);
      if (terrain.impassable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > movePoints) continue;
      const k = key(nx, ny);
      if (!dist.has(k) || cost < dist.get(k).cost) {
        const node = { x: nx, y: ny, cost, from: key(cur.x, cur.y) };
        dist.set(k, node);
        frontier.push(node);
      }
    }
  }
  // Cannot stop on an ally.
  for (const [k, node] of dist) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant.id !== unit.id) dist.delete(k);
  }
  return dist;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? reachable.get(node.from) : null;
  }
  return path;
}

// Effective weapon range from a tile: bows shoot one tile farther from
// high ground, which makes the two hills worth fighting over.
export function rangeFrom(unit, x, y) {
  const [min, max] = unit.range;
  const bonus = unit.range[1] >= 3 && terrainAt(x, y).high ? 1 : 0;
  return [min, max + bonus];
}

export function tilesInRange(unit, x, y) {
  const [min, max] = rangeFrom(unit, x, y);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= min && d <= max) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function canHitFrom(attacker, ax, ay, target) {
  const [min, max] = rangeFrom(attacker, ax, ay);
  const d = Math.abs(target.x - ax) + Math.abs(target.y - ay);
  return d >= min && d <= max;
}

// Every foe the unit could strike after moving (for the red overlay),
// plus every tile it could strike from its current position.
export function attackableFoes(state, unit, reachable) {
  const foes = new Map();
  for (const tile of reachable.values()) {
    for (const foe of livingUnits(state, unit.side === "player" ? "enemy" : "player")) {
      if (canHitFrom(unit, tile.x, tile.y, foe)) foes.set(foe.id, foe);
    }
  }
  return [...foes.values()];
}

function bannerAura(state, unit) {
  if (unit.side !== "player" || unit.leader) return 0;
  const leader = state.units.find((u) => u.leader);
  return leader.alive && manhattan(unit, leader) === 1 ? 10 : 0;
}

// The forecast the player reads before committing: damage, hit, crit,
// and what comes back. Pure — rolling happens in resolveStrike.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const ground = terrainAt(defender.x, defender.y);
  const guard = (attacker.magic ? defender.res : defender.def) + ground.def;
  const dmg = Math.max(1, attacker.atk - guard);
  const hit = clamp(88 + (attacker.spd - defender.spd) * 2 + bannerAura(state, attacker) - ground.evade, 30, 100);
  const crit = clamp(6 + (attacker.spd - defender.spd), 0, 40);
  let counter = null;
  if (defender.alive && canHitFrom(defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    const backGround = terrainAt(fromX, fromY);
    const backGuard = (defender.magic ? attacker.res : attacker.def) + backGround.def;
    counter = {
      dmg: Math.max(1, defender.atk - backGuard),
      hit: clamp(88 + (defender.spd - attacker.spd) * 2 + bannerAura(state, defender) - backGround.evade, 30, 100),
      crit: clamp(6 + (defender.spd - attacker.spd), 0, 40),
    };
  }
  return {
    dmg, hit, crit, counter,
    lethal: dmg >= defender.hp,
    groundName: ground.name, groundDef: ground.def, groundEvade: ground.evade,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function strike(state, attacker, defender, events, isCounter) {
  const f = forecast(state, attacker, defender);
  const roll = state.rng.int(1, 100);
  if (roll > f.hit) {
    const why = f.groundEvade >= 20 ? "the thornwood swallows the blow"
      : f.groundEvade > 0 ? `${f.groundName.toLowerCase()} cover spoils the aim`
      : "it whistles past";
    events.push({ type: "miss", attackerId: attacker.id, defenderId: defender.id, why, counter: isCounter });
    pushLog(state, `${attacker.name} ${isCounter ? "counters" : "strikes"} ${defender.name} — miss! ${capitalize(why)}.`);
    return;
  }
  const crit = state.rng.chance(f.crit);
  const dmg = crit ? f.dmg * 2 : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.dealt += dmg;
  if (attacker.side === "player") state.stats.playerDamage += dmg;
  else state.stats.enemyDamage += dmg;
  events.push({
    type: crit ? "crit" : "hit", attackerId: attacker.id, defenderId: defender.id,
    dmg, counter: isCounter, killed: defender.hp <= 0,
  });
  pushLog(state, `${attacker.name} ${isCounter ? "counters" : "hits"} ${defender.name} for ${dmg}${crit ? " — CRITICAL!" : ""}. ${defender.name} ${defender.hp}/${defender.maxHp} HP.`);
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    attacker.kills += 1;
    events.push({ type: "death", unitId: defender.id });
    pushLog(state, `${defender.name} is down${defender.boss ? " — the gate captain falls!" : ""}.`);
  }
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Attack, then counter if the defender survives and can reach, then
// Mira's ember splash singes foes standing beside the target.
export function resolveAttack(state, attacker, defender) {
  const events = [];
  strike(state, attacker, defender, events, false);
  const landed = events.some((e) => e.type === "hit" || e.type === "crit");
  if (attacker.id === "mira" && landed) {
    for (const foe of livingUnits(state, "enemy")) {
      if (foe.id !== defender.id && manhattan(foe, defender) === 1) {
        foe.hp = Math.max(0, foe.hp - SPLASH_DAMAGE);
        events.push({ type: "splash", defenderId: foe.id, dmg: SPLASH_DAMAGE, killed: foe.hp <= 0 });
        pushLog(state, `Ember splash singes ${foe.name} for ${SPLASH_DAMAGE}.`);
        if (foe.hp <= 0) { foe.alive = false; attacker.kills += 1; events.push({ type: "death", unitId: foe.id }); }
      }
    }
  }
  if (defender.alive && canHitFrom(defender, defender.x, defender.y, attacker)) {
    strike(state, defender, attacker, events, true);
  }
  checkEnd(state);
  return events;
}

export function resolveHeal(state, healer, ally) {
  const amount = Math.min(HEAL_AMOUNT, ally.maxHp - ally.hp);
  ally.hp += amount;
  state.stats.heals += amount;
  pushLog(state, `${healer.name} mends ${ally.name} for ${amount} HP (${ally.hp}/${ally.maxHp}).`);
  return [{ type: "heal", attackerId: healer.id, defenderId: ally.id, dmg: amount }];
}

export function moveUnit(state, unit, x, y) {
  const from = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y;
  return from;
}

// --- Enemy (and autopilot) brain -------------------------------------
// Scores every reachable tile: expected damage, kills, the counter it
// invites, terrain safety, and closing distance when nothing is in reach.
export function chooseAction(state, unit) {
  const reachable = reachableTiles(state, unit);
  const foes = livingUnits(state, unit.side === "player" ? "enemy" : "player");
  let best = null;
  for (const tile of reachable.values()) {
    const ground = terrainAt(tile.x, tile.y);
    const safety = ground.def * 1.6 + ground.evade * 0.05;
    for (const foe of foes) {
      if (!canHitFrom(unit, tile.x, tile.y, foe)) continue;
      const f = forecast(state, unit, foe, tile.x, tile.y);
      let score = (f.dmg * f.hit) / 100 + safety;
      if (f.lethal) score += 14 + (foe.leader ? 10 : 0);
      if (foe.hp <= 10) score += 3;
      if (f.counter && !f.lethal) score -= (f.counter.dmg * f.counter.hit) / 130;
      // Archers and mages prefer to keep their distance.
      if (unit.range[1] >= 2) score += Math.min(3, manhattan(tile, foe)) * 0.4;
      if (!best || score > best.score) best = { kind: "attack", x: tile.x, y: tile.y, targetId: foe.id, score };
    }
    if (unit.healer) {
      for (const ally of livingUnits(state, unit.side)) {
        if (ally.id === unit.id || ally.hp >= ally.maxHp) continue;
        const d = Math.abs(ally.x - tile.x) + Math.abs(ally.y - tile.y);
        if (d >= 1 && d <= 2) {
          const score = 10 + (ally.maxHp - ally.hp) * 0.7 + safety;
          if (!best || score > best.score) best = { kind: "heal", x: tile.x, y: tile.y, targetId: ally.id, score };
        }
      }
    }
  }
  if (best) return best;
  // Nothing in reach: advance toward the nearest foe, favouring cover.
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const tile of reachable.values()) {
    const nearest = Math.min(...foes.map((f) => manhattan(tile, f)));
    const ground = terrainAt(tile.x, tile.y);
    const score = -nearest * 2 + ground.def * 1.2 + ground.evade * 0.04 - tile.cost * 0.05;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { kind: "move", x: bestTile.x, y: bestTile.y, targetId: null, score: bestScore };
}

// One full activation for the active unit, whoever it is. The enemy
// phase and the balance autopilot both run through here.
export function runAiActivation(state) {
  const unit = activeUnit(state);
  if (!unit || state.phase !== "battle") return [];
  const action = chooseAction(state, unit);
  const events = [{ type: "move", unitId: unit.id, from: { x: unit.x, y: unit.y }, to: { x: action.x, y: action.y } }];
  moveUnit(state, unit, action.x, action.y);
  if (action.kind === "attack") {
    events.push(...resolveAttack(state, unit, unitById(state, action.targetId)));
  } else if (action.kind === "heal") {
    events.push(...resolveHeal(state, unit, unitById(state, action.targetId)));
  } else {
    pushLog(state, `${unit.name} advances to ${terrainAt(unit.x, unit.y).name.toLowerCase()} ground.`);
  }
  if (state.phase === "battle") endActivation(state);
  return events;
}
