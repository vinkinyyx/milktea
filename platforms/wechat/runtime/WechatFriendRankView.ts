import { Node, SubContextView, UITransform, view as ccView } from 'cc';
import type { PlatformPresentation, PlatformRankTheme } from '../shared/PlatformAdapter';
import { wechatApi, type WechatTouchEvent } from './WechatHost';

type RankOptions = { score: number; rulesVersion: string; onClose: () => void; theme: PlatformRankTheme };
type Phase = 'checking' | 'ready' | 'denied-privacy' | 'denied-friend' | 'unsupported' | 'error';
type Action = { label: string; run: () => void };

const NS = 'milktea.friend-rank';
const VIEW_WIDTH = 750;
const VIEW_HEIGHT = 1334;
const AUTH_TIMEOUT = 5000;
const SHARE_TITLE = '来《奶茶挤挤》接住小料，看看谁能挤出高分！';
const SHARE_IMAGE = 'share-card.jpg';

export class WechatFriendRankView implements PlatformPresentation {
  private callback: (() => Record<string, unknown>) | null = null;
  private sequence = 0;
  private activeDispose: (() => void) | null = null;
  private authorizationDenied = false;
  private privacyAuthorizationDenied = false;
  private overlayPointer: { id: number; target: string | null } | null = null;
  private overlayHits: Array<{ id: string; rect: { x: number; y: number; width: number; height: number }; run: () => void }> = [];
  private nativeTouchActive = false;
  private removeNativeTouchListeners: (() => void) | null = null;

  get handlesOverlayInput(): boolean { return this.nativeTouchActive; }

  handleOverlayPointer(phase: 'start' | 'end' | 'cancel', pointerId: number, x: number, y: number): void {
    if (phase === 'cancel') { if (this.overlayPointer?.id === pointerId) this.overlayPointer = null; return; }
    if (phase === 'start') {
      const hit = this.overlayHits.find(item => x >= item.rect.x && x <= item.rect.x + item.rect.width && y >= item.rect.y && y <= item.rect.y + item.rect.height);
      this.overlayPointer = { id: pointerId, target: hit?.id ?? null };
      return;
    }
    const pointer = this.overlayPointer;
    this.overlayPointer = null;
    if (!pointer || pointer.id !== pointerId || !pointer.target) return;
    const hit = this.overlayHits.find(item => item.id === pointer.target && x >= item.rect.x && x <= item.rect.x + item.rect.width && y >= item.rect.y && y <= item.rect.y + item.rect.height);
    hit?.run();
  }

  initialize(): void {
    const wx = wechatApi();
    if (!wx?.showShareMenu || !wx?.onShareAppMessage) return;
    try { wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage'] }); } catch { /* 低版本缺菜单分享时仍可进游戏 */ }
    if (this.callback) return;
    this.callback = () => ({ title: SHARE_TITLE, imageUrl: SHARE_IMAGE });
    try { wx.onShareAppMessage(this.callback); } catch { this.callback = null; }
  }

  shareResult(): string | null {
    const wx = wechatApi();
    if (!wx?.shareAppMessage) return '当前微信版本暂不支持分享。';
    try {
      // 官方 API 的 path 只接受独立分包路径；普通启动卡应省略 path。
      wx.shareAppMessage({ title: '我刚玩了《奶茶挤挤》，来接住小料挑战高分！', imageUrl: SHARE_IMAGE });
      return null;
    } catch {
      return '分享暂时不可用，请稍后重试。';
    }
  }

  openLeaderboard(container: object, options: RankOptions): () => void {
    this.activeDispose?.();
    this.activeDispose = null;
    const view = this;
    const sessionSequence = ++this.sequence;
    const panelId = `rank-${sessionSequence}`;
    const parent = container as Node;
    const root = new Node('FriendRankPanel');
    parent.addChild(root);
    const rootTransform = root.addComponent(UITransform);
    rootTransform.setContentSize(VIEW_WIDTH, VIEW_HEIGHT);
    const routeNodeTouch = (phase: 'start' | 'end' | 'cancel', event: any): void => {
      const location = event.getUILocation?.() ?? event.getLocation?.();
      if (!location) return;
      const local = rootTransform.convertToNodeSpaceAR(location);
      view.handleOverlayPointer(phase, event.getID?.() ?? 0, local.x + VIEW_WIDTH / 2, local.y + VIEW_HEIGHT / 2);
    };
    const metrics = this.layout();
    const wxTouch = wechatApi();
    const nativeTouchReady = !!(wxTouch?.onTouchStart && wxTouch.onTouchEnd && wxTouch.offTouchStart && wxTouch.offTouchEnd);
    if (nativeTouchReady) {
      const toPoint = (event: WechatTouchEvent): { id: number; x: number; y: number } | null => {
        const touch = event.changedTouches?.[0] ?? event.touches?.[0];
        const info = wxTouch?.getWindowInfo?.();
        if (!touch || !info?.windowWidth || !info.windowHeight || typeof touch.clientX !== 'number' || typeof touch.clientY !== 'number') return null;
        const scale = VIEW_WIDTH / info.windowWidth;
        const visible = ccView.getVisibleSize();
        return {
          id: typeof touch.identifier === 'number' ? touch.identifier : 0,
          x: touch.clientX * scale - (visible.width - VIEW_WIDTH) / 2,
          y: (info.windowHeight - touch.clientY) * scale - (visible.height - VIEW_HEIGHT) / 2,
        };
      };
      const start = (event: WechatTouchEvent): void => { const point = toPoint(event); if (point) this.handleOverlayPointer('start', point.id, point.x, point.y); };
      const end = (event: WechatTouchEvent): void => { const point = toPoint(event); if (point) this.handleOverlayPointer('end', point.id, point.x, point.y); };
      const cancel = (event: WechatTouchEvent): void => { const point = toPoint(event); if (point) this.handleOverlayPointer('cancel', point.id, point.x, point.y); };
      wxTouch.onTouchStart!(start);
      wxTouch.onTouchEnd!(end);
      if (wxTouch.onTouchCancel) wxTouch.onTouchCancel(cancel);
      this.nativeTouchActive = true;
      this.removeNativeTouchListeners = () => {
        try { wxTouch.offTouchStart?.(start); wxTouch.offTouchEnd?.(end); wxTouch.offTouchCancel?.(cancel); } catch { /* host may already have removed listeners */ }
        this.nativeTouchActive = false;
        this.removeNativeTouchListeners = null;
      };
    } else {
      root.on(Node.EventType.TOUCH_START, (event: any) => routeNodeTouch('start', event));
      root.on(Node.EventType.TOUCH_END, (event: any) => routeNodeTouch('end', event));
      root.on(Node.EventType.TOUCH_CANCEL, (event: any) => routeNodeTouch('cancel', event));
      this.nativeTouchActive = false;
    }
    let closed = false;
    let disposed = false;
    let closeSent = false;
    let checkSequence = 0;
    let actionSequence = 0;
    let pendingCheck = 0;
    const cancelPending = new Set<() => void>();
    const hits: Array<{ id: string; rect: { x: number; y: number; width: number; height: number }; run: () => void }> = this.overlayHits = [];

    const context = (): { postMessage: (message: Record<string, unknown>) => void } | undefined => wechatApi()?.getOpenDataContext?.();

    options.theme.background(root);
    // 面板由开放数据域按同一套尺寸绘制，未获准前用共享面板皮肤占位。
    const artHost = new Node('FriendRankPanelArt');
    root.addChild(artHost);
    artHost.addComponent(UITransform).setContentSize(VIEW_WIDTH, VIEW_HEIGHT);
    options.theme.panel(artHost, metrics.panel, false);
    options.theme.text(root, '好友排行榜', { x: metrics.centerX - 330, y: VIEW_HEIGHT - metrics.safeTop - 118, width: 660, height: 64 }, 46);

    const subNode = new Node('OpenDataLeaderboard');
    root.addChild(subNode);
    subNode.setPosition(0, 0, 0);
    subNode.addComponent(UITransform).setContentSize(VIEW_WIDTH, VIEW_HEIGHT);
    subNode.addComponent(SubContextView);
    subNode.active = false;

    const status = options.theme.text(root, '', {
      x: metrics.panel.x + 40,
      y: metrics.panel.y + Math.round(metrics.panel.height * 0.42),
      width: metrics.panel.width - 80,
      height: 200,
    }, 26);
    status.setText('');

    const actionRoot = new Node('FriendRankActions');
    root.addChild(actionRoot);
    actionRoot.addComponent(UITransform).setContentSize(VIEW_WIDTH, VIEW_HEIGHT);

    hits.push({ id: `back-${sessionSequence}`, rect: metrics.back, run: () => requestClose() });
    // The back action is idempotent and also stays wired directly to its Cocos node.
    // This gives it a native node event path alongside the shared host hit router.
    options.theme.button(root, '返回', metrics.back, () => requestClose(), 'back');
    function sendClose(): void {
      if (closeSent) return;
      closeSent = true;
      try { context()?.postMessage({ type: NS, version: 1, panelId, action: 'close' }); } catch { /* 关闭失败也必须释放本地节点 */ }
    }

    function send(action: string, extra: Record<string, unknown> = {}): boolean {
      if (closed) return false;
      const api = context();
      if (!api) {
        setPhase('unsupported', '当前微信版本暂不支持好友排行，你仍可正常游玩。');
        return false;
      }
      try {
        api.postMessage({ type: NS, version: 1, panelId, action, rulesVersion: options.rulesVersion, ...extra });
        return true;
      } catch {
        setPhase('error', '好友排行暂时不可用，请稍后重试。');
        return false;
      }
    }

    function renderActions(actions: Action[]): void {
      // Cocos defers destroy() until end-of-frame. Detach each old node now so it
      // immediately leaves hit testing; its captured generation also invalidates callbacks.
      for (let index = hits.length - 1; index >= 0; index--) if (hits[index].id.startsWith('action-')) hits.splice(index, 1);
      view.overlayPointer = null;
      const retired = actionRoot.children.slice();
      actionSequence++;
      for (const node of retired) {
        node.active = false;
        node.removeFromParent();
        if (node.isValid) node.destroy();
      }
      const generation = actionSequence;
      actions.forEach((item, index) => {
        const primaryY = metrics.panel.y + Math.round(metrics.panel.height * 0.26);
        const rect = {
          x: metrics.centerX - 170,
          y: primaryY - index * 104,
          width: 340,
          height: 88,
        };
        const id = `action-${generation}-${index}`;
        hits.push({ id, rect, run: () => { if (!closed && generation === actionSequence) item.run(); } });
        options.theme.button(actionRoot, item.label, rect, () => undefined);
      });
    }

    function setPhase(next: Phase, message: string): void {
      if (closed) return;
      subNode.active = next === 'ready';
      artHost.active = next !== 'ready';
      status.setText(message);
      const wx = wechatApi();
      if (next === 'denied-friend') {
        const actions: Action[] = [];
        if (wx?.openSetting) {
          actions.push({
            label: '去开启权限',
            run: () => {
              try {
                wx.openSetting!({
                  success: result => {
                    if (closed || view.sequence !== sessionSequence) return;
                    const allowed = !!result.authSetting?.['scope.WxFriendInteraction'];
                    view.authorizationDenied = !allowed;
                    if (allowed) void checkAndOpen();
                    else setPhase('denied-friend', '好友互动授权仍未开启；你仍可正常游玩。');
                  },
                  fail: () => { if (!closed && view.sequence === sessionSequence) setPhase('denied-friend', '打开设置失败；你仍可正常游玩。'); },
                });
              } catch {
                setPhase('denied-friend', '打开设置失败；你仍可正常游玩。');
              }
            },
          });
        }
        actions.push({ label: '重新检查', run: () => void checkAndOpen() });
        renderActions(actions);
        return;
      }
      if (next === 'denied-privacy') {
        const actions: Action[] = [];
        if (wx?.openPrivacyContract) {
          actions.push({
            label: '查看隐私指引',
            run: () => { try { wx.openPrivacyContract!({ success: () => undefined, fail: () => undefined }); } catch { /* 保留重试入口 */ } },
          });
        }
        actions.push({ label: '重新检查', run: () => void checkAndOpen(true) });
        renderActions(actions);
        return;
      }
      if (next === 'unsupported') { renderActions([]); return; }
      if (next === 'error') {
        renderActions([{ label: '重试', run: () => void checkAndOpen() }]);
        return;
      }
      renderActions([]);
    }

    function withTimeout<T>(start: (resolve: (value: T) => void, reject: (error: unknown) => void) => void): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        let settled = false;
        const finish = (callback: () => void): void => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          cancelPending.delete(cancel);
          callback();
        };
        const fail = (error: unknown): void => finish(() => reject(error));
        const timer = setTimeout(() => {
          fail(new Error('AUTH_TIMEOUT'));
        }, AUTH_TIMEOUT);
        const cancel = (): void => fail(new Error('PANEL_CLOSED'));
        cancelPending.add(cancel);
        const ok = (value: T): void => {
          finish(() => resolve(value));
        };
        try { start(ok, fail); } catch (error) { fail(error); }
      });
    }

    async function privacyCheck(checkId: number, allowPrompt: boolean): Promise<'ok' | 'denied' | 'timeout' | 'error'> {
      const wx = wechatApi();
      if (!wx?.getPrivacySetting || !wx?.requirePrivacyAuthorize) return 'ok';
      if (view.privacyAuthorizationDenied && !allowPrompt) return 'denied';
      let setting: { needAuthorization: boolean };
      try {
        setting = await withTimeout<{ needAuthorization: boolean }>((resolve, reject) => {
          wx.getPrivacySetting!({ success: resolve, fail: reject });
        });
      } catch (error) {
        return (error as Error)?.message === 'AUTH_TIMEOUT' ? 'timeout' : 'error';
      }
      if (!setting.needAuthorization) return 'ok';
      if (closed || checkId !== pendingCheck) return 'timeout';
      try {
        await withTimeout<void>((resolve, reject) => {
          wx.requirePrivacyAuthorize!({ success: () => resolve(undefined), fail: reject });
        });
        if (closed || checkId !== pendingCheck) return 'timeout';
        view.privacyAuthorizationDenied = false;
        return 'ok';
      } catch (error) {
        const message = String((error as { errMsg?: string } | null)?.errMsg ?? (error as Error | null)?.message ?? '').toLowerCase();
        if (message === 'auth_timeout' || /timeout|network|system/.test(message)) return 'timeout';
        if (/deny|cancel|reject/.test(message)) { view.privacyAuthorizationDenied = true; return 'denied'; }
        return 'error';
      }
    }

    async function friendCheck(checkId: number): Promise<'ok' | 'denied' | 'unsupported' | 'timeout'> {
      const wx = wechatApi();
      if (!wx?.getSetting || !wx?.authorize) return 'unsupported';
      let setting: { authSetting?: Record<string, boolean> };
      try {
        setting = await withTimeout<{ authSetting?: Record<string, boolean> }>((resolve, reject) => {
          wx.getSetting!({ success: resolve, fail: reject });
        });
      } catch {
        return 'timeout';
      }
      if (closed || checkId !== pendingCheck) return 'timeout';
      if (setting.authSetting?.['scope.WxFriendInteraction']) {
        view.authorizationDenied = false;
        return 'ok';
      }
      if (view.authorizationDenied) return 'denied';
      try {
        await withTimeout<void>((resolve, reject) => {
          wx.authorize!({ scope: 'scope.WxFriendInteraction', success: () => resolve(undefined), fail: reject });
        });
        if (closed || checkId !== pendingCheck) return 'timeout';
        view.authorizationDenied = false;
        return 'ok';
      } catch (error) {
        const message = String((error as { errMsg?: string } | null)?.errMsg ?? (error as Error | null)?.message ?? '').toLowerCase();
        // 开发者工具或低版本可能不支持该 scope：能力缺失不算用户拒绝，交给子域读取结果兜底。
        if (closed || checkId !== pendingCheck) return 'timeout';
        if (/deny|cancel/.test(message)) { view.authorizationDenied = true; return 'denied'; }
        // Timeout and transient errors must remain retryable, never cached as refusal.
        return 'timeout';
      }
    }

    async function checkAndOpen(allowPrivacyPrompt = false): Promise<void> {
      if (closed) return;
      if (pendingCheck) return;
      const checkId = ++checkSequence;
      pendingCheck = checkId;
      setPhase('checking', '正在检查好友排行权限…');
      try {
        const privacy = await privacyCheck(checkId, allowPrivacyPrompt);
        if (closed || checkId !== pendingCheck) return;
        if (privacy === 'denied') { setPhase('denied-privacy', '需要同意隐私指引后才能查看同玩好友成绩；你仍可正常游玩。'); return; }
        if (privacy === 'timeout') { setPhase('error', '隐私授权检查暂未完成，请重试。'); return; }
        if (privacy === 'error') { setPhase('error', '隐私授权检查失败，请稍后重试。'); return; }
        setPhase('checking', '正在检查好友互动权限…');
        const friend = await friendCheck(checkId);
        if (closed || checkId !== pendingCheck) return;
        if (friend === 'unsupported') { setPhase('unsupported', '当前微信版本暂不支持好友排行；你仍可正常游玩。'); return; }
        if (friend === 'denied') { setPhase('denied-friend', '未授权好友互动；排行榜暂不可用，你仍可正常游玩。'); return; }
        if (friend === 'timeout') { setPhase('error', '好友互动授权检查暂未完成，请重试。'); return; }
        // 先挂载 SubContextView，让画布尺寸和 viewport 就绪后再发送 open。
        setPhase('ready', '');
        if (!send('open', { score: options.score, insets: metrics.insets })) return;
      } finally {
        if (pendingCheck === checkId) pendingCheck = 0;
      }
    }

    function requestClose(): void {
      if (closed) return;
      closed = true;
      view.removeNativeTouchListeners?.();
      if (view.overlayHits === hits) { view.overlayHits = []; view.overlayPointer = null; }
      pendingCheck = 0;
      checkSequence++;
      for (const cancel of Array.from(cancelPending)) cancel();
      sendClose();
      try { options.onClose(); } finally {
        try { if (root.isValid) root.destroy(); } catch { /* 节点被场景销毁时无需再处理 */ }
      }
    }

    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      closed = true;
      view.removeNativeTouchListeners?.();
      pendingCheck = 0;
      checkSequence++;
      for (const cancel of Array.from(cancelPending)) cancel();
      try { sendClose(); } finally {
        try { if (root.isValid) root.destroy(); } catch { /* 节点已被销毁 */ }
      }
    };

    this.activeDispose = dispose;
    void checkAndOpen();
    return () => { dispose(); if (this.activeDispose === dispose) this.activeDispose = null; };
  }

  private layout(): {
    safeLeft: number; safeTop: number; safeBottom: number; centerX: number;
    panel: { x: number; y: number; width: number; height: number };
    back: { x: number; y: number; width: number; height: number };
    insets: { top: number; bottom: number };
  } {
    const info = wechatApi()?.getWindowInfo?.();
    let safeLeft = 24, safeRight = 24, safeTop = 38, safeBottom = 28;
    if (info?.windowWidth && info.windowHeight && info.safeArea) {
      const scale = VIEW_WIDTH / info.windowWidth;
      safeLeft = Math.max(16, info.safeArea.left * scale);
      safeRight = Math.max(16, (info.windowWidth - info.safeArea.right) * scale);
      safeTop = Math.max(24, info.safeArea.top * scale);
      safeBottom = Math.max(20, (info.windowHeight - info.safeArea.bottom) * scale);
    }
    const centerX = (safeLeft + VIEW_WIDTH - safeRight) / 2;
    const panel = { x: 24, y: safeBottom + 126, width: VIEW_WIDTH - 48, height: 0 };
    panel.height = Math.max(430, VIEW_HEIGHT - safeTop - 150 - panel.y);
    return {
      safeLeft, safeTop, safeBottom, centerX, panel,
      back: { x: safeLeft + 8, y: safeBottom + 14, width: 220, height: 92 },
      insets: { top: Math.round(safeTop), bottom: Math.round(safeBottom) },
    };
  }

  dispose(): void {
    this.activeDispose?.();
    this.activeDispose = null;
    this.removeNativeTouchListeners?.();
    if (this.callback) {
      try { wechatApi()?.offShareAppMessage?.(this.callback); } catch { /* 监听可能已被宿主清理 */ }
    }
    this.callback = null;
  }
}
