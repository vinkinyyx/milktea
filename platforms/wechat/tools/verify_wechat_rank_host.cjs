const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require(path.join(__dirname, '../../../common/game/node_modules/typescript'));

const sourcePath = path.join(__dirname, '../runtime/WechatFriendRankView.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;

function makeNode(name) {
  return {
    name, children: [], parent: null, active: true, isValid: true, destroyQueued: false,
    addChild(child) { if (child.parent) child.removeFromParent(); this.children.push(child); child.parent = this; },
    removeFromParent() { if (!this.parent) return; const p = this.parent; p.children.splice(p.children.indexOf(this), 1); this.parent = null; },
    addComponent(Type) { if (Type.name === 'UITransform') return { setContentSize() {}, convertToNodeSpaceAR(point) { return point; } }; return {}; },
    on() {},
    setPosition() {},
    destroy() { if (this.destroyQueued || !this.isValid) return false; this.destroyQueued = true; return true; },
    flushDestroy() { for (const child of [...this.children]) child.flushDestroy(); this.removeFromParent(); this.isValid = false; }
  };
}

class Node { constructor(name) { return makeNode(name); } }
Node.EventType = { TOUCH_START: 'touch-start', TOUCH_END: 'touch-end', TOUCH_CANCEL: 'touch-cancel' };
class UITransform {}
class SubContextView {}

function makeHarness() {
  let now = 0;
  let timerId = 0;
  const timers = new Map();
  const timeouts = [];
  const authCalls = [];
  const settingCalls = [];
  const messages = [];
  const buttons = [];
  const roots = [];
  let allowed = false;
  let privacyNeedAuthorization = false;
  const privacyAuthorizeCalls = [];
  const touchHandlers = { start: null, end: null, cancel: null };
  const wx = {
    getWindowInfo() { return { windowWidth: 402, windowHeight: 874, safeArea: { top: 54, left: 0, right: 402, bottom: 840 } }; },
    onTouchStart(callback) { touchHandlers.start = callback; }, onTouchEnd(callback) { touchHandlers.end = callback; }, onTouchCancel(callback) { touchHandlers.cancel = callback; },
    offTouchStart(callback) { if (touchHandlers.start === callback) touchHandlers.start = null; }, offTouchEnd(callback) { if (touchHandlers.end === callback) touchHandlers.end = null; }, offTouchCancel(callback) { if (touchHandlers.cancel === callback) touchHandlers.cancel = null; },
    setPrivacyNeedAuthorization(value) { privacyNeedAuthorization = value; },
    getPrivacySetting(options) { options.success({ needAuthorization: privacyNeedAuthorization }); },
    requirePrivacyAuthorize(options) { privacyAuthorizeCalls.push(options); },
    getSetting(options) { settingCalls.push(options); options.success({ authSetting: { 'scope.WxFriendInteraction': allowed } }); },
    authorize(options) { authCalls.push({ ...options, success: () => { allowed = true; options.success(); }, fail: options.fail }); },
    openSetting(options) { settingCalls.push({ ...options, success: result => { allowed = !!result.authSetting?.['scope.WxFriendInteraction']; options.success(result); }, fail: options.fail }); },
    getOpenDataContext() { return { postMessage(message) { messages.push(message); } }; }
  };
  const context = {
    exports: {},
    require(id) {
      if (id === 'cc') return { Node, UITransform, SubContextView, view: { getVisibleSize: () => ({ width: 750, height: 1628 }) } };
      if (id === './WechatHost') return { wechatApi: () => wx };
      throw new Error('unexpected require: ' + id);
    },
    setTimeout(fn, ms) { const id = ++timerId; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    Promise, String, Number, Math, Array, Object, Error, Record: Object
  };
  vm.runInNewContext(`(function(exports,require,module){${compiled}\n})`, context)(context.exports, context.require, { exports: context.exports });
  const View = context.exports.WechatFriendRankView;
  const view = new View();
  const theme = {
    background() {}, panel() {},
    text(parent, value) { const label = { value, setText(v) { this.value = v; } }; return label; },
    button(parent, label, rect, action) {
      const node = new Node('button:' + label);
      parent.addChild(node);
      buttons.push({ label, action, rect, node });
    }
  };
  function open(onClose = () => {}) {
    const container = new Node('container');
    const dispose = view.openLeaderboard(container, { score: 180, rulesVersion: 'rules-1', onClose, theme });
    const root = container.children[0]; roots.push(root);
    return { container, root, dispose };
  }
  function click(label) {
    const button = [...buttons].reverse().find(item => item.label === label && item.node.parent && item.node.active);
    assert.ok(button, `button ${label} should be attached and interactive`);
    const x = button.rect.x + button.rect.width / 2, y = button.rect.y + button.rect.height / 2;
    view.handleOverlayPointer('start', 41, x, y);
    view.handleOverlayPointer('end', 41, x, y);
    return button;
  }
  function tapAt(pointerId, start, end = start) {
    view.handleOverlayPointer('start', pointerId, start.x, start.y);
    view.handleOverlayPointer('end', pointerId, end.x, end.y);
  }
  async function flush() { for (let i = 0; i < 30; i++) await Promise.resolve(); }
  async function advance(ms) {
    now += ms;
    for (;;) {
      const due = [...timers.entries()].filter(([, item]) => item.at <= now).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]); due[1].fn(); await flush();
    }
    await flush();
  }
  return { wx, view, buttons, roots, authCalls, privacyAuthorizeCalls, settingCalls, messages, timers, touchHandlers, open, click, tapAt, flush, advance };
}

async function run() {
  const results = [];
  {
    const h = makeHarness(); let closed = 0;
    h.open(() => closed++);
    const back = h.buttons.find(item => item.label === '返回');
    const center = { x: back.rect.x + back.rect.width / 2, y: back.rect.y + back.rect.height / 2 };
    h.view.handleOverlayPointer('start', 7, center.x, center.y);
    h.view.handleOverlayPointer('end', 8, center.x, center.y);
    assert.equal(closed, 0, 'another pointer cannot complete the active tap');
    h.view.handleOverlayPointer('start', 7, center.x, center.y);
    h.view.handleOverlayPointer('end', 7, center.x + back.rect.width, center.y);
    assert.equal(closed, 0, 'release outside the button does not close the overlay');
    h.view.handleOverlayPointer('start', 7, center.x, center.y);
    h.view.handleOverlayPointer('end', 7, center.x, center.y);
    assert.equal(closed, 1, 'matching start and end inside the back button close exactly once');
    results.push('overlay-back-pointer-identity-and-hit-test');
  }
  {
    const h = makeHarness(); let closed = 0;
    h.open(() => closed++);
    const back = h.buttons.find(item => item.label === '返回');
    back.action();
    back.action();
    assert.equal(closed, 1, 'the native back-node path is idempotent');
    results.push('native-back-node-close-idempotent');
  }
  {
    const h = makeHarness(); let closed = 0;
    h.open(() => closed++);
    const touch = { identifier: 9, clientX: 72, clientY: 729 };
    h.touchHandlers.start({ changedTouches: [touch] });
    h.touchHandlers.end({ changedTouches: [touch] });
    assert.equal(closed, 1, 'WeChat host touch coordinates reach the back hit area');
    assert.equal(h.touchHandlers.start, null, 'native listeners are removed when the overlay closes');
    results.push('wechat-native-touch-coordinate-routing-and-cleanup');
  }
  {
    const h = makeHarness();
    const first = h.open(); await h.flush();
    assert.equal(h.authCalls.length, 1);
    h.authCalls[0].fail({ errMsg: 'authorize:fail auth deny' }); await h.flush();
    for (let i = 0; i < 10; i++) {
      const stale = h.click('重新检查');
      await h.flush();
      assert.equal(stale.node.parent, null, 'retired action leaves the hit-test tree immediately');
      assert.equal(stale.node.destroyQueued, true);
      assert.ok(first.root.children.find(n => n.name === 'FriendRankActions').children.length <= 2);
    }
    assert.equal(h.authCalls.length, 1, 'a remembered refusal does not repeatedly prompt');
    assert.ok(h.buttons.length < 30, 'each retry creates one bounded button generation');
    h.click('返回');
    assert.equal(h.timers.size, 0);
    results.push('deferred-destroy-bounded-and-detached');
  }
  {
    const h = makeHarness();
    h.open(); await h.flush();
    assert.equal(h.authCalls.length, 1, 'first authorize attempt starts');
    await h.advance(5000);
    assert.equal(h.authCalls.length, 1, 'authorization timeout is not stored as denial and does not self-loop');
    assert.equal(h.messages.filter(m => m.action === 'open').length, 0);
    h.click('重试'); await h.flush();
    assert.equal(h.authCalls.length, 2, 'second user action issues a new authorize call');
    h.authCalls[1].success(); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 1, 'success opens the ODC once');
    h.authCalls[0].success(); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 1, 'late first callback cannot duplicate open');
    results.push('first-timeout-second-auth-success-single-open');
  }
  {
    const h = makeHarness();
    h.open(); await h.flush();
    h.authCalls[0].fail({ errMsg: 'authorize:fail auth deny' }); await h.flush();
    h.click('去开启权限');
    h.settingCalls.at(-1).success({ authSetting: { 'scope.WxFriendInteraction': true } }); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 1);
    results.push('explicit-denial-settings-return-success');
  }
  {
    const h = makeHarness();
    h.wx.setPrivacyNeedAuthorization(true);
    h.open(); await h.flush();
    h.privacyAuthorizeCalls[0].fail({ errMsg: 'requirePrivacyAuthorize:fail cancel' }); await h.flush();
    h.click('返回');
    h.open(); await h.flush();
    assert.equal(h.privacyAuthorizeCalls.length, 1, 'a remembered privacy refusal is not prompted again on page re-entry');
    h.click('重新检查'); await h.flush();
    assert.equal(h.privacyAuthorizeCalls.length, 2, 'privacy authorization retry requires an explicit user action');
    h.privacyAuthorizeCalls[1].success(); await h.flush();
    h.authCalls[0].success(); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 1);
    results.push('privacy-denial-no-reprompt-until-explicit-retry');
  }
  {
    const h = makeHarness();
    const a = h.open(); await h.flush();
    a.dispose();
    const b = h.open(); await h.flush();
    h.authCalls[0].success(); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 0, 'old panel callback cannot open on behalf of new panel');
    h.authCalls[1].success(); await h.flush();
    assert.equal(h.messages.filter(m => m.action === 'open').length, 1);
    b.dispose();
    results.push('old-session-callback-isolation');
  }
  {
    const h = makeHarness();
    for (let i = 0; i < 10; i++) {
      const session = h.open(); await h.flush();
      h.click('返回');
      session.root.flushDestroy();
    }
    assert.equal(h.roots.length, 10);
    assert.equal(h.timers.size, 0);
    results.push('ten-enter-fast-close-cycles');
  }
  console.log(JSON.stringify({ status: 'PASS', checks: results.length, result: results }));
}

run().catch(error => { console.error(error); process.exitCode = 1; });
