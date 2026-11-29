import { bindWechatStorage, hasWechatHost, prepareWechatAssetBundle, wechatApi } from './WechatHost';
import { WechatFriendRankView } from './WechatFriendRankView';
import type { PlatformAdapter } from '../shared/PlatformAdapter';

export function createPlatform(): PlatformAdapter {
  const presentation = new WechatFriendRankView();
  return {
    id: 'wechat',
    matchesHost: hasWechatHost,
    storage: () => bindWechatStorage(wechatApi()),
    presentation: () => presentation,
    prepareAssetBundle: prepareWechatAssetBundle,
  };
}
