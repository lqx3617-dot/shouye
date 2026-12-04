// 开放数据域：好友排行榜（按单局存活秒数排名，分数由主域在结算时写入云存储）
var sharedCanvas = wx.getSharedCanvas();
var ctx = sharedCanvas.getContext("2d");
var visible = false;

function fmtTime(sec) {
  sec = Math.floor(sec || 0);
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}

function drawList(list) {
  var W = sharedCanvas.width, H = sharedCanvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(5,7,11,0.94)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#F0C86A";
  ctx.font = "700 22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("好友排行榜", W / 2, 48);
  ctx.font = "12px sans-serif";
  ctx.fillStyle = "#9A917E";
  ctx.fillText("按单局存活时间排名", W / 2, 70);
  if (!list.length) {
    ctx.fillStyle = "#E8E3D6";
    ctx.font = "14px sans-serif";
    ctx.fillText("还没有好友成绩，快喊朋友来守夜", W / 2, 130);
    return;
  }
  var x0 = 24, rowW = W - 48, y = 92;
  list.slice(0, 10).forEach(function (it, i) {
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(x0, y, rowW, 40);
    ctx.fillStyle = i < 3 ? "#F0C86A" : "#9A917E";
    ctx.font = "700 16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(i + 1), x0 + 12, y + 26);
    if (it.avatar) { try { ctx.drawImage(it.avatar, x0 + 36, y + 6, 28, 28); } catch (e) {} }
    ctx.fillStyle = "#E8E3D6";
    ctx.font = "13px sans-serif";
    ctx.fillText(it.nickname || "守夜人", x0 + 74, y + 26);
    ctx.fillStyle = "#F0C86A";
    ctx.font = "600 14px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(fmtTime(it.score) + " · " + it.kills + " 杀", x0 + rowW - 12, y + 26);
    y += 48;
  });
}

function loadAndDraw() {
  wx.getFriendCloudStorage({
    keyList: ["shouye_score"],
    success: function (res) {
      var list = [];
      (res.data || []).forEach(function (d) {
        var v = {};
        var kvs = d.KVDataList || [];
        for (var i = 0; i < kvs.length; i++) {
          if (kvs[i].key === "shouye_score") {
            try { v = JSON.parse(kvs[i].value); } catch (e) {}
          }
        }
        var item = { nickname: d.nickname, score: v.score || 0, kills: v.kills || 0, avatar: null };
        if (d.avatarUrl) {
          var img = wx.createImage();
          img.src = d.avatarUrl;
          img.onload = function () { item.avatar = img; if (visible) drawList(list); };
        }
        list.push(item);
      });
      list.sort(function (a, b) { return b.score - a.score; });
      if (visible) drawList(list);
    },
    fail: function () { if (visible) drawList([]); },
  });
}

wx.onMessage(function (msg) {
  if (!msg) return;
  if (msg.type === "showRank") { visible = true; loadAndDraw(); }
  else if (msg.type === "hide") {
    visible = false;
    ctx.clearRect(0, 0, sharedCanvas.width, sharedCanvas.height);
  }
});
