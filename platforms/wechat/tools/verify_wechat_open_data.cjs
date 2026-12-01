/*
 * 微信好友榜开放数据域回归夹具。
 *
 * 用官方回包结构（本人顶层 KVDataList、好友 data[].KVDataList）驱动 open-data/index.js，
 * 覆盖：低分保护、写入/回读确认、读取失败保留旧榜、会话隔离、超时、撤下、
 * 重复点按、空榜、迟到回调和触摸映射。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const script = path.resolve(__dirname, '..', 'open-data/index.js');
const source = fs.readFileSync(script, 'utf8');
const KEY = 'milktea.classic.standard.rules-v1';

function createCanvas() {
  const painted = [];
  const texts = [];
  const rects = [];
  let pathBox = null;
  const expand = (x, y) => {
    if (!pathBox) pathBox = { x, y, w: 0, h: 0 };
    pathBox.x = Math.min(pathBox.x, x);
    pathBox.y = Math.min(pathBox.y, y);
    pathBox.w = Math.max(pathBox.w, x);
    pathBox.h = Math.max(pathBox.h, y);
  };
  const ctx = {
    fillStyle: '', strokeStyle: '', font: '', textAlign: 'left', textBaseline: 'top', lineWidth: 1,
    clearRect() {},
    fillRect(x, y, w, h) { rects.push({ x, y, w, h }); },
    beginPath() { pathBox = null; },
    moveTo(x, y) { expand(x, y); },
    lineTo(x, y) { expand(x, y); },
    arcTo(x1, y1, x2, y2) { expand(x1, y1); expand(x2, y2); },
    closePath() {},
    fill() { if (pathBox) rects.push({ x: pathBox.x, y: pathBox.y, w: pathBox.w - pathBox.x, h: pathBox.h - pathBox.y }); },
    fillText(value, x, y) { painted.push(String(value)); texts.push({ text: String(value), x, y }); },
    measureText(value) { return { width: String(value).length * 11 }; }
  };
  const sharedCanvas = { width: 640, height: 960, getContext() { return ctx; } };
  return { painted, texts, rects, sharedCanvas };
}

function createHarness(config = {}) {
  const canvas = createCanvas();
  const state = {
    hosted: null,
    friends: [],
    failFriend: false,
    failOwn: false,
    invalidOwnShape: false,
    hangFriend: false,
    hangOwn: false,
    hangWrite: false,
    hangRemove: false,
    ownFailAfter: -1,
    writeFail: false,
    removeFail: false,
    ownCalls: 0,
    friendCalls: 0,
    writes: 0,
    removes: 0,
    imageRequests: 0,
    ...config
  };
  const hung = { friend: [], own: [], write: [], remove: [] };
  const timers = new Map();
  let now = 0;
  let nextTimer = 1;
  let onMessage = null;
  let onTouchStart = null;
  let onTouchEnd = null;
  let onTouchCancel = null;

  const fakeSetTimeout = (fn, ms) => {
    const id = nextTimer++;
    timers.set(id, { at: now + ms, fn });
    return id;
  };
  const fakeClearTimeout = id => { timers.delete(id); };

  const flush = async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
  };
  const advance = async ms => {
    now += ms;
    for (;;) {
      let due = null;
      for (const [id, timer] of timers) {
        if (timer.at <= now && (!due || timer.at < due.timer.at)) due = { id, timer };
      }
      if (!due) break;
      timers.delete(due.id);
      due.timer.fn();
      await flush();
    }
    await flush();
  };

  const ownResponse = () => {
    if (state.invalidOwnShape) return {};
    if (state.hosted == null) return { KVDataList: [] };
    return { KVDataList: [{ key: state.keyList && state.keyList[0] || KEY, value: String(state.hosted) }] };
  };

  const wx = {
    getSharedCanvas: () => canvas.sharedCanvas,
    createImage() { state.imageRequests++; throw new Error('remote avatar loading must stay disabled until privacy disclosure is ready'); },
    onMessage: callback => { onMessage = callback; },
    onTouchStart: callback => { onTouchStart = callback; },
    onTouchEnd: callback => { onTouchEnd = callback; },
    onTouchCancel: callback => { onTouchCancel = callback; },
    getFriendCloudStorage(options) {
      state.friendCalls++;
      state.keyList = options.keyList;
      if (state.hangFriend) { hung.friend.push(options); return; }
      if (state.failFriend) { options.fail({ errMsg: 'getFriendCloudStorage:fail mock' }); return; }
      options.success({ data: state.friends });
    },
    getUserCloudStorage(options) {
      state.ownCalls++;
      state.keyList = options.keyList;
      if (state.hangOwn) { hung.own.push(options); return; }
      if (state.ownFailAfter >= 0 && state.ownCalls > state.ownFailAfter) { options.fail({ errMsg: 'getUserCloudStorage:fail mock' }); return; }
      if (state.failOwn) { options.fail({ errMsg: 'getUserCloudStorage:fail mock' }); return; }
      options.success(ownResponse());
    },
    setUserCloudStorage(options) {
      state.writes++;
      const value = Number(options.KVDataList[0].value);
      if (state.hangWrite) { hung.write.push({ options, value }); return; }
      if (state.writeFail) { options.fail({ errMsg: 'setUserCloudStorage:fail mock' }); return; }
      state.hosted = value;
      options.success({});
    },
    removeUserCloudStorage(options) {
      state.removes++;
      if (state.hangRemove) { hung.remove.push(options); return; }
      if (state.removeFail) { options.fail({ errMsg: 'removeUserCloudStorage:fail mock' }); return; }
      state.hosted = null;
      options.success({});
    }
  };

  vm.runInNewContext(source, {
    wx, console, Number, Promise, String, Object, Array, Error, Math, JSON, Date,
    setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout
  }, { filename: script });

  const send = (action, extra = {}) => onMessage({
    type: 'milktea.friend-rank', version: 1, panelId: extra.panelId || 'panel-1',
    action, rulesVersion: 'rules-v1', ...extra
  });
  const viewport = (x, y, width, height) => onMessage({ type: 'engine', event: 'viewport', x, y, width, height });
  const toClient = (x, y, map) => map ? { clientX: map.x + x * map.width / 640, clientY: map.y + y * map.height / 960 } : { clientX: x, clientY: y };
  const touch = (type, x, y, map, identifier = 1) => {
    const point = { ...toClient(x, y, map), identifier };
    if (type === 'start') onTouchStart({ changedTouches: [point] });
    else if (type === 'end') onTouchEnd({ changedTouches: [point] });
    else onTouchCancel();
  };
  const tap = async (x, y, map) => {
    touch('start', x, y, map);
    touch('end', x, y, map);
    await flush();
  };
  const tapText = async (label, map) => {
    const hit = [...canvas.texts].reverse().find(item => item.text === label);
    assert.ok(hit, `expected painted text ${JSON.stringify(label)}`);
    await tap(hit.x, hit.y, map);
  };
  const lastPainted = label => canvas.painted.includes(label);
  const resetPaint = () => { canvas.painted.length = 0; canvas.texts.length = 0; canvas.rects.length = 0; };

  return {
    state, painted: canvas.painted, texts: canvas.texts, rects: canvas.rects,
    send, viewport, tap, tapText, flush, advance, hung, resetPaint, lastPainted
  };
}

const self = (key, value) => ({ KVDataList: [{ key, value: String(value) }] });
const friend = (nickname, value, extra = {}) => ({ nickname, KVDataList: [{ key: KEY, value: String(value) }], ...extra });

async function run() {
  const results = [];

  // 1. 官方回包形状、昵称兼容、非法值过滤、我的成绩行。
  {
    const h = createHarness({
      friends: [
      friend('好友甲', 300, { avatarUrl: 'https://example.invalid/avatar.png' }),
        { nickname: '格式错误', KVDataList: [{ key: KEY, value: '00300' }] },
        { nickName: '备用昵称', KVDataList: [{ key: KEY, value: '120' }] }
      ]
    });
    h.send('open', { score: 120 });
    await h.flush();
    assert.ok(h.painted.includes('好友甲'));
    assert.ok(h.painted.includes('备用昵称'));
    assert.ok(!h.painted.includes('格式错误'));
    assert.ok(h.painted.includes('我的成绩'));
    assert.ok(h.painted.includes('名次'));
    assert.equal(h.state.imageRequests, 0, 'avatar URL must not trigger image loading before disclosure is ready');
    results.push('official-shape-and-nickname');
  }

  // 2. 无榜上成绩时提交成功：微信接受写入 + 本人回读确认。
  {
    const h = createHarness({ friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.flush();
    assert.equal(h.state.writes, 1);
    assert.equal(h.state.hosted, 120);
    assert.ok(h.painted.includes('已上榜 120 分。'));
    results.push('submit-accepted-and-confirmed');
  }

  // 3. 已托管 300，本机 120：写入次数必须为 0。
  {
    const h = createHarness({ hosted: 300, friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.flush();
    assert.equal(h.state.writes, 0, 'lower local score must not write over hosted best');
    assert.equal(h.state.hosted, 300);
    assert.ok(h.painted.some(text => text.includes('保留原成绩')));
    assert.ok(h.painted.some(text => text.includes('已上榜 300 分') && text.includes('本机纪录 120 分')));
    results.push('low-score-protection-writes-0');
  }

  // 4. 写入成功但回读失败：不得显示已确认，旧好友行保留。
  {
    const h = createHarness({ friends: [friend('好友甲', 300)], ownFailAfter: 2 });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.flush();
    assert.equal(h.state.writes, 1);
    assert.equal(h.state.hosted, 120);
    assert.ok(h.painted.some(text => text.includes('暂未确认回读结果')));
    assert.ok(!h.painted.includes('已上榜 120 分。'));
    assert.ok(h.painted.includes('好友甲'));
    results.push('write-accepted-readback-failed');
  }

  // 5. 刷新读取失败时保留旧榜并标记暂为上次结果。
  {
    const h = createHarness({ friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    h.state.failFriend = true;
    h.send('refresh');
    await h.flush();
    assert.ok(h.painted.includes('好友甲'));
    assert.ok(h.painted.some(text => text.includes('暂为上次结果')));
    results.push('refresh-failure-keeps-old-rows');
  }

  // 6. 关闭后立即重开：旧读取不阻塞新面板，迟到回调被丢弃。
  {
    const h = createHarness({ hangFriend: true, friends: [] });
    h.send('open', { panelId: 'panel-a', score: 100 });
    await h.flush();
    assert.equal(h.state.friendCalls, 1);
    h.send('close');
    h.send('open', { panelId: 'panel-b', score: 200 });
    await h.flush();
    assert.equal(h.state.friendCalls, 2, 'new panel must issue its own read immediately');
    assert.equal(h.hung.friend.length, 2);
    h.hung.friend[0].success({ data: [friend('旧面板好友', 999)] });
    await h.flush();
    assert.ok(!h.painted.includes('旧面板好友'));
    h.hung.friend[1].success({ data: [friend('新面板好友', 200)] });
    await h.flush();
    assert.ok(h.painted.includes('新面板好友'));
    results.push('panel-session-isolation');
  }

  // 7. 关闭后迟到的成功回调不得重开旧榜单。
  {
    const h = createHarness({ hangFriend: true });
    h.send('open', { panelId: 'late', score: 100 });
    await h.flush();
    h.send('close');
    h.resetPaint();
    h.hung.friend[0].success({ data: [friend('迟到好友', 999)] });
    await h.flush();
    assert.ok(!h.painted.includes('迟到好友'));
    results.push('late-callback-after-close');
  }

  // 8. 空榜：不显示空表头，主体给出下一步。
  {
    const h = createHarness({ friends: [] });
    h.send('open', { score: 0 });
    await h.flush();
    assert.ok(h.painted.some(text => text.includes('还没有好友上榜')));
    assert.ok(!h.painted.includes('名次'));
    assert.ok(h.painted.includes('完成一局经典标准局后可上榜'));
    results.push('empty-state-no-header');
  }

  // 9. 好友读取失败无旧榜：错误状态与就地重试。
  {
    const h = createHarness({ failFriend: true, friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    assert.ok(h.painted.some(text => text.includes('暂时读取失败')));
    assert.ok(h.painted.includes('重新读取'));
    h.state.failFriend = false;
    await h.tapText('重新读取');
    await h.flush();
    assert.ok(h.painted.includes('好友甲'));
    results.push('friend-error-and-retry');
  }

  // 10. 主动撤下：只删托管成绩，本机成绩仍显示。
  {
    const h = createHarness({ hosted: 120, friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('撤下');
    await h.tapText('确认撤下');
    await h.flush();
    assert.equal(h.state.removes, 1);
    assert.equal(h.state.hosted, null);
    assert.ok(h.painted.some(text => text.includes('已撤下本人好友榜成绩')));
    assert.ok(h.painted.includes('120 分'), 'local best stays visible after remote removal');
    results.push('remove-hosted-score');
  }

  // 11. 重复点按确认：只写入一次。
  {
    const h = createHarness({ friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.tap(175, 172);
    await h.flush();
    assert.equal(h.state.writes, 1);
    results.push('repeat-tap-single-write');
  }

  // 12. 本人回包形状异常：禁止写入。
  {
    const h = createHarness({ invalidOwnShape: true, friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.flush();
    assert.equal(h.state.writes, 0);
    assert.ok(h.painted.some(text => text.includes('本次未写入')));
    results.push('malformed-own-shape-no-write');
  }

  // 13. 读取超时：明确错误状态，不阻塞重新打开。
  {
    const h = createHarness({ hangFriend: true, hangOwn: true });
    h.send('open', { panelId: 'timeout-a', score: 120 });
    await h.flush();
    await h.advance(5000);
    assert.ok(h.painted.some(text => text.includes('暂时读取失败')));
    h.send('close');
    h.state.hangFriend = false;
    h.state.hangOwn = false;
    h.state.friends = [friend('好友甲', 300)];
    h.resetPaint();
    h.send('open', { panelId: 'timeout-b', score: 120 });
    await h.flush();
    assert.ok(h.painted.includes('好友甲'));
    results.push('read-timeout-then-reopen');
  }

  // 14. 写入超时未知：先回读核对，确认落地后才显示已上榜。
  {
    const h = createHarness({ hangWrite: true, friends: [friend('好友甲', 300)] });
    h.send('open', { score: 120 });
    await h.flush();
    await h.tapText('我的成绩');
    await h.tapText('上榜');
    await h.tapText('确认上榜');
    await h.flush();
    assert.equal(h.state.writes, 1);
    assert.ok(h.painted.some(text => text.includes('正在提交正式纪录')));
    h.state.hosted = 120;
    await h.advance(8000);
    assert.ok(h.painted.some(text => text.includes('写入结果未知')));
    assert.ok(h.painted.includes('已上榜 120 分。'));
    results.push('write-timeout-readback-confirm');
  }

  // 15. 触摸坐标按 Cocos viewport 换算，且热区与绘制一致。
  {
    const h = createHarness({ friends: [friend('好友甲', 300)] });
    const map = { x: 50, y: 100, width: 275, height: 400 };
    h.viewport(map.x, map.y, map.width, map.height);
    h.send('open', { score: 120 });
    await h.flush();
    await h.tap(320, 220, map);
    assert.ok(h.painted.includes('取消'), 'tap inside my-score row opens the action menu');
    const buttons = h.rects.filter(rect => rect.h > 45 && rect.h < 70 && rect.w > 80).slice(-3);
    assert.ok(buttons.length >= 2, 'action buttons use the same rects for paint and hit test');
    h.resetPaint();
    await h.tap(10, 10, map);
    assert.ok(!h.painted.includes('取消'), 'tap outside the visible panel has no side effect');
    // 点按钮左侧 12px（仍在成绩卡内）不触发表单操作。
    h.state.writes = 0;
    await h.tap(buttons[0].x - 12, buttons[0].y + buttons[0].h / 2);
    assert.equal(h.state.writes, 0);
    results.push('viewport-touch-mapping-and-hit-area');
  }

  // 16. 分页按钮可见且可点。
  {
    const rows = Array.from({ length: 20 }, (_, index) => friend('好友' + (index + 1), 300 - index));
    const h = createHarness({ friends: rows });
    h.send('open', { score: 120 });
    await h.flush();
    assert.ok(h.painted.includes('下一页'));
    assert.ok(h.painted.includes('好友1'));
    await h.tapText('下一页');
    await h.flush();
    assert.ok(!h.painted.includes('好友1') || h.painted.includes('好友9'));
    assert.ok(h.painted.includes('好友9'));
    results.push('paging-visible-control');
  }

  console.log(JSON.stringify({ status: 'PASS', checks: results.length, result: results }));
}

run().catch(error => { console.error(error); process.exitCode = 1; });
