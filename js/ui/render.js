// 世界渲染
const D = require("./draw.js");
const detail = require("./detail.js");
const sprite = require("./sprite.js");
const T = require("../../config/theme.js");
const B = require("../../config/balance.js");
const session = require("../core/session.js");
const S = session.S;

let camX = 0, camY = 0;

// 预渲染的光晕（一次生成，后面只贴图）
let orbGlow = null;
function getOrbGlow() {
  if (orbGlow) return orbGlow;
  if (typeof wx === "undefined" || !wx.createCanvas) return null;
  const S2 = 48;
  const c = wx.createCanvas();
  c.width = S2;
  c.height = S2;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(S2 / 2, S2 / 2, 1, S2 / 2, S2 / 2, S2 / 2);
  grad.addColorStop(0, "rgba(124,212,180,0.55)");
  grad.addColorStop(0.5, "rgba(124,212,180,0.16)");
  grad.addColorStop(1, "rgba(124,212,180,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S2, S2);
  orbGlow = c;
  return c;
}
let camInit = false;
const slashLines = [];   // 剑光残影

function addSlash(fromX, fromY, toX, toY) {
  slashLines.push({ x0: fromX, y0: fromY, x1: toX, y1: toY, life: 0.18 });
}

function followCam(W, H, snap) {
  const tx = S.player.x - W / 2;
  const ty = S.player.y - H / 2;
  if (snap || !camInit) { camX = tx; camY = ty; camInit = true; return; }
  camX += (tx - camX) * 0.16;
  camY += (ty - camY) * 0.16;
}

// 雾贴图：1×N 的渐变条，用 drawImage 拉伸，不用 createLinearGradient
let fogH = null, fogV = null;
function getFog(dir, alpha) {
  if (dir === "h" && fogH) return fogH;
  if (dir === "v" && fogV) return fogV;
  if (typeof wx === "undefined" || !wx.createCanvas) return null;
  const c = wx.createCanvas();
  if (dir === "h") { c.width = 4; c.height = 260; } else { c.width = 260; c.height = 4; }
  const g = c.getContext("2d");
  if (dir === "h") {
    const lg = g.createLinearGradient(0, 0, 0, 260);
    lg.addColorStop(0, "rgba(4,6,10," + alpha + ")");
    lg.addColorStop(1, "rgba(4,6,10,0)");
    g.fillStyle = lg;
    g.fillRect(0, 0, 4, 260);
  } else {
    const lg = g.createLinearGradient(0, 0, 260, 0);
    lg.addColorStop(0, "rgba(4,6,10," + alpha + ")");
    lg.addColorStop(1, "rgba(4,6,10,0)");
    g.fillStyle = lg;
    g.fillRect(0, 0, 260, 4);
  }
  if (dir === "h") fogH = c; else fogV = c;
  return c;
}

// 背景缓存：画一张比屏幕大一圈的图，摄像机在范围内就不重画
// 缓存按 2 倍像素画（上限 2，兼顾清晰度和重绘开销），贴图时按逻辑尺寸缩放
const BG_PAD = 200;
const BG_SCALE = 1;
let bgCache = null;
let bgOX = 0, bgOY = 0, bgW = 0, bgH = 0;
let bgHasCourt = false;   // 当前缓存里有没有石板贴图（没贴图时只是一层平色“涂层”）

function drawBackground(ctx, W, H) {
  const need = !bgCache ||
    camX - bgOX < 0 || camX + W > bgOX + bgW ||
    camY - bgOY < 0 || camY + H > bgOY + bgH ||
    (!bgHasCourt && sprite.ready("court"));   // 贴图刚加载好：立刻重画一版带贴图的

  if (!need) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgCache, bgOX - camX, bgOY - camY, bgW, bgH);
    ctx.imageSmoothingEnabled = true;
    return;
  }

  // 重画：把摄像机附近一圈都画进去
  bgW = W + BG_PAD * 2;
  bgH = H + BG_PAD * 2;
  bgOX = camX - BG_PAD;
  bgOY = camY - BG_PAD;

  if (!bgCache && typeof wx !== "undefined" && wx.createCanvas) {
    bgCache = wx.createCanvas();
  }
  if (!bgCache) { paintBackground(ctx, W, H); return; }

  bgCache.width = Math.floor(bgW * BG_SCALE);
  bgCache.height = Math.floor(bgH * BG_SCALE);
  const bx = bgCache.getContext("2d");
  bx.scale(BG_SCALE, BG_SCALE);
  bx.clearRect(0, 0, bgW, bgH);
  paintBackground(bx, bgW, bgH, bgOX, bgOY);
  bgHasCourt = !!sprite.getImage("court");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bgCache, bgOX - camX, bgOY - camY, bgW, bgH);
  ctx.imageSmoothingEnabled = true;
}

// 真正画背景（只在缓存需要更新时调用）
function paintBackground(ctx, W, H, OX, OY) {
  const camX0 = camX, camY0 = camY;
  camX = OX === undefined ? camX : OX;
  camY = OY === undefined ? camY : OY;
  const B = require("../../config/balance.js");

  const court = require("./sprite.js").getImage("court");
  if (court) {
    const cell = 448;
    const startX = Math.floor(camX / cell) * cell;
    const startY = Math.floor(camY / cell) * cell;
    ctx.imageSmoothingEnabled = false;
    for (let x = startX; x < camX + W + cell; x += cell) {
      for (let y = startY; y < camY + H + cell; y += cell) {
        if (x + cell < camX || y + cell < camY) continue;
        ctx.drawImage(court, x - camX, y - camY, cell, cell);
      }
    }
    ctx.imageSmoothingEnabled = true;

    // ── 地面分区：用几层纯色椭圆代替渐变（渐变太贵）
    const B2 = require("../../config/balance.js");
    const WX = B2.worldW, WY = B2.worldH;
    ctx.save();
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = "rgba(126,116,96," + (0.05 * i) + ")";
      ctx.beginPath();
      ctx.ellipse(WX * 0.5 - camX, WY * 0.45 - camY, Math.min(WX, WY) * 0.42 * (i / 3), Math.min(WX, WY) * 0.34 * (i / 3), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = "rgba(80,126,126," + (0.04 * i) + ")";
      ctx.beginPath();
      ctx.ellipse(WX * 0.78 - camX, WY * 0.76 - camY, Math.min(WX, WY) * 0.36 * (i / 3), Math.min(WX, WY) * 0.30 * (i / 3), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 压暗（注意：屏幕暗角不在这里画，它是屏幕效果，见 drawVignette）
    ctx.fillStyle = "rgba(8,11,16,0.44)";
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, H);
  }

  // 地表细节（草丛/落叶/水渍/碎石）
  detail.draw(ctx, W, H, camX, camY);

  // 场景实体不在背景里画：它们要和人物/敌人一起按 y 排序（见 render 主流程），
  // 否则人物永远盖在树冠上面，像踩着树走。

  // 边缘雾：预渲染的雾贴图，一次生成反复贴
  const fogInner = 260;
  const fogTop = getFog("h", 0.88), fogBot = getFog("h", 0.88);
  const fogL = getFog("v", 0.88), fogR = getFog("v", 0.88);
  const gy0 = -camY, gx0 = -camX;
  if (fogTop) {
    ctx.save();
    ctx.translate(0, gy0);
    ctx.drawImage(fogTop, 0, 0, 4, fogInner, 0, 0, W, fogInner);
    ctx.restore();
    ctx.save();
    ctx.translate(0, gy0 + B.worldH - fogInner);
    ctx.scale(1, -1);
    ctx.drawImage(fogBot, 0, 0, 4, fogInner, 0, 0, W, fogInner);
    ctx.restore();
    ctx.save();
    ctx.translate(gx0, 0);
    ctx.drawImage(fogL, 0, 0, fogInner, 4, 0, 0, fogInner, H);
    ctx.restore();
    ctx.save();
    ctx.translate(gx0 + B.worldW - fogInner, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(fogR, 0, 0, fogInner, 4, 0, 0, fogInner, H);
    ctx.restore();
  }

  // 世界边界：一圈连续的石基 + 一道旧金线，让玩家一眼看出"到墙了"
  ctx.strokeStyle = "#39404C";
  ctx.lineWidth = 12;
  ctx.strokeRect(-camX + 6, -camY + 6, B.worldW - 12, B.worldH - 12);
  ctx.strokeStyle = "rgba(240,200,106,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(-camX + 14, -camY + 14, B.worldW - 28, B.worldH - 28);

  camX = camX0;
  camY = camY0;
}

function drawOrbs(ctx, W, H) {
  const t = S.t;
  for (let i = 0; i < S.orbs.length; i++) {
    const o = S.orbs[i];
    const x = o.x - camX;
    const y = o.y - camY;
    if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;   // 屏外剔除
    const bob = Math.sin(t * 4 + o.id) * 1.6;

    // 外圈光晕：球太多时省掉，只画核心（真机上这一步很贵）
    if (S.orbs.length <= 24) {
      const glow = getOrbGlow();
      if (glow) {
        const gs = o.r * 6.8;
        ctx.drawImage(glow, x - gs / 2, y + bob - gs / 2, gs, gs);
      }
    }

    // 核心
    ctx.beginPath();
    ctx.arc(x, y + bob, o.r, 0, Math.PI * 2);
    ctx.fillStyle = "#B8F0DA";
    ctx.fill();
    // 高光点
    ctx.beginPath();
    ctx.arc(x - o.r * 0.3, y + bob - o.r * 0.3, o.r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fill();
  }
}

const FOE_H = { wisp: 50, zombie: 58, fox: 46, general: 70, lampion: 54, boss: 104, bomber: 50, split: 56, splitmini: 30, charger: 54, shaman: 52, boss2: 104, boss3: 112, jiangshi: 56, paper: 46 };

// 脚下投影：没有它，角色就像贴在地面上飘
function drawShadow(ctx, x, baseY, rx) {
  ctx.beginPath();
  ctx.ellipse(x, baseY, rx, rx * 0.38, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.fill();
}

function drawFoe(ctx, e) {
  const x = e.x - camX, y = e.y - camY;
  const h = (FOE_H[e.kind] || 40) * (e.elite ? 1.45 : 1);
  const baseY = y + e.r;          // 脚底
  // 步态起伏：鬼火是飘的（慢悠悠上下浮），其余的是一步一颠
  const bob = (e.kind === "wisp" || e.kind === "bomber")
    ? Math.sin(S.t * 2.2 + e.id * 1.7) * 3
    : Math.abs(Math.sin(S.t * 7 + e.id * 1.7)) * 1.8;
  const midY = baseY - bob - h / 2;     // 身体中心（受击闪光用）
  drawShadow(ctx, x, baseY, e.r * 1.15);
  if (e.elite) {
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * 1.7, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(240,200,106,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (e.bounty) {
    // 夜猎悬赏：双层金环呼吸 + 头顶"赏"字，本更内打掉就掉宝箱
    const bp = 1 + Math.sin(S.t * 5) * 0.12;
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * 1.55 * bp, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(240,200,106,0.95)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * 1.9 * bp, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(240,200,106,0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#F0C86A";
    ctx.font = "700 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("赏", x, baseY - h - 14);
  }
  if ((e.kind === "boss" || e.kind === "boss2" || e.kind === "boss3") && e.enraged) {
    // 狂暴鬼王：脚下红光圈，提醒玩家弹幕要来了
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * (2 + Math.sin(S.t * 6) * 0.18), 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,70,50,0.75)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  if (e.kind === "boss3" && e.sweepTele > 0) {
    // 蛟龙蓄势：头顶红色感叹号急闪，马上要俯冲横扫
    if (Math.floor(S.t * 10) % 2 === 0) {
      ctx.fillStyle = "#FF4030";
      ctx.font = "700 22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", x, baseY - h - 14);
    }
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,64,48,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (e.kind === "charger" && e.teleT > 0) {
    // 影狼蓄力：头顶红色感叹号急闪，马上要冲了
    if (Math.floor(S.t * 10) % 2 === 0) {
      ctx.fillStyle = "#FF4030";
      ctx.font = "700 17px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", x, baseY - h - 12);
    }
    ctx.beginPath();
    ctx.arc(x, baseY, e.r * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,64,48,0.55)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.imageSmoothingEnabled = false;
  sprite.drawBottom(ctx, e.kind, x, baseY - bob, h);
  ctx.imageSmoothingEnabled = true;

  if (e.hitFlash > 0) {
    ctx.beginPath();
    ctx.arc(x, midY, e.r * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255," + (e.hitFlash / 0.12 * 0.35) + ")";
    ctx.fill();
  }

  if (e.kind === "bomber" && e.fuse > 0) {
    // 引线点着了：红白急闪 + 爆炸范围圈，赶紧跑或在炸之前打死它
    ctx.beginPath();
    ctx.arc(x, baseY, 80, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,80,50,0.4)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (Math.floor(S.t * 14) % 2 === 0) {
      ctx.beginPath();
      ctx.arc(x, midY, e.r * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,90,60,0.45)";
      ctx.fill();
    }
  }

  if (e.stun > 0) {
    // 眩晕：头顶两颗打转的小星星
    for (let si = 0; si < 2; si++) {
      const sa = S.t * 5 + si * Math.PI + e.id;
      ctx.beginPath();
      ctx.arc(x + Math.cos(sa) * e.r * 0.7, baseY - h - 4 + Math.sin(sa) * 2.5, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "#F0C86A";
      ctx.fill();
    }
  }

  // 血条只给近处敌人画（远处画了也看不清，纯费性能）
  const near = Math.abs(e.x - S.player.x) < 380 && Math.abs(e.y - S.player.y) < 500;
  if (e.hp < e.maxHp && near) {
    const w = Math.max(20, e.r * 2.2);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x - w / 2, baseY - h - 6, w, 3);
    ctx.fillStyle = (e.kind === "boss" || e.kind === "boss2" || e.kind === "boss3") ? T.boss : T.hp;
    ctx.fillRect(x - w / 2, baseY - h - 6, w * Math.max(0, e.hp / e.maxHp), 3);
  }
}

// 玩家步态状态：按每帧实际位移推进（不动就不摆，免得原地抽搐）
let pPrevX = null, pPrevY = null, pPhase = 0, pStride = 0, pBob = 0, pTilt = 0;
const stepPuffs = [];   // 脚步扬尘

function updateGait() {
  const p = S.player;
  if (pPrevX === null) { pPrevX = p.x; pPrevY = p.y; }
  const dist = Math.hypot(p.x - pPrevX, p.y - pPrevY);
  pPrevX = p.x; pPrevY = p.y;
  if (dist > 0.05) {
    pPhase += dist * 0.06;
    pStride += dist;
    pBob = Math.abs(Math.sin(pPhase)) * 2.6;
    pTilt = Math.sin(pPhase) * 0.035;
    if (pStride > 30) {
      pStride = 0;
      stepPuffs.push({ x: p.x, y: p.y + p.r, life: 0.4, max: 0.4 });
    }
  } else {
    pBob = 0; pTilt = 0;
  }
}

function drawStepPuffs(ctx, dt) {
  for (let i = stepPuffs.length - 1; i >= 0; i--) {
    const f = stepPuffs[i];
    f.life -= dt;
    if (f.life <= 0) { stepPuffs.splice(i, 1); continue; }
    const pr = 1 - f.life / f.max;
    const x = f.x - camX, y = f.y - camY;
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + pr * 10, (5 + pr * 10) * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(205,195,175," + ((1 - pr) * 0.22) + ")";
    ctx.fill();
  }
}

function drawPlayer(ctx) {
  const x = S.player.x - camX;
  const y = S.player.y - camY;
  const p = S.player;
  const baseY = y + p.r;

  drawShadow(ctx, x, baseY, 16);
  if (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0) ctx.globalAlpha = 0.55;
  ctx.save();
  ctx.translate(x, baseY);
  ctx.rotate(pTilt);
  sprite.drawBottom(ctx, "player", 0, -pBob, 72);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (S.shieldT > 0) {
    // 金刚罩：一圈淡金护罩，闪烁表示快到期了
    const blink = S.shieldT < 1.5 && Math.floor(S.t * 8) % 2 === 0;
    ctx.beginPath();
    ctx.arc(x, y - 18, 30 + Math.sin(S.t * 5) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = blink ? "rgba(240,200,106,0.35)" : "rgba(240,200,106,0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawOrbits(ctx) {
  const oRank = S.weapons.orbit;
  if (oRank <= 0) return;
  const ob = B.orbit;
  const cnt = ob.count(oRank - 1) + (S.evo.orbit ? B.evos.orbit.countAdd : 0);
  const oRad = ob.radius + (S.evo.orbit ? B.evos.orbit.radiusAdd : 0);
  const p = S.player;
  for (let k = 0; k < cnt; k++) {
    const a = S.orbitAngle + (k * Math.PI * 2) / cnt;
    const ox = p.x + Math.cos(a) * oRad - camX;
    const oy = p.y + Math.sin(a) * oRad - camY;
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fillStyle = T.jade;
    ctx.fill();
    ctx.strokeStyle = "#2E6B58";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function updateSlashes(dt) {
  for (let i = slashLines.length - 1; i >= 0; i--) {
    slashLines[i].life -= dt;
    if (slashLines[i].life <= 0) slashLines.splice(i, 1);
  }
}

function drawSlashes(ctx) {
  for (let i = 0; i < slashLines.length; i++) {
    const s = slashLines[i];
    const p = 1 - Math.max(0, s.life) / 0.18;   // 0 → 1
    const a = 1 - p;
    const ox = s.x0 - camX, oy = s.y0 - camY;
    const tx = s.x1 - camX, ty = s.y1 - camY;
    const dx = tx - ox, dy = ty - oy;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);

    // 弧形刀光：以玩家为心，扫过一段
    const spread = 0.85;
    const r0 = len * 0.55;
    const r1 = len * 1.05;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang - spread / 2 + spread * p * 0.5);

    const g = ctx.createLinearGradient(r0, 0, r1, 0);
    g.addColorStop(0, "rgba(255,240,200,0)");
    g.addColorStop(0.5, "rgba(255,238,190," + (a * 0.95) + ")");
    g.addColorStop(1, "rgba(240,200,106,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 5 * a + 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, (r0 + r1) / 2, -spread / 2, spread / 2);
    ctx.stroke();

    // 内层细亮线
    ctx.strokeStyle = "rgba(255,255,255," + (a * 0.7) + ")";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, (r0 + r1) / 2, -spread / 2, spread / 2);
    ctx.stroke();

    ctx.restore();
  }
}

// 火符：一圈扩散的红环
function drawBursts(ctx) {
  for (let i = 0; i < S.bursts.length; i++) {
    const b = S.bursts[i];
    const p = 1 - b.life / b.max;          // 0 → 1
    const r = b.r * (0.35 + p * 0.75);
    const a = (1 - p) * 0.85;
    const x = b.x - camX, y = b.y - camY;

    // 内焰：两层纯色，不建渐变
    ctx.fillStyle = "rgba(226,90,60," + (a * 0.09) + ")";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,170,80," + (a * 0.10) + ")";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // 环（细，别糊住玩家）
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,200,110," + (a * 0.55) + ")";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// 雷符：从天而降的一道闪电
function drawBolts(ctx) {
  for (let i = 0; i < S.bolts.length; i++) {
    const b = S.bolts[i];
    const p = 1 - b.life / b.max;
    const a = (1 - p);
    const x = b.x - camX, y = b.y - camY;

    // 落点光斑：三层纯色圆
    const rr = 46 * (1 - p * 0.4);
    ctx.fillStyle = "rgba(200,180,255," + (a * 0.16) + ")";
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(220,205,255," + (a * 0.22) + ")";
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255," + (a * 0.30) + ")";
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 折线闪电
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 190);
    ctx.lineTo(x - 4, y - 120);
    ctx.lineTo(x + 5, y - 90);
    ctx.lineTo(x - 3, y - 30);
    ctx.lineTo(x, y);
    ctx.strokeStyle = "rgba(226,214,255," + a + ")";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255," + (a * 0.9) + ")";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

// 符阵：地面上的持续区域
function drawFields(ctx) {
  for (let i = 0; i < S.fields.length; i++) {
    const f = S.fields[i];
    const x = f.x - camX, y = f.y - camY;
    const a = Math.min(1, f.life / f.max * 2.2);
    const pulse = 0.5 + 0.5 * Math.sin(S.t * 5 + i);

    // 符阵用纯色椭圆叠三层，不建渐变
    ctx.fillStyle = "rgba(127,168,216," + (a * 0.10) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, f.r, f.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(127,168,216," + (a * 0.12) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, f.r * 0.66, f.r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(x, y, f.r * (0.94 + pulse * 0.05), f.r * 0.55, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(160,210,255," + (a * 0.7) + ")";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// 飞符：小纸片，边飞边转
function drawShots(ctx) {
  for (let i = 0; i < S.shots.length; i++) {
    const s = S.shots[i];
    const x = s.x - camX, y = s.y - camY;
    const ang = Math.atan2(s.vy, s.vx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + S.t * 12);
    ctx.fillStyle = "#E8DCC0";
    ctx.fillRect(-6, -3.5, 12, 7);
    ctx.strokeStyle = "#D8543F";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -3); ctx.lineTo(0, 3);
    ctx.stroke();
    ctx.restore();
  }
}

// 铜钱镖：旋转的铜钱
function drawBooms(ctx) {
  for (let i = 0; i < S.booms.length; i++) {
    const b = S.booms[i];
    const x = b.x - camX, y = b.y - camY;
    const spin = S.t * 14;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#D9B44A";
    ctx.fill();
    ctx.strokeStyle = "#8A6A2E";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = "#14100C";
    ctx.fill();
    ctx.restore();
  }
}

// 鬼爪：从地面伸出的三道爪痕
function drawClaws(ctx) {
  for (let i = 0; i < S.claws.length; i++) {
    const c = S.claws[i];
    const x = c.x - camX, y = c.y - camY;
    const p = 1 - c.life / c.max;
    const a = 1 - p;
    const len = 34 * (0.4 + p * 0.9);
    ctx.strokeStyle = "rgba(226,80,62," + a + ")";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 11, y - len);
      ctx.lineTo(x + k * 11 + 5, y + len * 0.8);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,200,180," + (a * 0.8) + ")";
    ctx.lineWidth = 1.2;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 11, y - len);
      ctx.lineTo(x + k * 11 + 5, y + len * 0.8);
      ctx.stroke();
    }
  }
}

// 场景实体（树/狮/灯/牌坊）：按底座 y 和人物敌人一起排序绘制
function drawObstacle(ctx, d) {
  const im = sprite.getImage(d.kind);
  if (!im) return;
  const sx = d.x - camX, sy = d.y - camY;
  const sc = d.pillar ? 1.0 : (d.s || 0.8);
  const h = im.height * sc, w = im.width * sc;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.ellipse(sx, sy, w * 0.34, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.fill();
  if (d.flip) {
    ctx.translate(sx, sy);
    ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h, w, h);
  } else {
    ctx.drawImage(im, sx - w / 2, sy - h, w, h);
  }
  ctx.restore();
}

// 屏幕暗角：固定在屏幕坐标上（烤进背景缓存会跟着世界跑），单独缓存一张
let vigCache = null, vigW = 0, vigH = 0;
function drawVignette(ctx, W, H) {
  if (!vigCache || vigW !== W || vigH !== H) {
    vigCache = null; vigW = W; vigH = H;
    if (typeof wx !== "undefined" && wx.createCanvas) {
      const c = wx.createCanvas();
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.42)");
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
      vigCache = c;
    }
  }
  if (vigCache) ctx.drawImage(vigCache, 0, 0, W, H);
}

// 地图掉落：回春丹（白瓷瓶红十字）与宝箱（木箱金边）
// 祭坛香炉：站在金圈里读条，满了得赐福。屏外时在屏幕边缘给个金点指路
function drawShrine(ctx, W, H) {
  const sh = S.shrine;
  if (!sh) return;
  const x = sh.x - camX, y = sh.y - camY;
  if (x < -90 || x > W + 90 || y < -120 || y > H + 90) {
    // 屏外标记：把方向夹到屏幕边缘
    const cx = W / 2, cy = H / 2;
    const dx = x - cx, dy = y - cy;
    const s = Math.min(Math.abs((W / 2 - 26) / (dx || 0.001)), Math.abs((H / 2 - 40) / (dy || 0.001)));
    const mx = cx + dx * s, my = cy + dy * s;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "rgba(240,200,106,0.9)";
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
    return;
  }
  const R = B.shrine.channelR;
  const inRing = Math.hypot(S.player.x - sh.x, S.player.y - sh.y) < R;
  // 祭祀圈
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.strokeStyle = inRing ? "rgba(240,200,106,0.75)" : "rgba(240,200,106,0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (sh.prog > 0) {
    ctx.beginPath();
    ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + sh.prog * Math.PI * 2);
    ctx.strokeStyle = "#F0C86A";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  drawShadow(ctx, x, y + 12, 20);
  // 炉身：石鼎 + 炉耳
  ctx.fillStyle = "#5A6068";
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 12); ctx.lineTo(x + 15, y - 12);
  ctx.lineTo(x + 10, y + 6); ctx.lineTo(x - 10, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#767D87";
  ctx.fillRect(x - 17, y - 17, 34, 6);
  ctx.fillStyle = "#454B54";
  ctx.fillRect(x - 10, y + 6, 5, 7);
  ctx.fillRect(x + 5, y + 6, 5, 7);
  // 三炷香：香杆 + 香头火光 + 烟
  for (let i = -1; i <= 1; i++) {
    const sx = x + i * 6;
    ctx.strokeStyle = "#B08954";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, y - 17); ctx.lineTo(sx, y - 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, y - 31, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "#FF9A3C";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + Math.sin(S.t * 1.6 + i * 2) * 2.4, y - 40 - (S.t * 9 + i * 7) % 12, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(220,220,225,0.20)";
    ctx.fill();
  }
}

function drawDrops(ctx, W, H) {
  for (let i = 0; i < S.drops.length; i++) {
    const d = S.drops[i];
    const x = d.x - camX, y = d.y - camY;
    if (x < -50 || x > W + 50 || y < -60 || y > H + 50) continue;
    if (d.age > (d.maxAge || 60) - 8 && Math.floor(S.t * 6) % 2 === 0) continue;   // 快消失了：闪烁提醒
    const bob = Math.sin(S.t * 3 + d.id) * 2;
    drawShadow(ctx, x, y + 10, 13);
    // 呼吸光圈
    ctx.beginPath();
    ctx.arc(x, y - 4, 17 + Math.sin(S.t * 3 + d.id) * 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = d.kind === "chest" || d.kind === "shield" ? "rgba(240,200,106,0.55)"
      : d.kind === "wind" ? "rgba(127,178,255,0.55)" : "rgba(124,212,180,0.5)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (d.kind === "wind" || d.kind === "shield") {
      // 符箓：一张竖着的小符纸，疾风是蓝的、金刚罩是金的
      ctx.save();
      ctx.translate(x, y - 6 + bob);
      ctx.rotate(Math.sin(S.t * 2.4 + d.id) * 0.14);
      ctx.fillStyle = d.kind === "wind" ? "#BFD8F5" : "#F5E3B0";
      ctx.fillRect(-7, -13, 14, 26);
      ctx.strokeStyle = d.kind === "wind" ? "#4A6E9C" : "#9C7A2E";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-7, -13, 14, 26);
      ctx.fillStyle = "#C2503E";
      if (d.kind === "wind") {
        // 疾风：三道风纹
        ctx.fillRect(-4.4, -7, 8.8, 2);
        ctx.fillRect(-4.4, -1.5, 6.4, 2);
        ctx.fillRect(-4.4, 4, 8.8, 2);
      } else {
        // 金刚罩：一个罩形
        ctx.beginPath();
        ctx.arc(0, 2.5, 4.6, Math.PI, 0);
        ctx.lineTo(4.6, 8); ctx.lineTo(-4.6, 8); ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    const imgName = d.kind === "pack" ? "pack" : "chest";
    if (sprite.ready(imgName)) {
      // 有正式建模图就用图（脚底锚点，带浮动）
      sprite.drawBottom(ctx, imgName, x, y + 11 - bob, d.kind === "pack" ? 46 : 48);
    } else if (d.kind === "pack") {
      ctx.fillStyle = "#EDE4CC";
      ctx.beginPath();
      ctx.ellipse(x, y - 5 + bob, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#C2503E";
      ctx.fillRect(x - 3, y - 19 + bob, 6, 5);
      ctx.fillRect(x - 1.6, y - 10 + bob, 3.2, 10);
      ctx.fillRect(x - 5, y - 6.6 + bob, 10, 3.2);
    } else {
      ctx.fillStyle = "#8A5A33";
      ctx.fillRect(x - 13, y - 7 + bob, 26, 15);
      ctx.fillStyle = "#A06A3B";
      ctx.fillRect(x - 13, y - 14 + bob, 26, 8);
      ctx.fillStyle = "#F0C86A";
      ctx.fillRect(x - 13, y - 8.5 + bob, 26, 2.4);
      ctx.fillRect(x - 1.5, y - 14 + bob, 3, 22);
      ctx.beginPath();
      ctx.arc(x, y - 5 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// 纸傀儡：白纸人 + 红绳，站在原地替玩家挨打
function drawPuppet(ctx, p) {
  const x = p.x - camX, y = p.y - camY;
  drawShadow(ctx, x, y + 10, 13);
  ctx.fillStyle = "#EDE4CC";
  ctx.beginPath();
  ctx.arc(x, y - 26, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 19); ctx.lineTo(x + 5, y - 19);
  ctx.lineTo(x + 9, y + 8); ctx.lineTo(x - 9, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#D8543F";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 12); ctx.lineTo(x + 6, y - 12);
  ctx.stroke();
  ctx.fillStyle = "#2A2A2A";
  ctx.beginPath();
  ctx.arc(x - 2.4, y - 27, 1.1, 0, Math.PI * 2);
  ctx.arc(x + 2.4, y - 27, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

// 锁魂链：紫白电弧，在敌群之间折跳
function drawChains(ctx) {
  for (let i = 0; i < S.chains.length; i++) {
    const c = S.chains[i];
    const a = Math.max(0, c.life / c.max);
    ctx.beginPath();
    for (let j = 0; j < c.pts.length; j++) {
      const px = c.pts[j].x - camX, py = c.pts[j].y - camY - 10;
      if (j === 0) { ctx.moveTo(px, py); continue; }
      const prev = c.pts[j - 1];
      const mx = (prev.x + c.pts[j].x) / 2 - camX + (Math.random() - 0.5) * 14;
      const my = (prev.y + c.pts[j].y) / 2 - camY - 10 + (Math.random() - 0.5) * 14;
      ctx.lineTo(mx, my);
      ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(183,155,255," + (a * 0.85) + ")";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255," + (a * 0.8) + ")";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// 敌方火球：灯笼鬼吐的
function drawEShots(ctx) {
  for (let i = 0; i < S.eShots.length; i++) {
    const s = S.eShots[i];
    const x = s.x - camX, y = s.y - camY;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(240,130,70,0.25)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#F0845A";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = "#FFE9B0";
    ctx.fill();
  }
}

// 鬼王在屏外时，屏幕边缘给一个方向箭头（它总在屏外刷出，没提示找不到）
function drawBossArrow(ctx, W, H) {
  let boss = null;
  for (let i = 0; i < S.enemies.length; i++) {
    const bk = S.enemies[i].kind;
    if ((bk === "boss" || bk === "boss2" || bk === "boss3") && !S.enemies[i].dead) { boss = S.enemies[i]; break; }
  }
  if (!boss) return;
  const bx = boss.x - camX, by = boss.y - camY;
  if (bx > -50 && bx < W + 50 && by > -50 && by < H + 50) return;   // 已在屏内
  const m = 40;
  const ex = Math.max(m, Math.min(W - m, bx));
  const ey = Math.max(m + 54, Math.min(H - m - 30, by));   // 避开顶部 HUD 和底部技能栏
  const ang = Math.atan2(by - H / 2, bx - W / 2);
  const pulse = 0.65 + 0.35 * Math.sin(S.t * 5);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath();
  ctx.fillStyle = "rgba(224,75,58," + pulse + ")";
  ctx.fill();
  ctx.restore();
  D.text(ctx, B.foes[boss.kind] ? B.foes[boss.kind].name : "鬼王", ex, ey + 26, "600 11px sans-serif", "rgba(224,75,58," + pulse + ")", "center");
}

function render(ctx, W, H, dt) {
  followCam(W, H, !camInit);
  updateSlashes(dt || 0);
  updateGait();
  drawBackground(ctx, W, H);
  drawOrbs(ctx, W, H);
  drawDrops(ctx, W, H);
  drawShrine(ctx, W, H);
  drawFields(ctx);
  drawStepPuffs(ctx, dt || 0);
  // 实体（场景摆件 + 敌人 + 玩家）按 y 排序再画：靠下的盖住靠上的，有纵深感；屏外的跳过
  const ents = [];
  const obs = S.obstacles || [];
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    const sx = o.x - camX, sy = o.y - camY;
    if (sx < -320 || sx > W + 320 || sy < -400 || sy > H + 120) continue;
    ents.push({ y: o.y, obs: o });
  }
  for (let i = 0; i < S.enemies.length; i++) {
    const e = S.enemies[i];
    const sx = e.x - camX, sy = e.y - camY;
    if (sx < -90 || sx > W + 90 || sy < -140 || sy > H + 90) continue;
    ents.push({ y: e.y + e.r, foe: e });   // 排序键 = 脚底
  }
  for (let i = 0; i < S.puppets.length; i++) {
    ents.push({ y: S.puppets[i].y + 10, puppet: S.puppets[i] });
  }
  ents.push({ y: S.player.y + S.player.r, player: true });
  ents.sort(function (a, b) { return a.y - b.y; });
  for (let i = 0; i < ents.length; i++) {
    const it = ents[i];
    if (it.player) drawPlayer(ctx);
    else if (it.foe) drawFoe(ctx, it.foe);
    else if (it.puppet) drawPuppet(ctx, it.puppet);
    else drawObstacle(ctx, it.obs);
  }
  drawOrbits(ctx);
  drawBursts(ctx);
  drawShots(ctx);
  drawBooms(ctx);
  drawEShots(ctx);
  drawSlashes(ctx);
  drawBolts(ctx);
  drawChains(ctx);
  drawClaws(ctx);
  drawVignette(ctx, W, H);
  drawBossArrow(ctx, W, H);
}

module.exports = { render, addSlash, cam: () => ({ x: camX, y: camY }) };