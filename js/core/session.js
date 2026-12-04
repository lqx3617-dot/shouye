// 守夜核心：玩家 / 敌人 / 武器 / 经验 / 波次
const B = require("../../config/balance.js");

// 鬼王轮换顺序：烬角鬼王 → 九尾狐王 → 蛟龙，轮流现身
const BOSS_KINDS = ["boss", "boss2", "boss3"];

// 功德阁的局外永久强化（game.js 从存档读出后注入；{} = 无强化）
let META = {};
function setMeta(m) { META = m || {}; }
function metaLv(k) { return META[k] || 0; }

const S = {
  t: 0,
  started: false,
  over: false,
  overReason: "",

  player: { x: 0, y: 0, hp: 100, maxHp: 100, speed: 132, invuln: 0, r: 14, faceX: 1, faceY: 0 },
  enemies: [],
  orbs: [],
  nextId: 1,

  weapons: { sword: 0, orbit: 0 },
  passives: { pull: 0, speed: 0, heart: 0, focus: 0, leech: 0, crit: 0, armor: 0, greed: 0, haste: 0, dodge: 0 },
  diff: "normal",       // 难度键名（balance.diffs）
  daily: 0,             // 每日挑战规则号，0 = 普通局
  bossKills: 0,
  boss2Kills: 0,
  boss3Kills: 0,
  bossNum: 0,           // 本局第几只鬼王（按 BOSS_KINDS 轮换；开局随机偏移，三位都有机会先出）
  bossWave: 0,          // 上次出鬼王的更数（防止同一更连出两只）
  bounties: 0,          // 本局完成的夜猎悬赏数
  eliteKills: 0,
  chains: [],           // 锁魂链的链光
  puppets: [],          // 纸傀儡
  eShots: [],           // 敌方火球
  chainCd: 0,
  puppetCd: 0,
  drops: [],            // 地图掉落：血包/宝箱
  packT: 12,            // 下个血包倒计时
  chestT: 30,           // 下个宝箱倒计时
  chestsOpened: 0,
  toast: null,          // 拾取提示 {text, t}
  combo: 0,             // 连击数（3 秒内不断杀就累计）
  comboT: 0,            // 连击剩余窗口
  comboBest: 0,         // 本局最高连击
  furyT: 0,             // 狂怒剩余时间（连击里程碑触发，伤害 +25%）
  windT: 0,             // 疾风符剩余时间（移速 +30%）
  shieldT: 0,           // 金刚罩剩余时间（无敌）
  talismanT: 25,        // 下个符箓掉落倒计时
  shrine: null,         // 当前香炉 {x, y, prog}
  shrineT: 70,          // 下个香炉倒计时
  shrinesLit: 0,        // 本局点亮的香炉数
  evo: {},              // 已进化的武器 {sword: true, ...}
  bless: { dmg: 0, speed: 0, hp: 0, pull: 0 },  // 香炉赐福层数
  bellCd: 0,            // 镇魂铃冷却
  leechCd: 0,           // 吸血触发间隔计时
  rerolls: 3,           // 本局剩余免费刷新次数（升级三选一）
  reviveLeft: 0,        // 本局剩余复活次数（不灭金身）
  revived: false,       // 本局是否复活过
  swordCd: 0,
  orbitAngle: 0,
  fireCd: 0,
  stormCd: 0,
  flash: {},      // 技能释放瞬间的闪光计时
  bursts: [],   // 火环特效
  bolts: [],    // 雷击特效
  shots: [],    // 飞符
  booms: [],    // 铜钱镖
  fields: [],   // 符阵
  claws: [],    // 鬼爪

  level: 1,
  xp: 0,
  xpNeed: 5,
  kills: 0,

  spawnAcc: 0,
  wave: 1,
  waveT: 0,
  bossSpawned: false,
  bossKilled: false,

  pendingLevels: 0,     // 待选的升级次数
  events: [],
  obstacles: [],        // 场景实体（门/树/灯/狮），有碰撞
};

function push(type, extra) { S.events.push(Object.assign({ type: type }, extra || {})); }

function reset(diffKey, dailyRule) {
  S.diff = B.diffs[diffKey] ? diffKey : "normal";
  S.daily = dailyRule || 0;
  S.bossKills = 0;
  S.boss2Kills = 0;
  S.boss3Kills = 0;
  S.bossNum = Math.floor(Math.random() * BOSS_KINDS.length);
  S.bossWave = 0;
  S.bounties = 0;
  S.eliteKills = 0;
  S.chains.length = 0;
  S.puppets.length = 0;
  S.eShots.length = 0;
  S.chainCd = 0;
  S.puppetCd = 0;
  S.drops.length = 0;
  S.packT = 12;
  S.chestT = 30;
  S.chestsOpened = 0;
  S.toast = null;
  S.combo = 0; S.comboT = 0; S.comboBest = 0;
  S.furyT = 0; S.windT = 0; S.shieldT = 0;
  S.talismanT = 25;
  S.shrine = null; S.shrineT = B.shrine.firstAt; S.shrinesLit = 0;
  S.evo = {};
  S.bless = { dmg: 0, speed: 0, hp: 0, pull: 0 };
  S.bellCd = 0;
  S.leechCd = 0;
  S.rerolls = 3;
  S.reviveLeft = metaLv("undying") > 0 ? 1 : 0;
  S.revived = false;
  S.t = 0; S.started = true; S.over = false; S.overReason = "";
  S.player.x = B.worldW / 2;
  S.player.y = B.worldH / 2;
  S.player.maxHp = maxHp();
  S.player.hp = S.player.maxHp;
  S.player.speed = B.playerSpeed;
  S.player.vx = 0;
  S.player.vy = 0;
  S.player.invuln = 0;
  S.enemies.length = 0;
  S.orbs.length = 0;
  S.nextId = 1;
  S.weapons = { sword: 1, orbit: 0, fire: 0, storm: 0, dart: 0, coin: 0, field: 0, claw: 0, chain: 0, puppet: 0, bell: 0 };
  S.bursts.length = 0;
  S.bolts.length = 0;
  S.fireCd = 0;
  S.stormCd = 0;
  S.dartCd = 0;
  S.coinCd = 0;
  S.fieldCd = 0;
  S.clawCd = 0;
  S.shots.length = 0;
  S.booms.length = 0;
  S.fields.length = 0;
  S.claws.length = 0;
  S.flash = {};
  S.passives = {};
  for (const pk in B.passives) S.passives[pk] = 0;   // 必须给每个被动都建键：漏建的键是 undefined，升级池里 undefined < 上限 为 false，永远刷不出来
  S.swordCd = 0;
  S.orbitAngle = 0;
  S.level = 1; S.xp = 0; S.xpNeed = B.xpBase;
  S.kills = 0;
  S.spawnAcc = 0;
  S.wave = 1; S.waveT = 0;
  S.bossSpawned = false; S.bossKilled = false;
  S.pendingLevels = 0;
  S.events.length = 0;
  buildObstacles();
  rebuildColliders();
}

// ── 属性汇总
function diffCfg() { return B.diffs[S.diff] || B.diffs.normal; }
function dmgMul() { return (1 + S.passives.focus * 0.08 + (S.bless.dmg || 0) * 0.10 + metaLv("power") * 0.04) * (S.furyT > 0 ? 1.25 : 1); }
function cdMul() { return 1 / (1 + (S.passives.haste || 0) * 0.08); }
function xpMul() { return (1 + (S.passives.greed || 0) * 0.15 + metaLv("greed2") * 0.05) * (S.daily === 2 ? 2 : 1) * (S.daily === 5 ? 1.5 : 1); }
function dmgTakenMul() { return 1 - (S.passives.armor || 0) * 0.10; }
function rollCrit() { return Math.random() < (S.passives.crit || 0) * 0.10; }
function pickupR() { return B.pickupR + S.passives.pull * 34 + (S.bless.pull || 0) * 40; }
function moveSpeed() { return B.playerSpeed * (1 + S.passives.speed * 0.10) * (1 + metaLv("swift") * 0.03) * (S.daily === 4 ? 1.25 : 1) * (S.windT > 0 ? 1.3 : 1) * (1 + (S.bless.speed || 0) * 0.12); }
function maxHp() { return B.playerHp + S.passives.heart * 20 + (S.bless.hp || 0) * 20 + metaLv("body") * 10; }

// ── 场景实体：固定种子生成，有碰撞体积
function buildObstacles() {
  S.obstacles.length = 0;
  let seed = 20241207;
  function rnd() {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  }
  const W = B.worldW, H = B.worldH;
  const cx = W / 2, cy = H / 2;
  const inner = Math.min(W, H) * 0.30;   // 中心庭院半径

  // ── 南北两道牌坊，当"入口"
  S.obstacles.push({ kind: "gate", x: cx, y: 170, r: 0, pillar: true, flip: false });
  S.obstacles.push({ kind: "gate", x: cx, y: H - 170, r: 0, pillar: true, flip: true });

  // ── 中心庭院：石狮成对把门，石灯沿中轴
  S.obstacles.push({ kind: "lion", x: cx - 200, y: 340, r: 40, s: 0.9, flip: false });
  S.obstacles.push({ kind: "lion", x: cx + 200, y: 340, r: 40, s: 0.9, flip: true });
  S.obstacles.push({ kind: "lion", x: cx - 200, y: H - 340, r: 40, s: 0.9, flip: false });
  S.obstacles.push({ kind: "lion", x: cx + 200, y: H - 340, r: 40, s: 0.9, flip: true });
  for (let i = -1; i <= 1; i += 2) {
    S.obstacles.push({ kind: "lantern", x: cx + i * 120, y: cy - 260, r: 30, s: 0.85 });
    S.obstacles.push({ kind: "lantern", x: cx + i * 120, y: cy + 260, r: 30, s: 0.85 });
  }

  // ── 庭院内零星石灯（稀疏，不挡路）
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    const d = inner * (0.55 + rnd() * 0.4);
    const kind2 = rnd() > 0.5 ? "lantern" : "lion";
    S.obstacles.push({
      kind: kind2,
      x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d,
      r: kind2 === "lion" ? 40 : 30, s: 0.7 + rnd() * 0.2, flip: rnd() > 0.5,
    });
  }

  // ── 外圈林地：按扇区分层撒点（纯随机容易一侧密一侧空），再给四角各补一棵
  const MAPLES = 34;
  for (let i = 0; i < MAPLES; i++) {
    const a = ((i + rnd() * 0.7) / MAPLES) * Math.PI * 2;
    const d = inner * (1.2 + rnd() * 1.3);
    // 超出世界的不丢弃，钳回边界内侧（不然对角方向全被跳过，林带缺口）
    const x = clamp(cx + Math.cos(a) * d, 90, W - 90);
    const y = clamp(cy + Math.sin(a) * d, 90, H - 90);
    S.obstacles.push({ kind: "maple", x: x, y: y, r: 22, s: 0.6 + rnd() * 0.3, flip: rnd() > 0.5 });
  }
  const cornerOff = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let i = 0; i < 4; i++) {
    const x = cx + cornerOff[i][0] * (W / 2 - 250 - rnd() * 90);
    const y = cy + cornerOff[i][1] * (H / 2 - 250 - rnd() * 90);
    S.obstacles.push({ kind: "maple", x: x, y: y, r: 22, s: 0.75 + rnd() * 0.2, flip: rnd() > 0.5 });
  }

  // ── 世界边界内一圈矮石墩，视觉上把场子"围起来"
  const step = 220;
  for (let x = 120; x < W - 80; x += step) {
    S.obstacles.push({ kind: "lion", x: x, y: 60, r: 18, s: 0.42, flip: false, wall: true });
    S.obstacles.push({ kind: "lion", x: x, y: H - 60, r: 18, s: 0.42, flip: true, wall: true });
  }
  for (let y = 160; y < H - 120; y += step) {
    S.obstacles.push({ kind: "lantern", x: 60, y: y, r: 16, s: 0.45, wall: true });
    S.obstacles.push({ kind: "lantern", x: W - 60, y: y, r: 16, s: 0.45, wall: true });
  }
}

// 单个碰撞体的圆列表（牌坊拆成两根柱子）
function circlesOf(o) {
  if (o.pillar) {
    const half = 62;   // 两柱间距的一半（按 240 宽的图量出来的）
    return [
      { x: o.x - half, y: o.y, r: 20 },
      { x: o.x + half, y: o.y, r: 20 },
    ];
  }
  return [{ x: o.x, y: o.y, r: o.r * (o.s || 1) }];
}

// 把所有碰撞圆展平一次，后面直接遍历（比每次调 circlesOf 快）
let COLLIDERS = [];
function rebuildColliders() {
  COLLIDERS = [];
  for (let i = 0; i < S.obstacles.length; i++) {
    const o = S.obstacles[i];
    if (o.wall) continue;
    const cs = circlesOf(o);
    for (let j = 0; j < cs.length; j++) COLLIDERS.push(cs[j]);
  }
}

// 把一个点推出所有障碍
function resolveCircle(px, py, pr) {
  for (let i = 0; i < COLLIDERS.length; i++) {
    const c = COLLIDERS[i];
    let dx = px - c.x, dy = py - c.y;
    const min = c.r + pr;
    // 先比平方距离，避开 sqrt
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) continue;
    let d = Math.sqrt(d2);
    if (d < 0.001) { dx = 1; dy = 0; d = 1; }
    px = c.x + (dx / d) * min;
    py = c.y + (dy / d) * min;
  }
  return { x: px, y: py };
}

// ── 刷怪
function spawnFoe(kind) {
  if (S.enemies.length >= B.maxEnemies) return null;
  const f = B.foes[kind];
  if (!f) return null;
  const dc = diffCfg();
  const a = Math.random() * Math.PI * 2;
  const d = B.spawnRadius * (0.85 + Math.random() * 0.3);
  const x = clamp(S.player.x + Math.cos(a) * d, 40, B.worldW - 40);
  const y = clamp(S.player.y + Math.sin(a) * d, 40, B.worldH - 40);
  // 后期成长：第 4 更起敌人血量逐更 +6%（封顶 +120%），免得满级构筑后半程没压力
  const waveHp = 1 + Math.min(1.2, Math.max(0, S.wave - 3) * 0.06);
  const e = {
    id: S.nextId++, kind: kind, x: x, y: y,
    hp: Math.round(f.hp * dc.hp * waveHp), maxHp: Math.round(f.hp * dc.hp * waveHp),
    speed: f.speed * dc.speed * (S.daily === 4 ? 1.15 : 1) * (S.daily === 5 ? 1.25 : 1), touch: f.touch, r: f.r, xp: f.xp,
    hitCd: 0, dead: false, hitFlash: 0, slow: 0, shotCd: 1 + Math.random(),
    fuse: 0, barrageCd: 3, summonCd: 6, enraged: false, stun: 0,
    chargeCd: 1.6 + Math.random() * 1.4, dashT: 0, teleT: 0, dashDx: 0, dashDy: 0,
    healCd: 2.5 + Math.random(), teleCd: 3.5, fanCd: 2,
    sweepCd: 3.5 + Math.random() * 2, sweepTele: 0, sweepT: 0, sweepDx: 0, sweepDy: 0,
    hopP: Math.random() * 0.9, bounty: false,
  };
  // 精英怪：第 2 更起小概率出现，大只、高血、高经验，打死回一口血
  if (kind !== "boss" && kind !== "boss2" && kind !== "boss3" && S.wave >= 2 && Math.random() < 0.012) {
    e.elite = true;
    e.hp = e.maxHp = e.hp * 6;
    e.r = Math.round(e.r * 1.35);
    e.xp = e.xp * 5;
  }
  S.enemies.push(e);
  return e;
}

// ── 地图掉落：血包（回春丹）和宝箱，刷在玩家附近随机处
function spawnDrop(kind) {
  const a = Math.random() * Math.PI * 2;
  const dist = 220 + Math.random() * 300;
  let x = clamp(S.player.x + Math.cos(a) * dist, 60, B.worldW - 60);
  let y = clamp(S.player.y + Math.sin(a) * dist, 60, B.worldH - 60);
  const c = resolveCircle(x, y, 16);   // 别刷进雕像/树里
  S.drops.push({ id: S.nextId++, kind: kind, x: c.x, y: c.y, age: 0, maxAge: kind === "wind" || kind === "shield" ? 45 : 60 });
}

function applyDrop(d) {
  if (d.kind === "wind") {
    S.windT = 10;
    S.toast = { text: "疾风符：移速提升 10 秒！", t: S.t };
    push("pickup", { kind: "wind" });
    return;
  }
  if (d.kind === "shield") {
    S.shieldT = 5;
    S.toast = { text: "金刚罩：5 秒无敌！", t: S.t };
    push("pickup", { kind: "shield" });
    return;
  }
  if (d.kind === "pack") {
    S.player.hp = Math.min(S.player.maxHp, S.player.hp + 25);
    S.toast = { text: "回春丹 +25", t: S.t };
    push("pickup", { kind: "pack" });
    return;
  }
  // 宝箱：随机奖励
  S.chestsOpened++;
  const roll = Math.random();
  if (roll < 0.35) {
    for (let i = 0; i < 5; i++) {
      S.orbs.push({ id: S.nextId++, x: d.x + (Math.random() - 0.5) * 40, y: d.y + (Math.random() - 0.5) * 40, v: 10, r: 5, age: 0 });
    }
    S.toast = { text: "宝箱：经验涌出！", t: S.t };
  } else if (roll < 0.60) {
    S.player.hp = Math.min(S.player.maxHp, S.player.hp + 40);
    S.toast = { text: "宝箱：大回春 +40", t: S.t };
  } else if (roll < 0.75) {
    for (let i = 0; i < S.orbs.length; i++) S.orbs[i].age = B.orbMaxAge + 1;   // 全图经验自己飞来
    S.toast = { text: "宝箱：引魂幡，全图吸附！", t: S.t };
  } else if (roll < 0.90) {
    for (let i = 0; i < S.enemies.length; i++) {
      if (!S.enemies[i].dead) hurtFoe(S.enemies[i], 60 * dmgMul());
    }
    S.bursts.push({ x: S.player.x, y: S.player.y, r: 340, life: 0.42, max: 0.42 });
    S.toast = { text: "宝箱：五雷轰顶！", t: S.t };
  } else if (S.level < B.levelCap) {
    S.pendingLevels++;
    S.toast = { text: "宝箱：顿悟，免费升一级！", t: S.t };
  } else {
    S.xp += 50;
    S.toast = { text: "宝箱：灵气 +50 经验", t: S.t };
  }
  push("pickup", { kind: "chest" });
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function pickKind() {
  if (S.daily === 1) return "fox";   // 每日挑战：纸狐之夜
  // 随波次放开敌人种类
  const w = S.wave;
  const pool = ["wisp"];
  if (w >= 1) pool.push("zombie");
  if (w >= 2) pool.push("fox");
  if (w >= 2) pool.push("general");
  if (w >= 2) pool.push("split");
  if (w >= 2) pool.push("paper");
  if (w >= 3) pool.push("jiangshi");
  if (w >= 3) pool.push("bomber");
  if (w >= 3) pool.push("lampion");
  if (w >= 3) pool.push("charger");
  if (w >= 4) pool.push("shaman");
  const idx = Math.floor(Math.random() * pool.length);
  // 将军概率低
  if (pool[idx] === "general" && Math.random() > 0.18) return "zombie";
  // 爆裂鬼火别成群
  if (pool[idx] === "bomber" && Math.random() > 0.42) return "wisp";
  // 灯笼鬼是远程单位，别成群
  if (pool[idx] === "lampion" && Math.random() > 0.45) return "fox";
  // 影狼半数概率换成行尸，避免满屏冲锋
  if (pool[idx] === "charger" && Math.random() > 0.5) return "zombie";
  // 巫祝是辅助单位，稀有出现
  if (pool[idx] === "shaman" && Math.random() > 0.35) return "zombie";
  // 纸人半数换成鬼火，避免满屏纸片
  if (pool[idx] === "paper" && Math.random() > 0.5) return "wisp";
  // 僵尸血厚，半数换成行尸
  if (pool[idx] === "jiangshi" && Math.random() > 0.5) return "zombie";
  return pool[idx];
}

// ── 伤害
function hurtFoe(e, dmg) {
  if (e.dead) return;
  if (rollCrit()) dmg *= 2;
  e.hp -= dmg;
  e.hitFlash = 0.12;
  // 鬼王血量过半：狂暴（提速 + 弹幕变密）
  if ((e.kind === "boss" || e.kind === "boss2" || e.kind === "boss3") && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
    e.enraged = true;
    e.speed *= 1.35;
    S.toast = { text: e.kind === "boss2" ? "狐王狂暴了！小心扇形弹幕！" : e.kind === "boss3" ? "蛟龙狂暴了！小心俯冲横扫！" : "鬼王狂暴了！小心弹幕！", t: S.t };
    push("bossRage");
  }
  if (e.hp <= 0) {
    e.dead = true;
    S.kills++;
    // 连击：3 秒窗口内连续击杀累计，过里程碑进狂怒
    S.combo++;
    S.comboT = 3;
    if (S.combo > S.comboBest) S.comboBest = S.combo;
    if (S.combo === 25 || S.combo === 50 || S.combo === 100 || S.combo === 200 || S.combo === 400) {
      S.furyT = 8;
      S.toast = { text: S.combo + " 连击！狂怒：伤害 +25%", t: S.t };
      push("fury", { combo: S.combo });
    }
    if (e.xp > 0) {
      // 掉落经验（大怪掉多个小经验）
      const n = e.xp >= 12 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        S.orbs.push({
          id: S.nextId++, x: e.x + (Math.random() - 0.5) * 18, y: e.y + (Math.random() - 0.5) * 18,
          v: e.xp >= 12 ? 4 : e.xp, r: 5, age: 0,
        });
      }
    }
    if (S.passives.leech > 0 && (S.leechCd || 0) <= 0) {
      // 吸血限速：击杀回血最多每 2 秒触发一次，否则后期击杀速率太高会回成永动机（实测满级无限制时血量全程钉在 100%）
      S.player.hp = Math.min(S.player.maxHp, S.player.hp + S.passives.leech * 2);
      S.leechCd = 2.0;
    }
    if (e.elite) {
      S.eliteKills++;
      S.player.hp = Math.min(S.player.maxHp, S.player.hp + 8);   // 精英魂火回血
      push("eliteDown");
    }
    if (e.kind === "boss") { S.bossKilled = true; S.bossKills++; push("bossDown"); }
    if (e.kind === "boss2") { S.bossKilled = true; S.boss2Kills++; push("bossDown"); }
    if (e.kind === "boss3") { S.bossKilled = true; S.boss3Kills++; push("bossDown"); }
    // 鬼王一死就清标记：下一更末尾立刻轮到下一位（以前要等换更才清，等于每两更才出一只）
    if (e.kind === "boss" || e.kind === "boss2" || e.kind === "boss3") S.bossSpawned = false;
    // 夜猎悬赏：本更内打掉金环目标，原地掉一个宝箱
    if (e.bounty) {
      S.bounties++;
      S.drops.push({ id: S.nextId++, kind: "chest", x: e.x, y: e.y, age: 0, maxAge: 60 });
      S.toast = { text: "悬赏达成！掉落宝箱", t: S.t };
      push("bountyDown");
    }
    // 泥偶：打碎后裂成两只小泥偶（场上怪满时 spawnFoe 返回 null，跳过）
    if (e.kind === "split") {
      for (let si = 0; si < 2; si++) {
        const m = spawnFoe("splitmini");
        if (!m) break;
        m.x = clamp(e.x + (si === 0 ? -16 : 16), 30, B.worldW - 30);
        m.y = clamp(e.y + (si === 0 ? -8 : 10), 30, B.worldH - 30);
      }
    }
    push("kill", { kind: e.kind });
  }
}

// 复活（不灭金身 / 看广告共用）：回 50% 血、2 秒无敌、震开周围敌人
function revivePlayer() {
  S.player.hp = Math.round(S.player.maxHp * 0.5);
  S.player.invuln = 2;
  for (let i = 0; i < S.enemies.length; i++) {
    const e = S.enemies[i];
    const dx = e.x - S.player.x, dy = e.y - S.player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 170) { e.x += (dx / d) * 150; e.y += (dy / d) * 150; e.stun = Math.max(e.stun || 0, 0.8); }
  }
  S.bursts.push({ x: S.player.x, y: S.player.y, r: 170, life: 0.42, max: 0.42 });
}

// 看广告复活（广告位预留）：已结束状态下原地复活，每局次数由 game.js 控制
function reviveFromAd() {
  if (!S.over) return false;
  S.over = false;
  S.overReason = "";
  S.revived = true;
  revivePlayer();
  S.toast = { text: "你复活了！", t: S.t };
  push("revive");
  return true;
}

function hurtPlayer(dmg) {
  if (S.shieldT > 0 || S.player.invuln > 0 || S.over) return;   // 金刚罩期间不受伤害
  // 闪避被动：概率完全躲开
  if ((S.passives.dodge || 0) > 0 && Math.random() < S.passives.dodge * 0.08) {
    S.toast = { text: "闪避！", t: S.t };
    push("dodge");
    return;
  }
  dmg = Math.max(1, dmg * dmgTakenMul());
  S.player.hp -= dmg;
  S.player.invuln = B.invulnTime;
  push("hurt", { dmg: dmg });

  // 受击时把贴身敌人震开，避免一围就死
  for (let i = 0; i < S.enemies.length; i++) {
    const e = S.enemies[i];
    const dx = e.x - S.player.x, dy = e.y - S.player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 96) {
      e.x += (dx / d) * 54;
      e.y += (dy / d) * 54;
      e.hitCd = Math.max(e.hitCd, 0.5);
    }
  }
  if (S.player.hp <= 0) {
    // 不灭金身：本局还有复活次数就原地复活，震开周围敌人
    if (S.reviveLeft > 0) {
      S.reviveLeft--;
      S.revived = true;
      revivePlayer();
      S.toast = { text: "不灭金身！你复活了", t: S.t };
      push("revive");
      return;
    }
    S.player.hp = 0;
    S.over = true;
    S.overReason = "dead";
    push("over", { reason: "dead" });
  }
}

// ── 主更新
function update(dt, input) {
  if (!S.started || S.over) return;

  S.t += dt;
  S.player.invuln = Math.max(0, S.player.invuln - dt);
  // 限时增益与连击窗口
  S.furyT = Math.max(0, S.furyT - dt);
  S.windT = Math.max(0, S.windT - dt);
  S.shieldT = Math.max(0, S.shieldT - dt);
  S.leechCd = Math.max(0, (S.leechCd || 0) - dt);
  if (S.comboT > 0) {
    S.comboT -= dt;
    if (S.comboT <= 0) S.combo = 0;
  }

  // 玩家移动：速度向目标速度靠拢（起步/停步有个缓冲，不然像在冰上滑）
  let dx = input.dx || 0, dy = input.dy || 0;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  if (len > 0.01) { S.player.faceX = dx; S.player.faceY = dy; }
  const sp = moveSpeed();
  const kk = Math.min(1, dt * 16);
  S.player.vx = (S.player.vx || 0) + (dx * sp - (S.player.vx || 0)) * kk;
  S.player.vy = (S.player.vy || 0) + (dy * sp - (S.player.vy || 0)) * kk;
  const tx = clamp(S.player.x + S.player.vx * dt, 20, B.worldW - 20);
  const ty = clamp(S.player.y + S.player.vy * dt, 20, B.worldH - 20);

  const full = resolveCircle(tx, ty, S.player.r);
  const blocked = Math.hypot(full.x - tx, full.y - ty) > 0.5;

  if (!blocked) {
    S.player.x = full.x;
    S.player.y = full.y;
  } else {
    // 撞墙：拆成两个轴分别试，能走哪边走哪边（沿墙滑行）
    const onlyX = resolveCircle(tx, S.player.y, S.player.r);
    const onlyY = resolveCircle(S.player.x, ty, S.player.r);
    const movedX = Math.abs(onlyX.x - S.player.x);
    const movedY = Math.abs(onlyY.y - S.player.y);
    if (movedX >= movedY) {
      S.player.x = onlyX.x;
      S.player.y = onlyX.y;
    } else {
      S.player.x = onlyY.x;
      S.player.y = onlyY.y;
    }
  }

  // 刷怪
  const perSec = (B.spawnPerSec + B.spawnRampPerMin * (S.t / 60)) * diffCfg().spawn;
  S.spawnAcc += perSec * dt;
  while (S.spawnAcc >= 1) {
    S.spawnAcc -= 1;
    const pk = spawnFoe(pickKind());
    // 纸人成群：刷出纸人时顺带再唤两只在旁边
    if (pk && pk.kind === "paper") {
      for (let pi2 = 0; pi2 < 2; pi2++) {
        const pp2 = spawnFoe("paper");
        if (!pp2) break;
        pp2.x = clamp(pk.x + (Math.random() - 0.5) * 70, 30, B.worldW - 30);
        pp2.y = clamp(pk.y + (Math.random() - 0.5) * 70, 30, B.worldH - 30);
      }
    }
  }

  // 波次
  S.waveT += dt;
  if (S.waveT >= B.waveSeconds) {
    S.waveT = 0;
    S.wave++;
    push("wave", { wave: S.wave });
    // 换更重置鬼王标记，下一更末尾再出（上一只还没打死就不叠加）
    let bossAlive = false;
    for (let i = 0; i < S.enemies.length; i++) {
      const bk = S.enemies[i].kind;
      if ((bk === "boss" || bk === "boss2") && !S.enemies[i].dead) { bossAlive = true; break; }
    }
    if (!bossAlive) { S.bossSpawned = false; S.bossKilled = false; }
    // 夜猎悬赏：上一更的悬赏过期；新一更（第 2 更起）指定一只金环目标
    for (let bi2 = 0; bi2 < S.enemies.length; bi2++) S.enemies[bi2].bounty = false;
    if (S.wave >= 2) {
      const cand = [];
      for (let ci2 = 0; ci2 < S.enemies.length; ci2++) {
        const ce = S.enemies[ci2];
        if (!ce.dead && ce.kind !== "boss" && ce.kind !== "boss2" && ce.kind !== "boss3" && ce.kind !== "splitmini") cand.push(ce);
      }
      const bt = cand.length ? cand[Math.floor(Math.random() * cand.length)] : spawnFoe("zombie");
      if (bt) {
        bt.bounty = true;
        S.toast = { text: "夜猎悬赏：击杀金环目标，掉宝箱！", t: S.t };
        push("bounty");
      }
    }
  }
  // 鬼王：每更末尾出场，三位鬼王轮流（烬角鬼王 / 九尾狐王 / 蛟龙）
  if (!S.bossSpawned && S.wave !== S.bossWave && S.waveT > B.waveSeconds - 20 && S.wave >= (S.daily === 3 ? 1 : B.bossAtWave)) {
    S.bossNum++;
    const bk = spawnFoe(BOSS_KINDS[(S.bossNum - 1) % BOSS_KINDS.length]);
    if (bk) {
      S.bossSpawned = true;
      S.bossWave = S.wave;
      push("boss");
    } else {
      // 场上怪满了鬼王挤不进来：挤掉离玩家最远的一只普通怪腾位置，下一帧重试（不消耗轮换）
      S.bossNum--;
      let far = null, fd = -1;
      for (let fi = 0; fi < S.enemies.length; fi++) {
        const fe = S.enemies[fi];
        if (fe.dead || fe.kind === "boss" || fe.kind === "boss2" || fe.kind === "boss3" || fe.bounty) continue;
        const dd2 = Math.hypot(fe.x - S.player.x, fe.y - S.player.y);
        if (dd2 > fd) { fd = dd2; far = fe; }
      }
      if (far) far.dead = true;
    }
  }

  // 敌人移动与碰撞
  for (let i = S.enemies.length - 1; i >= 0; i--) {
    const e = S.enemies[i];
    if (e.dead) { S.enemies.splice(i, 1); continue; }
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.hitCd = Math.max(0, e.hitCd - dt);

    e.slow = Math.max(0, (e.slow || 0) - dt);
    // 目标：纸傀儡在嘲讽范围内且比玩家近，就先打傀儡
    let gx = S.player.x, gy = S.player.y, tp = null;
    for (let pi = 0; pi < S.puppets.length; pi++) {
      const pp = S.puppets[pi];
      const pd = Math.hypot(pp.x - e.x, pp.y - e.y);
      const pld = Math.hypot(S.player.x - e.x, S.player.y - e.y);
      if (pd < B.puppet.tauntR && pd < pld) { gx = pp.x; gy = pp.y; tp = pp; break; }
    }
    const ex = gx - e.x, ey = gy - e.y;
    const d = Math.hypot(ex, ey) || 0.001;
    const spd = e.speed * (e.slow > 0 ? 0.55 : 1);
    e.stun = Math.max(0, (e.stun || 0) - dt);
    const frozen = e.stun > 0;   // 被镇魂铃震晕：不移动、不吐火球、不放弹幕
    if (e.kind === "boss" && !frozen) {
      // 鬼王弹幕：周期性放射一圈火球，狂暴后更密更快；狂暴时还会召唤小鬼
      e.barrageCd -= dt;
      if (e.barrageCd <= 0) {
        e.barrageCd = e.enraged ? 3.2 : 4.2;
        const n = e.enraged ? 12 : 8;
        const off = Math.random() * Math.PI * 2;
        for (let bi = 0; bi < n; bi++) {
          const ba = off + (bi * Math.PI * 2) / n;
          S.eShots.push({ x: e.x, y: e.y, vx: Math.cos(ba) * 175, vy: Math.sin(ba) * 175, life: 1.9, dmg: 8 });
        }
        push("barrage");
      }
      if (e.enraged) {
        e.summonCd -= dt;
        if (e.summonCd <= 0) {
          e.summonCd = 6;
          for (let si = 0; si < 2; si++) {
            const w = spawnFoe("wisp");
            if (w) { w.x = e.x + (Math.random() - 0.5) * 90; w.y = e.y + (Math.random() - 0.5) * 90; }
          }
        }
      }
    }
    if (e.kind === "boss2" && !frozen) {
      // 九尾狐王：扇形弹幕 + 瞬移换位 + 召唤纸狐（狂暴后弹幕更密、瞬移更勤）
      e.fanCd -= dt;
      if (e.fanCd <= 0) {
        const n = e.enraged ? 7 : 5;
        const baseA = Math.atan2(gy - e.y, gx - e.x);
        for (let fi = 0; fi < n; fi++) {
          const fa = baseA + (fi - (n - 1) / 2) * 0.16;
          S.eShots.push({ x: e.x, y: e.y, vx: Math.cos(fa) * 190, vy: Math.sin(fa) * 190, life: 2.6, dmg: 9 });
        }
        e.fanCd = e.enraged ? 2.4 : 3.4;
        push("barrage");
      }
      e.teleCd -= dt;
      if (e.teleCd <= 0) {
        S.bursts.push({ x: e.x, y: e.y, r: 60, life: 0.3, max: 0.3 });
        const ta = Math.random() * Math.PI * 2;
        e.x = clamp(S.player.x + Math.cos(ta) * 250, 50, B.worldW - 50);
        e.y = clamp(S.player.y + Math.sin(ta) * 250, 50, B.worldH - 50);
        const rc2 = resolveCircle(e.x, e.y, e.r * 0.62);
        e.x = rc2.x; e.y = rc2.y;
        S.bursts.push({ x: e.x, y: e.y, r: 60, life: 0.3, max: 0.3 });
        e.teleCd = e.enraged ? 3.0 : 4.4;
      }
      e.summonCd -= dt;
      if (e.summonCd <= 0) {
        e.summonCd = 7;
        for (let si4 = 0; si4 < 2; si4++) {
          const fx = spawnFoe("fox");
          if (fx) { fx.x = clamp(e.x + (si4 === 0 ? -42 : 42), 30, B.worldW - 30); fx.y = clamp(e.y + 22, 30, B.worldH - 30); }
        }
      }
    }
    if (e.kind === "boss3" && !frozen) {
      // 蛟龙：俯冲横扫——蓄势预警后朝玩家当前位置直线猛冲，冲完在落点放一圈水弹；狂暴后更频繁
      if (e.sweepT > 0) {
        e.sweepT -= dt;
        if (e.sweepT <= 0) {
          const n3 = e.enraged ? 14 : 10;
          const off3 = Math.random() * Math.PI * 2;
          for (let bi3 = 0; bi3 < n3; bi3++) {
            const ba3 = off3 + (bi3 * Math.PI * 2) / n3;
            S.eShots.push({ x: e.x, y: e.y, vx: Math.cos(ba3) * 180, vy: Math.sin(ba3) * 180, life: 1.9, dmg: 9 });
          }
          push("barrage");
        }
      } else if (e.sweepTele > 0) {
        e.sweepTele -= dt;
        if (e.sweepTele <= 0) {
          e.sweepT = 0.75;
          const la3 = Math.atan2(gy - e.y, gx - e.x);
          e.sweepDx = Math.cos(la3);
          e.sweepDy = Math.sin(la3);
          push("barrage");
        }
      } else {
        e.sweepCd -= dt;
        if (e.sweepCd <= 0 && d < 430) {
          e.sweepTele = 0.7;
          e.sweepCd = e.enraged ? 4.2 : 5.6;
        }
      }
    }
    if (e.kind === "lampion" && !tp && !frozen) {
      // 灯笼鬼：和玩家保持 210 左右的距离吐火球
      let mx = 0, my = 0;
      if (d > 240) { mx = ex / d; my = ey / d; }
      else if (d < 180) { mx = -ex / d; my = -ey / d; }
      else { const sgn = (e.id % 2 === 0) ? 1 : -1; mx = (-ey / d) * sgn * 0.5; my = (ex / d) * sgn * 0.5; }
      e.x += mx * spd * dt;
      e.y += my * spd * dt;
      e.shotCd -= dt;
      if (e.shotCd <= 0 && d < 320) {
        e.shotCd = 2.3;
        S.eShots.push({ x: e.x, y: e.y, vx: (ex / d) * 250, vy: (ey / d) * 250, life: 1.6, dmg: 9 });
      }
    } else if (e.kind === "charger" && !frozen) {
      // 影狼：冲刺三段——蓄力（原地发抖预警）→ 直线猛冲 → 冷却游走
      if (e.dashT > 0) {
        e.dashT -= dt;
        e.x += e.dashDx * e.speed * 3.4 * dt;
        e.y += e.dashDy * e.speed * 3.4 * dt;
      } else if (e.teleT > 0) {
        e.teleT -= dt;
        if (e.teleT <= 0) {
          e.dashT = 0.55;
          const la = Math.atan2(gy - e.y, gx - e.x);
          e.dashDx = Math.cos(la);
          e.dashDy = Math.sin(la);
        }
      } else {
        e.x += (ex / d) * spd * dt;
        e.y += (ey / d) * spd * dt;
        e.chargeCd -= dt;
        if (e.chargeCd <= 0 && d < 340) {
          e.teleT = 0.5;
          e.chargeCd = 2.6 + Math.random() * 1.2;
        }
      }
    } else if (e.kind === "shaman" && !tp && !frozen) {
      // 巫祝：保持距离，每 4 秒给周围同伴回 18% 血（对鬼王无效）
      const keep2 = 225;
      if (d < keep2 - 26) { e.x -= (ex / d) * spd * dt; e.y -= (ey / d) * spd * dt; }
      else if (d > keep2 + 26) { e.x += (ex / d) * spd * dt; e.y += (ey / d) * spd * dt; }
      e.healCd -= dt;
      if (e.healCd <= 0) {
        e.healCd = 4;
        let healed = 0;
        for (let hi = 0; hi < S.enemies.length; hi++) {
          const o = S.enemies[hi];
          if (o === e || o.dead || o.kind === "boss" || o.kind === "boss2" || o.kind === "boss3") continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 175 && o.hp < o.maxHp) {
            o.hp = Math.min(o.maxHp, o.hp + Math.round(o.maxHp * 0.18));
            healed++;
          }
        }
        if (healed) S.bursts.push({ x: e.x, y: e.y, r: 175, life: 0.4, max: 0.4 });
      }
    } else if (e.kind === "bomber" && !frozen) {
      // 爆裂鬼火：冲到目标跟前就点火，0.55 秒后自爆（范围伤害，也炸其他怪）；引线期间打死它就不炸
      if (e.fuse > 0) {
        e.fuse -= dt;
        if (e.fuse <= 0 && !e.dead) {
          S.bursts.push({ x: e.x, y: e.y, r: 80, life: 0.42, max: 0.42 });
          if (Math.hypot(S.player.x - e.x, S.player.y - e.y) < 80 + S.player.r) hurtPlayer(13);
          for (let bi = 0; bi < S.enemies.length; bi++) {
            const o = S.enemies[bi];
            if (o !== e && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 80 + o.r) hurtFoe(o, 30);
          }
          push("explode", { x: e.x, y: e.y });
          hurtFoe(e, 1e9);
        }
      } else {
        e.x += (ex / d) * spd * dt;
        e.y += (ey / d) * spd * dt;
        if (d < 50) e.fuse = 0.5;
      }
    } else if (e.kind === "boss3" && !frozen) {
      // 蛟龙移动：横扫中全速直线，蓄势时原地不动，其余时间正常逼近
      if (e.sweepT > 0) {
        e.x += e.sweepDx * e.speed * 4.3 * dt;
        e.y += e.sweepDy * e.speed * 4.3 * dt;
      } else if (e.sweepTele <= 0) {
        e.x += (ex / d) * spd * dt;
        e.y += (ey / d) * spd * dt;
      }
    } else if (e.kind === "jiangshi" && !frozen) {
      // 僵尸：一跳一停地逼近（跳的时候快，停的时候杵着）
      e.hopP = (e.hopP || 0) + dt;
      if ((e.hopP % 0.9) < 0.5) {
        e.x += (ex / d) * spd * 1.5 * dt;
        e.y += (ey / d) * spd * 1.5 * dt;
      }
    } else if (!frozen) {
      e.x += (ex / d) * spd * dt;
      e.y += (ey / d) * spd * dt;
    }

    // 撞到场景实体：先推出，再给一个切向推力，避免全挤在障碍前
    const es = resolveCircle(e.x, e.y, e.r * 0.62);
    if (Math.hypot(es.x - e.x, es.y - e.y) > 0.3) {
      const side = ((e.id % 2) === 0) ? 1 : -1;
      e.ox = (e.ox || 0) + side * 42 * dt;
    }
    e.x = es.x;
    e.y = es.y;
    // 绕行偏移慢慢衰减
    e.ox = (e.ox || 0) * (1 - dt * 1.6);
    e.x += Math.cos(e.ox * 0.02) * Math.abs(e.ox) * dt * 0.6;

    // 碰到玩家（按玩家实际距离算，免得打傀儡时误伤玩家）
    const pdNow = Math.hypot(S.player.x - e.x, S.player.y - e.y);
    if (e.hitCd <= 0 && pdNow < e.r + S.player.r) {
      e.hitCd = 0.8;
      hurtPlayer(e.touch);
    } else if (tp && d < e.r + 16) {
      // 正在啃傀儡
      tp.hp -= e.touch * dt * 6;
      e.hitCd = Math.max(e.hitCd, 0.3);
    }
  }

  // 剑
  const sw = B.sword;
  const swRank = S.weapons.sword;
  if (swRank > 0) {
    S.swordCd -= dt;
    if (S.swordCd <= 0) {
      // 手机上手不瞄方向：自动锁定最近的 N 个敌人
      const range = sw.range;
      const near = [];
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead) continue;
        const ex = e.x - S.player.x, ey = e.y - S.player.y;
        const dd = Math.hypot(ex, ey);
        if (dd <= range + e.r) near.push({ e: e, d: dd });
      }
      near.sort(function (a, b) { return a.d - b.d; });
      const n = sw.count(swRank - 1) + (S.evo.sword ? B.evos.sword.countAdd : 0);
      const dmg = sw.dmg(swRank - 1) * dmgMul() * (S.evo.sword ? B.evos.sword.dmgX : 1);
      for (let i = 0; i < near.length && i < n; i++) {
        hurtFoe(near[i].e, dmg);
        push("slashAt", { x: near[i].e.x, y: near[i].e.y });
      }
      if (near.length) push("slash", { n: Math.min(n, near.length) });
      S.flash.sword = 0.2;
      S.swordCd = sw.cd * cdMul() * (S.evo.sword ? B.evos.sword.cdX : 1);
    }
  }

  // 环绕符
  const ob = B.orbit;
  const oRank = S.weapons.orbit;
  if (oRank > 0) {
    S.orbitAngle += ob.speed * dt;
    const cnt = ob.count(oRank - 1) + (S.evo.orbit ? B.evos.orbit.countAdd : 0);
    const oRad = ob.radius + (S.evo.orbit ? B.evos.orbit.radiusAdd : 0);
    for (let k = 0; k < cnt; k++) {
      const a = S.orbitAngle + (k * Math.PI * 2) / cnt;
      const ox = S.player.x + Math.cos(a) * oRad;
      const oy = S.player.y + Math.sin(a) * oRad;
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead || e.hitCd > 0) continue;
        const ex = e.x - ox, ey = e.y - oy;
        if (ex * ex + ey * ey < (e.r + 9) * (e.r + 9)) {
          hurtFoe(e, ob.dmg(oRank - 1) * dmgMul() * (S.evo.orbit ? B.evos.orbit.dmgX : 1));
          e.hitCd = 0.4;
        }
      }
    }
  }

  // 火符：以玩家为心爆发一圈
  const fireRank = S.weapons.fire;
  if (fireRank > 0) {
    S.fireCd -= dt;
    if (S.fireCd <= 0) {
      const fb = B.fire;
      const rad = fb.radius(fireRank - 1);
      const dmg = fb.dmg(fireRank - 1) * dmgMul();
      let hit = 0;
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead) continue;
        const dx = e.x - S.player.x, dy = e.y - S.player.y;
        if (dx * dx + dy * dy <= (rad + e.r) * (rad + e.r)) {
          hurtFoe(e, dmg);
          hit++;
        }
      }
      S.bursts.push({ x: S.player.x, y: S.player.y, r: rad, life: 0.42, max: 0.42 });
      if (hit) push("boom");
      S.flash.fire = 0.28;
      S.fireCd = fb.cd * cdMul();
    }
  }

  // 雷符：对最近的几个敌人落雷
  const stormRank = S.weapons.storm;
  if (stormRank > 0) {
    S.stormCd -= dt;
    if (S.stormCd <= 0) {
      const sb = B.storm;
      const range = sb.range;
      const near = [];
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead) continue;
        const dx = e.x - S.player.x, dy = e.y - S.player.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= range * range) near.push({ e: e, d: d2 });
      }
      near.sort(function (a, b) { return a.d - b.d; });
      const n = sb.count(stormRank - 1) + (S.evo.storm ? B.evos.storm.countAdd : 0);
      const dmg = sb.dmg(stormRank - 1) * dmgMul() * (S.evo.storm ? B.evos.storm.dmgX : 1);
      for (let i = 0; i < near.length && i < n; i++) {
        const e = near[i].e;
        hurtFoe(e, dmg);
        S.bolts.push({ x: e.x, y: e.y, life: 0.22, max: 0.22 });
      }
      if (near.length) push("thunder");
      S.flash.storm = 0.24;
      S.stormCd = sb.cd * cdMul();
    }
  }

  // 技能闪光递减
  for (const k in S.flash) {
    if (S.flash[k] > 0) {
      S.flash[k] -= dt;
      if (S.flash[k] < 0) S.flash[k] = 0;
    }
  }

  // ── 飞符：直线投射
  const dartRank = S.weapons.dart;
  if (dartRank > 0) {
    S.dartCd -= dt;
    if (S.dartCd <= 0) {
      const db = B.dart;
      const near = nearestFoes(db.speed * db.life);
      const n = db.count(dartRank - 1);
      for (let i = 0; i < n; i++) {
        const t = near[i] || near[0];
        const ang = t ? Math.atan2(t.y - S.player.y, t.x - S.player.x) : Math.random() * Math.PI * 2;
        S.shots.push({
          x: S.player.x, y: S.player.y,
          vx: Math.cos(ang) * db.speed, vy: Math.sin(ang) * db.speed,
          life: db.life, dmg: db.dmg(dartRank - 1) * dmgMul(), hit: {},
        });
      }
      S.flash.dart = 0.2;
      S.dartCd = db.cd * cdMul();
    }
  }

  // ── 铜钱镖：飞出去回旋
  const coinRank = S.weapons.coin;
  if (coinRank > 0) {
    S.coinCd -= dt;
    if (S.coinCd <= 0) {
      const cb = B.coin;
      // 瞄准最近的敌人扇形撒出（旧版朝固定方向乱飞，基本打不中人，实测单武器 3 分钟只杀 11 只）
      let tgt = null, td = 1e12;
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead) continue;
        const dd = (e.x - S.player.x) * (e.x - S.player.x) + (e.y - S.player.y) * (e.y - S.player.y);
        if (dd < td) { td = dd; tgt = e; }
      }
      if (!tgt) {
        S.coinCd = 0.2;   // 没目标不浪费冷却
      } else {
        const base = Math.atan2(tgt.y - S.player.y, tgt.x - S.player.x);
        const n = cb.count(coinRank - 1);
        for (let i = 0; i < n; i++) {
          const ang = base + (i - (n - 1) / 2) * 0.24;
          S.booms.push({
            x: S.player.x, y: S.player.y,
            ang: ang, travelled: 0, dir: 1,
            dmg: cb.dmg(coinRank - 1) * dmgMul(), hit: {},
          });
        }
        S.flash.coin = 0.2;
        S.coinCd = cb.cd * cdMul();
      }
    }
  }

  // ── 符阵：在脚下或敌人密集处留一圈
  const fieldRank = S.weapons.field;
  if (fieldRank > 0) {
    S.fieldCd -= dt;
    if (S.fieldCd <= 0) {
      const fb2 = B.field;
      const rad = fb2.radius(fieldRank - 1);
      // 找敌人最多的地方放
      let best = { x: S.player.x, y: S.player.y, n: -1 };
      for (let s = 0; s < 6; s++) {
        const cx = S.player.x + (Math.random() - 0.5) * 220;
        const cy = S.player.y + (Math.random() - 0.5) * 220;
        let cnt = 0;
        for (let i = 0; i < S.enemies.length; i++) {
          const e = S.enemies[i];
          if (Math.hypot(e.x - cx, e.y - cy) < rad) cnt++;
        }
        if (cnt > best.n) best = { x: cx, y: cy, n: cnt };
      }
      S.fields.push({ x: best.x, y: best.y, r: rad, life: fb2.life, max: fb2.life, dps: fb2.dps(fieldRank - 1) * dmgMul(), tick: 0 });
      S.flash.field = 0.22;
      S.fieldCd = fb2.cd * cdMul();
    }
  }

  // ── 鬼爪：从脚下抓最近的
  const clawRank = S.weapons.claw;
  if (clawRank > 0) {
    S.clawCd -= dt;
    if (S.clawCd <= 0) {
      const cb2 = B.claw;
      const near = nearestFoes(cb2.range);
      const n = cb2.count(clawRank - 1);
      for (let i = 0; i < n && i < near.length; i++) {
        const t = near[i];
        hurtFoe(t, cb2.dmg(clawRank - 1) * dmgMul());
        S.claws.push({ x: t.x, y: t.y, life: 0.3, max: 0.3 });
      }
      if (near.length) S.flash.claw = 0.22;
      S.clawCd = cb2.cd * cdMul();
    }
  }

  // ── 锁魂链：在最近的敌群之间跳跃
  const chainRank = S.weapons.chain;
  if (chainRank > 0) {
    S.chainCd -= dt;
    if (S.chainCd <= 0) {
      const kb = B.chain;
      const near = nearestFoes(kb.range);
      if (near.length) {
        const dmg = kb.dmg(chainRank - 1) * dmgMul() * (S.evo.chain ? B.evos.chain.dmgX : 1);
        const pts = [{ x: S.player.x, y: S.player.y }];
        const seen = {};
        let cur = near[0];
        const total = kb.count(chainRank - 1) + (S.evo.chain ? B.evos.chain.countAdd : 0);
        for (let hop = 0; hop < total && cur; hop++) {
          hurtFoe(cur, dmg);
          cur.slow = Math.max(cur.slow || 0, 0.9);
          pts.push({ x: cur.x, y: cur.y });
          seen[cur.id] = true;
          let nxt = null, nd = kb.link + (S.evo.chain ? B.evos.chain.linkAdd : 0);
          for (let i = 0; i < S.enemies.length; i++) {
            const e2 = S.enemies[i];
            if (e2.dead || seen[e2.id]) continue;
            const dd = Math.hypot(e2.x - cur.x, e2.y - cur.y);
            if (dd < nd) { nd = dd; nxt = e2; }
          }
          cur = nxt;
        }
        S.chains.push({ pts: pts, life: 0.25, max: 0.25 });
        S.flash.chain = 0.22;
        push("thunder");
      }
      S.chainCd = kb.cd * cdMul();
    }
  }

  // ── 纸傀儡：落在脚边替玩家挨打
  const puppetRank = S.weapons.puppet;
  if (puppetRank > 0) {
    S.puppetCd -= dt;
    if (S.puppetCd <= 0 && !S.puppets.length) {
      const pb = B.puppet;
      S.puppets.push({
        x: S.player.x, y: S.player.y,
        hp: pb.hp(puppetRank - 1) * (S.evo.puppet ? B.evos.puppet.hpX : 1), life: pb.life(puppetRank - 1),
        rank: puppetRank,
      });
      S.flash.puppet = 0.22;
      S.puppetCd = pb.cd * cdMul();
    }
  }

  // ── 镇魂铃：周期性震荡一圈，伤害 + 击退 + 眩晕
  const bellRank = S.weapons.bell;
  if (bellRank > 0) {
    S.bellCd -= dt;
    if (S.bellCd <= 0) {
      const bb2 = B.bell;
      const rad = bb2.radius(bellRank - 1) + (S.evo.bell ? B.evos.bell.radiusAdd : 0);
      const dmg = bb2.dmg(bellRank - 1) * dmgMul() * (S.evo.bell ? B.evos.bell.dmgX : 1);
      let hit = 0;
      for (let i = 0; i < S.enemies.length; i++) {
        const e = S.enemies[i];
        if (e.dead) continue;
        const dx = e.x - S.player.x, dy = e.y - S.player.y;
        const dd = Math.hypot(dx, dy) || 1;
        if (dd < rad + e.r) {
          hurtFoe(e, dmg);
          if (!e.dead && e.kind !== "boss") {
            e.x += (dx / dd) * bb2.knock;
            e.y += (dy / dd) * bb2.knock;
            const rc = resolveCircle(e.x, e.y, e.r * 0.62);
            e.x = rc.x; e.y = rc.y;
          }
          e.stun = Math.max(e.stun || 0, (bb2.stun + (S.evo.bell ? B.evos.bell.stunAdd : 0)) * ((e.kind === "boss" || e.kind === "boss2" || e.kind === "boss3") ? 0.4 : 1));
          hit++;
        }
      }
      S.bursts.push({ x: S.player.x, y: S.player.y, r: rad, life: 0.35, max: 0.35 });
      if (hit) push("bell");
      S.flash.bell = 0.22;
      S.bellCd = bb2.cd * cdMul();
    }
  }

  // 飞符飞行
  for (let i = S.shots.length - 1; i >= 0; i--) {
    const s = S.shots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    for (let j = 0; j < S.enemies.length; j++) {
      const e = S.enemies[j];
      if (e.dead || s.hit[e.id]) continue;
      if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + 10) {
        hurtFoe(e, s.dmg);
        s.hit[e.id] = true;
      }
    }
    if (s.life <= 0) S.shots.splice(i, 1);
  }

  // 铜钱镖飞行（去程直线，回程追玩家当前位置，走位也不会扑空）
  for (let i = S.booms.length - 1; i >= 0; i--) {
    const b = S.booms[i];
    if (b.dir > 0) {
      const step = B.coin.speed * dt;
      b.x += Math.cos(b.ang) * step;
      b.y += Math.sin(b.ang) * step;
      b.travelled += step;
      if (b.travelled >= B.coin.dist) {
        b.dir = -1;
        b.hit = {};
      }
    } else {
      const dx = S.player.x - b.x, dy = S.player.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const step = B.coin.speed * dt;
      b.x += (dx / d) * step;
      b.y += (dy / d) * step;
      if (d < 20) { S.booms.splice(i, 1); continue; }
    }
    for (let j = 0; j < S.enemies.length; j++) {
      const e = S.enemies[j];
      if (e.dead || b.hit[e.id]) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 9) {
        hurtFoe(e, b.dmg);
        b.hit[e.id] = true;
      }
    }
  }

  // 符阵：范围内持续伤害
  for (let i = S.fields.length - 1; i >= 0; i--) {
    const f = S.fields[i];
    f.life -= dt;
    f.tick -= dt;
    if (f.tick <= 0) {
      f.tick = 0.3;
      for (let j = 0; j < S.enemies.length; j++) {
        const e = S.enemies[j];
        if (e.dead) continue;
        if (Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r) hurtFoe(e, f.dps * 0.3);
      }
    }
    if (f.life <= 0) S.fields.splice(i, 1);
  }

  // 鬼爪特效
  for (let i = S.claws.length - 1; i >= 0; i--) {
    S.claws[i].life -= dt;
    if (S.claws[i].life <= 0) S.claws.splice(i, 1);
  }

  // 纸傀儡：寿命到或被啃碎就炸开
  for (let i = S.puppets.length - 1; i >= 0; i--) {
    const pp = S.puppets[i];
    pp.life -= dt;
    if (pp.life <= 0 || pp.hp <= 0) {
      const pb = B.puppet;
      const dmg = pb.dmg(pp.rank - 1) * dmgMul() * (S.evo.puppet ? B.evos.puppet.dmgX : 1);
      const boomR = pb.boomR + (S.evo.puppet ? B.evos.puppet.boomRAdd : 0);
      for (let j = 0; j < S.enemies.length; j++) {
        const e = S.enemies[j];
        if (e.dead) continue;
        if (Math.hypot(e.x - pp.x, e.y - pp.y) < boomR + e.r) hurtFoe(e, dmg);
      }
      S.bursts.push({ x: pp.x, y: pp.y, r: boomR, life: 0.42, max: 0.42 });
      S.puppets.splice(i, 1);
    }
  }

  // 敌方火球（灯笼鬼吐的）
  for (let i = S.eShots.length - 1; i >= 0; i--) {
    const s = S.eShots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (Math.hypot(s.x - S.player.x, s.y - S.player.y) < S.player.r + 5) {
      hurtPlayer(s.dmg);
      S.eShots.splice(i, 1);
      continue;
    }
    if (s.life <= 0) S.eShots.splice(i, 1);
  }

  // 锁魂链链光
  for (let i = S.chains.length - 1; i >= 0; i--) {
    S.chains[i].life -= dt;
    if (S.chains[i].life <= 0) S.chains.splice(i, 1);
  }

  // 特效寿命
  for (let i = S.bursts.length - 1; i >= 0; i--) {
    S.bursts[i].life -= dt;
    if (S.bursts[i].life <= 0) S.bursts.splice(i, 1);
  }
  for (let i = S.bolts.length - 1; i >= 0; i--) {
    S.bolts[i].life -= dt;
    if (S.bolts[i].life <= 0) S.bolts.splice(i, 1);
  }

  // 地图掉落：定时刷血包/宝箱，走过去拾取，60 秒没人捡就消失
  S.packT -= dt;
  if (S.packT <= 0) {
    S.packT = 16 + Math.random() * 8;
    let n = 0;
    for (let i = 0; i < S.drops.length; i++) if (S.drops[i].kind === "pack") n++;
    if (n < 2) spawnDrop("pack");
  }
  S.chestT -= dt;
  if (S.chestT <= 0) {
    S.chestT = (40 + Math.random() * 25) * (S.daily === 6 ? 0.45 : 1);   // 每日挑战·宝箱雨：宝箱来得勤得多
    let has = false;
    for (let i = 0; i < S.drops.length; i++) if (S.drops[i].kind === "chest") has = true;
    if (!has) spawnDrop("chest");
  }
  for (let i = S.drops.length - 1; i >= 0; i--) {
    const d = S.drops[i];
    d.age += dt;
    if (d.age > (d.maxAge || 60)) { S.drops.splice(i, 1); continue; }
    if (Math.hypot(d.x - S.player.x, d.y - S.player.y) < S.player.r + 16) {
      applyDrop(d);
      S.drops.splice(i, 1);
    }
  }

  // 符箓掉落：疾风符/金刚罩轮流刷，场上最多一个
  S.talismanT -= dt;
  if (S.talismanT <= 0) {
    S.talismanT = 30 + Math.random() * 15;
    let has = false;
    for (let i = 0; i < S.drops.length; i++) if (S.drops[i].kind === "wind" || S.drops[i].kind === "shield") has = true;
    if (!has) spawnDrop(Math.random() < 0.5 ? "wind" : "shield");
  }

  // 祭坛香炉：定时出现，站在圈里读条 3 秒得赐福（整局叠加）
  if (!S.shrine) {
    S.shrineT -= dt;
    if (S.shrineT <= 0) {
      const a = Math.random() * Math.PI * 2;
      const dist = 300 + Math.random() * 260;
      const sx = clamp(S.player.x + Math.cos(a) * dist, 70, B.worldW - 70);
      const sy = clamp(S.player.y + Math.sin(a) * dist, 70, B.worldH - 70);
      const c = resolveCircle(sx, sy, 20);
      S.shrine = { x: c.x, y: c.y, prog: 0 };
      S.toast = { text: "一座功德香炉出现了！", t: S.t };
      push("shrineSpawn");
    }
  } else {
    const sh = S.shrine;
    const inRing = Math.hypot(S.player.x - sh.x, S.player.y - sh.y) < B.shrine.channelR;
    sh.prog = clamp(sh.prog + (inRing ? dt / B.shrine.channelTime : -dt / 6), 0, 1);
    if (sh.prog >= 1) {
      const kinds = ["dmg", "speed", "hp", "pull"];
      const names = { dmg: "破军：伤害 +10%", speed: "神行：移速 +12%", hp: "金刚体：生命上限 +20", pull: "引魂：拾取范围 +40" };
      const bk = kinds[Math.floor(Math.random() * kinds.length)];
      S.bless[bk]++;
      if (bk === "hp") { S.player.maxHp = maxHp(); S.player.hp = Math.min(S.player.maxHp, S.player.hp + 20); }
      S.shrinesLit++;
      S.toast = { text: "香炉赐福：" + names[bk], t: S.t };
      push("shrineDone", { bless: bk });
      S.shrine = null;
      S.shrineT = B.shrine.everyMin + Math.random() * (B.shrine.everyMax - B.shrine.everyMin);
    }
  }

  // 经验球
  const pr = pickupR();
  for (let i = S.orbs.length - 1; i >= 0; i--) {
    const o = S.orbs[i];
    o.age = (o.age || 0) + dt;
    const ox = S.player.x - o.x, oy = S.player.y - o.y;
    const od = Math.hypot(ox, oy);

    // 放太久就自己飞过来，免得满屏绿点
    if (o.age > B.orbMaxAge) {
      const fly = Math.min(1, (o.age - B.orbMaxAge) * 2.2);
      o.x += (ox / (od || 1)) * (180 + 620 * fly) * dt;
      o.y += (oy / (od || 1)) * (180 + 620 * fly) * dt;
    } else if (od < pr) {
      // 吸过来
      const pull = Math.max(220, 620 - od);
      o.x += (ox / (od || 1)) * pull * dt;
      o.y += (oy / (od || 1)) * pull * dt;
    }
    if (od < S.player.r + o.r + 4) {
      S.xp += Math.round(o.v * xpMul());
      S.orbs.splice(i, 1);
      push("xp");
    }
  }

  // 升级
  while (S.xp >= S.xpNeed && S.level < B.levelCap) {
    S.xp -= S.xpNeed;
    S.level++;
    S.xpNeed = Math.round(B.xpBase * Math.pow(B.xpGrowth, S.level - 1));
    S.pendingLevels++;
    push("levelup", { level: S.level });
  }
}

function consumeEvents() {
  const e = S.events.slice();
  S.events.length = 0;
  return e;
}

function nearestFoes(range) {
  const out = [];
  for (let i = 0; i < S.enemies.length; i++) {
    const e = S.enemies[i];
    if (e.dead) continue;
    const d = Math.hypot(e.x - S.player.x, e.y - S.player.y);
    if (d <= range) out.push({ e: e, x: e.x, y: e.y, d: d });
  }
  out.sort(function (a, b) { return a.d - b.d; });
  return out.map(function (o) { return o.e; });
}

function foeCount() { return S.enemies.length; }

module.exports = { S, reset, update, consumeEvents, spawnFoe, hurtFoe, hurtPlayer, foeCount, dmgMul, maxHp, pickupR, circlesOf, setMeta, reviveFromAd };