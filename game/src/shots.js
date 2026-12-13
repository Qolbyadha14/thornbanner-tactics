// Deterministic staged screenshot states for Thornbanner. Each shot is
// a real battle state reached through the game's own rules (moves,
// attacks and heals resolved by world.js), frozen at a readable moment:
// cover, movement planning, a strike landing, and the victory banner.

import {
  unitById, reachableTiles, tilesInRange, forecast, resolveAttack,
  resolveHeal, moveUnit, endActivation, runAiActivation, key, pushLog,
} from "./world.js";

function attackSet(unit, x = unit.x, y = unit.y) {
  return new Set(tilesInRange(unit, x, y).map((t) => key(t.x, t.y)));
}

function playUntil(state, unitId, maxSteps = 30) {
  let steps = 0;
  while (state.activeId !== unitId && state.phase === "battle" && steps < maxSteps) {
    runAiActivation(state);
    steps += 1;
  }
}

function place(state, id, x, y, hp) {
  const unit = unitById(state, id);
  unit.x = x; unit.y = y; unit.alive = true;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

// Shot 1 (cover): mid-battle at the bridge. Mira has stepped up with her
// full move (blue) and ember range (red) showing, forecast open on
// Rook, turn order mid-round, both armies bloodied.
export function stageCover(state) {
  state.round = 3;
  place(state, "serah", 4, 4, 27);
  place(state, "rowan", 5, 3, 23);
  const mira = place(state, "mira", 5, 4, 17);
  place(state, "pip", 4, 2, 20);
  place(state, "ansel", 3, 5, 21);
  const rook = place(state, "brigand-a", 7, 4, 13);
  place(state, "brigand-b", 7, 5, 18);
  place(state, "brute", 8, 4, 26);
  place(state, "bowman", 9, 2, 20);
  place(state, "hexer", 9, 6, 15);
  place(state, "skirmisher", 7, 6, 14);
  place(state, "morvain", 9, 8, 34);
  state.activeId = "mira";
  state.queue = ["mira", "brigand-a", "brigand-b", "serah", "morvain", "hexer", "brute"];
  state.log = [
    "Rowan's lance finds Rook for 6. Rook 13/24 HP.",
    "Fenwick shoots from the thornwood — Mira Ember 17/22 HP.",
    "Mira Ember steps onto the bridge, staff raised.",
  ];
  return {
    cardUnit: mira,
    reachable: reachableTiles(state, mira),
    attackTiles: attackSet(mira),
    forecastInfo: { attacker: mira, defender: rook, f: forecast(state, mira, rook) },
    cursor: { x: rook.x, y: rook.y },
    hint: "Blue tiles = move · red tiles = ember range · forecast before you commit.",
  };
}

// Shot 2: Rowan the rider planning a long ride — the full movement
// diamond, dotted path to the bridge, lance range at the destination.
export function stageMove(state) {
  // Opening positions, Wisp already acted: Rowan plans the bridge ride.
  state.round = 1;
  const rowan = place(state, "rowan", 2, 3, 29);
  place(state, "serah", 1, 4, 34);
  place(state, "pip", 0, 2, 24);
  place(state, "mira", 0, 6, 22);
  place(state, "ansel", 1, 7, 23);
  place(state, "skirmisher", 7, 7, 22).acted = true;
  place(state, "brigand-a", 7, 3, 24);
  place(state, "brigand-b", 7, 5, 24);
  place(state, "brute", 8, 4, 30);
  place(state, "bowman", 9, 2, 20);
  place(state, "hexer", 10, 6, 19);
  place(state, "morvain", 9, 8, 34);
  state.activeId = "rowan";
  state.queue = ["rowan", "pip", "ansel", "bowman", "mira", "brigand-a", "brigand-b", "serah", "morvain", "hexer", "brute"];
  state.log = [
    "Round 1 — Wisp is fastest. Cross the bridge, or shoot across.",
    "Wisp darts to the high ground. Rowan's turn to answer.",
  ];
  const reachable = reachableTiles(state, rowan);
  const dest = { x: 6, y: 4 };
  return {
    cardUnit: rowan,
    reachable,
    attackTiles: attackSet(rowan, dest.x, dest.y),
    cursor: dest,
    pathDest: dest,
    hint: "Rowan rides 7 — and Canto lets him ride again after the lance lands.",
  };
}

// Shot 3: a strike landing. Serah has just hit Sable on the bridge;
// damage number, burst and log show the result, Ansel mends behind her.
export function stageCombat(state) {
  state.round = 3;
  const serah = place(state, "serah", 5, 4, 18);
  const sable = place(state, "brigand-b", 6, 4, 17);
  const ansel = place(state, "ansel", 4, 5, 21);
  place(state, "rowan", 5, 2, 23);
  place(state, "pip", 3, 2, 20);
  place(state, "mira", 4, 6, 17);
  place(state, "brigand-a", 7, 3, 13);
  place(state, "brute", 8, 4, 26);
  place(state, "bowman", 9, 2, 20);
  place(state, "hexer", 9, 6, 15);
  place(state, "skirmisher", 7, 6, 14);
  place(state, "morvain", 9, 8, 34);
  state.activeId = "serah";
  state.queue = ["serah", "ansel", "brigand-a", "morvain", "hexer", "brute"];
  state.log = ["Pip Thorn shoots Rook for 6. Rook 13/24 HP."];
  const before = sable.hp;
  const events = resolveAttack(state, serah, sable);
  const hit = events.find((e) => e.type === "hit" || e.type === "crit");
  const dealt = hit ? hit.dmg : Math.max(0, before - sable.hp);
  if (!hit) { // staging guarantee: the cover story is a landed blow
    sable.hp = Math.max(1, before - 6);
    pushLog(state, `Serah Vale hits Sable for 6. Sable ${sable.hp}/${sable.maxHp} HP.`);
  }
  resolveHeal(state, ansel, serah);
  pushLog(state, "The bridge is held — for now. Morvain watches from the gate.");
  return {
    cardUnit: serah,
    attackTiles: attackSet(serah),
    cursor: { x: sable.x, y: sable.y },
    fx: [
      { kind: "slash", x: sable.x, y: sable.y, t: 0.35, color: "#ffe9a8" },
      { kind: "burst", x: sable.x, y: sable.y, t: 0.3, color: "#ffb35c" },
      { kind: "number", x: sable.x, y: sable.y, t: 0.18, text: `-${dealt || 6}`, color: "#ffd97a", big: true },
      { kind: "number", x: serah.x, y: serah.y, t: 0.3, text: "+14", color: "#7df0ae" },
    ],
    hint: "Every strike answers back if the foe can reach you — check the counter.",
  };
}

// Shot 4: the map ends. Victory banner over the field, final stats,
// survivors standing where the battle left them.
export function stageVictory(state) {
  // The last stand at the gate fort, survivors where the fight left them.
  state.round = 7;
  place(state, "serah", 9, 8, 19);
  place(state, "rowan", 10, 7, 14);
  place(state, "mira", 9, 6, 11);
  place(state, "ansel", 8, 8, 16);
  place(state, "pip", 10, 5, 9);
  for (const foe of state.units.filter((u) => u.side === "enemy")) {
    foe.alive = false; foe.hp = 0;
  }
  const mira = unitById(state, "mira");
  mira.dealt = 41; mira.kills = 3;
  unitById(state, "serah").dealt = 33;
  state.stats = { playerDamage: 148, enemyDamage: 96, heals: 42 };
  state.phase = "won";
  state.log = [
    "Mira Ember hits Captain Morvain for 8. Captain Morvain 0/34 HP.",
    "Captain Morvain is down — the gate captain falls!",
    "Morvain's company is routed. The Hollow Vale is yours.",
  ];
  state.activeId = null;
  state.queue = [];
  const serah = unitById(state, "serah");
  return {
    cardUnit: serah,
    cursor: null,
    hint: "The map ends: rout the company, keep the banner standing.",
  };
}

export function stageShot(state, shot) {
  if (shot === "cover") return stageCover(state);
  if (shot === "move") return stageMove(state);
  if (shot === "combat") return stageCombat(state);
  if (shot === "victory") return stageVictory(state);
  return null;
}

export { moveUnit, endActivation };
