// 音效层：WebAudio 代码合成，零素材、零加载
// 不支持时静默降级，绝不因音效崩溃
let ac = null;
let muted = false;
let unlocked = false;

function ctx() {
  if (ac === null) {
    try {
      ac = wx.createWebAudioContext ? wx.createWebAudioContext() : false;
    } catch (e) {
      ac = false;
    }
  }
  return ac || null;
}

function blip(freq, dur, type, vol, endFreq) {
  if (muted) return;
  const a = ctx();
  if (!a) return;
  try {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), a.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.1, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur + 0.02);
  } catch (e) {}
}

// 节流：同一种音效最短间隔，免得高频触发吵成一片
const lastPlay = {};
function gate(key, ms) {
  const now = Date.now();
  if (lastPlay[key] && now - lastPlay[key] < ms) return false;
  lastPlay[key] = now;
  return true;
}

// 提示音（双声）
function serve() {
  blip(880, 0.1, "triangle", 0.09);
  setTimeout(function () { blip(1180, 0.08, "triangle", 0.07); }, 60);
}

// 拾取/确认
function coin(crit) {
  blip(crit ? 1568 : 1318, 0.07, "square", 0.06);
  setTimeout(function () { blip(crit ? 2093 : 1760, 0.1, "square", 0.05); }, 55);
}

// 鬼王出现/重开
function ready() {
  blip(523, 0.09, "sine", 0.08);
  setTimeout(function () { blip(784, 0.12, "sine", 0.07); }, 70);
}

// 起手
function start() {
  blip(392, 0.08, "sine", 0.06);
}

// 受击/结束
function leave() {
  blip(240, 0.22, "sawtooth", 0.045);
  setTimeout(function () { blip(180, 0.26, "sawtooth", 0.04); }, 90);
}

// 升级
function buy() {
  blip(660, 0.06, "square", 0.05);
  setTimeout(function () { blip(990, 0.09, "square", 0.045); }, 50);
}

// 大奖励（开宝箱/赐福/狂怒）：四音上行琶音
function levelup() {
  const notes = [523, 659, 784, 1046];
  for (let i = 0; i < notes.length; i++) {
    (function (f, d) { setTimeout(function () { blip(f, 0.11, "square", 0.05); }, d); })(notes[i], i * 55);
  }
}

// ── 战斗音效（都带节流，音量压低，密集战斗也不吵）
// 挥剑：短促的下滑哨音
function swing() {
  if (!gate("swing", 110)) return;
  blip(1350, 0.055, "sawtooth", 0.018, 420);
}

// 命中：闷实的敲击（频率下坠）
function hit() {
  if (!gate("hit", 55)) return;
  blip(230, 0.05, "square", 0.045, 70);
}

// 击杀：比命中多一记脆响
function kill() {
  if (!gate("kill", 110)) return;
  blip(500, 0.08, "triangle", 0.055, 130);
  setTimeout(function () { blip(880, 0.05, "square", 0.03); }, 30);
}

// 落雷：改柔和了——三角波、低音量、节流拉长，久玩不吵
function thunder() {
  if (!gate("thunder", 300)) return;
  blip(1100, 0.06, "triangle", 0.016, 300);
}

// 镇魂铃：清脆的双音铃声
function bell() {
  if (!gate("bell", 200)) return;
  blip(1568, 0.28, "sine", 0.05);
  setTimeout(function () { blip(2093, 0.2, "sine", 0.03); }, 40);
}

// 爆炸/火爆：低频轰隆
function boom() {
  if (!gate("boom", 120)) return;
  blip(150, 0.32, "sine", 0.15, 38);
  blip(95, 0.22, "sawtooth", 0.05, 30);
}

function toggle() {
  muted = !muted;
  return muted;
}
function isMuted() {
  return muted;
}

module.exports = { serve, coin, ready, start, leave, buy, levelup, swing, hit, kill, thunder, bell, boom, toggle, isMuted };
