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
  drawBackdrop(ctx, time);
  drawTopBar(ctx, view);
  drawBoard(ctx, view);
  drawPanel(ctx, view);
  drawFooter(ctx, view);
  if (view.title) drawTitle(ctx, view);
  if (state.phase !== "battle" && !view.title) drawEndBanner(ctx, view);
  void time;
}

function drawBackdrop(ctx, time = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, "#2b3552");
  g.addColorStop(0.45, "#1d2740");
  g.addColorStop(1, "#101624");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // Dusk glow pooling behind the board, ember motes drifting up.
  const glow = ctx.createRadialGradient(404, 360, 60, 404, 360, 560);
  glow.addColorStop(0, "rgba(255,190,110,0.16)");
  glow.addColorStop(0.55, "rgba(150,110,180,0.07)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 46; i++) {
    const seed = tileHash(i, 7, 31);
    const mx = (seed * 1280 + Math.sin(time / 2400 + i) * 14 + 1280) % 1280;
    const my = 720 - ((tileHash(i, 11, 37) * 720 + time / 90 * (0.4 + seed)) % 720);
    ctx.fillStyle = i % 3 ? "rgba(255,205,130,0.35)" : "rgba(190,215,255,0.30)";
    ctx.beginPath(); ctx.arc(mx, my, 1 + seed * 1.6, 0, 7); ctx.fill();
  }
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 880);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(4,6,12,0.5)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

function drawTopBar(ctx, view) {
  const { state, time } = view;
  const bar = ctx.createLinearGradient(0, 0, 0, 76);
  bar.addColorStop(0, "#27324e");
  bar.addColorStop(1, "#161e30");
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, 1280, 76);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 74, 1280, 2);
  ctx.fillStyle = "rgba(232,182,76,0.35)";
  ctx.fillRect(0, 70, 1280, 1);
  // Waving banner mark with a gold thorn sigil.
  const wave = Math.sin((time || 0) / 380) * 3;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(32, 66); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(32, 8, 4, 0, 7); ctx.fill();
  const cloth = ctx.createLinearGradient(32, 12, 74, 40);
  cloth.addColorStop(0, "#c64545"); cloth.addColorStop(1, "#7e2430");
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(32, 13);
  ctx.quadraticCurveTo(54, 12 + wave, 74, 20 + wave);
  ctx.quadraticCurveTo(56, 28 + wave, 32, 38);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,0.85)"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(42, 28); ctx.lineTo(48, 19 + wave * 0.4); ctx.lineTo(52, 28);
  ctx.moveTo(47, 23 + wave * 0.4); ctx.lineTo(47, 30);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = "bold 30px Georgia, serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.fillText("THORNBANNER", 90, 30);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = DIM;
  ctx.fillText("Tactics of the Hollow Vale — initiative turns, terrain that matters", 91, 56);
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
  // Ornate double frame with corner rivets.
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  roundRect(ctx, BOARD_X - 4, BOARD_Y - 2, COLS * TILE + 14, ROWS * TILE + 14, 10);
  ctx.fill();
  const frame = ctx.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + ROWS * TILE);
  frame.addColorStop(0, "#3a2c1c"); frame.addColorStop(0.5, "#241a10"); frame.addColorStop(1, "#33261a");
  ctx.fillStyle = frame;
  roundRect(ctx, BOARD_X - 7, BOARD_Y - 7, COLS * TILE + 14, ROWS * TILE + 14, 10);
  ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6;
  roundRect(ctx, BOARD_X - 7, BOARD_Y - 7, COLS * TILE + 14, ROWS * TILE + 14, 10);
  ctx.stroke();
  ctx.strokeStyle = "rgba(232,182,76,0.4)"; ctx.lineWidth = 1;
  roundRect(ctx, BOARD_X - 3, BOARD_Y - 3, COLS * TILE + 6, ROWS * TILE + 6, 7);
  ctx.stroke();
  for (const [rx, ry] of [[-7, -7], [COLS * TILE + 7, -7], [-7, ROWS * TILE + 7], [COLS * TILE + 7, ROWS * TILE + 7]]) {
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(BOARD_X + rx, BOARD_Y + ry, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff0c0";
    ctx.beginPath(); ctx.arc(BOARD_X + rx - 1, BOARD_Y + ry - 1, 1.2, 0, 7); ctx.fill();
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, x, y, time);
  }
  drawOverlays(ctx, view);
  // Units, back row first so silhouettes overlap naturally.
  const units = livingUnits(state).slice().sort((a, b) => a.y - b.y);
  for (const unit of units) drawUnit(ctx, view, unit);
  drawFx(ctx, view);
  drawValeAtmosphere(ctx, time);
  // Cursor.
  if (view.cursor && !view.title) {
    const { px, py } = tileCenter(view.cursor.x, view.cursor.y);
    ctx.strokeStyle = "rgba(255,240,190,0.95)";
    ctx.lineWidth = 3;
    ctx.strokeRect(px - TILE / 2 + 2, py - TILE / 2 + 2, TILE - 4, TILE - 4);
  }
}

// Dusk light, river mist and a compass rose over the vale. Purely
// decorative and translucent, so overlays and units stay readable.
function drawValeAtmosphere(ctx, time) {
  const bw = COLS * TILE, bh = ROWS * TILE;
  ctx.save();
  roundRect(ctx, BOARD_X, BOARD_Y, bw, bh, 6);
  ctx.clip();
  const sun = ctx.createRadialGradient(BOARD_X + bw * 0.82, BOARD_Y - 40, 30, BOARD_X + bw * 0.82, BOARD_Y - 40, 620);
  sun.addColorStop(0, "rgba(255,196,110,0.20)");
  sun.addColorStop(1, "rgba(255,196,110,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(BOARD_X, BOARD_Y, bw, bh);
  for (let i = 0; i < 3; i++) {
    const my = BOARD_Y + bh * (0.3 + i * 0.24) + Math.sin(time / 2600 + i * 2) * 6;
    const mist = ctx.createLinearGradient(BOARD_X, my - 26, BOARD_X, my + 26);
    mist.addColorStop(0, "rgba(220,232,255,0)");
    mist.addColorStop(0.5, "rgba(220,232,255,0.07)");
    mist.addColorStop(1, "rgba(220,232,255,0)");
    ctx.fillStyle = mist;
    ctx.fillRect(BOARD_X, my - 26, bw, 52);
  }
  const edge = ctx.createRadialGradient(BOARD_X + bw / 2, BOARD_Y + bh / 2, bh * 0.42, BOARD_X + bw / 2, BOARD_Y + bh / 2, bw * 0.72);
  edge.addColorStop(0, "rgba(10,14,26,0)");
  edge.addColorStop(1, "rgba(10,14,26,0.28)");
  ctx.fillStyle = edge;
  ctx.fillRect(BOARD_X, BOARD_Y, bw, bh);
  ctx.restore();
  // Compass rose, bottom-left corner of the frame.
  const cx = BOARD_X + 26, cy = BOARD_Y + bh - 26;
  ctx.fillStyle = "rgba(16,20,32,0.72)";
  ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(232,182,76,0.8)"; ctx.lineWidth = 1.4; ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI / 2 - Math.PI / 2;
    ctx.fillStyle = i === 0 ? "#e8b64c" : "#cbbf9e";
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 15, cy + Math.sin(ang) * 15);
    ctx.lineTo(cx + Math.cos(ang + 2.6) * 5, cy + Math.sin(ang + 2.6) * 5);
    ctx.lineTo(cx + Math.cos(ang - 2.6) * 5, cy + Math.sin(ang - 2.6) * 5);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("N", cx, cy - 24);
  ctx.textAlign = "left";
}

function drawTerrainTile(ctx, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = terrainCharAt(x, y);
  const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
  const checker = (x + y) % 2 === 0;
  if (ch === "~" || ch === "=") {
    // Deep channel: dark banks, bright heart, drifting sparkle.
    const g = ctx.createLinearGradient(px, py, px + TILE, py);
    g.addColorStop(0, "#173f63"); g.addColorStop(0.28, "#25679c");
    g.addColorStop(0.55, "#3790c4"); g.addColorStop(0.8, "#25679c");
    g.addColorStop(1, "#173f63");
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "rgba(214,236,255,0.20)";
    ctx.fillRect(px + 2, py, 3, TILE); ctx.fillRect(px + TILE - 5, py, 3, TILE);
    ctx.strokeStyle = "rgba(205,235,255,0.6)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const wy = py + 13 + i * 19 + Math.sin(time / 650 + x * 1.7 + y + i * 2) * 2.5;
      ctx.beginPath();
      ctx.moveTo(px + 7 + h1 * 9, wy);
      ctx.quadraticCurveTo(px + 26, wy - 6, px + 44 + h2 * 11, wy);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const sx = px + 9 + tileHash(x, y, 40 + i) * 46;
      const sy = py + ((tileHash(x, y, 50 + i) * 64 + time / 55) % 64);
      ctx.fillStyle = "rgba(255,246,210,0.75)";
      ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, 7); ctx.fill();
    }
    if (ch === "=") drawBridgeDeck(ctx, px, py, h1);
  } else {
    const base = ch === "H" ? (checker ? "#93a45e" : "#86975a")
      : ch === "G" ? "#83807a" : ch === "V" ? "#71965a"
      : checker ? "#63914e" : "#598547";
    const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    g.addColorStop(0, base);
    g.addColorStop(1, ch === "G" ? "#6b6862" : "#476b39");
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    // Worn earth patch, deterministic per tile.
    if (h3 > 0.55 && ch !== "G") {
      ctx.fillStyle = "rgba(146,116,72,0.30)";
      ctx.beginPath();
      ctx.ellipse(px + 14 + h1 * 36, py + 16 + h2 * 34, 9 + h3 * 8, 5 + h1 * 5, h2 * 2, 0, 7);
      ctx.fill();
    }
    // Layered grass: dark roots, bright tips.
    for (let i = 0; i < 7; i++) {
      const gx = px + 6 + tileHash(x, y, 10 + i) * 52;
      const gy = py + 14 + tileHash(x, y, 20 + i) * 44;
      const lean = tileHash(x, y, 60 + i) * 5 - 2.5;
      ctx.strokeStyle = i % 2 ? "rgba(34,70,30,0.55)" : "rgba(150,200,105,0.5)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + lean, gy - 5, gx + lean * 1.7, gy - 9);
      ctx.moveTo(gx + 4, gy); ctx.quadraticCurveTo(gx + 5 + lean, gy - 5, gx + 7 + lean, gy - 8);
      ctx.stroke();
    }
    if (h3 > 0.66 && ch === ".") {
      for (let i = 0; i < 3; i++) {
        const fx = px + 11 + tileHash(x, y, 70 + i) * 42;
        const fy = py + 11 + tileHash(x, y, 80 + i) * 42;
        ctx.fillStyle = i ? "rgba(255,233,168,0.9)" : "rgba(255,183,197,0.9)";
        for (let p = 0; p < 5; p++) {
          const ang = p / 5 * Math.PI * 2;
          ctx.beginPath(); ctx.arc(fx + Math.cos(ang) * 2.6, fy + Math.sin(ang) * 2.6, 1.9, 0, 7); ctx.fill();
        }
        ctx.fillStyle = "#e8b64c";
        ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, 7); ctx.fill();
      }
    }
  }
  if (ch === "F") drawThornwood(ctx, px, py, h1, h2);
  if (ch === "H") drawHill(ctx, px, py);
  if (ch === "V") drawVillage(ctx, px, py);
  if (ch === "G") drawFort(ctx, px, py);
  ctx.strokeStyle = "rgba(16,24,16,0.35)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawBridgeDeck(ctx, px, py, h1) {
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.fillRect(px, py + TILE - 7, TILE, 7);
  for (let i = 0; i < 4; i++) {
    const plank = ctx.createLinearGradient(px + i * 16, py, px + i * 16 + 16, py);
    plank.addColorStop(0, i % 2 ? "#97744c" : "#8a6844");
    plank.addColorStop(1, "#6e5233");
    ctx.fillStyle = plank;
    ctx.fillRect(px + i * 16 + 1, py + 9, 14, TILE - 18);
    ctx.strokeStyle = "rgba(70,48,26,0.65)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + i * 16 + 4 + h1 * 5, py + 14);
    ctx.lineTo(px + i * 16 + 4 + h1 * 5, py + TILE - 14);
    ctx.stroke();
    ctx.fillStyle = "#4c3822";
    ctx.beginPath(); ctx.arc(px + i * 16 + 8, py + 14, 1.7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + i * 16 + 8, py + TILE - 14, 1.7, 0, 7); ctx.fill();
  }
  for (const ry of [py + 5, py + TILE - 10]) {
    ctx.fillStyle = "#5e452b";
    ctx.fillRect(px, ry, TILE, 5);
    ctx.fillStyle = "rgba(255,225,170,0.35)";
    ctx.fillRect(px, ry, TILE, 1.6);
  }
  for (const postX of [px + 3, px + TILE - 8]) {
    for (const postY of [py + 2, py + TILE - 13]) {
      ctx.fillStyle = "#4c3822";
      roundRect(ctx, postX, postY, 6, 11, 2); ctx.fill();
      ctx.fillStyle = "#8a6844";
      ctx.beginPath(); ctx.arc(postX + 3, postY + 1, 3.4, 0, 7); ctx.fill();
    }
  }
}

function drawThornwood(ctx, px, py, h1, h2) {
  const trees = [[18, 44, 18], [46, 38, 15], [32, 54, 13], [52, 54, 10]];
  for (const [tx, ty, r] of trees) {
    const sway = (h1 - 0.5) * 3;
    ctx.fillStyle = "rgba(12,26,14,0.4)";
    ctx.beginPath(); ctx.ellipse(px + tx + 3, py + ty + 9, r * 0.75, 4.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#43301d";
    ctx.fillRect(px + tx - 2.6, py + ty - 2, 5.2, 13);
    const tiers = [[1.95, 0.78, "#21492a"], [1.55, 0.64, "#2c5a33"], [1.12, 0.5, "#37703f"], [0.66, 0.34, "#47854e"]];
    for (const [lift, spread, tone] of tiers) {
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(px + tx + sway * lift * 0.4, py + ty - r * lift);
      ctx.quadraticCurveTo(px + tx - r * spread * 0.55, py + ty - r * lift * 0.45, px + tx - r * spread, py + ty - r * (lift - 0.62));
      ctx.quadraticCurveTo(px + tx, py + ty - r * (lift - 0.78), px + tx + r * spread, py + ty - r * (lift - 0.62));
      ctx.quadraticCurveTo(px + tx + r * spread * 0.55, py + ty - r * lift * 0.45, px + tx + sway * lift * 0.4, py + ty - r * lift);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,214,140,0.75)";
    ctx.beginPath(); ctx.arc(px + tx + sway, py + ty - r * 1.98, 1.8, 0, 7); ctx.fill();
  }
  // Thorn bramble at the roots.
  ctx.strokeStyle = "rgba(58,38,44,0.85)"; ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const bx = px + 10 + h2 * 8 + i * 18, by = py + 58;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + 7, by - 9, bx + 15, by - 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(232,182,76,0.9)";
    ctx.beginPath(); ctx.arc(bx + 8, by - 7, 1.5, 0, 7); ctx.fill();
  }
}

function drawHill(ctx, px, py) {
  const mound = ctx.createRadialGradient(px + 27, py + 22, 4, px + 32, py + 40, 36);
  mound.addColorStop(0, "#b3bd7d"); mound.addColorStop(0.6, "#8b9a5c"); mound.addColorStop(1, "rgba(110,125,72,0)");
  ctx.fillStyle = mound;
  ctx.beginPath(); ctx.ellipse(px + 32, py + 40, 29, 24, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(76,84,42,0.8)"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (const [r, dy] of [[25, 48], [17, 42], [9, 36]]) {
    ctx.beginPath();
    ctx.arc(px + 32, py + dy, r, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(230,238,190,0.55)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px + 32, py + 38, 12, Math.PI * 1.18, Math.PI * 1.62); ctx.stroke();
  for (const [rx, ry, rr] of [[48, 49, 6], [15, 53, 4.6], [40, 56, 3.6]]) {
    const rock = ctx.createLinearGradient(px + rx - rr, py + ry - rr, px + rx + rr, py + ry + rr);
    rock.addColorStop(0, "#c4c0ac"); rock.addColorStop(1, "#7e7c6e");
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(px + rx - rr, py + ry + rr * 0.7);
    ctx.lineTo(px + rx - rr * 0.3, py + ry - rr);
    ctx.lineTo(px + rx + rr * 0.8, py + ry - rr * 0.4);
    ctx.lineTo(px + rx + rr, py + ry + rr * 0.7);
    ctx.closePath(); ctx.fill();
  }
}

function drawVillage(ctx, px, py) {
  ctx.fillStyle = "rgba(20,34,18,0.35)";
  ctx.beginPath(); ctx.ellipse(px + 33, py + 57, 26, 5, 0, 0, 7); ctx.fill();
  // Rear cottage peeking behind the main house.
  ctx.fillStyle = "#cdbb92";
  ctx.fillRect(px + 38, py + 26, 20, 16);
  ctx.fillStyle = "#7e3b2c";
  ctx.beginPath();
  ctx.moveTo(px + 35, py + 27); ctx.lineTo(px + 48, py + 16); ctx.lineTo(px + 61, py + 27);
  ctx.closePath(); ctx.fill();
  const wall = ctx.createLinearGradient(px + 12, py + 28, px + 12, py + 56);
  wall.addColorStop(0, "#f0dfb8"); wall.addColorStop(1, "#cdb586");
  ctx.fillStyle = wall;
  ctx.fillRect(px + 12, py + 30, 38, 26);
  ctx.strokeStyle = "rgba(110,82,51,0.8)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 30); ctx.lineTo(px + 50, py + 56);
  ctx.moveTo(px + 50, py + 30); ctx.lineTo(px + 12, py + 56);
  ctx.stroke();
  const roof = ctx.createLinearGradient(px + 8, py + 10, px + 54, py + 32);
  roof.addColorStop(0, "#b85a3e"); roof.addColorStop(1, "#7e3b2c");
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(px + 7, py + 32); ctx.lineTo(px + 31, py + 11); ctx.lineTo(px + 55, py + 32);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,32,22,0.55)"; ctx.lineWidth = 1.4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 31 - i * 6, py + 11 + i * 5.4);
    ctx.lineTo(px + 31 + i * 6, py + 11 + i * 5.4);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a8578";
  ctx.fillRect(px + 42, py + 13, 6, 11);
  ctx.fillStyle = "rgba(240,244,250,0.55)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(px + 46 + i * 3, py + 9 - i * 4, 2.6 + i, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#5e452b";
  roundRect(ctx, px + 26, py + 41, 11, 15, 4); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(px + 34, py + 49, 1.5, 0, 7); ctx.fill();
  for (const wx of [16, 41]) {
    const lamp = ctx.createRadialGradient(px + wx + 4, py + 39, 1, px + wx + 4, py + 39, 11);
    lamp.addColorStop(0, "rgba(255,233,168,0.95)"); lamp.addColorStop(1, "rgba(255,200,90,0)");
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(px + wx + 4, py + 39, 11, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillRect(px + wx, py + 35, 8, 8);
    ctx.strokeStyle = "#6e5233"; ctx.lineWidth = 1.4;
    ctx.strokeRect(px + wx, py + 35, 8, 8);
    ctx.beginPath();
    ctx.moveTo(px + wx + 4, py + 35); ctx.lineTo(px + wx + 4, py + 43);
    ctx.stroke();
  }
}

function drawFort(ctx, px, py) {
  ctx.fillStyle = "rgba(16,18,24,0.4)";
  ctx.beginPath(); ctx.ellipse(px + 33, py + 58, 28, 5, 0, 0, 7); ctx.fill();
  const stone = ctx.createLinearGradient(px + 4, py + 14, px + 60, py + 58);
  stone.addColorStop(0, "#b0aca0"); stone.addColorStop(0.55, "#8f8c82"); stone.addColorStop(1, "#6e6c64");
  ctx.fillStyle = stone;
  ctx.fillRect(px + 5, py + 18, 54, 38);
  // Side towers.
  for (const tx of [px + 2, px + 50]) {
    ctx.fillStyle = stone;
    roundRect(ctx, tx, py + 12, 12, 44, 3); ctx.fill();
    ctx.fillStyle = "#5e5c55";
    for (let i = 0; i < 3; i++) ctx.fillRect(tx + i * 4.4, py + 7, 3.4, 7);
    ctx.fillStyle = "#2e2c28";
    ctx.fillRect(tx + 4.4, py + 22, 3.4, 8);
  }
  ctx.fillStyle = "#77746c";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 11, py + 11, 7.5, 9);
  ctx.strokeStyle = "rgba(52,50,46,0.5)"; ctx.lineWidth = 1.2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 27 + row * 8); ctx.lineTo(px + 58, py + 27 + row * 8);
    ctx.stroke();
    for (let col = 0; col < 4; col++) {
      const bx = px + 14 + col * 12 + (row % 2) * 6;
      ctx.beginPath(); ctx.moveTo(bx, py + 27 + row * 8); ctx.lineTo(bx, py + 35 + row * 8); ctx.stroke();
    }
  }
  ctx.fillStyle = "#2c2a26";
  ctx.beginPath();
  ctx.arc(px + 32, py + 56, 11, Math.PI, 0);
  ctx.lineTo(px + 43, py + 56); ctx.lineTo(px + 21, py + 56);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#c9c4b2"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "rgba(201,196,178,0.55)"; ctx.lineWidth = 1.4;
  for (const gx of [27, 32, 37]) {
    ctx.beginPath(); ctx.moveTo(px + gx, py + 46); ctx.lineTo(px + gx, py + 56); ctx.stroke();
  }
  // Morvain's banner over the gate.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(px + 32, py + 12); ctx.lineTo(px + 32, py - 4); ctx.stroke();
  const cloth = ctx.createLinearGradient(px + 32, py - 4, px + 52, py + 6);
  cloth.addColorStop(0, "#a83a42"); cloth.addColorStop(1, "#6e1f2a");
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(px + 32, py - 4);
  ctx.quadraticCurveTo(px + 43, py - 2, px + 52, py + 1);
  ctx.quadraticCurveTo(px + 43, py + 5, px + 32, py + 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath(); ctx.arc(px + 39, py + 1.5, 2.2, 0, 7); ctx.fill();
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
  // Shadow + filled team base with a bright rim.
  ctx.fillStyle = "rgba(8,14,10,0.42)";
  ctx.beginPath(); ctx.ellipse(px + 2, py + 23, 22, 7, 0, 0, 7); ctx.fill();
  const baseTone = unit.side === "player" ? "rgba(38,96,180,0.55)" : "rgba(170,48,38,0.55)";
  ctx.fillStyle = baseTone;
  ctx.beginPath(); ctx.ellipse(px, py + 21, 22, 8.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === "player" ? "#6db9ff" : "#ff6a55";
  ctx.lineWidth = isActive ? 4 : 3;
  ctx.beginPath(); ctx.ellipse(px, py + 21, 22, 8.5, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(px, py + 20, 18, 6.4, 0, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  if (isActive) {
    ctx.strokeStyle = "rgba(255,225,150,0.9)"; ctx.lineWidth = 2.5;
    const r = 26 + Math.sin(time / 240) * 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 21, r, r * 0.36, 0, 0, 7); ctx.stroke();
    // Bouncing turn arrow.
    ctx.fillStyle = GOLD;
    const ay = py - 56 + Math.sin(time / 220) * 3;
    ctx.beginPath();
    ctx.moveTo(px - 8, ay); ctx.lineTo(px + 8, ay); ctx.lineTo(px, ay + 11);
    ctx.closePath(); ctx.fill();
  }
  // Figures stand ~18% taller in v2, anchored at their feet.
  ctx.save();
  ctx.translate(px, py + 21);
  ctx.scale(1.18, 1.18);
  ctx.translate(-px, -(py + 21));
  drawFigure(ctx, unit, px, py);
  ctx.restore();
  ctx.restore();
  // HP bar + numbers, gradient fill with segment ticks.
  const w = 48, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(10,12,18,0.88)";
  roundRect(ctx, px - w / 2 - 1, py + 25, w + 2, 11, 3); ctx.fill();
  ctx.strokeStyle = "rgba(243,234,210,0.5)"; ctx.lineWidth = 1; ctx.stroke();
  if (frac > 0) {
    const hpGrad = ctx.createLinearGradient(px - w / 2, py + 26, px - w / 2, py + 35);
    if (frac > 0.5) { hpGrad.addColorStop(0, "#8fe89b"); hpGrad.addColorStop(1, "#3da653"); }
    else if (frac > 0.25) { hpGrad.addColorStop(0, "#ffd97a"); hpGrad.addColorStop(1, "#d69a2e"); }
    else { hpGrad.addColorStop(0, "#ff9a7a"); hpGrad.addColorStop(1, "#c93a28"); }
    ctx.fillStyle = hpGrad;
    roundRect(ctx, px - w / 2, py + 26, Math.max(4, w * frac), 9, 3); ctx.fill();
    ctx.strokeStyle = "rgba(10,12,18,0.45)";
    for (let s = 1; s < 4; s++) {
      ctx.beginPath();
      ctx.moveTo(px - w / 2 + (w / 4) * s, py + 26.5);
      ctx.lineTo(px - w / 2 + (w / 4) * s, py + 34.5);
      ctx.stroke();
    }
  }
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
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  roundRect(ctx, x + 2, y + 3, w, h, 9); ctx.fill();
  const panel = ctx.createLinearGradient(x, y, x, y + h);
  panel.addColorStop(0, "rgba(38,50,78,0.97)");
  panel.addColorStop(1, "rgba(20,28,46,0.97)");
  ctx.fillStyle = panel;
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = "#5a6c96"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = "rgba(232,182,76,0.28)"; ctx.lineWidth = 1;
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 7); ctx.stroke();
  ctx.fillStyle = "rgba(232,182,76,0.75)";
  for (const [rx, ry] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 1.9, 0, 7); ctx.fill();
  }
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
    ctx.fillText(`Hit ${f.hit}% · Crit ${f.crit}% (×2)`, x + 16, y + 65);
    ctx.font = "14px Georgia, serif";
    ctx.fillText(counter, x + 16, y + 82);
    ctx.fillText(
      f.groundEvade > 0
        ? `${defender.name} stands in ${f.groundName.toLowerCase()}: +${f.groundDef} def, ${f.groundEvade}% evade.`
        : `${defender.name} is in the open.`,
      x + 16, y + 97);
    // Defender HP strip with the forecast damage carved out in red.
    const stripX = x + w - 166, stripY = y + 61, stripW = 150;
    const before = Math.max(0, defender.hp / defender.maxHp);
    const after = Math.max(0, (defender.hp - f.dmg) / defender.maxHp);
    ctx.fillStyle = "rgba(10,12,18,0.85)";
    roundRect(ctx, stripX, stripY, stripW, 9, 3); ctx.fill();
    ctx.fillStyle = "#57c96a";
    if (after > 0) { roundRect(ctx, stripX, stripY, stripW * after, 9, 3); ctx.fill(); }
    ctx.fillStyle = f.lethal ? "#ff4a33" : "#e8863a";
    if (before > after) ctx.fillRect(stripX + stripW * after, stripY, stripW * (before - after), 9);
    ctx.strokeStyle = "rgba(243,234,210,0.55)"; ctx.lineWidth = 1;
    roundRect(ctx, stripX, stripY, stripW, 9, 3); ctx.stroke();
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillStyle = DIM;
    ctx.textAlign = "right";
    ctx.fillText(`${defender.hp}→${Math.max(0, defender.hp - f.dmg)}`, stripX - 7, stripY + 5);
    ctx.textAlign = "left";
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
    const btnGrad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    btnGrad.addColorStop(0, "rgba(44,58,88,0.97)");
    btnGrad.addColorStop(1, "rgba(22,30,48,0.97)");
    ctx.fillStyle = btnGrad;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8); ctx.fill();
    ctx.strokeStyle = "#5a6c96"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,200,0.25)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(btn.x + 8, btn.y + 2.5); ctx.lineTo(btn.x + btn.w - 8, btn.y + 2.5); ctx.stroke();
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
  // Heraldic panel behind the title block.
  const panel = ctx.createLinearGradient(cx - 330, 170, cx - 330, 620);
  panel.addColorStop(0, "rgba(30,40,64,0.92)");
  panel.addColorStop(1, "rgba(16,22,38,0.94)");
  ctx.fillStyle = panel;
  roundRect(ctx, cx - 330, 168, 660, 452, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "rgba(232,182,76,0.4)"; ctx.lineWidth = 1;
  roundRect(ctx, cx - 320, 178, 640, 432, 12); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, 188); ctx.lineTo(cx, 232); ctx.stroke();
  const cloth = ctx.createLinearGradient(cx, 190, cx + 44, 214);
  cloth.addColorStop(0, "#c64545"); cloth.addColorStop(1, "#7e2430");
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(cx, 190);
  ctx.quadraticCurveTo(cx + 24, 190, cx + 44, 198);
  ctx.quadraticCurveTo(cx + 24, 206, cx, 214);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 64px Georgia, serif";
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillText("THORNBANNER", cx, 272);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = "italic 24px Georgia, serif";
  ctx.fillStyle = INK;
  ctx.fillText("Tactics of the Hollow Vale", cx, 320);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "#e8ddc4";
  const lines = [
    "Five banner-bearers. Seven raiders across the river.",
    "Fastest acts first — read the turn order, hold the bridge,",
    "take the hills, and rout Captain Morvain's company.",
    "If Serah falls, the banner falls.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 368 + i * 30));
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
  if (won) {
    // Sunburst rays behind the victory banner.
    ctx.save();
    ctx.translate(cx, 268);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      const ray = ctx.createLinearGradient(0, 0, 340, 0);
      ray.addColorStop(0, "rgba(255,205,110,0.20)");
      ray.addColorStop(1, "rgba(255,205,110,0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(340, -26); ctx.lineTo(340, 26);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  const panel = ctx.createLinearGradient(cx - 320, 200, cx - 320, 580);
  panel.addColorStop(0, "rgba(30,40,64,0.90)");
  panel.addColorStop(1, "rgba(16,22,38,0.93)");
  ctx.fillStyle = panel;
  roundRect(ctx, cx - 320, 202, 640, 376, 16); ctx.fill();
  ctx.strokeStyle = won ? GOLD : "#a8544a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = "rgba(232,182,76,0.35)"; ctx.lineWidth = 1;
  roundRect(ctx, cx - 310, 212, 620, 356, 12); ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = won ? GOLD : "#ff8a75";
  ctx.font = "bold 58px Georgia, serif";
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillText(won ? "★ VICTORY ★" : "THE BANNER FALLS", cx, 268);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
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
