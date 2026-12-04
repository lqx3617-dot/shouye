// 升级三选一
const B = require("../../config/balance.js");
const session = require("./session.js");
const S = session.S;

const WEAPONS = ["sword", "orbit", "fire", "storm", "dart", "coin", "field", "claw", "chain", "puppet", "bell"];
const PASSIVES = ["pull", "speed", "heart", "focus", "leech", "crit", "armor", "greed", "haste", "dodge"];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function label(opt) {
  if (opt.type === "evo") {
    return { title: B.evos[opt.id].name, sub: B[opt.id].name + " 满级进化", tag: "进化" };
  }
  if (opt.type === "weapon") {
    const w = B[opt.id];
    const cur = S.weapons[opt.id];
    if (cur === 0) return { title: w.name, sub: "新武器", tag: "新" };
    return { title: w.name, sub: "Lv" + (cur + 1) + " → 伤害 " + Math.round(w.dmg(cur)) , tag: "强化" };
  }
  const p = B.passives[opt.id];
  return { title: p.name, sub: p.desc(S.passives[opt.id] + 1), tag: "被动" };
}

function roll() {
  const pool = [];
  for (let i = 0; i < WEAPONS.length; i++) {
    const k = WEAPONS[i];
    const cur = S.weapons[k];
    if (cur < B[k].limit) pool.push({ type: "weapon", id: k, w: cur === 0 ? 2.2 : 1 });
  }
  for (let i = 0; i < PASSIVES.length; i++) {
    const k = PASSIVES[i];
    if (S.passives[k] < B.passives[k].limit) pool.push({ type: "passive", id: k, w: 1 });
  }
  // 进化：武器满级 + 对应被动 ≥2 级才进池，权重高，进了就别错过
  for (const k in B.evos) {
    if (S.weapons[k] >= B[k].limit && !S.evo[k] && (S.passives[B.evos[k].need] || 0) >= 2) {
      pool.push({ type: "evo", id: k, w: 3 });
    }
  }
  if (!pool.length) return [];

  // 按权重抽三个不重复的
  const picked = [];
  const bag = pool.slice();
  while (picked.length < 3 && bag.length) {
    let total = 0;
    for (let i = 0; i < bag.length; i++) total += bag[i].w;
    let r = Math.random() * total;
    let idx = 0;
    for (let i = 0; i < bag.length; i++) {
      r -= bag[i].w;
      if (r <= 0) { idx = i; break; }
    }
    picked.push(bag.splice(idx, 1)[0]);
  }
  return picked;
}

function apply(opt) {
  if (!opt) return;
  if (opt.type === "evo") {
    S.evo[opt.id] = true;
    S.toast = { text: "进化！" + B[opt.id].name + " → " + B.evos[opt.id].name, t: S.t };
    return;
  }
  if (opt.type === "weapon") {
    if (S.weapons[opt.id] < B[opt.id].limit) S.weapons[opt.id]++;
  } else {
    if (S.passives[opt.id] < B.passives[opt.id].limit) S.passives[opt.id]++;
    if (opt.id === "heart") {
      S.player.maxHp = session.maxHp();
      S.player.hp = Math.min(S.player.maxHp, S.player.hp + 20);
    }
  }
}

module.exports = { roll, apply, label };