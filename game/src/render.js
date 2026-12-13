// Thornbanner canvas art: the vale map, distinct unit silhouettes,
// movement/attack overlays that never hide the board, the turn-order
// ribbon, damage forecast and battle log. All drawn in code, no images.

import { COLS, ROWS, OBJECTIVE } from "./config.js";
import { terrainAt, terrainCharAt, unitById, livingUnits, key } from "./world.js";
import { tileHash } from "./random.js";

export const TILE = 64;
export const BOARD_X = 20;
export const BOARD_Y = 86;
export const PANEL_X = 804;
export const PANEL_W = 456;

export const BUTTONS = [
  { id: "wait", label: "Wait  [E]", x: 20, y: 670, w: 150, h: 38 },
  { id: "undo", label: "Undo move  [Esc]", x: 182, y: 670, w: 190, h: 38 },
  { id: "restart", label: "Restart  [R]", x: 384, y: 670, w: 150, h: 38 },
  { id: "sound", label: "Sound  [M]", x: 546, y: 670, w: 140, h: 38 },
];

const INK = "#f3ead2";
const DIM = "#b9ac8d";
const GOLD = "#e8b64c";

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}
export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1; line = word;
      if (lines >= maxLines) return y + lines * lineHeight;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines += 1; }
  return y + lines * lineHeight;
}

export function drawScene(ctx, view) {
  const { state, time } = view;
  drawBackdrop(ctx);
  drawTopBar(ctx, view);
  drawBoard(ctx, view);
  drawPanel(ctx, view);
  drawFooter(ctx, view);
  if (view.title) drawTitle(ctx, view);
  if (state.phase !== "battle" && !view.title) drawEndBanner(ctx, view);
  void time;
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, "#232d47");
  g.addColorStop(1, "#141a29");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
}

function drawTopBar(ctx, view) {
  const { state } = view;
  ctx.fillStyle = "#1b2436";
  ctx.fillRect(0, 0, 1280, 76);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 74, 1280, 2);
  // Banner mark.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(30, 12); ctx.lineTo(30, 64); ctx.stroke();
  ctx.fillStyle = "#b03a3a";
  ctx.beginPath();
  ctx.moveTo(30, 14); ctx.lineTo(66, 22); ctx.lineTo(30, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "bold 30px Georgia, serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("THORNBANNER", 80, 30);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("Tactics of the Hollow Vale — initiative turns, terrain that matters", 81, 56);
  const active = unitById(state, state.activeId);
  ctx.textAlign = "right";
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillStyle = INK;
  const phaseText = state.phase === "won" ? "VICTORY"
    : state.phase === "lost" ? "THE BANNER FALLS"
    : active ? `Round ${state.round} · ${active.name}'s turn` : `Round ${state.round}`;
  ctx.fillText(phaseText, 1256, 28);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = active && active.side === "enemy" ? "#ff9d8a" : "#9fd0ff";
  ctx.fillText(
    state.phase !== "battle" ? "Press R to play again"
      : active && active.side === "enemy" ? "Enemy is moving…" : "Your move: blue tiles, then strike red",
    1256, 54);
  ctx.textAlign = "left";
}

function drawBoard(ctx, view) {
  const { state, time } = view;
  // Frame.
  ctx.fillStyle = "#0e1320";
  roundRect(ctx, BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12, 8);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, x, y, time);
  }
  drawOverlays(ctx, view);
  // Units, back row first so silhouettes overlap naturally.
  const units = livingUnits(state).slice().sort((a, b) => a.y - b.y);
  for (const unit of units) drawUnit(ctx, view, unit);
  drawFx(ctx, view);
  // Cursor.
  if (view.cursor && !view.title) {
    const { px, py } = tileCenter(view.cursor.x, view.cursor.y);
    ctx.strokeStyle = "rgba(255,240,190,0.95)";
    ctx.lineWidth = 3;
    ctx.strokeRect(px - TILE / 2 + 2, py - TILE / 2 + 2, TILE - 4, TILE - 4);
  }
}

function drawTerrainTile(ctx, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = terrainCharAt(x, y);
  const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
  const checker = (x + y) % 2 === 0;
  if (ch === "~") {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, "#2e6ea8"); g.addColorStop(1, "#1d4e7d");
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(190,225,255,0.55)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6 + h1 * 10, wy);
      ctx.quadraticCurveTo(px + 24, wy - 5, px + 42 + h2 * 12, wy);
      ctx.stroke();
    }
  } else if (ch === "=") {
    ctx.fillStyle = "#2e6ea8"; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#8a6844"; ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.strokeStyle = "#5e452b"; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 16, py + 8); ctx.lineTo(px + i * 16, py + TILE - 8); ctx.stroke();
    }
    ctx.fillStyle = "#6e5233";
    ctx.fillRect(px, py + 4, TILE, 5); ctx.fillRect(px, py + TILE - 9, TILE, 5);
  } else {
    ctx.fillStyle = checker ? "#5d8a4a" : "#557f43";
    if (ch === "H") ctx.fillStyle = checker ? "#8a9a58" : "#7f9050";
    if (ch === "G") ctx.fillStyle = "#7d7a72";
    if (ch === "V") ctx.fillStyle = "#6d9153";
    ctx.fillRect(px, py, TILE, TILE);
    // Grass tufts and stones.
    ctx.strokeStyle = "rgba(30,60,25,0.5)"; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + tileHash(x, y, 10 + i) * 48;
      const gy = py + 12 + tileHash(x, y, 20 + i) * 44;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 8);
      ctx.stroke();
    }
    if (h3 > 0.72 && ch === ".") {
      ctx.fillStyle = "rgba(255,230,160,0.8)";
      ctx.beginPath(); ctx.arc(px + 12 + h1 * 40, py + 12 + h2 * 40, 2.4, 0, 7); ctx.fill();
    }
  }
  if (ch === "F") drawThornwood(ctx, px, py, h1, h2);
  if (ch === "H") drawHill(ctx, px, py);
  if (ch === "V") drawVillage(ctx, px, py);
  if (ch === "G") drawFort(ctx, px, py);
  ctx.strokeStyle = "rgba(16,24,16,0.35)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawThornwood(ctx, px, py, h1, h2) {
  const trees = [[20, 40, 17], [44, 34, 14], [32, 50, 12]];
  for (const [tx, ty, r] of trees) {
    ctx.fillStyle = "#4a3620";
    ctx.fillRect(px + tx - 2.5, py + ty - 2, 5, 12);
    ctx.fillStyle = "#2c5a33";
    ctx.beginPath();
    ctx.moveTo(px + tx, py + ty - r * 1.9);
    ctx.lineTo(px + tx - r * 0.72, py + ty);
    ctx.lineTo(px + tx + r * 0.72, py + ty);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#37703f";
    ctx.beginPath();
    ctx.moveTo(px + tx, py + ty - r * 1.9);
    ctx.lineTo(px + tx - r * 0.4, py + ty - r * 0.5);
    ctx.lineTo(px + tx + r * 0.4, py + ty - r * 0.5);
    ctx.closePath(); ctx.fill();
  }
  void h1; void h2;
}

function drawHill(ctx, px, py) {
  ctx.strokeStyle = "rgba(70,72,38,0.75)"; ctx.lineWidth = 3;
  for (const [r, dy] of [[24, 46], [16, 40], [8, 34]]) {
    ctx.beginPath();
    ctx.arc(px + 32, py + dy, r, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  ctx.fillStyle = "#a8a58e";
  ctx.beginPath(); ctx.arc(px + 47, py + 48, 5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + 15, py + 52, 4, 0, 7); ctx.fill();
}

function drawVillage(ctx, px, py) {
  ctx.fillStyle = "#e3d3ae";
  ctx.fillRect(px + 14, py + 30, 36, 24);
  ctx.fillStyle = "#9a4a35";
  ctx.beginPath();
  ctx.moveTo(px + 9, py + 31); ctx.lineTo(px + 32, py + 13); ctx.lineTo(px + 55, py + 31);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5e452b";
  ctx.fillRect(px + 27, py + 40, 10, 14);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(px + 18, py + 36, 7, 7); ctx.fillRect(px + 40, py + 36, 7, 7);
}

function drawFort(ctx, px, py) {
  ctx.fillStyle = "#9a978c";
  ctx.fillRect(px + 6, py + 18, 52, 38);
  ctx.fillStyle = "#7d7a72";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 14, py + 10, 9, 10);
  ctx.fillStyle = "#3c3a36";
  ctx.beginPath();
  ctx.arc(px + 32, py + 56, 11, Math.PI, 0);
  ctx.lineTo(px + 43, py + 56); ctx.lineTo(px + 21, py + 56);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 32, py + 10); ctx.lineTo(px + 32, py - 2); ctx.stroke();
  ctx.fillStyle = "#8e2f35";
  ctx.beginPath();
  ctx.moveTo(px + 32, py - 2); ctx.lineTo(px + 48, py + 2); ctx.lineTo(px + 32, py + 7);
  ctx.closePath(); ctx.fill();
}

function drawOverlays(ctx, view) {
  const { reachable, attackTiles, healTiles, path, state } = view;
  if (reachable) {
    for (const tile of reachable.values()) {
      const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = "rgba(70,150,255,0.30)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(160,210,255,0.8)"; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (attackTiles) {
    for (const k of attackTiles) {
      const [x, y] = k.split(",").map(Number);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      const foe = livingUnits(state, "enemy").some((u) => u.x === x && u.y === y);
      ctx.fillStyle = foe ? "rgba(255,70,50,0.5)" : "rgba(255,90,60,0.28)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      if (foe) {
        ctx.strokeStyle = "#ff6a4d"; ctx.lineWidth = 3;
        ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
      }
    }
  }
  if (healTiles) {
    for (const k of healTiles) {
      const [x, y] = k.split(",").map(Number);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = "rgba(90,230,150,0.4)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "#7df0ae"; ctx.lineWidth = 2;
      ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    }
  }
  if (path && path.length > 1) {
    ctx.strokeStyle = "rgba(255,244,200,0.98)";
    ctx.lineWidth = 7; ctx.setLineDash([1, 13]); ctx.lineCap = "round";
    ctx.beginPath();
    path.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// Distinct silhouettes per class: shield+plume knight, hooded bow,
// pointed-hat mage, lantern cleric, horse rider, axe brigands,
// big mauler, horned captain. Team ring + HP bar under each.
function drawUnit(ctx, view, unit) {
  const { state, time } = view;
  let { px, py } = tileCenter(unit.x, unit.y);
  const slide = view.slides?.get(unit.id);
  if (slide) { px = slide.px; py = slide.py; }
  const isActive = state.activeId === unit.id && state.phase === "battle";
  const bob = isActive ? Math.sin(time / 260) * 2 : 0;
  py += bob;
  ctx.save();
  if (unit.acted && state.phase === "battle") ctx.globalAlpha = 0.62;
  // Shadow + team ring.
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath(); ctx.ellipse(px, py + 22, 19, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === "player" ? "#57a8ff" : "#ff5a47";
  ctx.lineWidth = isActive ? 4 : 3;
  ctx.beginPath(); ctx.ellipse(px, py + 21, 21, 8, 0, 0, 7); ctx.stroke();
  if (isActive) {
    ctx.strokeStyle = "rgba(255,225,150,0.9)"; ctx.lineWidth = 2.5;
    const r = 26 + Math.sin(time / 240) * 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 21, r, r * 0.36, 0, 0, 7); ctx.stroke();
    // Bouncing turn arrow.
    ctx.fillStyle = GOLD;
    const ay = py - 46 + Math.sin(time / 220) * 3;
    ctx.beginPath();
    ctx.moveTo(px - 8, ay); ctx.lineTo(px + 8, ay); ctx.lineTo(px, ay + 11);
    ctx.closePath(); ctx.fill();
  }
  drawFigure(ctx, unit, px, py);
  ctx.restore();
  // HP bar + numbers.
  const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(10,12,18,0.82)";
  roundRect(ctx, px - w / 2 - 1, py + 25, w + 2, 11, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? "#57c96a" : frac > 0.25 ? "#e8b64c" : "#e04b3a";
  if (frac > 0) { roundRect(ctx, px - w / 2, py + 26, w * frac, 9, 3); ctx.fill(); }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(`${unit.hp}`, px, py + 30.5);
  if (unit.leader || unit.boss) {
    ctx.fillStyle = GOLD;
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText("★", px + 20, py - 30);
  }
  ctx.textAlign = "left";
}

function drawFigure(ctx, unit, px, py) {
  const c = unit.color, a = unit.accent;
  ctx.lineCap = "round";
  const body = (w, h, color) => {
    ctx.fillStyle = color;
    roundRect(ctx, px - w / 2, py - h / 2 + 4, w, h, 7); ctx.fill();
  };
  const head = (skin = "#f0c8a0", r = 8) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(px, py - 18, r, 0, 7); ctx.fill();
  };
  switch (unit.id) {
    case "serah": { // Banner Knight: plume, shield, sword, banner pole.
      ctx.strokeStyle = "#6e5233"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px - 16, py + 18); ctx.lineTo(px - 16, py - 38); ctx.stroke();
      ctx.fillStyle = "#b03a3a";
      ctx.beginPath();
      ctx.moveTo(px - 16, py - 38); ctx.lineTo(px + 2, py - 32); ctx.lineTo(px - 16, py - 24);
      ctx.closePath(); ctx.fill();
      body(24, 30, c); head();
      ctx.fillStyle = "#cfd8e6"; // helm
      ctx.beginPath(); ctx.arc(px, py - 20, 9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#e04b3a"; // plume
      ctx.beginPath(); ctx.ellipse(px, py - 30, 4, 8, 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#d9e2f0"; // shield
      ctx.beginPath();
      ctx.moveTo(px + 8, py - 6); ctx.lineTo(px + 22, py - 6); ctx.lineTo(px + 22, py + 8);
      ctx.quadraticCurveTo(px + 15, py + 18, px + 8, py + 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = "#eef3fa"; ctx.lineWidth = 3.5; // sword
      ctx.beginPath(); ctx.moveTo(px - 12, py + 2); ctx.lineTo(px - 22, py - 16); ctx.stroke();
      break;
    }
    case "pip": { // Archer: green hood, big bow.
      body(21, 29, c); head();
      ctx.fillStyle = "#2c6e45";
      ctx.beginPath(); ctx.arc(px, py - 19, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 10, py - 20); ctx.lineTo(px, py - 34); ctx.lineTo(px + 10, py - 20);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(px + 15, py - 4, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = "#f2e3b3"; ctx.lineWidth = 1.6;
      const bx = px + 15 + Math.cos(1.25) * 17, by = py - 4 + Math.sin(1.25) * 17;
      const bx2 = px + 15 + Math.cos(-1.25) * 17, by2 = py - 4 + Math.sin(-1.25) * 17;
      ctx.beginPath(); ctx.moveTo(bx2, by2); ctx.lineTo(bx, by); ctx.stroke();
      break;
    }
    case "mira": { // Pyremage: pointed hat, ember staff.
      body(22, 31, c); head();
      ctx.fillStyle = "#7a2f5e";
      ctx.beginPath();
      ctx.moveTo(px - 13, py - 22); ctx.lineTo(px + 3, py - 46); ctx.lineTo(px + 13, py - 22);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(px - 15, py - 24, 30, 5);
      ctx.strokeStyle = "#6e4526"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(px + 16, py + 18); ctx.lineTo(px + 16, py - 24); ctx.stroke();
      const glow = ctx.createRadialGradient(px + 16, py - 29, 1, px + 16, py - 29, 13);
      glow.addColorStop(0, "#ffe9a8"); glow.addColorStop(0.45, "#ff8a3c"); glow.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px + 16, py - 29, 13, 0, 7); ctx.fill();
      break;
    }
    case "ansel": { // Lantern Cleric: pale robe, raised lantern.
      body(23, 32, c); head();
      ctx.fillStyle = "#cbbf9e";
      ctx.beginPath(); ctx.arc(px, py - 20, 9.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#8a6a35"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px + 10, py - 4); ctx.lineTo(px + 19, py - 14); ctx.stroke();
      const glow = ctx.createRadialGradient(px + 19, py - 6, 1, px + 19, py - 6, 16);
      glow.addColorStop(0, "#fff3c4"); glow.addColorStop(1, "rgba(255,210,110,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px + 19, py - 6, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = "#5e452b"; ctx.lineWidth = 2.4;
      ctx.strokeRect(px + 13, py - 13, 12, 15);
      ctx.fillStyle = "#ffd97a"; ctx.fillRect(px + 16, py - 10, 6, 9);
      break;
    }
    case "rowan": { // Vale Rider on a horse, lance couched.
      ctx.fillStyle = "#8a6844"; // horse body
      ctx.beginPath(); ctx.ellipse(px, py + 8, 21, 10, 0, 0, 7); ctx.fill();
      ctx.beginPath(); // neck + head
      ctx.moveTo(px + 13, py + 4); ctx.lineTo(px + 26, py - 10); ctx.lineTo(px + 31, py - 4);
      ctx.lineTo(px + 19, py + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#5e452b"; // mane + tail + legs
      ctx.beginPath(); ctx.ellipse(px - 21, py + 4, 4, 10, 0.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "#6e5233"; ctx.lineWidth = 4;
      for (const lx of [-13, -6, 8, 15]) {
        ctx.beginPath(); ctx.moveTo(px + lx, py + 14); ctx.lineTo(px + lx, py + 23); ctx.stroke();
      }
      body(19, 24, c); head("#e8b98d", 7.5);
      ctx.fillStyle = "#1f7a88";
      ctx.beginPath(); ctx.arc(px, py - 20, 8.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#d9c9a8"; ctx.lineWidth = 3.5; // lance
      ctx.beginPath(); ctx.moveTo(px - 14, py - 2); ctx.lineTo(px + 30, py - 14); ctx.stroke();
      ctx.fillStyle = "#eef3fa";
      ctx.beginPath();
      ctx.moveTo(px + 30, py - 14); ctx.lineTo(px + 23, py - 17); ctx.lineTo(px + 24, py - 9);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "morvain": { // Gate Captain: horned helm, cape, hooked axe.
      ctx.fillStyle = "#3a1620";
      ctx.beginPath();
      ctx.moveTo(px - 15, py - 14); ctx.lineTo(px + 15, py - 14);
      ctx.lineTo(px + 19, py + 22); ctx.lineTo(px - 19, py + 22);
      ctx.closePath(); ctx.fill();
      body(27, 33, c); head("#d9a878", 8.5);
      ctx.fillStyle = "#2b2b33";
      ctx.beginPath(); ctx.arc(px, py - 20, 10, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#e8ddc4"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px - 13, py - 24, 7, 2.6, 5.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + 13, py - 24, 7, -2.3, 0.6); ctx.stroke();
      ctx.strokeStyle = "#6e4526"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px + 16, py + 16); ctx.lineTo(px + 16, py - 18); ctx.stroke();
      ctx.fillStyle = "#cfd8e6";
      ctx.beginPath();
      ctx.moveTo(px + 16, py - 20); ctx.quadraticCurveTo(px + 32, py - 14, px + 27, py + 0);
      ctx.quadraticCurveTo(px + 20, py - 6, px + 16, py - 4);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "brute": { // Mauler: huge shoulders, gate maul.
      body(34, 36, c); head("#d9a878", 9);
      ctx.fillStyle = "#3a2a1c";
      ctx.beginPath(); ctx.arc(px, py - 21, 10, Math.PI, 0); ctx.fill();
      ctx.fillRect(px - 10, py - 14, 20, 7); // beard
      ctx.strokeStyle = "#6e4526"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px + 18, py + 14); ctx.lineTo(px + 26, py - 16); ctx.stroke();
      ctx.fillStyle = "#7d7a72";
      roundRect(ctx, px + 16, py - 30, 21, 16, 3); ctx.fill();
      ctx.strokeStyle = "#55534d"; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case "bowman": {
      body(21, 29, c); head("#d9a878");
      ctx.fillStyle = "#4a2f5e";
      ctx.beginPath();
      ctx.moveTo(px - 10, py - 20); ctx.lineTo(px, py - 33); ctx.lineTo(px + 10, py - 20);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#5e3a1c"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(px - 15, py - 4, 16, Math.PI - 1.25, Math.PI + 1.25); ctx.stroke();
      break;
    }
    case "hexer": {
      body(22, 32, c); head("#e6d3c4");
      ctx.strokeStyle = "#2e2448"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py - 22, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
      ctx.strokeStyle = "#4a3620"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(px - 16, py + 18); ctx.lineTo(px - 13, py - 22); ctx.stroke();
      const glow = ctx.createRadialGradient(px - 13, py - 27, 1, px - 13, py - 27, 12);
      glow.addColorStop(0, "#d8ffe9"); glow.addColorStop(0.5, "#4ad68a"); glow.addColorStop(1, "rgba(60,220,140,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px - 13, py - 27, 12, 0, 7); ctx.fill();
      break;
    }
    case "skirmisher": {
      body(20, 28, c); head("#e8b98d");
      ctx.fillStyle = "#8e4a1f";
      ctx.fillRect(px - 9, py - 27, 18, 6); // headband
      ctx.strokeStyle = "#eef3fa"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px - 12, py + 4); ctx.lineTo(px - 22, py - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 12, py + 4); ctx.lineTo(px + 22, py - 8); ctx.stroke();
      break;
    }
    default: { // Brigands: red coats, sabres.
      body(23, 30, c); head("#e0aa7d");
      ctx.fillStyle = "#5e2027";
      ctx.fillRect(px - 9, py - 28, 18, 6);
      ctx.strokeStyle = "#eef3fa"; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(px - 13, py + 6);
      ctx.quadraticCurveTo(px - 24, py - 4, px - 20, py - 18);
      ctx.stroke();
      ctx.fillStyle = a;
      ctx.fillRect(px - 11, py + 2, 22, 5); // sash
      break;
    }
  }
}

function drawFx(ctx, view) {
  for (const fx of view.fx || []) {
    const t = fx.t; // 0..1
    if (fx.kind === "number") {
      const { px, py } = tileCenter(fx.x, fx.y);
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `bold ${fx.big ? 34 : 27}px Georgia, serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,14,8,0.9)";
      const yy = py - 34 - t * 30;
      ctx.strokeText(fx.text, px, yy);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, px, yy);
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";
    } else if (fx.kind === "burst") {
      const { px, py } = tileCenter(fx.x, fx.y);
      ctx.globalAlpha = (1 - t) * 0.95;
      ctx.strokeStyle = fx.color; ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.4;
        const r1 = 8 + t * 30, r2 = r1 + 12;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ang) * r1, py - 6 + Math.sin(ang) * r1);
        ctx.lineTo(px + Math.cos(ang) * r2, py - 6 + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === "arrow") {
      const a = tileCenter(fx.x, fx.y), b = tileCenter(fx.tx, fx.ty);
      const px = a.px + (b.px - a.px) * t;
      const py = a.py - 14 + (b.py - 14 - (a.py - 14)) * t - Math.sin(t * Math.PI) * 34;
      ctx.strokeStyle = "#f2e3b3"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(px - 12, py + 5); ctx.lineTo(px + 8, py - 3); ctx.stroke();
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(px + 9, py - 3, 4, 0, 7); ctx.fill();
    } else if (fx.kind === "slash") {
      const { px, py } = tileCenter(fx.x, fx.y);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = fx.color; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(px, py - 6, 30, -2.2 + t * 2.4, -0.9 + t * 2.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = "rgba(24,32,50,0.96)";
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = "#46557a"; ctx.lineWidth = 1.5; ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD;
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(title, x + 14, y + 17);
    ctx.strokeStyle = "rgba(232,182,76,0.4)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 14, y + 29); ctx.lineTo(x + w - 14, y + 29); ctx.stroke();
  }
}

function drawPanel(ctx, view) {
  const { state } = view;
  const x = PANEL_X, w = PANEL_W;
  drawTurnOrder(ctx, view, x, BOARD_Y, w);
  drawUnitCard(ctx, view, x, BOARD_Y + 196, w);
  drawForecastOrObjective(ctx, view, x, BOARD_Y + 372, w);
  drawLog(ctx, view, x, BOARD_Y + 486, w);
  void state;
}

function drawTurnOrder(ctx, view, x, y, w) {
  const { state } = view;
  panelBox(ctx, x, y, w, 188, `TURN ORDER — ROUND ${state.round}  (fastest first)`);
  const queue = state.queue.map((id) => unitById(state, id)).filter((u) => u && u.alive);
  if (!queue.length) {
    ctx.font = "italic 17px Georgia, serif";
    ctx.fillStyle = DIM;
    ctx.fillText(state.phase === "won" ? "The company is routed — no turns remain." : "The battle is over.", x + 16, y + 70);
    ctx.fillText("Every unit acted fastest-first, each round.", x + 16, y + 98);
  }
  const shown = queue.slice(0, 5);
  shown.forEach((unit, i) => {
    const ry = y + 42 + i * 27;
    if (i === 0) {
      ctx.fillStyle = "rgba(232,182,76,0.18)";
      roundRect(ctx, x + 8, ry - 13, w - 16, 27, 6); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x + 28, ry, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = unit.side === "player" ? "#57a8ff" : "#ff5a47";
    ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(unit.name[0], x + 28, ry + 0.5);
    ctx.textAlign = "left";
    ctx.font = i === 0 ? "bold 17px Georgia, serif" : "16px Georgia, serif";
    ctx.fillStyle = INK;
    ctx.fillText(`${i + 1}. ${unit.name}`, x + 48, ry);
    ctx.font = "14px Georgia, serif";
    ctx.fillStyle = DIM;
    ctx.fillText(unit.cls, x + 232, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = unit.side === "player" ? "#9fd0ff" : "#ff9d8a";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(`SPD ${unit.spd} · HP ${unit.hp}/${unit.maxHp}`, x + w - 16, ry);
    ctx.textAlign = "left";
  });
  if (queue.length > shown.length) {
    ctx.font = "italic 14px Georgia, serif";
    ctx.fillStyle = DIM;
    ctx.fillText(`…then ${queue.slice(shown.length).map((u) => u.name.split(" ").pop()).join(", ")}`, x + 16, y + 42 + shown.length * 27);
  }
}

function drawUnitCard(ctx, view, x, y, w) {
  const { state } = view;
  const unit = view.cardUnit || unitById(state, state.activeId);
  panelBox(ctx, x, y, w, 168, unit ? (state.activeId === unit.id ? "NOW ACTING" : "UNIT") : "UNIT");
  if (!unit) return;
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.arc(x + 38, y + 62, 22, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === "player" ? "#57a8ff" : "#ff5a47";
  ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px Georgia, serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(unit.name[0], x + 38, y + 63);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = "bold 23px Georgia, serif";
  ctx.fillText(unit.name + (unit.leader ? " ★" : unit.boss ? " ★" : ""), x + 72, y + 50);
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(`${unit.cls} · ${unit.weapon}`, x + 72, y + 74);
  // HP bar.
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(10,12,18,0.85)";
  roundRect(ctx, x + 72, y + 86, 240, 15, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? "#57c96a" : frac > 0.25 ? "#e8b64c" : "#e04b3a";
  if (frac > 0) { roundRect(ctx, x + 73, y + 87, 238 * frac, 13, 4); ctx.fill(); }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, x + 80, y + 94);
  const ground = terrainAt(unit.x, unit.y);
  ctx.font = "14px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(`on ${ground.name}`, x + 322, y + 94);
  const stats = [
    ["MOVE", unit.move], ["RANGE", `${unit.range[0]}–${unit.range[1]}`],
    ["ATK", unit.atk], ["DEF", unit.def], ["RES", unit.res], ["SPD", unit.spd],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 16 + i * 72;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, sx, y + 108, 64, 30, 6); ctx.fill();
    ctx.textAlign = "center";
    ctx.font = "bold 11px Georgia, serif"; ctx.fillStyle = DIM;
    ctx.fillText(label, sx + 32, y + 117);
    ctx.font = "bold 16px Georgia, serif"; ctx.fillStyle = INK;
    ctx.fillText(String(value), sx + 32, y + 131);
    ctx.textAlign = "left";
  });
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillStyle = "#ffd97a";
  ctx.fillText(unit.skill, x + 16, y + 153);
}

function drawForecastOrObjective(ctx, view, x, y, w) {
  const info = view.forecastInfo;
  if (info) {
    const { attacker, defender, f } = info;
    panelBox(ctx, x, y, w, 106, "⚔  DAMAGE FORECAST — click to strike");
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillStyle = "#9fd0ff";
    ctx.fillText(attacker.name, x + 16, y + 50);
    ctx.fillStyle = INK;
    ctx.fillText("→", x + 16 + ctx.measureText(attacker.name + " ").width, y + 50);
    ctx.fillStyle = "#ff9d8a";
    const arrowW = ctx.measureText(attacker.name + " → ").width;
    ctx.fillText(defender.name, x + 16 + arrowW, y + 50);
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillStyle = f.lethal ? "#ff6a4d" : INK;
    ctx.textAlign = "right";
    ctx.fillText(f.lethal ? `${f.dmg} dmg · LETHAL!` : `${f.dmg} dmg`, x + w - 16, y + 50);
    ctx.textAlign = "left";
    ctx.font = "16px Georgia, serif";
    ctx.fillStyle = DIM;
    const counter = f.counter
      ? `Counter: ${f.counter.dmg} dmg at ${f.counter.hit}%`
      : "No counter — out of their reach";
    ctx.fillText(`Hit ${f.hit}% · Crit ${f.crit}% (×2) · ${counter}`, x + 16, y + 76);
    ctx.fillText(
      f.groundEvade > 0
        ? `${defender.name} stands in ${f.groundName.toLowerCase()}: +${f.groundDef} def, ${f.groundEvade}% evade.`
        : `${defender.name} is in the open.`,
      x + 16, y + 95);
    return;
  }
  if (view.healInfo) {
    const { healer, ally, amount } = view.healInfo;
    panelBox(ctx, x, y, w, 106, "✚  MEND — click to heal");
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillStyle = "#9fd0ff";
    ctx.fillText(`${healer.name} → ${ally.name}`, x + 16, y + 52);
    ctx.font = "17px Georgia, serif";
    ctx.fillStyle = "#7df0ae";
    ctx.fillText(`Restores ${amount} HP (${ally.hp} → ${ally.hp + amount} of ${ally.maxHp}). No counter.`, x + 16, y + 80);
    return;
  }
  panelBox(ctx, x, y, w, 106, "OBJECTIVE");
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = INK;
  wrapText(ctx, OBJECTIVE, x + 16, y + 50, w - 32, 21, 2);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText(view.hint || "Blue tiles = move · red tiles = strike range · hover a foe for the forecast.", x + 16, y + 95);
}

function drawLog(ctx, view, x, y, w) {
  panelBox(ctx, x, y, w, 90, "BATTLE LOG");
  const lines = view.state.log.slice(-3);
  ctx.font = "15px Georgia, serif";
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    const text = line.length > 58 ? line.slice(0, 57) + "…" : line;
    ctx.fillText(text, x + 16, y + 48 + i * 19);
  });
}

function drawFooter(ctx, view) {
  for (const btn of BUTTONS) {
    const label = btn.id === "sound" && view.muted ? "Sound off  [M]" : btn.label;
    ctx.fillStyle = "rgba(24,32,50,0.96)";
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8); ctx.fill();
    ctx.strokeStyle = "#46557a"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "bold 16px Georgia, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  }
  ctx.textAlign = "left";
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("Click tile/foe · arrows + Enter · Tab inspect · E wait", PANEL_X, 689);
}

function drawTitle(ctx, view) {
  ctx.fillStyle = "rgba(10,14,24,0.55)";
  ctx.fillRect(0, 76, 1280, 644);
  const cx = 404;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 64px Georgia, serif";
  ctx.fillText("THORNBANNER", cx, 250);
  ctx.font = "italic 24px Georgia, serif";
  ctx.fillStyle = INK;
  ctx.fillText("Tactics of the Hollow Vale", cx, 296);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "#e8ddc4";
  const lines = [
    "Five banner-bearers. Seven raiders across the river.",
    "Fastest acts first — read the turn order, hold the bridge,",
    "take the hills, and rout Captain Morvain's company.",
    "If Serah falls, the banner falls.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 352 + i * 30));
  ctx.fillStyle = "#b03a3a";
  roundRect(ctx, cx - 150, 492, 300, 56, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText("▶  BEGIN THE BATTLE", cx, 521);
  ctx.font = "16px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("Click or press Enter · mouse + keyboard · sound on M", cx, 580);
  ctx.textAlign = "left";
  void view;
}

function drawEndBanner(ctx, view) {
  const { state } = view;
  const won = state.phase === "won";
  ctx.fillStyle = "rgba(10,14,24,0.52)";
  ctx.fillRect(BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12);
  const cx = BOARD_X + (COLS * TILE) / 2;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = won ? GOLD : "#ff8a75";
  ctx.font = "bold 58px Georgia, serif";
  ctx.fillText(won ? "★ VICTORY ★" : "THE BANNER FALLS", cx, 268);
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillStyle = INK;
  ctx.fillText(
    won ? "Morvain's company is routed. The Hollow Vale keeps its banner."
      : "The river takes the banner. The vale will remember the stand.",
    cx, 312);
  const standing = livingUnits(state, "player");
  const mvp = state.units.filter((u) => u.side === "player").sort((a, b) => b.dealt - a.dealt)[0];
  const rows = [
    `Rounds fought: ${state.round}`,
    `Banner-bearers standing: ${standing.length} of 5`,
    `Damage dealt: ${state.stats.playerDamage} · taken: ${state.stats.enemyDamage} · mended: ${state.stats.heals}`,
    `Bravest blade: ${mvp.name} — ${mvp.dealt} damage, ${mvp.kills} foe${mvp.kills === 1 ? "" : "s"} felled`,
  ];
  ctx.font = "19px Georgia, serif";
  rows.forEach((row, i) => ctx.fillText(row, cx, 362 + i * 32));
  ctx.fillStyle = "#b03a3a";
  roundRect(ctx, cx - 140, 510, 280, 52, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px Georgia, serif";
  ctx.fillText("↻  PLAY AGAIN  [R]", cx, 537);
  ctx.textAlign = "left";
}

export { key };
