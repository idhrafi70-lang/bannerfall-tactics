// Board renderer: painterly canvas terrain (forest, hill, river, fort,
// ruins, bridge), distinct vector silhouettes per unit class, movement and
// attack overlays that never hide the board, HP bars and floating feedback.

import { terrainLetter } from "./data-maps.js";
import { GRID_W, GRID_H, key } from "./engine-grid.js";

export const TILE = 64;

function hash(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GROUND = {
  ".": ["#7fae56", "#6f9c4a"], F: ["#5d8a4c", "#4c7740"], H: ["#a8a06b", "#948c58"],
  W: ["#3d7fc4", "#2f6cae"], T: ["#9b8f7a", "#877c66"], R: ["#8d8a7c", "#79766a"],
  "=": ["#a9805a", "#94704c"],
};

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const letter = terrainLetter(state.map, x, y);
      const [c1, c2] = GROUND[letter] || GROUND["."];
      const px = x * TILE, py = y * TILE;
      const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
      grad.addColorStop(0, (x + y) % 2 ? c1 : c2);
      grad.addColorStop(1, (x + y) % 2 ? c2 : c1);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, TILE, TILE);
      // deterministic speckles so the ground has texture, not flat colour
      for (let i = 0; i < 7; i++) {
        const sx = px + 5 + hash(x, y, i) * 54, sy = py + 5 + hash(y, x, i + 9) * 54;
        ctx.fillStyle = hash(x, y, i + 20) > 0.5 ? "rgba(255,255,230,0.13)" : "rgba(20,40,15,0.16)";
        ctx.beginPath(); ctx.arc(sx, sy, 1.6 + hash(x, y, i + 30) * 2.2, 0, 7); ctx.fill();
      }
      if (letter === "F") drawForest(ctx, px, py, x, y);
      else if (letter === "H") drawHill(ctx, px, py);
      else if (letter === "W") drawRiver(ctx, px, py, x, y, time);
      else if (letter === "T") drawFort(ctx, px, py);
      else if (letter === "R") drawRuins(ctx, px, py, x, y);
      else if (letter === "=") drawBridge(ctx, px, py);
      ctx.strokeStyle = "rgba(24,32,18,0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawForest(ctx, px, py, x, y) {
  for (let i = 0; i < 3; i++) {
    const tx = px + 14 + i * 18 + hash(x, y, i) * 6;
    const ty = py + 40 - (i % 2) * 14;
    ctx.fillStyle = "#5a4030";
    ctx.fillRect(tx - 2.5, ty, 5, 12);
    for (let layer = 0; layer < 3; layer++) {
      const w = 26 - layer * 6, top = ty - 30 + layer * 9;
      ctx.fillStyle = ["#2e5d33", "#386f3d", "#44854a"][layer];
      ctx.beginPath();
      ctx.moveTo(tx - w / 2, top + 16); ctx.lineTo(tx, top); ctx.lineTo(tx + w / 2, top + 16);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = "rgba(90,78,44,0.55)";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 46, 27, 13, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "rgba(230,220,170,0.8)";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 30, 13, 6, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "rgba(70,60,34,0.7)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 12, py + 50); ctx.lineTo(px + 26, py + 40);
  ctx.lineTo(px + 38, py + 48); ctx.stroke();
}

function drawRiver(ctx, px, py, x, y, time) {
  ctx.strokeStyle = "rgba(210,240,255,0.75)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 18;
    const off = Math.sin(time / 500 + x + i * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(px + 8 + off, wy);
    ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 38 + off, wy);
    ctx.quadraticCurveTo(px + 50 + off, wy + 4, px + 58 + off, wy - 1);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(px, py, 3, TILE); ctx.fillRect(px + TILE - 3, py, 3, TILE);
}

function drawFort(ctx, px, py) {
  ctx.fillStyle = "#b8ab90";
  ctx.fillRect(px + 7, py + 16, 50, 38);
  ctx.fillStyle = "#9a8c70";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 13, py + 8, 9, 12);
  ctx.strokeStyle = "rgba(70,60,44,0.8)"; ctx.lineWidth = 2;
  ctx.strokeRect(px + 7, py + 16, 50, 38);
  ctx.beginPath();
  ctx.moveTo(px + 7, py + 30); ctx.lineTo(px + 57, py + 30);
  ctx.moveTo(px + 7, py + 43); ctx.lineTo(px + 57, py + 43);
  ctx.stroke();
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 46, py + 7); ctx.lineTo(px + 32, py + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5a4632"; ctx.fillRect(px + 30, py + 2, 3, 16);
}

function drawRuins(ctx, px, py, x, y) {
  ctx.fillStyle = "#c9c4b2";
  const heights = [30, 18, 38];
  for (let i = 0; i < 3; i++) {
    const cx = px + 13 + i * 17, h = heights[(i + x + y) % 3];
    ctx.fillRect(cx, py + 54 - h, 9, h);
    ctx.fillStyle = "#a9a48f"; ctx.fillRect(cx - 2, py + 50 - h, 13, 5);
    ctx.fillStyle = "#c9c4b2";
  }
  ctx.fillStyle = "rgba(90,86,72,0.8)";
  ctx.beginPath(); ctx.ellipse(px + 32, py + 56, 24, 6, 0, 0, 7); ctx.fill();
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = "#8a6844"; ctx.fillRect(px, py + 8, TILE, 48);
  ctx.strokeStyle = "rgba(60,40,22,0.85)"; ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(px + i * 16, py + 8); ctx.lineTo(px + i * 16, py + 56); ctx.stroke();
  }
  ctx.fillStyle = "#6e5234";
  ctx.fillRect(px, py + 4, TILE, 6); ctx.fillRect(px, py + 54, TILE, 6);
}

function drawOverlays(ctx, view, time) {
  if (view.moveTiles) {
    for (const t of view.moveTiles.values()) {
      ctx.fillStyle = "rgba(70,150,255,0.34)";
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(150,205,255,0.9)"; ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.abilityTiles) {
    for (const t of view.abilityTiles) {
      ctx.fillStyle = "rgba(255,190,60,0.40)";
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(255,220,130,0.95)"; ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.pathDots) {
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    for (const p of view.pathDots) {
      ctx.beginPath(); ctx.arc(p.x * TILE + 32, p.y * TILE + 32, 5, 0, 7); ctx.fill();
    }
  }
  if (view.attackTargets) {
    const pulse = 3 + Math.sin(time / 160) * 1.6;
    for (const u of view.attackTargets) {
      ctx.strokeStyle = "#ff4438"; ctx.lineWidth = 3.4;
      const px = u.x * TILE, py = u.y * TILE, L = 15;
      for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + 61, py + 3, -1, 1],
        [px + 3, py + 61, 1, -1], [px + 61, py + 61, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * (L + pulse), cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * (L + pulse));
        ctx.stroke();
      }
    }
  }
  if (view.forecastArrow) {
    const { from, to } = view.forecastArrow;
    ctx.strokeStyle = "rgba(255,217,122,0.95)"; ctx.lineWidth = 3.4;
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -time / 40;
    ctx.beginPath();
    ctx.moveTo(from.x * TILE + 32, from.y * TILE + 26);
    ctx.lineTo(to.x * TILE + 32, to.y * TILE + 26);
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (view.hover) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 2.6;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]);
    ctx.strokeRect(view.cursor.x * TILE + 5, view.cursor.y * TILE + 5, TILE - 10, TILE - 10);
    ctx.setLineDash([]);
  }
}

// ---- unit silhouettes: each class a different shape + weapon ----
function body(ctx, cx, cy, color, dark, scale = 1) {
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 21 * scale, 17 * scale, 6 * scale, 0, 0, 7); ctx.fill();
  const grad = ctx.createLinearGradient(cx, cy - 22 * scale, cx, cy + 22 * scale);
  grad.addColorStop(0, color); grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 13 * scale, cy + 20 * scale);
  ctx.quadraticCurveTo(cx - 15 * scale, cy - 8 * scale, cx - 7 * scale, cy - 13 * scale);
  ctx.lineTo(cx + 7 * scale, cy - 13 * scale);
  ctx.quadraticCurveTo(cx + 15 * scale, cy - 8 * scale, cx + 13 * scale, cy + 20 * scale);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(15,18,30,0.75)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#f6cf9f";
  ctx.beginPath(); ctx.arc(cx, cy - 19 * scale, 8.4 * scale, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(15,18,30,0.6)"; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawSilhouette(ctx, unit, cx, cy, time) {
  const bob = Math.sin(time / 420 + unit.x * 1.7 + unit.y) * 1.4;
  cy += bob;
  const c = unit.color;
  ctx.lineCap = "round";
  switch (unit.silhouette) {
    case "knight": {
      body(ctx, cx, cy, c, "#2c5aa8");
      ctx.fillStyle = "#d7dee9"; // great helm + plume
      ctx.beginPath(); ctx.arc(cx, cy - 20, 9.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 9.4, cy - 20, 18.8, 7);
      ctx.strokeStyle = "#e0524a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, cy - 29); ctx.quadraticCurveTo(cx - 10, cy - 34, cx - 13, cy - 24); ctx.stroke();
      ctx.fillStyle = "#3f8cff"; // shield with banner cross
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 8); ctx.lineTo(cx - 6, cy - 8); ctx.lineTo(cx - 6, cy + 8);
      ctx.quadraticCurveTo(cx - 13, cy + 18, cx - 20, cy + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 13, cy - 5); ctx.lineTo(cx - 13, cy + 11);
      ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 8, cy); ctx.stroke();
      ctx.strokeStyle = "#e8eef7"; ctx.lineWidth = 4; // sword
      ctx.beginPath(); ctx.moveTo(cx + 13, cy + 4); ctx.lineTo(cx + 24, cy - 14); ctx.stroke();
      break;
    }
    case "archer": {
      body(ctx, cx, cy, c, "#2f7d4f");
      ctx.fillStyle = "#2f7d4f"; // hood
      ctx.beginPath(); ctx.arc(cx, cy - 19, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 10, cy - 18); ctx.lineTo(cx, cy - 33); ctx.lineTo(cx + 10, cy - 18);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 3.6; // bow
      ctx.beginPath(); ctx.arc(cx + 15, cy - 4, 16, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = "#f2ead8"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + 15 + 16 * Math.cos(-1.25), cy - 4 + 16 * Math.sin(-1.25));
      ctx.lineTo(cx + 15 + 16 * Math.cos(1.25), cy - 4 + 16 * Math.sin(1.25)); ctx.stroke();
      ctx.strokeStyle = "#d7dee9"; ctx.lineWidth = 2.4; // arrow
      ctx.beginPath(); ctx.moveTo(cx + 2, cy - 4); ctx.lineTo(cx + 28, cy - 4); ctx.stroke();
      break;
    }
    case "mage": {
      body(ctx, cx, cy, c, "#6d43a8");
      ctx.fillStyle = "#5b3796"; // tall pointed hat
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 23); ctx.lineTo(cx + 3, cy - 48); ctx.lineTo(cx + 11, cy - 23);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(cx - 15, cy - 25, 30, 5);
      ctx.fillStyle = "#ffd97a";
      ctx.beginPath(); ctx.arc(cx + 3, cy - 48, 3.6, 0, 7); ctx.fill();
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 3.6; // staff
      ctx.beginPath(); ctx.moveTo(cx + 16, cy + 18); ctx.lineTo(cx + 19, cy - 26); ctx.stroke();
      const glow = 5 + Math.sin(time / 200) * 1.4;
      ctx.fillStyle = "#ff9d3c";
      ctx.beginPath(); ctx.arc(cx + 19, cy - 30, glow, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffe9b0";
      ctx.beginPath(); ctx.arc(cx + 19, cy - 30, glow * 0.5, 0, 7); ctx.fill();
      break;
    }
    case "cleric": {
      body(ctx, cx, cy, "#f7ead0", "#cbb37e");
      ctx.fillStyle = "#fff6e0"; // mitre
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 22); ctx.lineTo(cx, cy - 40); ctx.lineTo(cx + 9, cy - 22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#c9a24b"; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = "#e8b64c"; ctx.lineWidth = 4.4; // great cross
      ctx.beginPath();
      ctx.moveTo(cx + 17, cy - 24); ctx.lineTo(cx + 17, cy + 12);
      ctx.moveTo(cx + 8, cy - 14); ctx.lineTo(cx + 26, cy - 14); ctx.stroke();
      ctx.fillStyle = "#c9a24b"; ctx.fillRect(cx - 12, cy + 2, 24, 5);
      break;
    }
    case "rogue": {
      body(ctx, cx, cy, "#4a3550", "#2c1e33");
      ctx.fillStyle = "#33233c"; // deep hood + mask
      ctx.beginPath(); ctx.arc(cx, cy - 18, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
      ctx.fillStyle = "#f28bb4"; ctx.fillRect(cx - 8, cy - 17, 16, 5);
      ctx.fillStyle = "#1c1424";
      ctx.beginPath(); ctx.arc(cx - 3.4, cy - 19.5, 1.7, 0, 7); ctx.arc(cx + 3.4, cy - 19.5, 1.7, 0, 7); ctx.fill();
      ctx.strokeStyle = "#e8eef7"; ctx.lineWidth = 3.2; // twin daggers
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 2); ctx.lineTo(cx - 24, cy - 9);
      ctx.moveTo(cx + 14, cy + 2); ctx.lineTo(cx + 24, cy - 9); ctx.stroke();
      break;
    }
    case "lancer": {
      body(ctx, cx, cy, c, "#2f7d8c");
      ctx.fillStyle = "#d7dee9"; // helm + crest
      ctx.beginPath(); ctx.arc(cx, cy - 20, 9.2, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 9.2, cy - 20, 18.4, 6);
      ctx.fillStyle = "#5cc8d7"; ctx.fillRect(cx - 2, cy - 36, 4.4, 11);
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 3.6; // long spear
      ctx.beginPath(); ctx.moveTo(cx + 8, cy + 20); ctx.lineTo(cx + 24, cy - 34); ctx.stroke();
      ctx.fillStyle = "#e8eef7";
      ctx.beginPath();
      ctx.moveTo(cx + 24, cy - 42); ctx.lineTo(cx + 19, cy - 30); ctx.lineTo(cx + 28, cy - 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd97a"; // pennant
      ctx.beginPath();
      ctx.moveTo(cx + 23, cy - 32); ctx.lineTo(cx + 10, cy - 27); ctx.lineTo(cx + 22, cy - 23);
      ctx.closePath(); ctx.fill();
      break;
    }
    case "grunt": {
      body(ctx, cx, cy, c, "#7d2f24");
      ctx.fillStyle = "#5a5a66"; // spiked cap
      ctx.beginPath(); ctx.arc(cx, cy - 20, 9.6, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 10, cy - 21, 20, 4.6);
      ctx.fillStyle = "#d7dee9";
      ctx.beginPath(); ctx.moveTo(cx - 2, cy - 29); ctx.lineTo(cx, cy - 37); ctx.lineTo(cx + 2, cy - 29);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 4; // axe haft
      ctx.beginPath(); ctx.moveTo(cx + 13, cy + 12); ctx.lineTo(cx + 22, cy - 16); ctx.stroke();
      ctx.fillStyle = "#c8d2e0";
      ctx.beginPath();
      ctx.moveTo(cx + 22, cy - 22); ctx.quadraticCurveTo(cx + 34, cy - 14, cx + 23, cy - 4);
      ctx.lineTo(cx + 18, cy - 13); ctx.closePath(); ctx.fill();
      break;
    }
    case "crossbow": {
      body(ctx, cx, cy, c, "#8c4a26");
      ctx.fillStyle = "#6e3a1e"; // flat cap
      ctx.fillRect(cx - 10, cy - 27, 20, 6);
      ctx.fillRect(cx - 12, cy - 22, 24, 3.4);
      ctx.strokeStyle = "#5a3a20"; ctx.lineWidth = 4.4; // crossbow
      ctx.beginPath(); ctx.moveTo(cx + 2, cy - 2); ctx.lineTo(cx + 26, cy - 2); ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 24, cy - 14); ctx.lineTo(cx + 24, cy + 10); ctx.stroke();
      ctx.strokeStyle = "#f2ead8"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx + 24, cy - 14); ctx.lineTo(cx + 8, cy - 2);
      ctx.lineTo(cx + 24, cy + 10); ctx.stroke();
      break;
    }
    case "shaman": {
      body(ctx, cx, cy, c, "#5e3796");
      ctx.fillStyle = "#f2ead8"; // bone mask
      ctx.beginPath(); ctx.ellipse(cx, cy - 18, 9, 11, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#241a33";
      ctx.beginPath(); ctx.arc(cx - 3.6, cy - 20, 2.2, 0, 7); ctx.arc(cx + 3.6, cy - 20, 2.2, 0, 7); ctx.fill();
      ctx.strokeStyle = "#241a33"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 11); ctx.lineTo(cx + 4, cy - 11); ctx.stroke();
      ctx.strokeStyle = "#d7dee9"; ctx.lineWidth = 3.4; // antler horns
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 26); ctx.quadraticCurveTo(cx - 17, cy - 36, cx - 13, cy - 42);
      ctx.moveTo(cx + 8, cy - 26); ctx.quadraticCurveTo(cx + 17, cy - 36, cx + 13, cy - 42); ctx.stroke();
      ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 3.6; // hex staff + skull
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 18); ctx.lineTo(cx + 19, cy - 24); ctx.stroke();
      ctx.fillStyle = "#f2ead8";
      ctx.beginPath(); ctx.arc(cx + 19, cy - 29, 6.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#7fe87f";
      ctx.beginPath(); ctx.arc(cx + 17, cy - 29, 1.8, 0, 7); ctx.arc(cx + 21.4, cy - 29, 1.8, 0, 7); ctx.fill();
      break;
    }
    case "brute": {
      body(ctx, cx, cy + 2, c, "#6e241e", 1.34);
      ctx.fillStyle = "#4a4a55"; // horned helm
      ctx.beginPath(); ctx.arc(cx, cy - 24, 11.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 11.4, cy - 24, 22.8, 7);
      ctx.strokeStyle = "#e8e0cc"; ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 27); ctx.quadraticCurveTo(cx - 22, cy - 34, cx - 20, cy - 44);
      ctx.moveTo(cx + 11, cy - 27); ctx.quadraticCurveTo(cx + 22, cy - 34, cx + 20, cy - 44); ctx.stroke();
      ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 5.4; // maul
      ctx.beginPath(); ctx.moveTo(cx + 16, cy + 16); ctx.lineTo(cx + 27, cy - 18); ctx.stroke();
      ctx.fillStyle = "#8a8a96"; ctx.fillRect(cx + 18, cy - 32, 19, 15);
      ctx.strokeStyle = "rgba(15,18,30,0.7)"; ctx.lineWidth = 2; ctx.strokeRect(cx + 18, cy - 32, 19, 15);
      break;
    }
    case "wraith": {
      const drift = Math.sin(time / 300 + unit.x) * 2.4;
      ctx.globalAlpha = 0.88;
      const grad = ctx.createLinearGradient(cx, cy - 34, cx, cy + 24);
      grad.addColorStop(0, "#eef2ff"); grad.addColorStop(1, "rgba(150,170,230,0.25)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 22);
      ctx.quadraticCurveTo(cx - 8, cy + 12 + drift, cx - 13, cy - 2);
      ctx.quadraticCurveTo(cx - 14, cy - 30, cx, cy - 33);
      ctx.quadraticCurveTo(cx + 14, cy - 30, cx + 13, cy - 2);
      ctx.quadraticCurveTo(cx + 8, cy + 12 - drift, cx + 14, cy + 22);
      ctx.quadraticCurveTo(cx + 6, cy + 15, cx, cy + 22);
      ctx.quadraticCurveTo(cx - 6, cy + 15, cx - 14, cy + 22);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#1c2440";
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy - 18, 2.8, 4.2, 0, 0, 7);
      ctx.ellipse(cx + 5, cy - 18, 2.8, 4.2, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, cy - 8, 3.2, 4.6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(220,232,255,0.9)"; ctx.lineWidth = 3.4; // claws
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 2); ctx.lineTo(cx - 22, cy + 10);
      ctx.moveTo(cx + 13, cy + 2); ctx.lineTo(cx + 22, cy + 10); ctx.stroke();
      break;
    }
    case "warlord": {
      body(ctx, cx, cy + 2, "#3a2c4a", "#1e1628", 1.3);
      ctx.fillStyle = "#2c2138"; // horned crown helm
      ctx.beginPath(); ctx.arc(cx, cy - 25, 11.6, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 11.6, cy - 25, 23.2, 8);
      ctx.fillStyle = "#ffcf4d";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 8 - 3, cy - 34); ctx.lineTo(cx + i * 8, cy - 45); ctx.lineTo(cx + i * 8 + 3, cy - 34);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "#e8e0cc"; ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 28); ctx.quadraticCurveTo(cx - 24, cy - 36, cx - 21, cy - 48);
      ctx.moveTo(cx + 11, cy - 28); ctx.quadraticCurveTo(cx + 24, cy - 36, cx + 21, cy - 48); ctx.stroke();
      ctx.fillStyle = "#ff4438"; // burning eyes
      ctx.beginPath(); ctx.arc(cx - 4.4, cy - 21, 2.2, 0, 7); ctx.arc(cx + 4.4, cy - 21, 2.2, 0, 7); ctx.fill();
      ctx.strokeStyle = "#c8d2e0"; ctx.lineWidth = 5; // great cleaver
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 14); ctx.lineTo(cx + 29, cy - 26); ctx.stroke();
      ctx.fillStyle = "#ff9d3c";
      ctx.beginPath(); ctx.arc(cx + 29, cy - 26, 4.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffcf4d"; ctx.fillRect(cx - 16, cy + 6, 32, 6); // war belt
      break;
    }
    default:
      body(ctx, cx, cy, c, "#444");
  }
}

function drawUnit(ctx, state, unit, view, time) {
  const cx = unit.px * TILE + 32;
  const cy = unit.py * TILE + 34;
  const isSelected = view.selected === unit;
  const isActive = view.activeUnit === unit;
  // team ring
  ctx.strokeStyle = unit.side === "player" ? "#57b6ff" : "#ff6b5e";
  ctx.lineWidth = isSelected || isActive ? 4.4 : 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 20, 8, 0, 0, 7); ctx.stroke();
  if (isSelected) {
    ctx.strokeStyle = "rgba(255,217,122,0.95)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 21, 24 + Math.sin(time / 180) * 2, 10, 0, 0, 7); ctx.stroke();
  }
  if (unit.acted && unit.side === "player" && state.phase === "player") ctx.globalAlpha = 0.55;
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,70,50,${Math.min(0.65, unit.flash)})`;
    ctx.beginPath(); ctx.arc(cx, cy - 8, 27, 0, 7); ctx.fill();
  }
  drawSilhouette(ctx, unit, cx, cy, time);
  ctx.globalAlpha = 1;
  // name + level
  ctx.font = "800 12.5px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  const label = unit.side === "player" ? `${unit.name} Lv${unit.level}` : unit.name;
  const w = ctx.measureText(label).width + 12;
  ctx.fillStyle = unit.side === "player" ? "rgba(18,44,92,0.88)" : "rgba(92,24,18,0.88)";
  roundRect(ctx, cx - w / 2, cy - 58, w, 17, 8); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(label, cx, cy - 45.5);
  // HP bar with shield segment + numbers
  const bw = 52, bx = cx - bw / 2, by = cy + 26;
  ctx.fillStyle = "rgba(10,12,22,0.85)";
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 12, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#57d977" : frac > 0.25 ? "#f2c14e" : "#e0524a";
  if (frac > 0) { roundRect(ctx, bx, by, Math.max(5, bw * frac), 9, 4); ctx.fill(); }
  if (unit.status.shield > 0) {
    ctx.fillStyle = "#8fd0ff";
    const sw = Math.min(bw * (1 - frac), (unit.status.shield / unit.maxHp) * bw);
    if (sw > 2) ctx.fillRect(bx + bw * frac, by, sw, 9);
  }
  ctx.font = "900 11px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, by + 8.6);
  // status icons
  const icons = [];
  if (unit.status.poison > 0) icons.push("☠");
  if (unit.status.burn > 0) icons.push("🔥");
  if (unit.status.shield > 0) icons.push("🛡");
  if (unit.status.guard > 0) icons.push("🧱");
  if (unit.status.slow > 0) icons.push("🐌");
  if (icons.length) {
    ctx.font = "14px sans-serif";
    ctx.fillText(icons.join(""), cx + 24, cy - 34);
  }
  if (unit.acted && unit.side === "player" && state.phase === "player") {
    ctx.font = "900 17px sans-serif"; ctx.fillStyle = "#9fe8a9";
    ctx.fillText("✓", cx - 24, cy - 34);
  }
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

export function drawBoard(ctx, state, view, time) {
  ctx.save();
  if (view.shake > 0) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, view, time);
  const sorted = [...state.units].filter((u) => u.hp > 0)
    .sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, state, unit, view, time);
  // particles
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating combat text
  ctx.textAlign = "center";
  for (const f of view.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = `900 ${f.size || 21}px 'Trebuchet MS', sans-serif`;
    ctx.lineWidth = 4.4; ctx.strokeStyle = "rgba(10,12,22,0.9)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export { key as tileKey };
