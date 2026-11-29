/*
 * 《奶茶挤挤》微信好友榜 · 开放数据域
 *
 * 该文件只运行在微信开放数据域。好友昵称、openid、原始榜单行都只留在这里，
 * 主域只会收到面板级指令，不会收到任何好友数据。
 *
 * 关键约束：
 * - wx.getUserCloudStorage 的官方回包是顶层 KVDataList；
 * - wx.getFriendCloudStorage 的回包是 data[]，每个元素带 nickname 和 KVDataList；
 * - 读取失败或形状异常时不得写入低分，也不得把本人误判为未上榜；
 * - 每次打开榜单建立独立会话，旧会话的迟到回调必须被丢弃；
 * - 写入被微信接受 ≠ 本人分数已回读确认，两者要显示不同状态。
 */
var NAMESPACE = 'milktea.friend-rank';
var VERSION = 1;
var READ_TIMEOUT = 5000;
var WRITE_TIMEOUT = 8000;
var PREFIX = 'milktea.classic.standard.';

var canvas = wx.getSharedCanvas();
var ctx = canvas.getContext('2d');

var sessionSeq = 0;
var active = null;
var viewport = null;
var hitRects = [];

var palette = {
  ink: '#6b3b1f',
  muted: '#9a6b4a',
  cream: '#fdf3e3',
  card: '#fbe9cf',
  cardEdge: 'rgba(255,255,255,0.92)',
  rowA: 'rgba(253,240,220,0.94)',
  rowB: 'rgba(253,247,234,0.94)',
  accent: '#ffd36b',
  accentDeep: '#f2a93e',
  pink: '#fbe4e6',
  pinkDeep: '#f9dcd9',
  line: 'rgba(154,107,74,0.22)',
  good: '#31724a',
  bad: '#b1543a',
  white: '#fffdf7',
  rankInk: '#7a4526'
};

var fontStack = "'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif";
var avatarCache = {};
var avatarOrder = [];

function font(size, bold) {
  return (bold ? 'bold ' : '') + Math.round(size) + 'px ' + fontStack;
}

function nowCanvas() {
  var w = Number(canvas.width) > 0 ? Number(canvas.width) : 640;
  var h = Number(canvas.height) > 0 ? Number(canvas.height) : 960;
  return { width: Math.max(320, w), height: Math.max(480, h) };
}

function fillRoundRect(x, y, width, height, radius) {
  var r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (typeof ctx.beginPath === 'function' && typeof ctx.arcTo === 'function' && typeof ctx.closePath === 'function') {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.arcTo(x + width, y, x + width, y + r, r);
    ctx.lineTo(x + width, y + height - r);
    ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
    ctx.lineTo(x + r, y + height);
    ctx.arcTo(x, y + height, x, y + height - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(x, y, width, height);
  }
}

function textWidth(value, font) {
  ctx.font = font;
  if (typeof ctx.measureText === 'function') {
    var measured = ctx.measureText(value);
    if (measured && Number.isFinite(measured.width)) return measured.width;
  }
  return String(value).length * 12;
}

function fitText(value, maxWidth, font) {
  var text = String(value == null ? '' : value);
  if (textWidth(text, font) <= maxWidth) return text;
  var ellipsis = '…';
  var out = '';
  for (var i = 0; i < text.length; i++) {
    var next = out + text.charAt(i);
    if (textWidth(next + ellipsis, font) > maxWidth) break;
    out = next;
  }
  return out ? out + ellipsis : ellipsis;
}

function drawText(value, x, y, size, color, bold, align, maxWidth) {
  ctx.fillStyle = color || palette.ink;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.font = font(size, bold);
  if (Number.isFinite(maxWidth) && maxWidth > 0) {
    ctx.fillText(fitText(value, maxWidth, ctx.font), x, y, maxWidth);
  } else {
    ctx.fillText(String(value), x, y);
  }
}

function wrapLines(value, maxWidth, font, maxLines) {
  var text = String(value == null ? '' : value);
  var lines = [];
  var current = '';
  for (var i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    if (ch === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    var next = current + ch;
    if (textWidth(next, font) > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length === maxLines) {
    var joined = lines.join('');
    if (joined.length < text.replace(/\n/g, '').length && lines.length) {
      lines[lines.length - 1] = fitText(lines[lines.length - 1] + '…', maxWidth, font);
    }
  }
  return lines.length ? lines : [''];
}

function addHit(id, x, y, width, height) {
  hitRects.push({ id: id, x: x, y: y, w: width, h: height });
}

function strokeRoundRect(x, y, width, height, radius) {
  if (typeof ctx.stroke !== 'function' || typeof ctx.arcTo !== 'function') return;
  var r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.stroke();
}

function drawButton(label, x, y, width, height, tone, textSize) {
  var primary = !tone || tone === 'primary';
  var radius = Math.min(height / 2, 30);
  if (primary && typeof ctx.createLinearGradient === 'function') {
    var gradient = ctx.createLinearGradient(0, y, 0, y + height);
    gradient.addColorStop(0, '#ffe097');
    gradient.addColorStop(1, palette.accentDeep);
    ctx.fillStyle = gradient;
  } else if (tone === 'primary') {
    ctx.fillStyle = palette.accent;
  } else {
    ctx.fillStyle = tone === 'danger' ? palette.pinkDeep : palette.pink;
  }
  fillRoundRect(x, y, width, height, radius);
  ctx.strokeStyle = primary ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.72)';
  ctx.lineWidth = Math.max(1, height * 0.035);
  strokeRoundRect(x + 1.5, y + 1.5, width - 3, height - 3, radius - 1.5);
  var color = tone === 'primary' || !tone ? palette.ink : '#8b4a34';
  var size = textSize || Math.max(20, Math.min(28, height * 0.42));
  drawText(label, x + width / 2, y + height / 2 + 1, size, color, true, 'center', width - 20);
}

function drawAvatar(row, cx, cy, radius) {
  var image = row.avatarUrl ? avatarImage(row.avatarUrl) : null;
  ctx.fillStyle = 'rgba(255,224,180,0.95)';
  ctx.beginPath && ctx.beginPath();
  if (typeof ctx.arc === 'function') {
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill && ctx.fill();
  } else {
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  if (image) {
    var saved = false;
    if (typeof ctx.save === 'function' && typeof ctx.clip === 'function') {
      ctx.save();
      saved = true;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.drawImage(image, cx - radius, cy - radius, radius * 2, radius * 2);
    if (saved) ctx.restore();
    return;
  }
  drawText(avatarInitial(row.name), cx, cy + 1, radius * 0.95, palette.rankInk, true, 'center', radius * 2);
}

function avatarInitial(name) {
  var text = String(name == null ? '' : name).trim();
  if (!text) return '友';
  return text.charAt(0).toUpperCase();
}

function avatarImage(url) {
  var cached = avatarCache[url];
  if (cached) return cached.ready ? cached.image : null;
  if (typeof wx.createImage !== 'function') return null;
  var image;
  try { image = wx.createImage(); } catch (error) { return null; }
  var entry = { image: image, ready: false };
  avatarCache[url] = entry;
  avatarOrder.push(url);
  if (avatarOrder.length > 60) {
    var dropped = avatarOrder.shift();
    if (dropped !== url) delete avatarCache[dropped];
  }
  image.onload = function () {
    entry.ready = true;
    if (active && !active.closed) draw();
  };
  image.onerror = function () { entry.failed = true; };
  try { image.src = url; } catch (error) { entry.failed = true; }
  return null;
}

function currentRows(s) {
  return s.rows || [];
}

function pageCount(s, visible) {
  return Math.max(1, Math.ceil(currentRows(s).length / visible));
}

function ownScoreValue(s) {
  return Math.max(s.localScore > 0 ? s.localScore : 0, s.ownScore > 0 ? s.ownScore : 0);
}

function ownHint(s) {
  if (s.ownKnown === false) return '榜上成绩暂未确认，点此重新核对';
  if (s.ownScore > 0 && s.localScore > s.ownScore) return '已上榜 ' + s.ownScore + ' 分 · 可更新至 ' + s.localScore + ' 分';
  if (s.ownScore > 0 && s.localScore > 0 && s.localScore < s.ownScore) return '已上榜 ' + s.ownScore + ' 分 · 本机纪录 ' + s.localScore + ' 分';
  if (s.ownScore > 0) return '已上榜 ' + s.ownScore + ' 分 · 点此管理';
  if (s.localScore > 0) return '点此上榜；上榜后好友可见昵称与分数';
  return '完成一局经典标准局后可上榜';
}

function statusText(s) {
  if (s.status) return s.status;
  if (s.stale) return '刷新失败，暂为上次结果';
  return '';
}

function draw() {
  var size = nowCanvas();
  var W = size.width, H = size.height;
  ctx.clearRect(0, 0, W, H);
  hitRects = [];
  var s = active;
  if (!s || s.closed) return;

  var k = W / 750;
  var margin = 24 * k;
  var insets = s.insets || {};
  var insetTop = (Number(insets.top) > 0 ? Number(insets.top) : 26) * k;
  var insetBottom = (Number(insets.bottom) > 0 ? Number(insets.bottom) : 34) * k;

  var panelX = margin;
  var panelW = W - margin * 2;
  var panelTop = Math.max(insetTop + 150 * k, 150 * k);
  var bottomRowH = 92 * k;
  var bottomRowY = H - insetBottom - 14 * k - bottomRowH;
  var basePanelBottom = bottomRowY - 20 * k;
  if (basePanelBottom - panelTop < 430 * k) basePanelBottom = panelTop + 430 * k;
  var radius = 30 * k;

  var pad = 26 * k;
  var innerX = panelX + pad;
  var innerW = panelW - pad * 2;
  var centerX = panelX + panelW / 2;

  var rows = currentRows(s);
  var message = statusText(s);
  var listMode = s.readState === 'ready' && rows.length > 0;
  var cardH = 146 * k;
  var cardY = panelTop + pad;
  var actionH = 66 * k;
  var actionsY = cardY + cardH + 16 * k;
  if (s.confirm) actionsY += 48 * k;
  else if (s.menu) actionsY += actionH;
  var headerY = actionsY + 24 * k;
  var headerH = listMode ? 34 * k : 0;
  var rowsTop = headerY + headerH + (headerH ? 12 * k : 0);
  var rowH = 72 * k;
  var rowGap = 9 * k;

  // 面板高度跟随内容：行数少或空榜时收紧，避免整屏空表。
  var baseFooterTop = basePanelBottom - pad - 42 * k;
  var capacity = Math.max(1, Math.floor((baseFooterTop - 8 * k - rowsTop + rowGap) / (rowH + rowGap)));
  var panelBottom = basePanelBottom;
  if (!listMode) {
    panelBottom = Math.min(basePanelBottom, rowsTop + 320 * k);
  } else if (rows.length <= capacity) {
    var contentBottom = rowsTop + rows.length * (rowH + rowGap) - rowGap;
    panelBottom = Math.min(basePanelBottom, contentBottom + 42 * k + pad + 26 * k);
  }

  ctx.fillStyle = palette.cream;
  fillRoundRect(panelX, panelTop, panelW, panelBottom - panelTop, radius);
  ctx.strokeStyle = palette.cardEdge;
  ctx.lineWidth = Math.max(2, 3 * k);
  strokeRoundRect(panelX + 1.5, panelTop + 1.5, panelW - 3, panelBottom - panelTop - 3, radius);

  ctx.fillStyle = palette.card;
  fillRoundRect(innerX, cardY, innerW, cardH, 22 * k);
  ctx.fillStyle = palette.accent;
  fillRoundRect(innerX + 16 * k, cardY + 26 * k, 7 * k, cardH - 52 * k, 3.5 * k);

  var score = ownScoreValue(s);
  drawText('我的成绩', innerX + 36 * k, cardY + 45 * k, 27 * k, palette.ink, true, 'left', innerW - 220 * k);
  drawText(score > 0 ? score + ' 分' : '暂无纪录', innerX + innerW - 24 * k, cardY + 54 * k,
    score > 0 ? 46 * k : 26 * k, score > 0 ? palette.ink : palette.muted, true, 'right', 214 * k);
  drawText(ownHint(s), innerX + 36 * k, cardY + 102 * k, 20 * k, palette.muted, false, 'left', innerW - 60 * k);
  addHit('own', innerX, cardY, innerW, cardH);

  var buttonY = cardY + cardH + 16 * k;
  if (s.confirm) {
    var gap = 14 * k;
    var half = (innerW - gap) / 2;
    drawButton(s.confirm === 'submit' ? '确认上榜' : '确认撤下', innerX, buttonY, half, actionH,
      s.confirm === 'remove' ? 'danger' : 'primary');
    addHit('confirm-yes', innerX, buttonY, half, actionH);
    drawButton('取消', innerX + half + gap, buttonY, half, actionH, 'quiet');
    addHit('confirm-no', innerX + half + gap, buttonY, half, actionH);
    drawText(s.confirm === 'submit' ? '上榜会向同玩好友展示你的昵称和分数' : '仅撤下好友榜成绩，本机纪录保留',
      centerX, buttonY + actionH + 26 * k, 19 * k, palette.muted, false, 'center', innerW - 20 * k);
  } else if (s.menu) {
    var buttons = [];
    if (s.localScore > 0) buttons.push({ id: 'act-submit', label: s.ownScore > 0 && s.localScore > s.ownScore ? '更新' : '上榜', tone: 'primary' });
    if (s.ownScore > 0) buttons.push({ id: 'act-remove', label: '撤下', tone: 'danger' });
    buttons.push({ id: 'act-cancel', label: '取消', tone: 'quiet' });
    var actionGap = 12 * k;
    var actionW = (innerW - actionGap * (buttons.length - 1)) / buttons.length;
    for (var i = 0; i < buttons.length; i++) {
      var ax = innerX + i * (actionW + actionGap);
      drawButton(buttons[i].label, ax, buttonY, actionW, actionH, buttons[i].tone);
      addHit(buttons[i].id, ax, buttonY, actionW, actionH);
    }
  }

  var footerTop = panelBottom - pad - 42 * k;
  var rowsBottom = footerTop - 8 * k;

  if (listMode) {
    drawText('名次', innerX + 14 * k, headerY + 8 * k, 21 * k, palette.muted, true, 'left', 62 * k);
    drawText('好友', innerX + 96 * k, headerY + 8 * k, 21 * k, palette.muted, true, 'left', innerW - 250 * k);
    drawText('分数', innerX + innerW - 14 * k, headerY + 8 * k, 21 * k, palette.muted, true, 'right', 104 * k);
    ctx.fillStyle = palette.line;
    ctx.fillRect(innerX + 6 * k, headerY + 24 * k, innerW - 12 * k, Math.max(1, 1.5 * k));
  }

  var visible = Math.max(1, Math.floor((rowsBottom - rowsTop + rowGap) / (rowH + rowGap)));
  s.visibleRows = visible;
  var pages = pageCount(s, visible);
  if (s.pageOffset >= rows.length) s.pageOffset = Math.max(0, (pages - 1) * visible);

  if (listMode) {
    var rankOf = [];
    for (var ri = 0; ri < rows.length; ri++) {
      rankOf.push(ri === 0 ? 1 : (rows[ri].score === rows[ri - 1].score ? rankOf[ri - 1] : ri + 1));
    }
    var start = s.pageOffset;
    var pageRows = rows.slice(start, start + visible);
    for (var index = 0; index < pageRows.length; index++) {
      var row = pageRows[index];
      var y = rowsTop + index * (rowH + rowGap);
      var cy = y + rowH / 2;
      ctx.fillStyle = index % 2 === 0 ? palette.rowA : palette.rowB;
      fillRoundRect(innerX, y, innerW, rowH, 16 * k);
      drawText(String(rankOf[start + index]), innerX + 24 * k, cy, 27 * k, palette.rankInk, true, 'left', 46 * k);
      drawAvatar(row, innerX + 78 * k, cy, 20 * k);
      var nameX = innerX + 108 * k;
      var nameMax = Math.max(40 * k, innerX + innerW - 132 * k - nameX);
      drawText(row.name, nameX, cy, 26 * k, palette.ink, false, 'left', nameMax);
      drawText(String(row.score), innerX + innerW - 22 * k, cy, 29 * k, palette.ink, true, 'right', 110 * k);
    }
    if (message) {
      var footerFont = font(19 * k, false);
      var footerLines = wrapLines(message, innerW - 20 * k, footerFont, 2);
      for (var fi = 0; fi < footerLines.length; fi++) {
        drawText(footerLines[fi], centerX, footerTop + 14 * k + fi * 24 * k, 19 * k,
          s.statusTone === 'error' ? palette.bad : (s.statusTone === 'good' ? palette.good : palette.muted),
          false, 'center', innerW - 20 * k);
      }
    } else if (s.loading) {
      drawText('正在刷新…', centerX, footerTop + 16 * k, 18 * k, palette.muted, false, 'center', innerW - 40 * k);
    }
  } else {
    var bodyTop = rowsTop + 6 * k;
    var bodyBottom = footerTop - 6 * k;
    var bodyCenter = (bodyTop + bodyBottom) / 2;
    var bodyFont = font(22 * k, false);
    var bodyMessage = message || (s.readState === 'loading' ? '正在读取好友成绩…'
      : s.readState === 'unsupported' ? '当前微信版本暂不支持好友排行。'
        : s.readState === 'error' ? '暂时读取失败，请检查网络后重试。'
          : '还没有好友上榜，完成经典标准局后可以上榜。');
    var lines = wrapLines(bodyMessage, innerW - 30 * k, bodyFont, 3);
    for (var lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      drawText(lines[lineIndex], centerX, bodyCenter - (lines.length - 1) * 17 * k + lineIndex * 34 * k,
        22 * k, s.status ? (s.statusTone === 'error' ? palette.bad : palette.ink) : palette.muted,
        false, 'center', innerW - 30 * k);
    }
    if (s.readState === 'error' || s.readState === 'unsupported' || s.ownKnown === false) {
      var retryW = 230 * k, retryH = 64 * k;
      var retryY = Math.min(bodyCenter + lines.length * 17 * k + 26 * k, bodyBottom - retryH);
      if (retryY > bodyCenter) {
        drawButton('重新读取', centerX - retryW / 2, retryY, retryW, retryH, 'quiet');
        addHit('retry-read', centerX - retryW / 2, retryY, retryW, retryH);
      }
    }
  }

  if (listMode && rows.length > visible) {
    var pw = 156 * k, ph = 84 * k;
    var pageY = bottomRowY + (bottomRowH - ph) / 2;
    var nextX = W - margin - pw;
    var prevX = nextX - pw - 12 * k;
    if (s.pageOffset + visible < rows.length) {
      drawButton('下一页', nextX, pageY, pw, ph, 'primary', 25 * k);
      addHit('page-next', nextX, pageY, pw, ph);
    }
    if (s.pageOffset > 0) {
      drawButton('上一页', prevX, pageY, pw, ph, 'quiet', 25 * k);
      addHit('page-prev', prevX, pageY, pw, ph);
    }
    var hintX = (s.pageOffset > 0 ? prevX : nextX) - 18 * k;
    drawText('第 ' + Math.floor(s.pageOffset / visible + 1) + '/' + pages + ' 页',
      hintX, pageY + ph / 2, 19 * k, palette.muted, false, 'right', 170 * k);
  }
}

function isLive(s) {
  return !!s && !s.closed && active === s;
}

function parseScoreValue(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,8}$/.test(value)) return 0;
  var parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
}

function parseOwnResponse(result, key) {
  if (!result || !Array.isArray(result.KVDataList)) return { status: 'error' };
  var pair = null;
  for (var i = 0; i < result.KVDataList.length; i++) {
    var item = result.KVDataList[i];
    if (item && item.key === key) { pair = item; break; }
  }
  if (!pair) return { status: 'ok', found: false, score: 0 };
  var score = parseScoreValue(pair.value);
  if (!score) return { status: 'error' };
  return { status: 'ok', found: true, score: score };
}

function parseFriendResponse(result, key) {
  if (!result || !Array.isArray(result.data)) return { status: 'error' };
  var rows = [];
  for (var i = 0; i < result.data.length; i++) {
    var item = result.data[i];
    if (!item || typeof item !== 'object') continue;
    var list = item.KVDataList;
    if (!Array.isArray(list)) continue;
    var pair = null;
    for (var j = 0; j < list.length; j++) {
      if (list[j] && list[j].key === key) { pair = list[j]; break; }
    }
    if (!pair) continue;
    var score = parseScoreValue(pair.value);
    if (!score) continue;
    var name = '';
    if (typeof item.nickname === 'string' && item.nickname.trim()) name = item.nickname.trim();
    else if (typeof item.nickName === 'string' && item.nickName.trim()) name = item.nickName.trim();
    var avatarUrl = '';
    if (typeof item.avatarUrl === 'string' && /^https?:\/\//.test(item.avatarUrl)) avatarUrl = item.avatarUrl;
    rows.push({ name: name || '微信好友', score: score, avatarUrl: avatarUrl });
  }
  rows.sort(function (a, b) { return b.score - a.score; });
  return { status: 'ok', rows: rows };
}

function callWithTimeout(invoke, arg, timeoutMs, decode) {
  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      resolve({ status: 'timeout' });
    }, timeoutMs);
    function finish(value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    }
    try {
      if (typeof invoke !== 'function') { finish({ status: 'unsupported' }); return; }
      invoke(Object.assign({}, arg, {
        success: function (result) { finish(decode(result)); },
        fail: function (error) { finish({ status: 'error', error: error }); }
      }));
    } catch (error) {
      finish({ status: 'error', error: error });
    }
  });
}

function callFriend(s, key) {
  return callWithTimeout(wx.getFriendCloudStorage && wx.getFriendCloudStorage.bind(wx), { keyList: [key] }, READ_TIMEOUT, function (result) {
    return parseFriendResponse(result, key);
  });
}

function callOwn(s, key) {
  return callWithTimeout(wx.getUserCloudStorage && wx.getUserCloudStorage.bind(wx), { keyList: [key] }, READ_TIMEOUT, function (result) {
    return parseOwnResponse(result, key);
  });
}

function callWrite(s, key, score) {
  return callWithTimeout(wx.setUserCloudStorage && wx.setUserCloudStorage.bind(wx), {
    KVDataList: [{ key: key, value: String(score) }]
  }, WRITE_TIMEOUT, function () { return { status: 'ok' }; });
}

function callRemove(s, key) {
  return callWithTimeout(wx.removeUserCloudStorage && wx.removeUserCloudStorage.bind(wx), { keyList: [key] }, WRITE_TIMEOUT, function () {
    return { status: 'ok' };
  });
}

function setStatus(s, value, tone) {
  s.status = value || '';
  s.statusTone = tone || 'info';
}

function applyFriendResult(s, token, outcome) {
  if (!isLive(s) || token !== s.readToken) return;
  s.pending = Math.max(0, s.pending - 1);
  s.loading = s.pending > 0;
  if (outcome.status === 'ok') {
    s.rows = outcome.rows;
    s.pageOffset = 0;
    s.readState = outcome.rows.length ? 'ready' : 'empty';
    s.stale = false;
  } else if (outcome.status === 'unsupported') {
    s.readState = 'unsupported';
  } else if (s.rows.length > 0) {
    s.readState = 'ready';
    s.stale = true;
  } else {
    s.readState = 'error';
  }
  draw();
}

function applyOwnResult(s, token, outcome) {
  if (!isLive(s) || token !== s.readToken) return;
  s.pending = Math.max(0, s.pending - 1);
  s.loading = s.pending > 0;
  if (s.mutation) return;
  if (outcome.status === 'ok') {
    s.ownKnown = true;
    s.ownScore = outcome.score || 0;
  } else {
    s.ownKnown = false;
  }
  draw();
}

function requestRead(s, keepRows) {
  var token = ++s.readToken;
  s.pending = 2;
  s.loading = true;
  s.menu = false;
  s.confirm = null;
  if (!keepRows) {
    s.rows = [];
    s.pageOffset = 0;
    s.readState = 'loading';
    s.stale = false;
    s.status = '';
  } else if (s.rows.length) {
    s.stale = true;
  }
  draw();
  callFriend(s, s.key).then(function (outcome) { applyFriendResult(s, token, outcome); });
  callOwn(s, s.key).then(function (outcome) { applyOwnResult(s, token, outcome); });
}

function refreshRows(s) {
  var token = ++s.readToken;
  callFriend(s, s.key).then(function (outcome) {
    if (!isLive(s) || token !== s.readToken) return;
    if (outcome.status === 'ok') {
      s.rows = outcome.rows;
      s.readState = outcome.rows.length ? 'ready' : 'empty';
      s.stale = false;
      draw();
    } else {
      s.stale = true;
      draw();
    }
  });
}

function validateOwnForWrite(s) {
  return callOwn(s, s.key).then(function (outcome) {
    if (!isLive(s)) return null;
    if (outcome.status !== 'ok') {
      s.ownKnown = false;
      setStatus(s, outcome.status === 'timeout'
        ? '核对榜上成绩超时，本次未写入；请稍后重试。'
        : '暂时无法读取榜上成绩，本次未写入。', 'error');
      draw();
      return null;
    }
    s.ownKnown = true;
    s.ownScore = outcome.score || 0;
    return s.ownScore;
  });
}

function runSubmit(s, score) {
  if (!isLive(s) || s.mutation) return;
  s.mutation = 'submit';
  s.menu = false;
  s.confirm = null;
  setStatus(s, '正在核对榜上成绩…');
  draw();
  validateOwnForWrite(s).then(function (current) {
    if (!isLive(s)) return;
    if (current === null) { s.mutation = null; draw(); return; }
    if (current >= score) {
      s.mutation = null;
      setStatus(s, '好友榜已有不低于本机的成绩（' + current + ' 分），保留原成绩。', 'info');
      draw();
      return;
    }
    setStatus(s, '正在提交正式纪录…');
    draw();
    callWrite(s, s.key, score).then(function (written) {
      if (!isLive(s)) return;
      if (written.status === 'ok') {
        s.writeAccepted = true;
        setStatus(s, '微信已接受写入，正在核对本人分数…');
        draw();
        callOwn(s, s.key).then(function (confirmed) {
          if (!isLive(s)) return;
          if (confirmed.status === 'ok') {
            s.ownKnown = true;
            s.ownScore = confirmed.score || 0;
            if (confirmed.found && confirmed.score >= score) {
              setStatus(s, '已上榜 ' + score + ' 分。', 'good');
              refreshRows(s);
            } else {
              setStatus(s, '成绩已提交，榜单暂未刷新；稍后可重新核对。', 'info');
            }
          } else {
            s.ownKnown = false;
            setStatus(s, '成绩已提交，暂未确认回读结果；稍后可重新核对。', 'info');
          }
          s.mutation = null;
          draw();
        });
        return;
      }
      if (written.status === 'timeout') {
        setStatus(s, '写入结果未知，正在核对…');
        draw();
        callOwn(s, s.key).then(function (confirmed) {
          if (!isLive(s)) return;
          if (confirmed.status === 'ok' && confirmed.found && confirmed.score >= score) {
            s.ownKnown = true;
            s.ownScore = confirmed.score;
            setStatus(s, '已上榜 ' + score + ' 分。', 'good');
            refreshRows(s);
          } else {
            setStatus(s, '暂未确认写入结果，请重新核对后再试；不会自动重复写入。', 'error');
          }
          s.mutation = null;
          draw();
        });
        return;
      }
      s.mutation = null;
      setStatus(s, written.status === 'unsupported' ? '当前微信版本不支持写入成绩。' : '提交失败，原有榜上成绩已保留。', 'error');
      draw();
    });
  });
}

function runRemove(s) {
  if (!isLive(s) || s.mutation) return;
  s.mutation = 'remove';
  s.menu = false;
  s.confirm = null;
  setStatus(s, '正在核对榜上成绩…');
  draw();
  callOwn(s, s.key).then(function (current) {
    if (!isLive(s)) return;
    if (current.status !== 'ok') {
      s.ownKnown = false;
      setStatus(s, current.status === 'timeout' ? '核对榜上成绩超时，本次未撤下。' : '暂时无法读取榜上成绩，本次未撤下。', 'error');
      s.mutation = null;
      draw();
      return;
    }
    s.ownKnown = true;
    s.ownScore = current.score || 0;
    if (!current.found) {
      s.mutation = null;
      setStatus(s, '当前没有可撤下的好友榜成绩。', 'info');
      draw();
      return;
    }
    setStatus(s, '正在撤下我的成绩…');
    draw();
    callRemove(s, s.key).then(function (removed) {
      if (!isLive(s)) return;
      if (removed.status === 'unsupported') {
        s.mutation = null;
        setStatus(s, '当前微信版本不支持撤下成绩。', 'error');
        draw();
        return;
      }
      if (removed.status === 'error') {
        s.mutation = null;
        setStatus(s, '撤下失败，请稍后重试。', 'error');
        draw();
        return;
      }
      setStatus(s, removed.status === 'timeout' ? '撤下结果未知，正在核对…' : '撤下已受理，正在核对本人分数…');
      draw();
      callOwn(s, s.key).then(function (confirmed) {
        if (!isLive(s)) return;
        if (confirmed.status === 'ok') {
          s.ownKnown = true;
          s.ownScore = confirmed.score || 0;
          if (!confirmed.found) {
            setStatus(s, '已撤下本人好友榜成绩，本机纪录仍保留。', 'good');
            refreshRows(s);
          } else {
            setStatus(s, '撤下请求已提交，榜上成绩暂未移除，请稍后重查。', 'info');
          }
        } else {
          s.ownKnown = false;
          setStatus(s, '撤下请求已提交，暂未确认结果，请稍后重查。', 'info');
        }
        s.mutation = null;
        draw();
      });
    });
  });
}

function handleAction(s, id) {
  if (!isLive(s) || s.mutation) return;
  if (id === 'own') {
    if (s.menu || s.confirm) {
      s.menu = false;
      s.confirm = null;
      setStatus(s, '');
      draw();
      return;
    }
    if (s.localScore <= 0 && s.ownScore <= 0) {
      setStatus(s, '完成并保存一局经典标准局后才能上榜。', 'info');
      draw();
      return;
    }
    if (s.ownKnown === false && s.localScore <= 0) {
      requestRead(s, true);
      return;
    }
    s.menu = true;
    s.confirm = null;
    setStatus(s, '');
    draw();
    return;
  }
  if (id === 'act-submit') {
    if (s.localScore <= 0) { setStatus(s, '没有可上榜的正式纪录。', 'info'); s.menu = false; draw(); return; }
    s.confirm = 'submit';
    s.menu = false;
    draw();
    return;
  }
  if (id === 'act-remove') {
    if (s.ownScore <= 0) { setStatus(s, '当前没有可撤下的好友榜成绩。', 'info'); s.menu = false; draw(); return; }
    s.confirm = 'remove';
    s.menu = false;
    draw();
    return;
  }
  if (id === 'act-cancel' || id === 'confirm-no') {
    s.menu = false;
    s.confirm = null;
    setStatus(s, '');
    draw();
    return;
  }
  if (id === 'confirm-yes') {
    if (s.confirm === 'submit') runSubmit(s, s.localScore);
    else if (s.confirm === 'remove') runRemove(s);
    return;
  }
  if (id === 'retry-read') {
    requestRead(s, s.rows.length > 0);
    return;
  }
  if (id === 'page-prev') {
    s.pageOffset = Math.max(0, s.pageOffset - (s.visibleRows || 1));
    draw();
    return;
  }
  if (id === 'page-next') {
    s.pageOffset = s.pageOffset + (s.visibleRows || 1);
    draw();
  }
}

function toCanvasPoint(touch) {
  var rawX = Number(touch.clientX);
  var rawY = Number(touch.clientY);
  if (!Number.isFinite(rawX)) rawX = Number(touch.pageX);
  if (!Number.isFinite(rawY)) rawY = Number(touch.pageY);
  if (!Number.isFinite(rawX)) rawX = Number(touch.x);
  if (!Number.isFinite(rawY)) rawY = Number(touch.y);
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return null;
  var size = nowCanvas();
  if (viewport && viewport.width > 0 && viewport.height > 0) {
    return {
      x: (rawX - viewport.x) * size.width / viewport.width,
      y: (rawY - viewport.y) * size.height / viewport.height
    };
  }
  return { x: rawX, y: rawY };
}

if (typeof wx.onTouchStart === 'function') {
  wx.onTouchStart(function (event) {
    if (!active || active.closed) return;
    var touch = event && event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    var point = toCanvasPoint(touch);
    if (!point) return;
    var hit = null;
    for (var i = hitRects.length - 1; i >= 0; i--) {
      var rect = hitRects[i];
      if (point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h) {
        hit = rect;
        break;
      }
    }
    active.touchId = touch.identifier == null ? 0 : touch.identifier;
    active.touchHit = hit ? hit.id : null;
    active.touchPoint = point;
  });
}

if (typeof wx.onTouchEnd === 'function') {
  wx.onTouchEnd(function (event) {
    if (!active || active.closed) return;
    var touch = event && event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    var id = touch.identifier == null ? 0 : touch.identifier;
    if (active.touchId != null && id !== active.touchId) return;
    var point = toCanvasPoint(touch);
    var hitId = active.touchHit;
    active.touchId = null;
    active.touchHit = null;
    if (!point || !hitId) return;
    var start = active.touchPoint;
    if (!start) return;
    if (Math.abs(point.x - start.x) > 24 || Math.abs(point.y - start.y) > 24) return;
    var stillInside = false;
    for (var i = hitRects.length - 1; i >= 0; i--) {
      var rect = hitRects[i];
      if (rect.id === hitId && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h) {
        stillInside = true;
        break;
      }
    }
    if (stillInside) handleAction(active, hitId);
  });
}

if (typeof wx.onTouchCancel === 'function') {
  wx.onTouchCancel(function () {
    if (!active) return;
    active.touchId = null;
    active.touchHit = null;
    active.touchPoint = null;
  });
}

function closeActive() {
  if (!active) return;
  active.closed = true;
  active = null;
  hitRects = [];
  var size = nowCanvas();
  ctx.clearRect(0, 0, size.width, size.height);
}

function isValidVersion(value) {
  return typeof value === 'string' && /^[A-Za-z0-9._-]{1,80}$/.test(value);
}

function readInsets(value) {
  var top = value && Number(value.top);
  var bottom = value && Number(value.bottom);
  return {
    top: Number.isFinite(top) && top > 0 ? top : 0,
    bottom: Number.isFinite(bottom) && bottom > 0 ? bottom : 0
  };
}

wx.onMessage(function (message) {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'engine') {
    if (message.event === 'viewport' && Number(message.width) > 0 && Number(message.height) > 0) {
      viewport = {
        x: Number(message.x) || 0,
        y: Number(message.y) || 0,
        width: Number(message.width),
        height: Number(message.height)
      };
      if (active && !active.closed) draw();
    }
    return;
  }
  if (message.type !== NAMESPACE || message.version !== VERSION) return;
  if (typeof message.panelId !== 'string' || typeof message.action !== 'string') return;

  if (message.action === 'close') {
    closeActive();
    return;
  }
  if (message.action === 'open') {
    closeActive();
    if (!isValidVersion(message.rulesVersion)) {
      var invalid = {
        panelId: message.panelId, key: '', localScore: 0, rows: [], ownScore: 0, ownKnown: false,
        readState: 'error', status: '排行榜规则版本无效。', statusTone: 'error', readToken: 0,
        pending: 0, loading: false, stale: false, menu: false, confirm: null, mutation: null,
        pageOffset: 0, closed: false, seq: ++sessionSeq, insets: readInsets(message.insets)
      };
      active = invalid;
      draw();
      return;
    }
    active = {
      panelId: message.panelId,
      key: PREFIX + message.rulesVersion,
      localScore: Number.isSafeInteger(message.score) && message.score > 0 ? message.score : 0,
      rows: [], ownScore: 0, ownKnown: false,
      readState: 'loading', status: '', statusTone: 'info', readToken: 0,
      pending: 0, loading: false, stale: false, menu: false, confirm: null, mutation: null,
      pageOffset: 0, closed: false, seq: ++sessionSeq,
      touchId: null, touchHit: null, touchPoint: null, insets: readInsets(message.insets)
    };
    requestRead(active, false);
    return;
  }
  if (!active || active.closed || message.panelId !== active.panelId) return;
  if (message.action === 'refresh') {
    requestRead(active, active.rows.length > 0);
    return;
  }
  // 兼容已经发出的旧客户端协议：操作仍由当前面板会话执行。
  if (message.action === 'submit' || message.action === 'remove') {
    if (message.action === 'submit') {
      var score = Number(message.score);
      if (!Number.isSafeInteger(score) || score <= 0) return;
      if (score > active.localScore) active.localScore = score;
      runSubmit(active, score);
    } else {
      runRemove(active);
    }
  }
});

draw();
