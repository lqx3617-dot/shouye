// ============================================================
//  纸符守夜 · 无尽夜巡（微信小游戏）
//  摇杆走位 + 自动攻击 + 三选一
// ============================================================
// vConsole 会在真机上拖慢一半帧率，只在需要排查时打开
wx.setEnableDebug({ enableDebug: false });

const info = (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()) || {};
const W = info.windowWidth || 375;
const H = info.windowHeight || 667;
const DPR = Math.min(info.pixelRatio || 2, 3);
const SAFE_TOP = Math.max(40, (info.safeArea && info.safeArea.top) || 24);

const canvas = wx.createCanvas();
canvas.width = Math.floor(W * DPR);
canvas.height = Math.floor(H * DPR);
const ctx = canvas.getContext("2d");
ctx.scale(DPR, DPR);

const T = require("./config/theme.js");
const B = require("./config/balance.js");
const session = require("./js/core/session.js");
const levelup = require("./js/core/levelup.js");
const renderer = require("./js/ui/render.js");
const hud = require("./js/ui/hud.js");
const sprite = require("./js/ui/sprite.js");
const audio = require("./js/audio.js");
const ads = require("./js/ads.js");
ads.init(W, H);
const D = require("./js/ui/draw.js");
const S = session.S;

let phase = "menu";          // menu | play | levelup | pause | over | codex | rank
let options = [];
const joy = { active: false, ox: 0, oy: 0, x: 0, y: 0 };
let muted = false;
let codexTab = 0;

// ── 本地存档：难度、各难度最佳纪录、成就
function load(key, fallback) {
  try { const v = wx.getStorageSync(key); return v || fallback; } catch (e) { return fallback; }
}
function save(key, val) { try { wx.setStorageSync(key, val); } catch (e) {} }

let diff = load("shouye_diff", "normal");
if (!["easy", "normal", "hard"].includes(diff)) diff = "normal";
let bests = load("shouye_bests", null);
if (!bests) {
  bests = {};
  const old = load("shouye_best", null);
  if (old && old.t) bests.normal = old;
}
function bestFor(d) { return bests[d] || { t: 0, kills: 0, level: 0 }; }

let bestSaved = false;
function saveBest() {
  if (bestSaved) return;
  bestSaved = true;
  const d = S.diff;
  if (S.t > bestFor(d).t) {
    bests[d] = { t: Math.floor(S.t), kills: S.kills, level: S.level };
    save("shouye_bests", bests);
  }
  // 排行榜用的云存储分数（好友榜按存活秒数排）
  try {
    wx.setUserCloudStorage({ KVDataList: [{ key: "shouye_score", value: JSON.stringify({ score: Math.floor(S.t), kills: S.kills }) }] });
  } catch (e) {}
}

// ── 功德与功德阁（局外永久强化，跨局保留）
let merit = load("shouye_merit", 0);
let meritTotal = load("shouye_merit_total", 0);   // 累计获得（成就用）
let meta = load("shouye_meta", {});
let lastMeritGain = 0;
let meritSaved = false;
let meritGranted = 0;      // 本局已发放的功德（广告复活后二次结算只补差额）
let adReviveUsed = false;  // 本局是否用过看广告复活
let adDoubled = false;     // 本局结算是否已用看广告双倍功德
function metaLevelSum() {
  let n = 0;
  for (const k in meta) n += meta[k] || 0;
  return n;
}
function settleMerit() {
  // 可重复调用：广告复活后二次阵亡会再结算一次，只补与上次的差额，不重复发
  lastMeritGain = Math.floor(S.kills / 8) + Math.floor(S.t / 20) + (S.bossKills + S.boss2Kills + S.boss3Kills) * 20 + S.level * 3 + S.shrinesLit * 10 + S.bounties * 15;
  const dm = (B.diffs[S.diff] && B.diffs[S.diff].merit) || 1;   // 难度功德系数：休闲 0.8 / 正常 1 / 噩梦 1.5
  lastMeritGain = Math.floor(lastMeritGain * dm);
  const delta = Math.max(0, lastMeritGain - meritGranted);
  if (delta > 0) {
    merit += delta;
    meritTotal += delta;
    meritGranted = lastMeritGain;
    save("shouye_merit", merit);
    save("shouye_merit_total", meritTotal);
  }
  meritSaved = true;
}
session.setMeta(meta);

// ── 成就
const ACHS = [
  { id: "boss1", name: "初斩鬼王", desc: "单局击杀 1 只鬼王", test: () => (S.bossKills + S.boss2Kills + S.boss3Kills) >= 1 },
  { id: "boss3", name: "连斩鬼王", desc: "单局击杀 3 只鬼王", test: () => (S.bossKills + S.boss2Kills + S.boss3Kills) >= 3 },
  { id: "wave5", name: "五更不熄", desc: "撑过第 5 更", test: () => S.t >= 300 },
  { id: "wave10", name: "十更镇夜", desc: "撑过第 10 更", test: () => S.t >= 600 },
  { id: "kills1000", name: "千人斩", desc: "单局击杀 1000", test: () => S.kills >= 1000 },
  { id: "kills3000", name: "横扫千军", desc: "单局击杀 3000", test: () => S.kills >= 3000 },
  { id: "level30", name: "满级宗师", desc: "单局升到 30 级", test: () => S.level >= 30 },
  { id: "elite2", name: "精英猎手", desc: "单局击杀 2 只精英", test: () => S.eliteKills >= 2 },
  { id: "hard300", name: "噩梦行者", desc: "噩梦难度撑过 5 分钟", test: () => S.diff === "hard" && S.t >= 300 },
  { id: "combo100", name: "百连斩", desc: "单局打出 100 连击", test: () => S.comboBest >= 100 },
  { id: "evo1", name: "法器进化", desc: "让一件武器进化", test: () => Object.keys(S.evo).length >= 1 },
  { id: "shrine3", name: "香火鼎盛", desc: "单局点亮 3 座香炉", test: () => S.shrinesLit >= 3 },
  { id: "merit500", name: "功德无量", desc: "累计获得 500 功德", test: () => meritTotal >= 500 },
  { id: "boss2", name: "九尾授首", desc: "击杀九尾狐王", test: () => S.boss2Kills >= 1 },
  { id: "twokings", name: "双王同灭", desc: "单局内击杀两位鬼王", test: () => S.bossKills >= 1 && S.boss2Kills >= 1 },
  { id: "dragon1", name: "蛟龙授首", desc: "击杀蛟龙", test: () => S.boss3Kills >= 1 },
  { id: "threekings", name: "三王同灭", desc: "单局内击杀三位鬼王", test: () => S.bossKills >= 1 && S.boss2Kills >= 1 && S.boss3Kills >= 1 },
  { id: "bounty3", name: "悬赏猎手", desc: "单局完成 3 次夜猎悬赏", test: () => S.bounties >= 3 },
  { id: "revive1", name: "金身不灭", desc: "靠不灭金身复活一次", test: () => !!S.revived },
  { id: "meta6", name: "轮回修行", desc: "功德阁强化总数达到 6 级", test: () => metaLevelSum() >= 6 },
];
let achSet = load("shouye_ach", {});
let newAch = [];
function checkAch() {
  newAch = [];
  for (const a of ACHS) {
    if (!achSet[a.id] && a.test()) {
      achSet[a.id] = 1;
      newAch.push(a.name);
    }
  }
  if (newAch.length) save("shouye_ach", achSet);
}
function achList() {
  return ACHS.map(a => ({ name: a.name, desc: a.desc, got: !!achSet[a.id] }));
}
function achUnlocked() { return Object.keys(achSet).length; }

// ── 每日挑战：规则按日期轮换
const DAILY_NAMES = ["", "纸狐之夜", "双倍经验", "鬼王连战", "疾行之夜", "血月之夜", "宝箱雨"];
function todayRule() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const doy = Math.floor((now - start) / 86400000);
  return (doy % 6) + 1;
}

function startGame(dailyRule) {
  if (!sprite.progress().ready) return;   // 贴图没加载齐不开局，免得先看到一层没贴图的平色地图
  session.setMeta(meta);
  session.reset(diff, dailyRule || 0);
  bestSaved = false;
  meritSaved = false;
  meritGranted = 0;
  adReviveUsed = false;
  adDoubled = false;
  newAch = [];
  joy.active = false;
  phase = "play";
  audio.ready();
}

// ── 好友排行榜（开放数据域）
let odc = null, sharedCanvas = null;
function openRank() {
  phase = "rank";
  try {
    odc = wx.getOpenDataContext();
    sharedCanvas = odc.canvas;
    sharedCanvas.width = W;
    sharedCanvas.height = H;
    odc.postMessage({ type: "showRank" });
  } catch (e) { odc = null; sharedCanvas = null; }
}
function drawRank(ctx) {
  ctx.fillStyle = "#0A0D12";
  ctx.fillRect(0, 0, W, H);
  if (sharedCanvas) {
    ctx.drawImage(sharedCanvas, 0, 0, W, H);
  } else {
    ctx.fillStyle = "#E8E3D6";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("排行榜加载失败", W / 2, H / 2);
  }
  const rb = hud.codexBackRect(W, H);
  ctx.fillStyle = "rgba(240,200,106,0.15)";
  ctx.fillRect(rb.x, rb.y, rb.w, rb.h);
  ctx.strokeStyle = "rgba(240,200,106,0.6)";
  ctx.strokeRect(rb.x, rb.y, rb.w, rb.h);
  ctx.fillStyle = "#F0C86A";
  ctx.font = "600 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("返回", W / 2, rb.y + 26);
}

session.reset(diff, 0);

// 切后台自动暂停
wx.onHide(function () {
  if (phase === "play") { phase = "pause"; joy.active = false; }
});

function input() {
  if (!joy.active) return { dx: 0, dy: 0 };
  let dx = joy.x - joy.ox, dy = joy.y - joy.oy;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { dx: 0, dy: 0 };
  const k = Math.min(1, d / 44) / d;
  return { dx: dx * k, dy: dy * k };
}

wx.onTouchStart(function (e) {
  const t = e.touches[0];
  if (!t) return;
  const x = t.clientX, y = t.clientY;

  if (phase === "menu") {
    // 难度切换
    for (let i = 0; i < 3; i++) {
      const rd = hud.menuDiffRect(W, H, i);
      if (x >= rd.x && x <= rd.x + rd.w && y >= rd.y && y <= rd.y + rd.h) {
        diff = hud.DIFF_KEYS[i];
        save("shouye_diff", diff);
        return;
      }
    }
    // 功能入口：图鉴 / 每日挑战 / 排行榜 / 功德阁
    for (let i = 0; i < 4; i++) {
      const rs = hud.menuSubRect(W, H, i);
      if (x >= rs.x && x <= rs.x + rs.w && y >= rs.y && y <= rs.y + rs.h) {
        if (i === 0) { codexTab = 0; phase = "codex"; }
        else if (i === 1) startGame(todayRule());
        else if (i === 2) openRank();
        else phase = "shop";
        return;
      }
    }
    const r = hud.menuStartRect(W, H);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) startGame(0);
    return;
  }

  if (phase === "codex") {
    for (let i = 0; i < 4; i++) {
      const rt = hud.codexTabRect(W, H, i);
      if (x >= rt.x && x <= rt.x + rt.w && y >= rt.y && y <= rt.y + rt.h) { codexTab = i; return; }
    }
    const rb = hud.codexBackRect(W, H);
    if (x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) phase = "menu";
    return;
  }

  if (phase === "shop") {
    for (let i = 0; i < hud.META_KEYS.length; i++) {
      const rr = hud.shopRowRect(W, H, i);
      if (x >= rr.x && x <= rr.x + rr.w && y >= rr.y && y <= rr.y + rr.h) {
        const k = hud.META_KEYS[i];
        const cfg = B.meta[k];
        const lv = meta[k] || 0;
        if (lv < cfg.max) {
          const cost = cfg.cost(lv);
          if (merit >= cost) {
            merit -= cost;
            meta[k] = lv + 1;
            save("shouye_merit", merit);
            save("shouye_meta", meta);
            session.setMeta(meta);
            audio.buy();
          } else {
            audio.leave();
          }
        }
        return;
      }
    }
    const rb = hud.codexBackRect(W, H);
    if (x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) phase = "menu";
    return;
  }

  if (phase === "rank") {
    const rb = hud.codexBackRect(W, H);
    if (x >= rb.x && x <= rb.x + rb.w && y >= rb.y && y <= rb.y + rb.h) {
      phase = "menu";
      if (odc) odc.postMessage({ type: "hide" });
    }
    return;
  }

  if (phase === "pause") {
    for (let i = 0; i < 4; i++) {
      const rp = hud.pauseRect(W, H, i);
      if (x >= rp.x && x <= rp.x + rp.w && y >= rp.y && y <= rp.y + rp.h) {
        if (i === 0) phase = "play";
        else if (i === 1) startGame(S.daily);
        else if (i === 2) muted = audio.toggle();
        else { session.reset(diff, 0); phase = "menu"; }
        return;
      }
    }
    return;
  }

  if (phase === "over") {
    // 广告按钮（仅广告位启用时）：看广告复活 / 功德双倍
    if (ads.hasRewarded() && !adReviveUsed) {
      const ra = hud.overAdRect(W, H, 0);
      if (x >= ra.x && x <= ra.x + ra.w && y >= ra.y && y <= ra.y + ra.h) {
        ads.showRewarded(function (ok) {
          if (ok && session.reviveFromAd()) {
            adReviveUsed = true;
            bestSaved = false;   // 复活后若打出更好成绩，允许再次刷新纪录
            phase = "play";
            audio.levelup();
          }
        });
        return;
      }
    }
    if (ads.hasRewarded() && !adDoubled) {
      const rd2 = hud.overAdRect(W, H, 1);
      if (x >= rd2.x && x <= rd2.x + rd2.w && y >= rd2.y && y <= rd2.y + rd2.h) {
        ads.showRewarded(function (ok) {
          if (ok && !adDoubled) {
            adDoubled = true;
            merit += lastMeritGain;
            meritTotal += lastMeritGain;
            save("shouye_merit", merit);
            save("shouye_merit_total", meritTotal);
            audio.levelup();
          }
        });
        return;
      }
    }
    const r1 = hud.overRestartRect(W, H);
    if (x >= r1.x && x <= r1.x + r1.w && y >= r1.y && y <= r1.y + r1.h) {
      startGame(S.daily);
      return;
    }
    const r2 = hud.overMenuRect(W, H);
    if (x >= r2.x && x <= r2.x + r2.w && y >= r2.y && y <= r2.y + r2.h) {
      session.reset(diff, 0);
      phase = "menu";
      ads.showInterstitial();   // 回主菜单时插屏（模块内 3 分钟限频，未填 ID 自动跳过）
    }
    return;
  }

  if (phase === "levelup") {
    // 换一批：每局 3 次免费刷新；用完后可看广告再刷（广告位启用时）
    const rr = hud.levelupRerollRect(W, H);
    if (x >= rr.x && x <= rr.x + rr.w && y >= rr.y && y <= rr.y + rr.h) {
      if ((S.rerolls || 0) > 0) {
        S.rerolls--;
        options = levelup.roll().map(function (o) { o.label = levelup.label(o); return o; });
        audio.coin(false);
        return;
      }
      if (ads.hasRewarded()) {
        ads.showRewarded(function (ok) {
          if (ok) {
            options = levelup.roll().map(function (o) { o.label = levelup.label(o); return o; });
            audio.coin(false);
          }
        });
        return;
      }
    }
    for (let i = 0; i < options.length; i++) {
      const r = hud.levelupRect(W, H, i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        levelup.apply(options[i]);
        S.pendingLevels = Math.max(0, S.pendingLevels - 1);
        audio.coin(true);
        if (S.pendingLevels > 0) {
          options = levelup.roll().map(function (o) { o.label = levelup.label(o); return o; });
        } else {
          phase = "play";
        }
        return;
      }
    }
    return;
  }

  // 右下角暂停键（先于摇杆判定）
  if (phase === "play") {
    const pb = hud.pauseBtnRect(W, H);
    if (x >= pb.x - 6 && x <= pb.x + pb.w + 6 && y >= pb.y - 6 && y <= pb.y + pb.h + 6) {
      phase = "pause";
      joy.active = false;
      return;
    }
  }

  // 游戏中：左半屏任意位置按下 = 摇杆
  if (x < W * 0.6) {
    joy.active = true;
    joy.ox = x; joy.oy = y;
    joy.x = x; joy.y = y;
  }
});

wx.onTouchMove(function (e) {
  if (!joy.active) return;
  const t = e.touches[0];
  if (!t) return;
  joy.x = t.clientX;
  joy.y = t.clientY;
});

wx.onTouchEnd(function () {
  joy.active = false;
});

function handleEvents() {
  const evs = session.consumeEvents();
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    if (ev.type === "slashAt") {
      renderer.addSlash(S.player.x, S.player.y, ev.x, ev.y);
      audio.hit();
    } else if (ev.type === "slash") {
      audio.swing();
    } else if (ev.type === "hurt") {
      audio.leave();
      if (wx.vibrateShort) wx.vibrateShort({ type: "light" });
    } else if (ev.type === "kill") {
      audio.kill();   // 模块内有节流，密集击杀也不会吵
    } else if (ev.type === "thunder") {
      audio.thunder();
    } else if (ev.type === "boom") {
      audio.boom();
    } else if (ev.type === "boss") {
      audio.ready();
    } else if (ev.type === "wave") {
      audio.serve();
    } else if (ev.type === "bossDown") {
      audio.coin(true);
    } else if (ev.type === "bountyDown") {
      audio.coin(true);
    } else if (ev.type === "levelup") {
      audio.buy();
    } else if (ev.type === "pickup") {
      if (ev.kind === "chest") audio.levelup(); else audio.coin(true);
    } else if (ev.type === "shrineDone" || ev.type === "fury") {
      audio.levelup();
    } else if (ev.type === "explode") {
      audio.boom();
    } else if (ev.type === "bell") {
      audio.bell();
    } else if (ev.type === "revive") {
      audio.levelup();
    } else if (ev.type === "dodge") {
      audio.swing();
    } else if (ev.type === "bossRage") {
      audio.ready();
    } else if (ev.type === "over") {
      audio.leave();
    }
  }
}

let last = Date.now();
let acc = 0;
const STEP = 1 / 60;
let errLogAt = 0;

function loop() {
  // 先排下一帧再干活：这样任何一帧画错/算错都只丢一帧，永远不会把游戏卡死
  requestAnimationFrame(loop);
  try {
    frame();
  } catch (err) {
    const now = Date.now();
    if (now - errLogAt > 5000) { errLogAt = now; console.error("frame error:", err && err.message); }
  }
}

function frame() {
  const now = Date.now();
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;

  if (phase === "play") {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 6) {
      session.update(STEP, input());
      acc -= STEP;
    }
    handleEvents();

    if (S.pendingLevels > 0) {
      options = levelup.roll().map(function (o) { o.label = levelup.label(o); return o; });
      phase = "levelup";
    }
    if (S.over) { phase = "over"; saveBest(); settleMerit(); checkAch(); }
  }

  // 渲染
  ctx.clearRect(0, 0, W, H);
  ads.syncBanner(phase === "menu");   // 横幅只挂主菜单（未填 ID 时无操作）
  renderer.render(ctx, W, H, dt);
  if (phase === "menu") {
    hud.drawMenu(ctx, W, H, {
      best: bestFor(diff), diff: diff, dailyName: DAILY_NAMES[todayRule()],
      achUnlocked: achUnlocked(), achTotal: ACHS.length, merit: merit,
    });
  } else if (phase === "codex") {
    hud.drawCodex(ctx, W, H, codexTab, achList());
  } else if (phase === "shop") {
    hud.drawShop(ctx, W, H, merit, meta);
  } else if (phase === "rank") {
    drawRank(ctx);
  } else {
    hud.drawHud(ctx, W, H, SAFE_TOP);
    hud.drawSkillBar(ctx, W, H);
    hud.drawJoystick(ctx, joy);
    if (phase === "play") hud.drawPauseBtn(ctx, W, H);
    if (phase === "levelup") hud.drawLevelup(ctx, W, H, options);
    if (phase === "pause") hud.drawPause(ctx, W, H, muted);
    if (phase === "over") hud.drawOver(ctx, W, H, bestFor(S.diff), newAch, lastMeritGain, merit, {
      revive: ads.hasRewarded() && !adReviveUsed,
      double: ads.hasRewarded(),
      doubled: adDoubled,
    });
  }
}

loop();