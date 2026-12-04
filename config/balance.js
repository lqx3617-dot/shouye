// 守夜数值：从参考站的 rules.js 里读到的结构，按手机手感重调
module.exports = {
  // 世界
  worldW: 2400,
  worldH: 2400,
  spawnRadius: 460,      // 敌人在距玩家这么远的地方刷出
  maxEnemies: 45,        // 同屏上限（手机性能闸门）

  // 玩家
  playerHp: 130,
  playerSpeed: 132,      // px/秒
  playerR: 14,
  invulnTime: 0.8,       // 受击后无敌帧
  orbMaxAge: 7,          // 经验球放这么久就自动飞向玩家
  pickupR: 108,          // 基础拾取半径

  // 经验与等级
  xpBase: 8,             // 1 级升 2 级要的经验
  xpGrowth: 1.25,        // 每级经验需求增长
  levelCap: 30,

  // 敌人
  foes: {
    wisp:  { name: "鬼火", hp: 10,  speed: 48, touch: 8,  r: 11, xp: 1 },
    zombie:{ name: "行尸", hp: 23,  speed: 45, touch: 11, r: 14, xp: 2 },
    fox:   { name: "纸狐", hp: 16,  speed: 90, touch: 8,  r: 12, xp: 2 },
    general:{ name: "煞将", hp: 165, speed: 52, touch: 17, r: 22, xp: 12 },
    lampion:{ name: "灯笼鬼", hp: 30, speed: 42, touch: 6,  r: 13, xp: 3 },
    bomber:{ name: "爆裂鬼火", hp: 26, speed: 108, touch: 6, r: 11, xp: 2 },
    split: { name: "泥偶", hp: 34,  speed: 40, touch: 9,  r: 17, xp: 3 },
    splitmini:{ name: "小泥偶", hp: 10, speed: 64, touch: 6, r: 11, xp: 1 },
    charger:{ name: "影狼", hp: 32,  speed: 52, touch: 13, r: 16, xp: 3 },
    shaman: { name: "巫祝", hp: 26,  speed: 44, touch: 7,  r: 15, xp: 4 },
    boss:  { name: "烬角鬼王", hp: 1660, speed: 70, touch: 22, r: 34, xp: 0 },
    boss2: { name: "九尾狐王", hp: 1480, speed: 64, touch: 16, r: 34, xp: 0 },
    boss3: { name: "蛟龙", hp: 1750, speed: 58, touch: 20, r: 36, xp: 0 },
    jiangshi:{ name: "僵尸", hp: 58, speed: 40, touch: 13, r: 15, xp: 3 },
    paper: { name: "纸人", hp: 12, speed: 98, touch: 7, r: 11, xp: 2 },
  },

  // 难度（启动页可选）：刷怪倍率 / 敌人速度倍率 / 敌人血量倍率
  diffs: {
    easy:   { name: "休闲", spawn: 0.75, speed: 0.9,  hp: 0.8,  merit: 0.8 },
    normal: { name: "正常", spawn: 1,    speed: 1,    hp: 1,    merit: 1 },
    hard:   { name: "噩梦", spawn: 1.35, speed: 1.12, hp: 1.45, merit: 1.5 },
  },

  // 刷怪节奏：每秒刷多少
  spawnPerSec: 1.1,
  spawnRampPerMin: 0.9,  // 每分钟额外加
  waveSeconds: 60,       // 一更多久
  bossAtWave: 2,         // 第几更末尾出鬼王（第 1 更只刷小怪）

  // 武器：剑（近身挥砍）
  sword: {
    name: "镇魂剑",
    limit: 6,
    cd: 0.55,
    range: 104,
    arc: Math.PI * 0.85,
    dmg: (rank) => 14 + 5 * rank,
    count: (rank) => 1 + Math.floor(rank / 2),
  },
  // 武器：环绕符
  orbit: {
    name: "护身符",
    limit: 5,
    radius: 74,
    speed: 2.4,
    dmg: (rank) => 8 + 4 * rank,
    count: (rank) => 1 + Math.ceil(rank / 2),
  },

  // 武器：火符（以玩家为心的范围爆发）
  fire: {
    name: "火符",
    limit: 5,
    cd: 1.15,
    radius: (rank) => 72 + 11 * rank,
    dmg: (rank) => 18 + 8 * rank,
  },
  // 武器：雷符（对最近的敌人落雷）
  storm: {
    name: "雷符",
    limit: 5,
    cd: 0.95,
    range: 280,
    count: (rank) => 1 + Math.floor(rank / 2),
    dmg: (rank) => 22 + 9 * rank,
  },

  // 武器：飞符（直线投射，穿透）
  dart: {
    name: "飞符",
    limit: 5,
    cd: 0.8,
    speed: 460,
    life: 0.75,
    dmg: (rank) => 14 + 6 * rank,
    count: (rank) => 1 + Math.floor(rank / 2),
  },
  // 武器：铜钱镖（飞出去再飞回来）
  coin: {
    name: "铜钱镖",
    limit: 5,
    cd: 1.0,
    speed: 420,
    dist: 190,
    dmg: (rank) => 16 + 7 * rank,
    count: (rank) => 1 + Math.floor(rank / 2),
  },
  // 武器：符阵（在原地留一圈雷区）
  field: {
    name: "符阵",
    limit: 5,
    cd: 2.2,
    radius: (rank) => 64 + 9 * rank,
    life: 3.0,
    dps: (rank) => 9 + 4 * rank,
  },
  // 武器：鬼爪（脚下伸出，抓最近的）
  claw: {
    name: "鬼爪",
    limit: 5,
    cd: 1.35,
    range: 150,
    dmg: (rank) => 26 + 11 * rank,
    count: (rank) => 1 + Math.floor(rank / 2),
  },
  // 武器：锁魂链（在敌群之间跳跃的链电，附带减速）
  chain: {
    name: "锁魂链",
    limit: 5,
    cd: 1.6,
    range: 320,
    link: 150,
    dmg: (rank) => 16 + 7 * rank,
    count: (rank) => 2 + rank,
  },
  // 武器：纸傀儡（放个纸人替自己挨打，消失时炸开）
  puppet: {
    name: "纸傀儡",
    limit: 5,
    cd: 6.0,
    tauntR: 300,
    hp: (rank) => 70 + 30 * rank,
    life: (rank) => 3 + 0.5 * rank,
    boomR: 120,
    dmg: (rank) => 30 + 12 * rank,
  },
  // 武器：镇魂铃（周期性震荡：范围伤害 + 击退 + 眩晕，防御型）
  bell: {
    name: "镇魂铃",
    limit: 5,
    cd: 2.6,
    radius: (rank) => 96 + 12 * rank,
    dmg: (rank) => 10 + 5 * rank,
    stun: 0.6,
    knock: 95,
  },

  // 祭坛香炉：定时在地图上出现，站在圈里 3 秒得一份赐福（可叠加，整局有效）
  shrine: { firstAt: 70, everyMin: 95, everyMax: 140, channelR: 64, channelTime: 3 },

  // 武器进化：武器满级 + 对应被动 ≥2 级，升级三选一里会出现进化选项
  evos: {
    sword: { name: "万剑归宗", need: "focus", dmgX: 1.5, cdX: 0.6, countAdd: 3 },
    storm: { name: "九天雷狱", need: "haste", dmgX: 1.4, countAdd: 3 },
    orbit: { name: "金刚符阵", need: "armor", dmgX: 1.4, countAdd: 2, radiusAdd: 26 },
    chain: { name: "万链锁魂", need: "focus", dmgX: 1.4, countAdd: 4, linkAdd: 45 },
    puppet:{ name: "金身纸傀", need: "heart", hpX: 1.6, dmgX: 1.5, boomRAdd: 35 },
    bell:  { name: "八方镇魂", need: "armor", dmgX: 1.5, radiusAdd: 30, stunAdd: 0.4 },
  },

  // 被动
  passives: {
    pull:  { name: "聚拢", limit: 4, desc: (r) => "拾取范围 +" + (34 * r) + "px" },
    speed: { name: "疾行", limit: 4, desc: (r) => "移速 +" + (10 * r) + "%" },
    heart: { name: "护心", limit: 4, desc: (r) => "生命上限 +" + (20 * r) },
    focus: { name: "凝神", limit: 4, desc: (r) => "伤害 +" + (8 * r) + "%" },
    leech: { name: "饮血", limit: 4, desc: (r) => "击杀回血 " + (2 * r) + "（2 秒一次）" },
    crit:  { name: "破煞", limit: 4, desc: (r) => "暴击 " + (10 * r) + "%" },
    armor: { name: "护体", limit: 4, desc: (r) => "减伤 " + (10 * r) + "%" },
    greed: { name: "贪财", limit: 4, desc: (r) => "经验 +" + (15 * r) + "%" },
    haste: { name: "迅捷", limit: 4, desc: (r) => "冷却 -" + (8 * r) + "%" },
    dodge: { name: "闪避", limit: 3, desc: (r) => "闪避 " + (8 * r) + "% 伤害" },
  },

  // 功德阁：局外永久强化（功德在每局结算时按表现发放，跨局保留）
  meta: {
    body:    { name: "强体", max: 5, cost: (lv) => 40 + lv * 35, desc: (lv) => "生命上限 +" + (lv * 10) },
    swift:   { name: "疾风步", max: 5, cost: (lv) => 40 + lv * 35, desc: (lv) => "移速 +" + (lv * 3) + "%" },
    power:   { name: "破军", max: 5, cost: (lv) => 50 + lv * 40, desc: (lv) => "伤害 +" + (lv * 4) + "%" },
    greed2:  { name: "聚宝", max: 5, cost: (lv) => 40 + lv * 35, desc: (lv) => "经验 +" + (lv * 5) + "%" },
    undying: { name: "不灭金身", max: 1, cost: () => 300, desc: () => "每局复活一次（回 50% 血）" },
  },
};