// HUD 与升级面板
const D = require("./draw.js");
const T = require("../../config/theme.js");
const B = require("../../config/balance.js");
const { fmt } = require("../format.js");
const session = require("../core/session.js");
const sprite = require("./sprite.js");
const ads = require("../ads.js");
const S = session.S;

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ":" + (sec < 10 ? "0" : "") + sec;
}

function drawHud(ctx, W, H, safeTop) {
  // 顶部血条
  const x = 16, y = safeTop + 10, w = W - 32;
  const hpR = Math.max(0, S.player.hp / S.player.maxHp);
  D.fillRound(ctx, x, y, w, 10, 5, "rgba(0,0,0,0.55)");
  D.fillRound(ctx, x, y, Math.max(4, w * hpR), 10, 5, T.hp);
  D.text(ctx, Math.ceil(S.player.hp) + " / " + S.player.maxHp, x + w / 2, y + 8,
    "600 10px sans-serif", "#FFFFFF", "center");

  // 经验条（细）
  const xpR = Math.min(1, S.xp / S.xpNeed);
  D.fillRound(ctx, x, y + 13, w, 4, 2, "rgba(255,255,255,0.10)");
  D.fillRound(ctx, x, y + 13, Math.max(2, w * xpR), 4, 2, T.xp);

  // 等级
  D.text(ctx, "Lv." + S.level, x, y + 32, "600 14px sans-serif", T.gold);

  // 时间与击杀
  D.text(ctx, fmtTime(S.t), W - 16, y + 14, "600 18px sans-serif", T.ink, "right");
  D.text(ctx, "击杀 " + S.kills, W - 16, y + 32, "11px sans-serif", T.dim, "right");

  // 连击（5 连起显示，越高越红；狂怒时额外标出）
  if (S.combo >= 5) {
    const col = S.combo >= 100 ? "#FF6A4A" : S.combo >= 50 ? "#F0A03C" : "#F0C86A";
    D.text(ctx, S.combo + " 连击", W - 16, y + 54, "700 17px sans-serif", col, "right");
    if (S.furyT > 0) D.text(ctx, "狂怒中", W - 16, y + 70, "600 11px sans-serif", "#FF6A4A", "right");
  }
  // 限时符箓剩余时间
  let buffY = y + 52;
  if (S.shieldT > 0) { D.text(ctx, "金刚罩 " + Math.ceil(S.shieldT) + "s", x, buffY, "600 11px sans-serif", "#F0C86A"); buffY += 15; }
  if (S.windT > 0) { D.text(ctx, "疾风 " + Math.ceil(S.windT) + "s", x, buffY, "600 11px sans-serif", "#7FB2FF"); }

  // 鬼王血条（顶部中央）：有活着的鬼王时显示，狂暴后标红字
  for (let bi = 0; bi < S.enemies.length; bi++) {
    const b = S.enemies[bi];
    if ((b.kind === "boss" || b.kind === "boss2" || b.kind === "boss3") && !b.dead) {
      const bname = (B.foes[b.kind] && B.foes[b.kind].name) || "鬼王";
      const bw = Math.round(W * 0.52), bx = (W - bw) / 2, by = y + 30;
      D.text(ctx, b.enraged ? bname + " · 狂暴" : bname, W / 2, by - 3, "600 10px sans-serif", b.enraged ? "#FF6A4A" : T.dim, "center");
      D.fillRound(ctx, bx, by, bw, 7, 4, "rgba(0,0,0,0.55)");
      D.fillRound(ctx, bx, by, Math.max(3, bw * Math.max(0, b.hp / b.maxHp)), 7, 4, b.enraged ? "#FF5030" : "#C0392B");
      break;
    }
  }

  // 波次（底部中央）
  D.text(ctx, "第 " + S.wave + " 更", W / 2, H - 24, "600 13px sans-serif", "rgba(232,227,214,0.55)", "center");

  // 拾取提示（血包/宝箱开箱结果，停留 2.2 秒）
  if (S.toast && S.t - S.toast.t < 2.2) {
    const tw = S.toast.text.length * 14 + 30;
    D.fillRound(ctx, W / 2 - tw / 2, y + 44, tw, 26, 13, "rgba(12,16,22,0.88)");
    D.text(ctx, S.toast.text, W / 2, y + 62, "600 13px sans-serif", T.gold, "center");
  }
}

function drawJoystick(ctx, joy) {
  if (!joy.active) return;
  ctx.beginPath();
  ctx.arc(joy.ox, joy.oy, 54, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const dx = joy.x - joy.ox, dy = joy.y - joy.oy;
  const d = Math.hypot(dx, dy);
  const max = 44;
  const k = d > max ? max / d : 1;
  ctx.beginPath();
  ctx.arc(joy.ox + dx * k, joy.oy + dy * k, 22, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(240,200,106,0.55)";
  ctx.fill();
  ctx.strokeStyle = T.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
}

const CARD = { x: 24, w: 342, h: 78, gap: 12 };

function levelupRect(W, H, i) {
  const totalH = CARD.h * 3 + CARD.gap * 2;
  const top = Math.max(180, (H - totalH) / 2 - 30);
  return { x: (W - CARD.w) / 2, y: top + i * (CARD.h + CARD.gap), w: CARD.w, h: CARD.h };
}
function levelupRerollRect(W, H) {
  const r2 = levelupRect(W, H, 2);
  return { x: W / 2 - 85, y: r2.y + r2.h + 16, w: 170, h: 40 };
}

function drawLevelup(ctx, W, H, options) {
  ctx.fillStyle = "rgba(6,8,12,0.88)";
  ctx.fillRect(0, 0, W, H);

  const firstY = levelupRect(W, H, 0).y;
  D.text(ctx, "选一样带走", W / 2, firstY - 44, "600 24px sans-serif", T.gold, "center");
  D.text(ctx, "Lv." + S.level, W / 2, firstY - 20, "12px sans-serif", T.dim, "center");

  for (let i = 0; i < options.length; i++) {
    const r = levelupRect(W, H, i);
    const opt = options[i];
    const lab = opt.label;

    D.fillRound(ctx, r.x, r.y, r.w, r.h, 14, "#1A1F29");
    D.strokeRound(ctx, r.x, r.y, r.w, r.h, 14, "rgba(240,200,106,0.35)", 1.5);

    const col = SKILL_COL[opt.id] || (opt.type === "weapon" ? T.gold : T.jade);

    // 图标框
    const boxS = 46;
    const bx = r.x + 14;
    const by = r.y + (r.h - boxS) / 2;
    D.fillRound(ctx, bx, by, boxS, boxS, 9, "rgba(255,255,255,0.05)");
    D.strokeRound(ctx, bx, by, boxS, boxS, 9, col + "99", 1.2);
    if (!drawIconImg(ctx, opt.id, bx + 8, by + 8, 30)) {
      ctx.save();
      ctx.translate(bx + 8, by + 8);
      if (opt.id === "sword") iconSword(ctx, 30, col);
      else if (opt.id === "orbit") iconOrbit(ctx, 30, col);
      else if (opt.id === "fire") iconFire(ctx, 30, col);
      else if (opt.id === "storm") iconStorm(ctx, 30, col);
      else if (opt.id === "chain") iconChain(ctx, 30, col);
      else if (opt.id === "puppet") iconPuppet(ctx, 30, col);
      else iconPassive(ctx, 30, col, opt.id);
      ctx.restore();
    }

    const tx = bx + boxS + 14;
    D.text(ctx, lab.title, tx, r.y + 32, "600 18px sans-serif", T.ink);
    D.text(ctx, lab.sub, tx, r.y + 56, "13px sans-serif", T.dim);
    D.text(ctx, lab.tag, r.x + r.w - 20, r.y + 32, "11px sans-serif", col, "right");
  }

  // 换一批（每局 3 次免费刷新；用完后若广告位启用，可看广告再刷）
  if ((S.rerolls || 0) > 0) {
    const rr = levelupRerollRect(W, H);
    D.strokeRound(ctx, rr.x, rr.y, rr.w, rr.h, 20, "rgba(240,200,106,0.55)", 1.2);
    D.text(ctx, "换一批（剩 " + S.rerolls + " 次）", W / 2, rr.y + 26, "600 14px sans-serif", T.gold, "center");
  } else if (ads.hasRewarded()) {
    const rr = levelupRerollRect(W, H);
    D.strokeRound(ctx, rr.x, rr.y, rr.w, rr.h, 20, "rgba(240,200,106,0.55)", 1.2);
    D.text(ctx, "看广告换一批", W / 2, rr.y + 26, "600 14px sans-serif", T.gold, "center");
  }
}

// ── 启动页与结算页的按钮位置（绘制和点击命中共用同一份，改一处即可）
const DIFF_KEYS = ["easy", "normal", "hard"];
function menuDiffRect(W, H, i) {
  const top0 = Math.round(H * 0.09);
  const totalW = 3 * 86 + 2 * 10;
  return { x: W / 2 - totalW / 2 + i * 96, y: top0 + 358, w: 86, h: 32 };
}
function menuSubRect(W, H, i) {   // 0 图鉴 / 1 每日挑战 / 2 排行榜 / 3 功德阁
  const top0 = Math.round(H * 0.09);
  const totalW = 4 * 76 + 3 * 8;
  return { x: W / 2 - totalW / 2 + i * 84, y: top0 + 402, w: 76, h: 30 };
}
function menuStartRect(W, H) {
  return { x: W / 2 - 100, y: Math.round(Math.max(H * 0.09 + 452, H * 0.64)), w: 200, h: 54 };
}
function overAdRect(W, H, i) {   // 结算页广告按钮行：0 看广告复活 / 1 看广告·功德×2（并排）
  const totalW = 140 * 2 + 12;
  return { x: W / 2 - totalW / 2 + i * 152, y: H / 2 + 84, w: 140, h: 38 };
}
function overRestartRect(W, H) {
  return { x: W / 2 - 90, y: H / 2 + 136, w: 180, h: 48 };
}
function overMenuRect(W, H) {
  return { x: W / 2 - 90, y: H / 2 + 198, w: 180, h: 44 };
}

function drawMenu(ctx, W, H, opts) {
  opts = opts || {};
  const best = opts.best, diff = opts.diff || "normal";
  ctx.fillStyle = "rgba(5,7,11,0.62)";
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const top0 = Math.round(H * 0.09);

  // 主角立绘（图没加载好就跳过，不挡标题）
  const hero = sprite.getImage("ranger");
  if (hero) {
    const hh = 170, hw = hero.width * hh / hero.height;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hero, cx - hw / 2, top0, hw, hh);
    ctx.imageSmoothingEnabled = true;
  }

  // 朱砂印
  D.fillRound(ctx, cx - 17, top0 + 182, 34, 34, 8, T.cinnabar);
  D.text(ctx, "守", cx, top0 + 206, "600 20px sans-serif", "#FFFFFF", "center");

  D.text(ctx, "纸 符 守 夜", cx, top0 + 256, "700 40px sans-serif", T.gold, "center");
  D.text(ctx, "无 尽 夜 巡", cx, top0 + 284, "600 14px sans-serif", T.dim, "center");

  D.text(ctx, "摇杆走位 · 武器自动攻击 · 拾经验升级三选一", cx, top0 + 318, "12px sans-serif", T.ink, "center");
  D.text(ctx, "每更末尾，鬼王现身", cx, top0 + 338, "12px sans-serif", T.dim, "center");

  // 难度三档
  for (let i = 0; i < DIFF_KEYS.length; i++) {
    const r = menuDiffRect(W, H, i);
    const key = DIFF_KEYS[i];
    if (key === diff) {
      D.fillRound(ctx, r.x, r.y, r.w, r.h, 16, T.gold);
      D.text(ctx, B.diffs[key].name, r.x + r.w / 2, r.y + 21, "600 14px sans-serif", "#2A1E12", "center");
    } else {
      D.strokeRound(ctx, r.x, r.y, r.w, r.h, 16, "rgba(232,227,214,0.35)", 1.2);
      D.text(ctx, B.diffs[key].name, r.x + r.w / 2, r.y + 21, "600 14px sans-serif", T.dim, "center");
    }
  }

  // 功能入口：图鉴 / 每日挑战 / 排行榜 / 功德阁
  const subs = ["图鉴", "每日挑战", "排行榜", "功德阁"];
  for (let i = 0; i < 4; i++) {
    const r = menuSubRect(W, H, i);
    D.strokeRound(ctx, r.x, r.y, r.w, r.h, 15, "rgba(240,200,106,0.4)", 1.2);
    if (i === 1 && opts.dailyName) {
      D.text(ctx, subs[i], r.x + r.w / 2, r.y + 14, "600 11px sans-serif", T.gold, "center");
      D.text(ctx, opts.dailyName, r.x + r.w / 2, r.y + 25, "9px sans-serif", T.dim, "center");
    } else if (i === 3) {
      D.text(ctx, subs[i], r.x + r.w / 2, r.y + 14, "600 11px sans-serif", T.gold, "center");
      D.text(ctx, "功德 " + (opts.merit || 0), r.x + r.w / 2, r.y + 25, "9px sans-serif", T.dim, "center");
    } else {
      D.text(ctx, subs[i], r.x + r.w / 2, r.y + 20, "600 12px sans-serif", T.gold, "center");
    }
  }

  const r = menuStartRect(W, H);
  const prog = sprite.progress();
  if (prog.ready) {
    D.fillRound(ctx, r.x, r.y, r.w, r.h, 27, T.gold);
    D.text(ctx, "开始守夜", cx, r.y + 35, "700 19px sans-serif", "#2A1E12", "center");
  } else {
    D.fillRound(ctx, r.x, r.y, r.w, r.h, 27, "rgba(120,112,96,0.55)");
    D.text(ctx, "加载中 " + prog.done + "/" + prog.total, cx, r.y + 35, "600 17px sans-serif", "#2A1E12", "center");
  }

  if (best && best.t > 0) {
    D.text(ctx, "最佳纪录  撑过 " + fmtTime(best.t) + " · 击杀 " + best.kills, cx, r.y + r.h + 26, "12px sans-serif", T.dim, "center");
  }
  if (opts.achTotal) {
    D.text(ctx, "成就 " + (opts.achUnlocked || 0) + " / " + opts.achTotal, cx, r.y + r.h + 46, "11px sans-serif", T.dim, "center");
  }
}

// ── 暂停
function pauseBtnRect(W, H) {
  return { x: W - 52, y: H - 118, w: 40, h: 40 };
}
function drawPauseBtn(ctx, W, H) {
  const r = pauseBtnRect(W, H);
  ctx.beginPath();
  ctx.arc(r.x + 20, r.y + 20, 20, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(12,16,22,0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(232,227,214,0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#E8E3D6";
  ctx.fillRect(r.x + 13, r.y + 12, 5, 16);
  ctx.fillRect(r.x + 22, r.y + 12, 5, 16);
}
function pauseRect(W, H, i) {
  return { x: W / 2 - 100, y: H / 2 - 24 + i * 60, w: 200, h: 48 };
}
function drawPause(ctx, W, H, muted) {
  ctx.fillStyle = "rgba(6,8,12,0.84)";
  ctx.fillRect(0, 0, W, H);
  D.text(ctx, "暂 停", W / 2, H / 2 - 58, "700 26px sans-serif", T.gold, "center");
  const labels = ["继续守夜", "重新开始", muted ? "取消静音" : "静音", "返回主页"];
  for (let i = 0; i < labels.length; i++) {
    const r = pauseRect(W, H, i);
    if (i === 0) {
      D.fillRound(ctx, r.x, r.y, r.w, r.h, 14, T.gold);
      D.text(ctx, labels[i], W / 2, r.y + 30, "600 16px sans-serif", "#2A1E12", "center");
    } else {
      D.strokeRound(ctx, r.x, r.y, r.w, r.h, 14, "rgba(240,200,106,0.45)", 1.2);
      D.text(ctx, labels[i], W / 2, r.y + 30, "600 16px sans-serif", T.ink, "center");
    }
  }
}

// ── 图鉴
const CODEX_TABS = ["武器", "被动", "敌人", "成就"];
function codexTabRect(W, H, i) {
  const tw = 64, totalW = 4 * tw + 3 * 8;
  return { x: W / 2 - totalW / 2 + i * (tw + 8), y: 58, w: tw, h: 30 };
}
function codexBackRect(W, H) {
  return { x: W / 2 - 70, y: H - 62, w: 140, h: 40 };
}
const WEAPON_DESC = {
  sword: "自动锁定最近的敌人挥砍", orbit: "符纸绕身旋转，碰到就伤",
  fire: "以自身为中心火焰爆发", storm: "天雷劈向最近的几个敌人",
  dart: "直线飞符，穿透一排敌人", coin: "铜钱镖飞出再回手，两段伤害",
  field: "留下符阵，持续灼烧踏入者", claw: "鬼爪抓向最近的敌人，重击",
  chain: "链电在敌群间跳跃并减速", puppet: "纸人替你挨打，消失时炸开",
  bell: "震荡一圈：击退并眩晕近身敌人",
};
const FOE_DESC = {
  wisp: "飘忽的鬼火，慢而脆", zombie: "成群的行尸，血厚脚慢",
  fox: "纸狐，快如风，血薄", general: "煞将，血厚攻高",
  lampion: "灯笼鬼，保持距离吐火球", boss: "烬角鬼王，放射弹幕，与狐王轮流现身",
  bomber: "爆裂鬼火，贴身点火自爆，先打死就不炸",
  split: "泥偶，打碎会裂成两只小泥偶", splitmini: "小泥偶，碎片成精，跑得快",
  charger: "影狼，蓄力后直线扑咬，看到感叹号就躲",
  shaman: "巫祝，给周围同伴回血，优先击杀",
  boss2: "九尾狐王，扇形弹幕加瞬移，与烬角鬼王轮流现身",
  boss3: "蛟龙，俯冲横扫加落点水弹，三位鬼王轮换现身",
  jiangshi: "僵尸，一跳一停地逼近，血厚攻高，额前贴着镇尸符",
  paper: "纸人，成群结队快攻，血薄，一碰就碎",
};
function drawCodex(ctx, W, H, tab, achList) {
  ctx.fillStyle = "rgba(5,7,11,0.92)";
  ctx.fillRect(0, 0, W, H);
  D.text(ctx, "图 鉴", W / 2, 40, "700 22px sans-serif", T.gold, "center");
  for (let i = 0; i < CODEX_TABS.length; i++) {
    const r = codexTabRect(W, H, i);
    if (i === tab) {
      D.fillRound(ctx, r.x, r.y, r.w, r.h, 15, T.gold);
      D.text(ctx, CODEX_TABS[i], r.x + r.w / 2, r.y + 20, "600 13px sans-serif", "#2A1E12", "center");
    } else {
      D.strokeRound(ctx, r.x, r.y, r.w, r.h, 15, "rgba(232,227,214,0.3)", 1.2);
      D.text(ctx, CODEX_TABS[i], r.x + r.w / 2, r.y + 20, "600 13px sans-serif", T.dim, "center");
    }
  }
  const x0 = 22, rowH = 40;
  let y = 112;
  function row(drawIcon, title, sub, right) {
    D.fillRound(ctx, x0, y, W - 44, 34, 9, "rgba(255,255,255,0.045)");
    if (drawIcon) drawIcon(x0 + 6, y + 4);
    D.text(ctx, title, x0 + 40, y + 21, "600 13px sans-serif", T.ink);
    D.text(ctx, sub, x0 + 108, y + 21, "11px sans-serif", T.dim);
    if (right) D.text(ctx, right, W - 30, y + 21, "11px sans-serif", T.gold, "right");
    y += rowH;
  }
  if (tab === 0) {
    const ids = ["sword", "orbit", "fire", "storm", "dart", "coin", "field", "claw", "chain", "puppet", "bell"];
    for (const id of ids) {
      row(function (ix, iy) {
        if (!drawIconImg(ctx, id, ix, iy, 26)) {
          ctx.save(); ctx.translate(ix, iy);
          const col = SKILL_COL[id] || T.gold;
          if (id === "sword") iconSword(ctx, 26, col);
          else if (id === "orbit") iconOrbit(ctx, 26, col);
          else if (id === "fire") iconFire(ctx, 26, col);
          else if (id === "storm") iconStorm(ctx, 26, col);
          else if (id === "chain") iconChain(ctx, 26, col);
          else if (id === "puppet") iconPuppet(ctx, 26, col);
          else if (id === "bell") iconBell(ctx, 26, col);
          else iconPassive(ctx, 26, col, id);
          ctx.restore();
        }
      }, B[id].name, WEAPON_DESC[id] || "", S.evo[id] ? "已进化 · " + B.evos[id].name : "上限 " + B[id].limit);
    }
  } else if (tab === 1) {
    const ids = ["pull", "speed", "heart", "focus", "leech", "crit", "armor", "greed", "haste", "dodge"];
    for (const id of ids) {
      row(function (ix, iy) {
        if (!drawIconImg(ctx, id, ix, iy, 26)) {
          ctx.save(); ctx.translate(ix, iy);
          iconPassive(ctx, 26, SKILL_COL[id] || T.jade, id);
          ctx.restore();
        }
      }, B.passives[id].name, B.passives[id].desc(1), "上限 " + B.passives[id].limit);
    }
  } else if (tab === 2) {
    const ids = ["wisp", "zombie", "fox", "general", "lampion", "bomber", "split", "splitmini", "charger", "shaman", "jiangshi", "paper", "boss", "boss2", "boss3"];
    for (const id of ids) {
      const f = B.foes[id];
      row(null, f.name, FOE_DESC[id] || "", "血 " + f.hp);
    }
    D.text(ctx, "金圈精英：血量 ×6，击杀回 8 点血", x0 + 2, y + 8, "11px sans-serif", T.gold);
    D.text(ctx, "香炉：站圈 3 秒得赐福 · 连击 25 起触发狂怒", x0 + 2, y + 24, "11px sans-serif", T.dim);
  } else {
    const list = achList || [];
    for (const a of list) {
      row(null, (a.got ? "✓ " : "· ") + a.name, a.desc, a.got ? "已解锁" : "");
    }
    if (!list.length) D.text(ctx, "暂无成就", x0 + 2, y + 10, "12px sans-serif", T.dim);
  }
  const rb = codexBackRect(W, H);
  D.strokeRound(ctx, rb.x, rb.y, rb.w, rb.h, 20, "rgba(240,200,106,0.5)", 1.2);
  D.text(ctx, "返回", W / 2, rb.y + 26, "600 15px sans-serif", T.gold, "center");
}

// ── 结算
// ── 功德阁：局外永久强化商店（功德跨局保留）
const META_KEYS = ["body", "swift", "power", "greed2", "undying"];
function shopRowRect(W, H, i) {
  return { x: 22, y: Math.round(H * 0.24) + i * 64, w: W - 44, h: 54 };
}
function drawShop(ctx, W, H, merit, meta) {
  ctx.fillStyle = "rgba(5,7,11,0.94)";
  ctx.fillRect(0, 0, W, H);
  D.text(ctx, "功 德 阁", W / 2, Math.round(H * 0.13), "700 26px sans-serif", T.gold, "center");
  D.text(ctx, "每局结算按表现发功德，强化永久生效", W / 2, Math.round(H * 0.13) + 26, "11px sans-serif", T.dim, "center");
  D.text(ctx, "功德 " + merit, W / 2, Math.round(H * 0.13) + 50, "600 15px sans-serif", T.jade, "center");
  for (let i = 0; i < META_KEYS.length; i++) {
    const k = META_KEYS[i];
    const cfg = B.meta[k];
    const lv = (meta && meta[k]) || 0;
    const maxed = lv >= cfg.max;
    const cost = maxed ? 0 : cfg.cost(lv);
    const afford = !maxed && merit >= cost;
    const r = shopRowRect(W, H, i);
    D.fillRound(ctx, r.x, r.y, r.w, r.h, 10, "rgba(255,255,255,0.045)");
    D.text(ctx, cfg.name, r.x + 14, r.y + 22, "600 15px sans-serif", T.ink);
    D.text(ctx, cfg.desc(lv + (maxed ? 0 : 1)) + (maxed ? "" : "（下一级）"), r.x + 14, r.y + 42, "11px sans-serif", T.dim);
    D.text(ctx, "Lv." + lv + "/" + cfg.max, r.x + 92, r.y + 22, "600 12px sans-serif", T.gold);
    if (maxed) {
      D.text(ctx, "已满级", r.x + r.w - 14, r.y + 33, "600 13px sans-serif", T.dim, "right");
    } else {
      D.fillRound(ctx, r.x + r.w - 76, r.y + 12, 62, 30, 15, afford ? T.gold : "rgba(120,112,96,0.5)");
      D.text(ctx, cost + " 功德", r.x + r.w - 45, r.y + 32, "600 12px sans-serif", "#2A1E12", "center");
    }
  }
  const rb = codexBackRect(W, H);
  D.strokeRound(ctx, rb.x, rb.y, rb.w, rb.h, 20, "rgba(240,200,106,0.5)", 1.2);
  D.text(ctx, "返回", W / 2, rb.y + 26, "600 15px sans-serif", T.gold, "center");
}

function ratingFor(t) {
  if (t >= 900) return "不夜神";
  if (t >= 600) return "灭煞天师";
  if (t >= 300) return "镇夜使";
  if (t >= 120) return "夜巡人";
  return "守夜学徒";
}
function drawOver(ctx, W, H, best, newAch, meritGain, meritTotal, adsState) {
  ctx.fillStyle = "rgba(6,8,12,0.9)";
  ctx.fillRect(0, 0, W, H);
  D.text(ctx, "夜巡结束", W / 2, H / 2 - 70, "600 30px sans-serif", T.cinnabar, "center");
  D.text(ctx, "撑过 " + fmtTime(S.t), W / 2, H / 2 - 20, "600 20px sans-serif", T.ink, "center");
  D.text(ctx, "等级 Lv." + S.level + "  ·  击杀 " + S.kills + (S.comboBest >= 10 ? "  ·  最高 " + S.comboBest + " 连击" : ""), W / 2, H / 2 + 10, "14px sans-serif", T.dim, "center");
  D.text(ctx, "评级 · " + ratingFor(S.t), W / 2, H / 2 + 32, "600 13px sans-serif", T.gold, "center");
  if (best && best.t > 0) {
    D.text(ctx, "最佳  撑过 " + fmtTime(best.t) + " · 击杀 " + best.kills, W / 2, H / 2 + 52, "12px sans-serif", T.dim, "center");
  }
  if (meritGain != null) {
    D.text(ctx, "本局功德 +" + meritGain + "（共有 " + meritTotal + "，去功德阁强化）", W / 2, H / 2 + 72, "12px sans-serif", T.jade, "center");
  }
  // 广告按钮行（仅广告位启用时出现）：看广告复活 / 功德双倍
  if (adsState && (adsState.revive || adsState.double)) {
    const labels = [
      adsState.revive ? "看广告复活" : "",
      adsState.doubled ? "功德已双倍" : (adsState.double ? "看广告 · 功德×2" : ""),
    ];
    for (let i = 0; i < 2; i++) {
      if (!labels[i]) continue;
      const r = overAdRect(W, H, i);
      const off = (i === 1 && adsState.doubled);
      D.fillRound(ctx, r.x, r.y, r.w, r.h, 19, off ? "rgba(120,112,96,0.5)" : "rgba(240,200,106,0.16)");
      D.strokeRound(ctx, r.x, r.y, r.w, r.h, 19, "rgba(240,200,106,0.65)", 1.2);
      D.text(ctx, labels[i], r.x + r.w / 2, r.y + 25, "600 13px sans-serif", off ? T.dim : T.gold, "center");
    }
  }
  const r1 = overRestartRect(W, H);
  D.fillRound(ctx, r1.x, r1.y, r1.w, r1.h, 14, T.gold);
  D.text(ctx, "再来一次", W / 2, r1.y + 31, "600 18px sans-serif", "#2A1E12", "center");
  const r2 = overMenuRect(W, H);
  D.strokeRound(ctx, r2.x, r2.y, r2.w, r2.h, 14, "rgba(240,200,106,0.5)", 1.5);
  D.text(ctx, "返回主页", W / 2, r2.y + 28, "600 15px sans-serif", T.gold, "center");
  if (newAch && newAch.length) {
    D.text(ctx, "新成就：" + newAch.join(" · "), W / 2, r2.y + r2.h + 24, "600 12px sans-serif", T.cinnabar, "center");
  }
}

// ── 图标图：优先用 images/icons 下的 PNG
const ICONS = {};
let iconInited = false;
function initIcons() {
  if (iconInited) return;
  iconInited = true;
  if (typeof wx === "undefined" || !wx.createImage) return;
  const ids = ["sword", "orbit", "fire", "storm", "dart", "coin", "field", "claw", "chain", "puppet", "bell",
               "pull", "speed", "heart", "focus", "leech", "crit", "armor", "greed", "haste", "dodge"];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    try {
      const img = wx.createImage();
      img.onload = function () { ICONS[id] = img; };
      img.src = "images/icons/" + id + ".png";
      if (img.width > 0) ICONS[id] = img;
    } catch (e) {}
  }
}
function drawIconImg(ctx, id, x, y, s) {
  initIcons();
  const im = ICONS[id];
  if (!im || !im.width) return false;
  ctx.drawImage(im, x, y, s, s);
  return true;
}

// ── 技能小图标（兜底矢量）
function iconSword(ctx, s, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(s * 0.22, s * 0.78); ctx.lineTo(s * 0.76, s * 0.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.30, s * 0.58); ctx.lineTo(s * 0.50, s * 0.78);
  ctx.stroke();
}
function iconOrbit(ctx, s, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(s / 2 + s * 0.26, s / 2, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
}
function iconFire(ctx, s, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.18);
  ctx.quadraticCurveTo(s * 0.78, s * 0.5, s * 0.62, s * 0.8);
  ctx.quadraticCurveTo(s * 0.5, s * 0.9, s * 0.38, s * 0.8);
  ctx.quadraticCurveTo(s * 0.22, s * 0.5, s * 0.5, s * 0.18);
  ctx.fill();
}
function iconStorm(ctx, s, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(s * 0.58, s * 0.14);
  ctx.lineTo(s * 0.32, s * 0.55);
  ctx.lineTo(s * 0.48, s * 0.55);
  ctx.lineTo(s * 0.40, s * 0.86);
  ctx.lineTo(s * 0.70, s * 0.44);
  ctx.lineTo(s * 0.52, s * 0.44);
  ctx.closePath();
  ctx.fill();
}
function iconChain(ctx, s, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(s * 0.16, s * 0.72);
  ctx.lineTo(s * 0.38, s * 0.42);
  ctx.lineTo(s * 0.56, s * 0.62);
  ctx.lineTo(s * 0.82, s * 0.28);
  ctx.stroke();
  ctx.fillStyle = col;
  const pts = [[0.16, 0.72], [0.38, 0.42], [0.56, 0.62], [0.82, 0.28]];
  for (let i = 0; i < pts.length; i++) {
    ctx.beginPath();
    ctx.arc(s * pts[i][0], s * pts[i][1], s * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}
function iconPuppet(ctx, s, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.26, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.38, s * 0.42);
  ctx.lineTo(s * 0.62, s * 0.42);
  ctx.lineTo(s * 0.70, s * 0.84);
  ctx.lineTo(s * 0.30, s * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#D8543F";
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.moveTo(s * 0.34, s * 0.55);
  ctx.lineTo(s * 0.66, s * 0.55);
  ctx.stroke();
}
function iconBell(ctx, s, col) {
  // 铃铛：圆顶 + 铃身 + 铃口
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.30, s * 0.10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.36);
  ctx.quadraticCurveTo(s * 0.78, s * 0.44, s * 0.76, s * 0.68);
  ctx.lineTo(s * 0.84, s * 0.78);
  ctx.lineTo(s * 0.16, s * 0.78);
  ctx.lineTo(s * 0.24, s * 0.68);
  ctx.quadraticCurveTo(s * 0.22, s * 0.44, s * 0.5, s * 0.36);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.86, s * 0.07, 0, Math.PI * 2);
  ctx.fill();
}
function iconPassive(ctx, s, col, id) {
  ctx.fillStyle = col;
  ctx.beginPath();
  if (id === "heart") {
    ctx.arc(s * 0.38, s * 0.40, s * 0.16, 0, Math.PI * 2);
    ctx.arc(s * 0.62, s * 0.40, s * 0.16, 0, Math.PI * 2);
    ctx.moveTo(s * 0.22, s * 0.44);
    ctx.lineTo(s * 0.5, s * 0.82);
    ctx.lineTo(s * 0.78, s * 0.44);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.arc(s / 2, s / 2, s * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

const SKILL_COL = {
  sword: "#F0C86A", orbit: "#7CD4B4", fire: "#F0845A", storm: "#B79BFF",
  dart: "#E8DCC0", coin: "#D9B44A", field: "#7FA8D8", claw: "#C2503E",
  chain: "#7FB2FF", puppet: "#F2E3C6", bell: "#E0A458",
  pull: "#8BE7CD", speed: "#99D3ED", heart: "#F59F9A", focus: "#EFD18F",
  leech: "#E0576F", crit: "#FF9A5A", armor: "#9FB3C8", greed: "#EED46B", haste: "#A8E6CF",
  dodge: "#9AE6B4",
};
const SKILL_NAME = {
  sword: "剑", orbit: "环", fire: "火", storm: "雷",
  pull: "引", speed: "疾", heart: "心", focus: "神",
};

// 技能栏缓存：图标和等级只在变化时重画，冷却环单独叠
let skillCache = null, skillKey = "";

// 底部技能栏：武器一行、被动一行
function drawSkillBar(ctx, W, H) {
  const wk = ["sword", "orbit", "fire", "storm", "dart", "coin", "field", "claw", "chain", "puppet", "bell"];
  const pk = ["pull", "speed", "heart", "focus", "leech", "crit", "armor", "greed", "haste", "dodge"];

  const row1 = [];
  for (let i = 0; i < wk.length; i++) if (S.weapons[wk[i]] > 0) row1.push({ id: wk[i], lv: S.weapons[wk[i]] });
  const row2 = [];
  for (let i = 0; i < pk.length; i++) if (S.passives[pk[i]] > 0) row2.push({ id: pk[i], lv: S.passives[pk[i]] });
  if (!row1.length && !row2.length) return;

  const CDMAP = {
    sword: ["swordCd", "sword"], fire: ["fireCd", "fire"], storm: ["stormCd", "storm"],
    dart: ["dartCd", "dart"], coin: ["coinCd", "coin"], field: ["fieldCd", "field"],
    claw: ["clawCd", "claw"], chain: ["chainCd", "chain"], puppet: ["puppetCd", "puppet"],
    bell: ["bellCd", "bell"],
  };

  // 静态部分（图标/边框/等级）只在变了才重画
  const key = row1.map(function (r) { return r.id + r.lv; }).join(",") + "|" +
              row2.map(function (r) { return r.id + r.lv; }).join(",") + "|" + W;
  const cacheH = 74;

  if (!skillCache || key !== skillKey) {
    if (typeof wx !== "undefined" && wx.createCanvas) {
      if (!skillCache) skillCache = wx.createCanvas();
      skillCache.width = W;
      skillCache.height = cacheH;
      const g = skillCache.getContext("2d");
      g.clearRect(0, 0, W, cacheH);
      paintSkillRows(g, W, H, row1, row2, H - 106);
      skillKey = key;
    }
  }

  const baseY = H - 62;
  if (skillCache) {
    ctx.drawImage(skillCache, 0, baseY - 44);
  } else {
    paintSkillRows(ctx, W, H, row1, row2, 0);
  }

  // 冷却环与闪光（每帧变，实时叠）
  function overlay(list, y, box) {
    if (!list.length) return;
    const gap = 5;
    const totalW = list.length * box + (list.length - 1) * gap;
    const startX = (W - totalW) / 2;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const x = startX + i * (box + gap);
      const col = SKILL_COL[it.id] || "#F0C86A";
      let cdP = 1;
      const pair = CDMAP[it.id];
      if (pair && B[pair[1]]) cdP = 1 - Math.max(0, S[pair[0]] || 0) / B[pair[1]].cd;
      cdP = Math.max(0, Math.min(1, cdP));
      if (cdP < 0.999) {
        ctx.beginPath();
        ctx.arc(x + box / 2, y + box / 2, box / 2 + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdP);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      const fl = S.flash && S.flash[it.id];
      if (fl > 0) {
        D.fillRound(ctx, x - 1, y - 1, box + 2, box + 2, 8, "rgba(255,255,255," + (fl / 0.28 * 0.3) + ")");
      }
    }
  }
  const relY1 = row2.length ? baseY - 32 : baseY;
  overlay(row1, relY1, 30);
  if (row2.length) overlay(row2, baseY, 24);
}

// 把技能图标画到目标 ctx（缓存和直接绘制共用）
// oy = 目标画布顶部在屏幕上的 y（缓存画布贴在 H-106 处，所以缓存绘制时 oy=H-106）
function paintSkillRows(ctx, W, H, row1, row2, oy) {
  oy = oy || 0;
  function drawRow(list, y, box) {
    if (!list.length) return;
    const gap = 5;
    const totalW = list.length * box + (list.length - 1) * gap;
    const startX = (W - totalW) / 2;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const x = startX + i * (box + gap);
      const col = SKILL_COL[it.id] || "#F0C86A";
      D.fillRound(ctx, x, y, box, box, 7, "rgba(12,16,22,0.85)");
      D.strokeRound(ctx, x, y, box, box, 7, col + "88", 1);
      const pad = box > 28 ? 5 : 3;
      if (!drawIconImg(ctx, it.id, x + pad, y + pad, box - pad * 2)) {
        ctx.save();
        ctx.translate(x + 3, y + 3);
        if (it.id === "sword") iconSword(ctx, box - 6, col);
        else if (it.id === "orbit") iconOrbit(ctx, box - 6, col);
        else if (it.id === "fire") iconFire(ctx, box - 6, col);
        else if (it.id === "storm") iconStorm(ctx, box - 6, col);
        else if (it.id === "bell") iconBell(ctx, box - 6, col);
        else iconPassive(ctx, box - 6, col, it.id);
        ctx.restore();
      }
      D.text(ctx, it.lv, x + box - 3, y + box - 3, "600 " + (box > 28 ? 9 : 8) + "px sans-serif", col, "right");
    }
  }
  const baseY = H - 62 - oy;
  drawRow(row1, row2.length ? baseY - 32 : baseY, 30);
  if (row2.length) drawRow(row2, baseY, 24);
}

module.exports = { drawHud, drawJoystick, drawLevelup, drawOver, drawMenu, menuStartRect, menuDiffRect, menuSubRect, DIFF_KEYS, overRestartRect, overMenuRect, overAdRect, drawPause, drawPauseBtn, pauseBtnRect, pauseRect, drawCodex, codexTabRect, codexBackRect, ratingFor, levelupRect, levelupRerollRect, fmtTime, drawSkillBar, iconSword, iconOrbit, iconFire, iconStorm, iconChain, iconPuppet, iconBell, iconPassive, SKILL_COL, drawShop, shopRowRect, META_KEYS };