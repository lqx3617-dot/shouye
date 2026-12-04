// 地表细节：预渲染成 512×512 的贴图，平铺使用（不再逐个画）
const B = require("../../config/balance.js");

const TILE = 512;
let tile = null;
let legacy = null;   // 兜底：不能建 canvas 时返回元素列表

function buildLegacy() {
  if (legacy) return legacy;
  legacy = [];
  let seed = 88471;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (let i = 0; i < 34; i++) legacy.push({ k: "grass", x: rnd() * TILE, y: rnd() * TILE, s: 0.9 + rnd() * 1.2, a: rnd() * 6.28 });
  for (let i = 0; i < 26; i++) legacy.push({ k: "leaf", x: rnd() * TILE, y: rnd() * TILE, s: 1.0 + rnd() * 1.0, a: rnd() * 6.28 });
  for (let i = 0; i < 9; i++) legacy.push({ k: "water", x: rnd() * TILE, y: rnd() * TILE, s: 1.0 + rnd() * 1.2 });
  for (let i = 0; i < 20; i++) legacy.push({ k: "rubble", x: rnd() * TILE, y: rnd() * TILE, s: 0.8 + rnd() * 1.0, a: rnd() * 6.28 });
  return legacy;
}

function drawOne(ctx, d) {
  const x = d.x, y = d.y;
  if (d.k === "grass") {
    ctx.strokeStyle = "rgba(96,120,82,0.85)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let b = -1; b <= 1; b++) {
      ctx.moveTo(x + b * 3.2, y + 2);
      ctx.lineTo(x + b * 4.4 + Math.sin(d.a + b) * 2.6, y - 8 * d.s);
    }
    ctx.stroke();
  } else if (d.k === "leaf") {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d.a);
    ctx.fillStyle = "rgba(186,116,62,0.72)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.6 * d.s, 1.8 * d.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (d.k === "water") {
    ctx.fillStyle = "rgba(14,20,30,0.62)";
    ctx.beginPath();
    ctx.ellipse(x, y, 24 * d.s, 10 * d.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(96,130,168,0.22)";
    ctx.beginPath();
    ctx.ellipse(x - 3 * d.s, y - 2 * d.s, 14 * d.s, 4.6 * d.s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d.a);
    ctx.fillStyle = "rgba(122,132,146,0.55)";
    ctx.beginPath();
    ctx.moveTo(-3 * d.s, 0);
    ctx.lineTo(0, -2.6 * d.s);
    ctx.lineTo(3.4 * d.s, 0.6 * d.s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function getTile() {
  if (tile) return tile;
  if (typeof wx === "undefined" || !wx.createCanvas) return null;
  const c = wx.createCanvas();
  c.width = TILE;
  c.height = TILE;
  const g = c.getContext("2d");
  const list = buildLegacy();
  for (let i = 0; i < list.length; i++) drawOne(g, list[i]);
  tile = c;
  return c;
}

// 平铺细节贴图（每屏约 3-6 次 drawImage）
function draw(ctx, W, H, camX, camY) {
  const t = getTile();
  if (!t) {
    const list = buildLegacy();
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const sx = d.x - camX, sy = d.y - camY;
      if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
      drawOne(ctx, d);
    }
    return;
  }
  const startX = Math.floor(camX / TILE) * TILE;
  const startY = Math.floor(camY / TILE) * TILE;
  for (let x = startX; x < camX + W + TILE; x += TILE) {
    for (let y = startY; y < camY + H + TILE; y += TILE) {
      if (x + TILE < camX || y + TILE < camY) continue;
      ctx.drawImage(t, x - camX, y - camY, TILE, TILE);
    }
  }
}

module.exports = { draw, getTile, TILE };
