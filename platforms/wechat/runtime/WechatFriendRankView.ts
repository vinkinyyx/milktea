import { Node, SubContextView, UITransform } from 'cc';
import type { PlatformPresentation, PlatformRankTheme } from '../shared/PlatformAdapter';
import { wechatApi } from './WechatHost';

type RankOptions = { score: number; rulesVersion: string; onClose: () => void; theme: PlatformRankTheme };
type Phase = 'checking' | 'ready' | 'denied-privacy' | 'denied-friend' | 'unsupported' | 'error';
type Action = { label: string; run: () => void };

const NS = 'milktea.friend-rank';
const VIEW_WIDTH = 750;
const VIEW_HEIGHT = 1334;
const AUTH_TIMEOUT = 5000;
const SHARE_TITLE = '来《奶茶挤挤》接住小料，看看谁能挤出高分！';
const SHARE_IMAGE = 'share-card.png';

export class WechatFriendRankView implements PlatformPresentation {
  private callback: (() => Record<string, unknown>) | null = null;
  private sequence = 0;
  private activeDispose: (() => void) | null = null;
  private authorizationDenied = false;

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
    const panelId = `rank-${++this.sequence}`;
    const parent = container as Node;
    const root = new Node('FriendRankPanel');
    parent.addChild(root);
    root.addComponent(UITransform).setContentSize(VIEW_WIDTH, VIEW_HEIGHT);

    const metrics = this.layout();
    let closed = false;
    let disposed = false;
    let closeSent = false;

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
      while (actionRoot.children.length) actionRoot.children[0].destroy();
      actions.forEach((item, index) => {
        const primaryY = metrics.panel.y + Math.round(metrics.panel.height * 0.26);
        options.theme.button(actionRoot, item.label, {
          x: metrics.centerX - 170,
          y: primaryY - index * 104,
          width: 340,
          height: 88,
        }, item.run);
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
                    const allowed = !!result.authSetting?.['scope.WxFriendInteraction'];
                    view.authorizationDenied = !allowed;
                    if (allowed) void checkAndOpen();
                    else setPhase('denied-friend', '好友互动授权仍未开启；你仍可正常游玩。');
                  },
                  fail: () => setPhase('denied-friend', '打开设置失败；你仍可正常游玩。'),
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
        actions.push({ label: '重新检查', run: () => void checkAndOpen() });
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
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new Error('AUTH_TIMEOUT'));
        }, AUTH_TIMEOUT);
        const ok = (value: T): void => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(value);
        };
        const fail = (error: unknown): void => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        };
        try { start(ok, fail); } catch (error) { fail(error); }
      });
    }

    async function privacyCheck(): Promise<'ok' | 'denied' | 'timeout'> {
      const wx = wechatApi();
      if (!wx?.getPrivacySetting || !wx?.requirePrivacyAuthorize) return 'ok';
      try {
        const setting = await withTimeout<{ needAuthorization: boolean }>((resolve, reject) => {
          wx.getPrivacySetting!({ success: resolve, fail: reject });
        });
        if (!setting.needAuthorization) return 'ok';
        await withTimeout<void>((resolve, reject) => {
          wx.requirePrivacyAuthorize!({ success: () => resolve(undefined), fail: reject });
        });
        return 'ok';
      } catch (error) {
        return (error as Error)?.message === 'AUTH_TIMEOUT' ? 'timeout' : 'denied';
      }
    }

    async function friendCheck(): Promise<'ok' | 'denied' | 'unsupported' | 'timeout'> {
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
      if (setting.authSetting?.['scope.WxFriendInteraction']) {
        view.authorizationDenied = false;
        return 'ok';
      }
      if (view.authorizationDenied) return 'denied';
      try {
        await withTimeout<void>((resolve, reject) => {
          wx.authorize!({ scope: 'scope.WxFriendInteraction', success: () => resolve(undefined), fail: reject });
        });
        view.authorizationDenied = false;
        return 'ok';
      } catch (error) {
        const message = String((error as { errMsg?: string } | null)?.errMsg ?? (error as Error | null)?.message ?? '').toLowerCase();
        // 开发者工具或低版本可能不支持该 scope：能力缺失不算用户拒绝，交给子域读取结果兜底。
        if (message !== 'auth_timeout' && !/deny|cancel/.test(message)) return 'ok';
        view.authorizationDenied = true;
        return message === 'auth_timeout' ? 'timeout' : 'denied';
      }
    }

    async function checkAndOpen(): Promise<void> {
      if (closed) return;
      setPhase('checking', '正在检查好友排行权限…');
      const privacy = await privacyCheck();
      if (closed) return;
      if (privacy === 'denied') { setPhase('denied-privacy', '需要同意隐私指引后才能查看同玩好友成绩；你仍可正常游玩。'); return; }
      if (privacy === 'timeout') { setPhase('error', '隐私授权检查超时，请重试。'); return; }
      setPhase('checking', '正在检查好友互动权限…');
      const friend = await friendCheck();
      if (closed) return;
      if (friend === 'unsupported') { setPhase('unsupported', '当前微信版本暂不支持好友排行；你仍可正常游玩。'); return; }
      if (friend === 'denied') { setPhase('denied-friend', '未授权好友互动；排行榜暂不可用，你仍可正常游玩。'); return; }
      if (friend === 'timeout') { setPhase('error', '好友互动授权检查超时，请重试。'); return; }
      // 先挂载 SubContextView，让画布尺寸和 viewport 就绪后再发送 open。
      setPhase('ready', '');
      if (!send('open', { score: options.score, insets: metrics.insets })) return;
    }

    function requestClose(): void {
      if (closed) return;
      closed = true;
      sendClose();
      try { options.onClose(); } finally {
        try { if (root.isValid) root.destroy(); } catch { /* 节点被场景销毁时无需再处理 */ }
      }
    }

    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      closed = true;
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
    if (this.callback) {
      try { wechatApi()?.offShareAppMessage?.(this.callback); } catch { /* 监听可能已被宿主清理 */ }
    }
    this.callback = null;
  }
}
