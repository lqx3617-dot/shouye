// ============================================================
//  广告位预留（微信小游戏流量主）
// ------------------------------------------------------------
//  发布前开通流量主、创建广告单元后，把 ID 填进下面 CONFIG 就自动生效。
//  ID 留空 = 对应广告位关闭：按钮不显示、接口调用无副作用、绝不报错。
//
//  已预留的广告位：
//   1. 激励视频 rewardedId —— 结算页「看广告复活」「看广告·功德×2」、
//      升级刷新用完后的「看广告换一批」。玩家自愿点击，看完才发奖励。
//   2. 插屏 interstitialId —— 结算页返回主菜单时弹出，内置 3 分钟限频。
//   3. 横幅 bannerId —— 只在主菜单底部显示，进游戏自动隐藏。
// ============================================================

const CONFIG = {
  bannerId: "",         // 例："adunit-0000000000000000"
  interstitialId: "",   // 例："adunit-0000000000000000"
  rewardedId: "",       // 例："adunit-0000000000000000"
};

let W = 375, H = 667;
let banner = null, bannerOn = false;
let inter = null, lastInterAt = 0;
let rewarded = null, rewardedCb = null;

function init(w, h) { W = w; H = h; }

function hasRewarded() { return !!CONFIG.rewardedId; }
function hasBanner() { return !!CONFIG.bannerId; }
function hasInterstitial() { return !!CONFIG.interstitialId; }

// ── 激励视频：看完（isEnded）才回调 true；没填 ID / 中途关 / 加载失败都是 false
function showRewarded(cb) {
  if (!CONFIG.rewardedId || typeof wx === "undefined" || !wx.createRewardedVideoAd) { cb(false); return; }
  try {
    if (!rewarded) {
      rewarded = wx.createRewardedVideoAd({ adUnitId: CONFIG.rewardedId });
      rewarded.onClose(function (res) {
        const f = rewardedCb; rewardedCb = null;
        if (f) f(!!(res && res.isEnded));
      });
      rewarded.onError(function () {
        const f = rewardedCb; rewardedCb = null;
        if (f) f(false);
      });
    }
    if (rewardedCb) { cb(false); return; }   // 上一个还没结束
    rewardedCb = cb;
    rewarded.show().catch(function () {
      rewarded.load().then(function () { return rewarded.show(); }).catch(function () {
        const f = rewardedCb; rewardedCb = null;
        if (f) f(false);
      });
    });
  } catch (e) {
    rewardedCb = null;
    cb(false);
  }
}

// ── 插屏：3 分钟限频，别烦玩家
function showInterstitial() {
  if (!CONFIG.interstitialId || typeof wx === "undefined" || !wx.createInterstitialAd) return;
  const now = Date.now();
  if (now - lastInterAt < 180000) return;
  lastInterAt = now;
  try {
    if (!inter) inter = wx.createInterstitialAd({ adUnitId: CONFIG.interstitialId });
    inter.show().catch(function () {});
  } catch (e) {}
}

// ── 横幅：只挂在主菜单底部
function syncBanner(want) {
  if (!CONFIG.bannerId || typeof wx === "undefined" || !wx.createBannerAd) return;
  try {
    if (want && !banner) {
      banner = wx.createBannerAd({
        adUnitId: CONFIG.bannerId,
        style: { left: 0, top: H - 72, width: W },
      });
      banner.onError(function () {});
      banner.onResize(function (size) {
        if (banner) banner.style.top = H - size.height - 4;
      });
    }
    if (!banner) return;
    if (want && !bannerOn) { bannerOn = true; banner.show().catch(function () {}); }
    if (!want && bannerOn) { bannerOn = false; banner.hide(); }
  } catch (e) {}
}

module.exports = { CONFIG, init, hasRewarded, hasBanner, hasInterstitial, showRewarded, showInterstitial, syncBanner };
