// Thornbanner data tables: the map, terrain rules and both rosters.
// Everything original — names, classes and the Hollow Vale itself.

export const COLS = 12;
export const ROWS = 9;

// One character per tile. The river splits the vale; the old bridge at
// row 4 is the only dry crossing, so both armies funnel toward it —
// unless the archer takes the hill and shoots across.
export const MAP_ROWS = [
  "..F...~.H...",
  ".F....~...F.",
  "....F.~.H...",
  ".H....~..F..",
  "......=.....",
  "..V...~..F..",
  "....F.~.....",
  ".F....~.H.F.",
  "...H..~..G..",
];

export const TERRAIN = {
  ".": { name: "Vale grass", moveCost: 1, def: 0, evade: 0, heal: 0 },
  F: { name: "Thornwood", moveCost: 2, def: 1, evade: 20, heal: 0 },
  H: { name: "High ground", moveCost: 2, def: 1, evade: 10, heal: 0, high: true },
  "~": { name: "River", moveCost: 99, def: 0, evade: 0, heal: 0, impassable: true },
  "=": { name: "Old bridge", moveCost: 1, def: 0, evade: 0, heal: 0 },
  V: { name: "Village", moveCost: 1, def: 1, evade: 10, heal: 4 },
  G: { name: "Gate fort", moveCost: 1, def: 2, evade: 15, heal: 4 },
};

// range: [min, max] in Manhattan tiles. magic strikes resistance instead
// of defence. skill is the unit's named trick, shown on its card.
export const PLAYER_ROSTER = [
  {
    id: "serah", name: "Serah Vale", cls: "Banner Knight", side: "player",
    x: 1, y: 4, hp: 34, atk: 12, def: 8, res: 5, spd: 6, move: 5,
    range: [1, 1], weapon: "Vale longsword", magic: false, leader: true,
    skill: "Banner Aura: adjacent allies +10 hit",
    color: "#3f7fd6", accent: "#e8b64c",
  },
  {
    id: "pip", name: "Pip Thorn", cls: "Vale Archer", side: "player",
    x: 0, y: 2, hp: 24, atk: 11, def: 4, res: 5, spd: 9, move: 5,
    range: [2, 3], weapon: "Yew longbow", magic: false,
    skill: "High ground: +1 bow range from a hill",
    color: "#3fae6a", accent: "#f2e3b3",
  },
  {
    id: "mira", name: "Mira Ember", cls: "Pyremage", side: "player",
    x: 0, y: 6, hp: 22, atk: 13, def: 3, res: 8, spd: 7, move: 5,
    range: [1, 2], weapon: "Ember staff", magic: true,
    skill: "Ember Splash: foes beside the target take 3",
    color: "#c44b8f", accent: "#ffb35c",
  },
  {
    id: "ansel", name: "Brother Ansel", cls: "Lantern Cleric", side: "player",
    x: 1, y: 7, hp: 23, atk: 7, def: 4, res: 9, spd: 8, move: 5,
    range: [1, 2], weapon: "Lantern light", magic: true, healer: true,
    skill: "Mend: heal an ally for 14 (range 1-2)",
    color: "#e6e0cc", accent: "#e8b64c",
  },
  {
    id: "rowan", name: "Rowan", cls: "Vale Rider", side: "player",
    x: 2, y: 3, hp: 29, atk: 11, def: 6, res: 4, spd: 10, move: 7,
    range: [1, 1], weapon: "Ash lance", magic: false, canto: true,
    skill: "Canto: move again after attacking",
    color: "#35b5c4", accent: "#dff6ff",
  },
];

export const ENEMY_ROSTER = [
  {
    id: "morvain", name: "Captain Morvain", cls: "Gate Captain", side: "enemy",
    x: 9, y: 8, hp: 34, atk: 12, def: 7, res: 6, spd: 6, move: 5,
    range: [1, 2], weapon: "Hooked war-axe", magic: false, boss: true,
    skill: "Holds the gate fort: +2 def, heals there",
    color: "#8e2f35", accent: "#2b2b33",
  },
  {
    id: "brute", name: "Hulda the Brute", cls: "Mauler", side: "enemy",
    x: 8, y: 4, hp: 30, atk: 12, def: 5, res: 2, spd: 4, move: 4,
    range: [1, 1], weapon: "Gate maul", magic: false,
    skill: "Slow, enormous, hits like a falling gate",
    color: "#a8542e", accent: "#3a2a1c",
  },
  {
    id: "brigand-a", name: "Rook", cls: "Brigand", side: "enemy",
    x: 7, y: 3, hp: 24, atk: 10, def: 5, res: 3, spd: 7, move: 5,
    range: [1, 1], weapon: "Notched sabre", magic: false,
    skill: "First across the bridge, every time",
    color: "#b03a3a", accent: "#f0d9a8",
  },
  {
    id: "brigand-b", name: "Sable", cls: "Brigand", side: "enemy",
    x: 7, y: 5, hp: 24, atk: 10, def: 5, res: 3, spd: 7, move: 5,
    range: [1, 1], weapon: "Notched sabre", magic: false,
    skill: "Guards the bridge's east end",
    color: "#b03a3a", accent: "#f0d9a8",
  },
  {
    id: "bowman", name: "Fenwick", cls: "Poacher", side: "enemy",
    x: 9, y: 2, hp: 20, atk: 9, def: 4, res: 4, spd: 8, move: 5,
    range: [2, 3], weapon: "Poacher's bow", magic: false,
    skill: "Shoots from the thornwood edge",
    color: "#7a4a8e", accent: "#e8d9ff",
  },
  {
    id: "hexer", name: "Mother Vex", cls: "Hexer", side: "enemy",
    x: 10, y: 6, hp: 19, atk: 11, def: 3, res: 8, spd: 6, move: 5,
    range: [1, 2], weapon: "Thorn hex", magic: true,
    skill: "Hexes armour apart: strikes resistance",
    color: "#4a3a7a", accent: "#9fe8c9",
  },
  {
    id: "skirmisher", name: "Wisp", cls: "Skirmisher", side: "enemy",
    x: 8, y: 7, hp: 22, atk: 9, def: 4, res: 5, spd: 11, move: 6,
    range: [1, 1], weapon: "Twin knives", magic: false,
    skill: "Fastest on the field: acts first",
    color: "#c46a35", accent: "#ffe1b3",
  },
];

export const OBJECTIVE = "Rout Morvain's company — defeat every red unit. If Serah falls, the banner falls.";
export const HEAL_AMOUNT = 14;
export const SPLASH_DAMAGE = 3;
