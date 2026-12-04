// 角色美术：全部用路径拼，不用图片
const T = require("../../config/theme.js");

// 1x1 单位下画，调用方负责缩放平移
function poly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i === 0) ctx.moveTo(pts[0], pts[1]);
    else ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
}

// ── 玩家：戴斗笠的守夜人，手持纸符
function drawPlayer(ctx, s, t, faceX, faceY) {
  const k = s / 12;
  ctx.scale(k, k);

  // 影子
  ctx.beginPath();
  ctx.ellipse(0, 12.5, 9, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();

  // 腿
  ctx.fillStyle = "#3A2E22";
  ctx.fillRect(-4.2, 5, 3.4, 7);
  ctx.fillRect(0.8, 5, 3.4, 7);
  // 靴
  ctx.fillStyle = "#221A12";
  ctx.fillRect(-4.6, 10.4, 4.2, 2.4);
  ctx.fillRect(0.4, 10.4, 4.2, 2.4);

  // 袍身（梯形，下摆开叉）
  poly(ctx, [-6, -3, 6, -3, 7.4, 6.4, -7.4, 6.4], "#3E6350", "#22382C", 1.2);
  // 袍子中线
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -2); ctx.lineTo(0, 6);
  ctx.stroke();

  // 腰带
  ctx.fillStyle = "#8A5A3A";
  ctx.fillRect(-6.6, 0.2, 13.2, 2.2);
  ctx.fillStyle = "#F0C86A";
  ctx.fillRect(-1.1, 0.2, 2.2, 2.2);

  // 双臂
  ctx.strokeStyle = "#3E6350";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5.6, -1.6); ctx.lineTo(-7.6, 3.4);
  ctx.moveTo(5.6, -1.6); ctx.lineTo(7.6, 3.4);
  ctx.stroke();

  // 头
  ctx.beginPath();
  ctx.arc(0, -6.4, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = "#E8C9A0";
  ctx.fill();
  ctx.strokeStyle = "#B99A72";
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 眼（朝向）
  const fx = faceX || 0, fl = Math.hypot(faceX || 0, faceY || 0) || 1;
  const look = (fx / fl) * 0.8;
  ctx.fillStyle = "#241C14";
  ctx.fillRect(-2.2 + look, -7.2, 1.1, 1.4);
  ctx.fillRect(1.1 + look, -7.2, 1.1, 1.4);

  // 斗笠：宽度 ±8，压在头上
  poly(ctx, [-8.6, -9.2, 8.6, -9.2, 0, -16.2], "#8A6A3E", "#5C4526", 1.1);
  // 笠檐
  poly(ctx, [-9.4, -9.2, 9.4, -9.2, 8.6, -8.2, -8.6, -8.2], "#6E5230", "#4A3720", 1);
  // 笠顶红结
  ctx.beginPath();
  ctx.arc(0, -16.4, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = "#D8543F";
  ctx.fill();

  // 纸符（轻轻晃）
  const sway = Math.sin(t * 3) * 0.9;
  ctx.save();
  ctx.translate(8.4 + sway * 0.3, 1.6);
  ctx.rotate(0.22 + sway * 0.05);
  poly(ctx, [-1.8, -3.6, 1.8, -3.6, 1.8, 4.4, -1.8, 4.4], "#E8DCC0", "#B5A587", 0.8);
  ctx.strokeStyle = "#D8543F";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -2.4); ctx.lineTo(0, 2.8);
  ctx.moveTo(-1, -0.4); ctx.lineTo(1, -0.4);
  ctx.stroke();
  ctx.restore();

  // 腰间小葫芦
  ctx.beginPath();
  ctx.arc(-6.6, 2.6, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = "#C9A46A";
  ctx.fill();
  ctx.strokeStyle = "#8A6A3E";
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

// ── 鬼火：飘着的一团火
function drawWisp(ctx, s, t, seed) {
  const k = s / 11;
  ctx.scale(k, k);
  const bob = Math.sin(t * 3 + seed) * 1.5;

  ctx.beginPath();
  ctx.ellipse(0, 8, 7, 2.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();

  // 火苗：上尖下圆
  ctx.beginPath();
  ctx.moveTo(0, -10 + bob);
  ctx.quadraticCurveTo(7, -1 + bob, 5, 4);
  ctx.quadraticCurveTo(3, 8, 0, 8);
  ctx.quadraticCurveTo(-3, 8, -5, 4);
  ctx.quadraticCurveTo(-7, -1 + bob, 0, -10 + bob);
  ctx.closePath();
  ctx.fillStyle = "#7FA8D8";
  ctx.fill();
  ctx.strokeStyle = "#4A6E9C";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 内焰
  ctx.beginPath();
  ctx.moveTo(0, -4 + bob);
  ctx.quadraticCurveTo(3, 0, 2, 3);
  ctx.quadraticCurveTo(0, 6, -2, 3);
  ctx.quadraticCurveTo(-3, 0, 0, -4 + bob);
  ctx.fillStyle = "#C8E0F5";
  ctx.fill();

  // 两只眼
  ctx.fillStyle = "#22303F";
  ctx.beginPath();
  ctx.arc(-2, 1, 1.1, 0, Math.PI * 2);
  ctx.arc(2, 1, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

// ── 行尸：佝偻的人和两只垂下的手
function drawZombie(ctx, s, t, seed) {
  const k = s / 14;
  ctx.scale(k, k);
  const sway = Math.sin(t * 6 + seed) * 1.2;

  ctx.beginPath();
  ctx.ellipse(0, 13, 8, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fill();

  // 两条腿
  ctx.strokeStyle = "#5E6B44";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-3, 4); ctx.lineTo(-4 + sway * 0.5, 13);
  ctx.moveTo(3, 4); ctx.lineTo(4 - sway * 0.5, 13);
  ctx.stroke();

  // 躯干（前倾）
  ctx.save();
  ctx.rotate(0.12);
  poly(ctx, [-5, -3, 5, -3, 4.5, 6, -4.5, 6], "#8C9A6A", "#5E6B44", 1.4);
  ctx.restore();

  // 两只垂手
  ctx.strokeStyle = "#8C9A6A";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-4.5, -1); ctx.lineTo(-7, 6 + sway);
  ctx.moveTo(4.5, -1); ctx.lineTo(7, 6 - sway);
  ctx.stroke();

  // 头
  ctx.beginPath();
  ctx.arc(0, -8, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#9CAA78";
  ctx.fill();
  ctx.strokeStyle = "#5E6B44";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 空洞的眼
  ctx.fillStyle = "#2C3320";
  ctx.beginPath();
  ctx.arc(-1.8, -9, 1.2, 0, Math.PI * 2);
  ctx.arc(1.8, -9, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // 嘴
  ctx.strokeStyle = "#2C3320";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2, -5.5); ctx.lineTo(2, -5.5);
  ctx.stroke();
}

// ── 纸狐：侧影，耳朵和尾巴
function drawFox(ctx, s, t, seed) {
  const k = s / 12;
  ctx.scale(k, k);
  const sway = Math.sin(t * 7 + seed) * 2;

  ctx.beginPath();
  ctx.ellipse(0, 9, 8, 2.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();

  // 尾巴
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.quadraticCurveTo(-14, -2 + sway, -9, -8 + sway);
  ctx.quadraticCurveTo(-8, -2, -4, 1);
  ctx.closePath();
  ctx.fillStyle = "#D9A05B";
  ctx.fill();
  ctx.strokeStyle = "#9C6B33";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 尾尖
  ctx.beginPath();
  ctx.arc(-9.5, -7 + sway, 2, 0, Math.PI * 2);
  ctx.fillStyle = "#F0E8D8";
  ctx.fill();

  // 身体
  ctx.beginPath();
  ctx.ellipse(0, 3, 8, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#D9A05B";
  ctx.fill();
  ctx.strokeStyle = "#9C6B33";
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 头
  ctx.beginPath();
  ctx.arc(6, -3, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#E4B070";
  ctx.fill();
  ctx.strokeStyle = "#9C6B33";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 尖嘴
  poly(ctx, [10, -3, 14, -1.5, 10, 0], "#E4B070", "#9C6B33", 1);

  // 两只耳
  poly(ctx, [3.5, -6, 5, -12, 7.5, -6.5], "#D9A05B", "#9C6B33", 1);
  poly(ctx, [6.5, -6.5, 9, -11.5, 10, -5.5], "#D9A05B", "#9C6B33", 1);

  // 眼
  ctx.fillStyle = "#2C2418";
  ctx.beginPath();
  ctx.arc(7, -3.5, 1, 0, Math.PI * 2);
  ctx.fill();
}

// ── 煞将：甲胄武将，长戟
function drawGeneral(ctx, s, t, seed) {
  const k = s / 22;
  ctx.scale(k, k);
  const sway = Math.sin(t * 4 + seed) * 1.5;

  ctx.beginPath();
  ctx.ellipse(0, 20, 13, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();

  // 戟
  ctx.strokeStyle = "#6B4A2E";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 16); ctx.lineTo(-10, -14);
  ctx.stroke();
  poly(ctx, [-10, -14, -14, -22, -7, -16], "#B8C4CE", "#6E7C88", 1.2);

  // 腿甲
  ctx.fillStyle = "#5A2F3E";
  ctx.fillRect(-7, 6, 5, 12);
  ctx.fillRect(2, 6, 5, 12);

  // 躯干甲
  poly(ctx, [-9, -8, 9, -8, 8, 8, -8, 8], "#A8556B", "#6E2F42", 1.6);
  // 甲片纹
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i += 4) {
    ctx.beginPath();
    ctx.moveTo(-8, i); ctx.lineTo(8, i);
    ctx.stroke();
  }
  // 肩甲
  poly(ctx, [-13, -9, -8, -9, -8, -1, -12, -3], "#8E4459", "#5C2634", 1.2);
  poly(ctx, [13, -9, 8, -9, 8, -1, 12, -3], "#8E4459", "#5C2634", 1.2);

  // 头盔
  ctx.beginPath();
  ctx.arc(0, -14, 6.5, Math.PI, 0);
  ctx.fillStyle = "#A8556B";
  ctx.fill();
  ctx.strokeStyle = "#6E2F42";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // 盔缨
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(4 + sway, -26, -2, -28);
  ctx.strokeStyle = "#D8543F";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // 面甲缝里的赤目
  ctx.fillStyle = "#F04B3A";
  ctx.beginPath();
  ctx.arc(-2.4, -13, 1.3, 0, Math.PI * 2);
  ctx.arc(2.4, -13, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

// ── 鬼王：独眼巨鬼，双角獠牙
function drawBoss(ctx, s, t, seed) {
  const k = s / 26;
  ctx.scale(k, k);
  const breathe = 1 + Math.sin(t * 2.2) * 0.02;
  ctx.scale(breathe, breathe);

  ctx.beginPath();
  ctx.ellipse(0, 30, 26, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();

  // 肩与身
  poly(ctx, [-24, 10, 24, 10, 20, 30, -20, 30], "#8E2A20", "#5A1710", 2);

  // 双臂
  ctx.strokeStyle = "#A33025";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-22, 14); ctx.lineTo(-30, 26);
  ctx.moveTo(22, 14); ctx.lineTo(30, 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-31, 28, 4, 0, Math.PI * 2);
  ctx.arc(31, 28, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#A33025";
  ctx.fill();

  // 头
  ctx.beginPath();
  ctx.arc(0, -4, 20, 0, Math.PI * 2);
  ctx.fillStyle = "#C93B2C";
  ctx.fill();
  ctx.strokeStyle = "#7A1F15";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 双角
  poly(ctx, [-13, -18, -22, -36, -6, -24], "#5A1710", "#3C0E08", 1.5);
  poly(ctx, [13, -18, 22, -36, 6, -24], "#5A1710", "#3C0E08", 1.5);

  // 独眼
  ctx.beginPath();
  ctx.arc(0, -6, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#F5E9C8";
  ctx.fill();
  ctx.strokeStyle = "#7A1F15";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -6, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#3C0E08";
  ctx.fill();

  // 獠牙
  poly(ctx, [-8, 6, -5, 14, -2, 6], "#F5E9C8", "#A08E6E", 1);
  poly(ctx, [8, 6, 5, 14, 2, 6], "#F5E9C8", "#A08E6E", 1);
  // 咧嘴
  ctx.strokeStyle = "#3C0E08";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, 5);
  ctx.quadraticCurveTo(0, 9, 9, 5);
  ctx.stroke();
}

// ── 灯笼鬼：飘着的红灯笼，会远远吐火
function drawLampion(ctx, s, t, seed) {
  const k = s / 13;
  ctx.scale(k, k);
  const bob = Math.sin(t * 2.4 + seed) * 1.6;

  ctx.beginPath();
  ctx.ellipse(0, 9, 6.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fill();

  // 光晕
  ctx.beginPath();
  ctx.arc(0, bob, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(240,130,70,0.16)";
  ctx.fill();

  // 灯笼身：圆鼓鼓的红灯笼
  ctx.beginPath();
  ctx.ellipse(0, bob, 7.5, 6.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#D8543F";
  ctx.fill();
  ctx.strokeStyle = "#8E2F22";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // 竖纹
  ctx.strokeStyle = "rgba(142,47,34,0.7)";
  ctx.lineWidth = 0.9;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 3.4, bob, 2.6, 6.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 顶盖与穗子
  ctx.fillStyle = "#F0C86A";
  ctx.fillRect(-3, bob - 8.2, 6, 2.4);
  ctx.strokeStyle = "#F0C86A";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1.6, bob + 6.4); ctx.lineTo(-1.6, bob + 9.6);
  ctx.moveTo(0, bob + 6.4); ctx.lineTo(0, bob + 10.4);
  ctx.moveTo(1.6, bob + 6.4); ctx.lineTo(1.6, bob + 9.6);
  ctx.stroke();

  // 眼睛和嘴：两团幽火
  ctx.fillStyle = "#FFE9B0";
  ctx.beginPath();
  ctx.arc(-2.6, bob - 0.8, 1.25, 0, Math.PI * 2);
  ctx.arc(2.6, bob - 0.8, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, bob + 2.6, 1.5, 1.0, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#7A1F15";
  ctx.fill();
}

// ── 爆裂鬼火：橙红火苗，冲到跟前点火自爆（引线在 render 里闪）
function drawBomber(ctx, s, t, seed) {
  const k = s / 11;
  ctx.scale(k, k);
  const bob = Math.sin(t * 3 + seed) * 1.5;

  ctx.beginPath();
  ctx.ellipse(0, 8, 7, 2.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();

  // 火苗：比鬼火更胖更躁
  ctx.beginPath();
  ctx.moveTo(0, -11 + bob);
  ctx.quadraticCurveTo(8, -2 + bob, 6, 4);
  ctx.quadraticCurveTo(4, 9, 0, 9);
  ctx.quadraticCurveTo(-4, 9, -6, 4);
  ctx.quadraticCurveTo(-8, -2 + bob, 0, -11 + bob);
  ctx.closePath();
  ctx.fillStyle = "#E86A33";
  ctx.fill();
  ctx.strokeStyle = "#9C3A1E";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 内焰
  ctx.beginPath();
  ctx.moveTo(0, -5 + bob);
  ctx.quadraticCurveTo(3.4, 0, 2.4, 3.4);
  ctx.quadraticCurveTo(0, 6.4, -2.4, 3.4);
  ctx.quadraticCurveTo(-3.4, 0, 0, -5 + bob);
  ctx.fillStyle = "#F5C04A";
  ctx.fill();

  // 怒目 + 龇牙
  ctx.fillStyle = "#3A1408";
  ctx.beginPath();
  ctx.arc(-2.2, 0.6, 1.15, 0, Math.PI * 2);
  ctx.arc(2.2, 0.6, 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3A1408";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3, 4.6); ctx.lineTo(-1, 3.6); ctx.lineTo(0.6, 4.6); ctx.lineTo(2.4, 3.6); ctx.lineTo(3.4, 4.4);
  ctx.stroke();
}

function drawSplit(ctx, s, t, seed) {
  const k = s / 17;
  ctx.scale(k, k);
  const sway = Math.sin(t * 3 + seed) * 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 16, 12, 3.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();
  // 泥身（圆滚滚的陶土色）
  poly(ctx, [-11, 14, -9, -6, -4, -12, 5, -12, 10, -5, 11, 14], "#9A6B48", "#6E4A2E", 1.6);
  // 裂纹
  ctx.strokeStyle = "rgba(46,30,16,0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3 + sway * 0.2, -10); ctx.lineTo(-1, -3); ctx.lineTo(-4, 4);
  ctx.moveTo(5, -8); ctx.lineTo(3, -1);
  ctx.moveTo(-7, 6); ctx.lineTo(-2, 9);
  ctx.stroke();
  // 呆滞的双眼与嘴缝
  ctx.fillStyle = "#2E1E10";
  ctx.beginPath();
  ctx.arc(-3.4, -6, 1.5, 0, Math.PI * 2);
  ctx.arc(3.4, -6, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2.6, 0.5); ctx.lineTo(2.6, 0.5);
  ctx.strokeStyle = "#2E1E10";
  ctx.stroke();
}

function drawMini(ctx, s, t, seed) {
  const k = s / 11;
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.ellipse(0, 10, 8, 2.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fill();
  poly(ctx, [-7, 9, -6, -4, 0, -8, 6, -4, 7, 9], "#B08256", "#7A5636", 1.3);
  ctx.strokeStyle = "rgba(46,30,16,0.6)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.lineTo(-1, -1); ctx.lineTo(1, 4);
  ctx.stroke();
  ctx.fillStyle = "#2E1E10";
  ctx.beginPath();
  ctx.arc(-2.4, -3.4, 1.1, 0, Math.PI * 2);
  ctx.arc(2.4, -3.4, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawCharger(ctx, s, t, seed) {
  const k = s / 16;
  ctx.scale(k, k);
  const sway = Math.sin(t * 5 + seed) * 1;
  ctx.beginPath();
  ctx.ellipse(0, 15, 11, 3.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();
  // 叉（夜叉的钢叉）
  ctx.strokeStyle = "#7A4A26";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, 14); ctx.lineTo(14, -12);
  ctx.stroke();
  ctx.strokeStyle = "#B8C4CE";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, -12); ctx.lineTo(11.5, -19);
  ctx.moveTo(14, -12); ctx.lineTo(16.5, -19);
  ctx.stroke();
  // 躯干（深青皮、精瘦）
  poly(ctx, [-8, 12, -7, -6, 0, -9, 7, -6, 8, 12], "#2E6E6A", "#1C4542", 1.5);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, 2); ctx.lineTo(6, 2);
  ctx.moveTo(-6.5, 7); ctx.lineTo(6.5, 7);
  ctx.stroke();
  // 头与双角
  ctx.beginPath();
  ctx.arc(0, -12, 5.6, 0, Math.PI * 2);
  ctx.fillStyle = "#35797A";
  ctx.fill();
  ctx.strokeStyle = "#1C4542";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = "#E8DCC0";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-4.4, -15.5); ctx.quadraticCurveTo(-8, -19 + sway * 0.3, -6.4, -22);
  ctx.moveTo(4.4, -15.5); ctx.quadraticCurveTo(8, -19 - sway * 0.3, 6.4, -22);
  ctx.stroke();
  // 赤目獠牙
  ctx.fillStyle = "#FF5030";
  ctx.beginPath();
  ctx.arc(-2, -12.4, 1.1, 0, Math.PI * 2);
  ctx.arc(2, -12.4, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#E8E3D6";
  ctx.beginPath();
  ctx.moveTo(-2.4, -8.6); ctx.lineTo(-1.4, -6.4); ctx.lineTo(-0.6, -8.6);
  ctx.moveTo(0.6, -8.6); ctx.lineTo(1.4, -6.4); ctx.lineTo(2.4, -8.6);
  ctx.fill();
}

function drawShaman(ctx, s, t, seed) {
  const k = s / 15;
  ctx.scale(k, k);
  const sway = Math.sin(t * 2.6 + seed) * 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 15, 10, 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();
  // 法杖（顶端铜铃）
  ctx.strokeStyle = "#5A4632";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, 13); ctx.lineTo(-9, -16);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-9 + sway * 0.4, -19, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#D9B44A";
  ctx.fill();
  ctx.strokeStyle = "#8A6D2F";
  ctx.lineWidth = 1;
  ctx.stroke();
  // 紫袍
  poly(ctx, [-9, 14, -6, -6, 0, -9, 6, -6, 9, 14], "#5B3A75", "#3A2450", 1.5);
  ctx.strokeStyle = "#D9B44A";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(0, 13);
  ctx.stroke();
  // 高冠与面具
  ctx.fillStyle = "#2E1E42";
  ctx.fillRect(-4.6, -19, 9.2, 7);
  ctx.strokeStyle = "#D9B44A";
  ctx.lineWidth = 1;
  ctx.strokeRect(-4.6, -19, 9.2, 7);
  ctx.beginPath();
  ctx.arc(0, -10.6, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = "#E8DFC8";
  ctx.fill();
  ctx.fillStyle = "#3A2450";
  ctx.beginPath();
  ctx.arc(-1.7, -11.2, 0.9, 0, Math.PI * 2);
  ctx.arc(1.7, -11.2, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.6, -8); ctx.lineTo(1.6, -8);
  ctx.strokeStyle = "#3A2450";
  ctx.stroke();
}

function drawBoss2(ctx, s, t, seed) {
  const k = s / 26;
  ctx.scale(k, k);
  const breathe = 1 + Math.sin(t * 2.4) * 0.02;
  ctx.scale(breathe, breathe);
  ctx.beginPath();
  ctx.ellipse(0, 28, 24, 6.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();
  // 九尾（身后扇开的尾巴，粉白渐变感用双层描边近似）
  for (let i = -4; i <= 4; i++) {
    const a = -Math.PI / 2 + i * 0.30 + Math.sin(t * 1.8 + i) * 0.04;
    const tx = Math.cos(a) * 30, ty = 16 + Math.sin(a) * 30;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(tx * 0.6, ty * 0.5, tx, ty);
    ctx.strokeStyle = i % 2 ? "#E8B7C8" : "#F2E3EA";
    ctx.lineWidth = 5.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx, ty, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#D96A8A";
    ctx.fill();
  }
  // 身体（白狐）
  poly(ctx, [-15, 26, -11, -2, 0, -8, 11, -2, 15, 26], "#EFE6EC", "#B9A3B2", 1.8);
  // 头与尖耳
  ctx.beginPath();
  ctx.arc(0, -12, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = "#F4EDF1";
  ctx.fill();
  ctx.strokeStyle = "#B9A3B2";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  poly(ctx, [-9.5, -18, -6, -27, -2.5, -19.5], "#F4EDF1", "#B9A3B2", 1.2);
  poly(ctx, [9.5, -18, 6, -27, 2.5, -19.5], "#F4EDF1", "#B9A3B2", 1.2);
  // 狐火纹（额前粉色菱纹）
  poly(ctx, [0, -19, 2.6, -15.6, 0, -12.6, -2.6, -15.6], "#D96A8A", "#B04A68", 0.8);
  // 狭长狐眼
  ctx.strokeStyle = "#7A2440";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6.4, -12.6); ctx.lineTo(-2.6, -11.6);
  ctx.moveTo(6.4, -12.6); ctx.lineTo(2.6, -11.6);
  ctx.stroke();
  ctx.fillStyle = "#2A1218";
  ctx.beginPath();
  ctx.moveTo(-1.4, -6.8); ctx.lineTo(1.4, -6.8); ctx.lineTo(0, -5.2);
  ctx.closePath();
  ctx.fill();
}


function drawBoss3(ctx, s, t, seed) {
  const k = s / 30;
  ctx.scale(k, k);
  const breathe = 1 + Math.sin(t * 2.0) * 0.02;
  ctx.scale(breathe, breathe);
  ctx.beginPath();
  ctx.ellipse(0, 30, 26, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fill();
  // 蛟身（S 形盘曲，青绿鳞身，双层描边近似鳞光）
  ctx.beginPath();
  ctx.moveTo(-24, 26);
  ctx.quadraticCurveTo(-26, 6, -12, 8);
  ctx.quadraticCurveTo(2, 10, 4, -2);
  ctx.quadraticCurveTo(6, -12, 14, -14);
  ctx.strokeStyle = "#2E7D6B";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, 26);
  ctx.quadraticCurveTo(-26, 6, -12, 8);
  ctx.quadraticCurveTo(2, 10, 4, -2);
  ctx.quadraticCurveTo(6, -12, 14, -14);
  ctx.strokeStyle = "#4FB08F";
  ctx.lineWidth = 5;
  ctx.stroke();
  // 腹鳞（浅色短横）
  ctx.strokeStyle = "rgba(230,240,210,0.75)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const px = -20 + i * 8, py = 16 - i * 5 + Math.sin(t * 2 + i) * 0.8;
    ctx.beginPath();
    ctx.moveTo(px - 3, py);
    ctx.lineTo(px + 3, py + 1.5);
    ctx.stroke();
  }
  // 尾鳍
  poly(ctx, [-24, 26, -31, 19, -29, 29, -33, 27], "#3E9C7E", "#256B57", 1.2);
  // 头（蛟首：长吻、双角、须）
  ctx.beginPath();
  ctx.ellipse(17, -16, 11, 8, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "#57B894";
  ctx.fill();
  ctx.strokeStyle = "#256B57";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // 吻部
  poly(ctx, [22, -12, 30, -9, 23, -6], "#57B894", "#256B57", 1.2);
  // 角（分叉鹿角）
  ctx.strokeStyle = "#D8C98F";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, -22); ctx.lineTo(7, -30); ctx.moveTo(8.5, -26.5); ctx.lineTo(4.5, -28);
  ctx.moveTo(19, -23.5); ctx.lineTo(18, -31.5); ctx.moveTo(18.6, -27.5); ctx.lineTo(22, -30);
  ctx.stroke();
  // 龙须
  ctx.strokeStyle = "#E8E3C8";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(27, -8); ctx.quadraticCurveTo(33, -4, 31, 2);
  ctx.moveTo(26, -11); ctx.quadraticCurveTo(32, -10, 34, -5);
  ctx.stroke();
  // 眼（金瞳）
  ctx.beginPath();
  ctx.arc(15.5, -18, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = "#F2C230";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(15.5, -18, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = "#1A1408";
  ctx.fill();
  // 鬃毛
  ctx.strokeStyle = "#C8452C";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(8, -20); ctx.quadraticCurveTo(2, -14, 5, -6);
  ctx.stroke();
}

function drawJiangshi(ctx, s, t, seed) {
  const k = s / 15;
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.ellipse(0, 15, 10, 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();
  // 寿衣（青灰长袍）
  poly(ctx, [-8, 14, -6.5, -4, 0, -7, 6.5, -4, 8, 14], "#5A6E66", "#37463F", 1.4);
  // 衣襟
  ctx.strokeStyle = "#37463F";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -6); ctx.lineTo(0, 12);
  ctx.stroke();
  // 双臂前伸（僵直）
  ctx.strokeStyle = "#5A6E66";
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5, -2); ctx.lineTo(-11, 3);
  ctx.moveTo(5, -2); ctx.lineTo(11, 3);
  ctx.stroke();
  // 爪（灰白手）
  ctx.fillStyle = "#C9CFC2";
  ctx.beginPath();
  ctx.arc(-11.5, 3.4, 2, 0, Math.PI * 2);
  ctx.arc(11.5, 3.4, 2, 0, Math.PI * 2);
  ctx.fill();
  // 头（青灰脸）
  ctx.beginPath();
  ctx.arc(0, -10, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = "#9DB09E";
  ctx.fill();
  ctx.strokeStyle = "#5F7263";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 瓜皮帽
  ctx.beginPath();
  ctx.arc(0, -12.4, 6.2, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#2E3A35";
  ctx.fill();
  // 额前镇尸符（黄符红字）
  ctx.fillStyle = "#E8C84A";
  ctx.fillRect(-2.2, -13.5, 4.4, 8.5);
  ctx.strokeStyle = "#B03A2A";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1.2, -11.5); ctx.lineTo(1.2, -11.5);
  ctx.moveTo(0, -10); ctx.lineTo(0, -6.5);
  ctx.stroke();
  // 眼（翻白）
  ctx.fillStyle = "#EDEDE4";
  ctx.beginPath();
  ctx.arc(-2.4, -9.6, 1.3, 0, Math.PI * 2);
  ctx.arc(2.4, -9.6, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawPaper(ctx, s, t, seed) {
  const k = s / 13;
  ctx.scale(k, k);
  const sway = Math.sin(t * 3.2 + seed * 2.1) * 0.06;
  ctx.rotate(sway);
  ctx.beginPath();
  ctx.ellipse(0, 14, 8, 2.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  // 纸身（白纸人形，描边像剪纸）
  poly(ctx, [-5.5, 13, -4.5, -3, 4.5, -3, 5.5, 13, 2, 13, 1, 4, -1, 4, -2, 13], "#EFEAD8", "#A89F83", 1.2);
  // 纸臂
  ctx.strokeStyle = "#EFEAD8";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4.4, -1); ctx.lineTo(-9, 4.5);
  ctx.moveTo(4.4, -1); ctx.lineTo(9, 4.5);
  ctx.stroke();
  ctx.strokeStyle = "#A89F83";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-4.4, -1); ctx.lineTo(-9, 4.5);
  ctx.moveTo(4.4, -1); ctx.lineTo(9, 4.5);
  ctx.stroke();
  // 头（圆纸头 + 红腮）
  ctx.beginPath();
  ctx.arc(0, -8.4, 5.4, 0, Math.PI * 2);
  ctx.fillStyle = "#F4F0E0";
  ctx.fill();
  ctx.strokeStyle = "#A89F83";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = "rgba(216,90,80,0.65)";
  ctx.beginPath();
  ctx.arc(-3.1, -7.2, 1.3, 0, Math.PI * 2);
  ctx.arc(3.1, -7.2, 1.3, 0, Math.PI * 2);
  ctx.fill();
  // 墨点眼
  ctx.fillStyle = "#2A2418";
  ctx.beginPath();
  ctx.arc(-1.9, -9.4, 0.85, 0, Math.PI * 2);
  ctx.arc(1.9, -9.4, 0.85, 0, Math.PI * 2);
  ctx.fill();
  // 胸口朱砂点
  ctx.beginPath();
  ctx.arc(0, 1.5, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = "#C0392B";
  ctx.fill();
}

module.exports = { drawPlayer, drawWisp, drawBomber, drawZombie, drawFox, drawGeneral, drawBoss, drawLampion, drawSplit, drawMini, drawCharger, drawShaman, drawBoss2, drawBoss3, drawJiangshi, drawPaper };