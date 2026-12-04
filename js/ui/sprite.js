// 精灵：优先用像素图（images/*.png），没加载好就退回矢量画
const art = require("./art.js");

const IMGS = {};
let inited = false;
let settledCount = 0;   // 已加载完（成功或失败）的图片数

const FILES = ["ranger", "wisp", "zombie", "fox", "general", "boss", "lantern", "gate", "maple", "lion", "court", "lampion", "pack", "chest", "split", "splitmini", "charger", "shaman", "boss2", "boss3", "jiangshi", "paper"];

function init() {
  if (inited) return;
  inited = true;
  if (typeof wx === "undefined" || !wx.createImage) { settledCount = FILES.length; return; }
  for (let i = 0; i < FILES.length; i++) {
    const n = FILES[i];
    try {
      const img = wx.createImage();
      let settled = false;
      const settle = function () { if (!settled) { settled = true; settledCount++; } };
      img.onload = function () { IMGS[n] = img; settle(); };
      img.onerror = function () { settle(); };   // 失败也算完事，免得加载进度永远卡住
      img.src = "images/" + n + ".png";
      if (img.width > 0) { IMGS[n] = img; settle(); }   // 同步加载环境
    } catch (e) { settledCount++; }
  }
}

// 加载进度：启动页等它到 100% 才开局，免得进游戏先看到没贴图的“涂层地图”
function progress() {
  init();
  return { done: settledCount, total: FILES.length, ready: settledCount >= FILES.length };
}

function ready(name) {
  const im = IMGS[name];
  return !!(im && im.width > 0);
}

function drawImg(ctx, name, x, y, h) {
  const im = IMGS[name];
  const scale = h / im.height;
  const w = im.width * scale;
  ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
}

// 矢量兜底（图没加载时用）
function drawVec(ctx, kind, x, y, h) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === "player") { ctx.scale(h / 28, h / 28); art.drawPlayer(ctx, 12, 0, 1, 0); }
  else if (kind === "wisp") { ctx.scale(h / 24, h / 24); art.drawWisp(ctx, 11, 0, 0); }
  else if (kind === "bomber") { ctx.scale(h / 24, h / 24); art.drawBomber(ctx, 11, 0, 0); }
  else if (kind === "zombie") { ctx.scale(h / 30, h / 30); art.drawZombie(ctx, 14, 0, 0); }
  else if (kind === "fox") { ctx.scale(h / 24, h / 24); art.drawFox(ctx, 12, 0, 0); }
  else if (kind === "general") { ctx.scale(h / 34, h / 34); art.drawGeneral(ctx, 22, 0, 0); }
  else if (kind === "boss") { ctx.scale(h / 40, h / 40); art.drawBoss(ctx, 26, 0, 0); }
  else if (kind === "lampion") { art.drawLampion(ctx, h * 0.62, 0, 0); }
  else if (kind === "split") { ctx.scale(h / 34, h / 34); art.drawSplit(ctx, 17, 0, 0); }
  else if (kind === "splitmini") { ctx.scale(h / 22, h / 22); art.drawMini(ctx, 11, 0, 0); }
  else if (kind === "charger") { ctx.scale(h / 32, h / 32); art.drawCharger(ctx, 16, 0, 0); }
  else if (kind === "shaman") { ctx.scale(h / 30, h / 30); art.drawShaman(ctx, 15, 0, 0); }
  else if (kind === "boss2") { ctx.scale(h / 40, h / 40); art.drawBoss2(ctx, 26, 0, 0); }
  else if (kind === "boss3") { ctx.scale(h / 44, h / 44); art.drawBoss3(ctx, 30, 0, 0); }
  else if (kind === "jiangshi") { ctx.scale(h / 30, h / 30); art.drawJiangshi(ctx, 15, 0, 0); }
  else if (kind === "paper") { ctx.scale(h / 26, h / 26); art.drawPaper(ctx, 13, 0, 0); }
  ctx.restore();
}

const NAME = { player: "ranger", wisp: "wisp", zombie: "zombie", fox: "fox", general: "general", boss: "boss" };

function draw(ctx, kind, x, y, h) {
  init();
  const name = NAME[kind] || kind;
  if (ready(name)) drawImg(ctx, name, x, y, h);
  else drawVec(ctx, kind, x, y, h);
}

// 脚底锚点：图片底边落在 baseY。遮挡排序以脚底为准，
// 不然角色中心一过障碍底座线就被整棵树/整尊像盖住，像钻进图里。
function drawBottom(ctx, kind, x, baseY, h) {
  init();
  const name = NAME[kind] || kind;
  if (ready(name)) {
    const im = IMGS[name];
    const scale = h / im.height;
    const w = im.width * scale;
    ctx.drawImage(im, x - w / 2, baseY - h, w, h);
  } else {
    drawVec(ctx, kind, x, baseY - h / 2, h);
  }
}

function getImage(name) {
  init();
  const im = IMGS[name];
  return (im && im.width > 0) ? im : null;
}

module.exports = { init, draw, drawBottom, getImage, ready, progress };
