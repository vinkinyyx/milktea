# 抖音小游戏移植：共用内核、双平台分层与本地候选

当前适配源码位于 [runtime/](../runtime/)。下文保留 2026-11-15 实施记录，后续状态见 [平台文档入口](README.md)。

## 1. 目标与边界

用户要求保留现整体玩法与功能，在 TapTap 小游戏之外增加抖音小游戏支持，并把工程整理为「共用底层 / 素材原稿 / TapTap 专属 / 抖音专属」四层。

本轮完成：

- 共用 Cocos 工程与玩法逻辑不变，平台差异收敛到 `assets/scripts/platform/`。
- 新增抖音激励视频、排行榜、同步存储适配与平台选择。
- 新增 `platforms/taptap/`、`platforms/douyin/` 配置与构建入口。
- 用 Creator 3.8.8 内置 `bytedance-mini-game` 目标产出本地抖音候选包并解包核对。

本轮不做：上传、提审、发布、线上配置修改、真实广告开通、抖音真机验收、TapTap 重新构建与重新验收。

## 2. 官方依据

| 主题 | 官方文档 | 结论 |
| --- | --- | --- |
| 构建 | [Cocos Creator 3.8 发布到抖音小游戏](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-bytedance-mini-game.html) | 平台选「抖音小游戏」，CLI 目标 `bytedance-mini-game`，输出 `game.json`、`project.config.json`，AppID 必填 |
| 激励视频 | [tt.createRewardedVideoAd](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/ads/tt-create-rewarded-video-ad) | 同步创建；需流量主与广告位 ID；以顶层 `onClose` 的 `isEnded === true` 判定发奖 |
| 激励视频实例 | [RewardedVideoAd](https://developer.open-douyin.com/m/docs/resource/zh-CN/mini-game/develop/api/ads/rewarded-video-ad/) | 广告实例全局唯一，重复创建无效，需 `destroy` 后重建 |
| 排行榜 | [tt.getImRankList](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/open-capacity/game-rank/getImRankList) | 平台自动绘制 native 榜单；拉起前需 `tt.login`；排序周期仅 day/week/month/all |
| 成绩写入 | [tt.setImRankData](https://developer.open-douyin.com/m/docs/resource/zh-CN/mini-game/develop/open-capacity/game-rank/setImRankData) | `dataType:0` 时 `value` 必须为正整数字符串，范围 `[0, int32_MAX)` |
| 存储 | 抖音小游戏同步存储 API（`tt.getStorageSync` / `setStorageSync` / `removeStorageSync`） | 与 TapTap 的同步存储语义一致，可由共用存档层统一封装 |
| 生命周期 | Cocos 小游戏适配层 + 宿主 `onShow`/`onHide` | 继续使用现有 `HostLifecycleCoordinator`，不新增抖音专属生命周期分支 |

排行榜没有永久周期，抖音只用 `rankType: "all"`，界面明确写「抖音总榜」，不把它冒充 TapTap 的永久榜。

## 3. 目录分层

```
奶茶挤挤/                          # 共用 Cocos 工程与运行素材（唯一源码）
  assets/scripts/platform/
    shared/                        # 平台无关：宿主识别、广告工厂、排行榜接口
    taptap/                        # TapTap 广告与榜单适配
    douyin/                        # 抖音广告与榜单适配
platforms/
  taptap/config|tools/             # TapTap AppID、广告/复活策略、Tap 构建入口
  douyin/config|tools/             # 抖音 AppID、广告/复活策略、抖音构建入口
assets/ assets2/ audio/            # 素材原稿与音频，保持既有来源记录
build-artifacts/                   # 隔离 staging 与平台构建产物
evidence/                          # 构建与验收证据
```

共用 Cocos 工程只有一份，位于 `common/game/`；平台差异通过 `platforms/` 目录和构建入口区分，而非复制整份工程。2026-11-15 的结构调整见 [docs58](../../../docs/project/engineering-log.md#早期迁移与平台证据)。

## 4. 代码改动

| 文件 | 作用 |
| --- | --- |
| `platform/shared/PlatformHost.ts` | 识别 `tap` / `tt` / Web；提供同步小游戏存储 |
| `platform/shared/RewardedAdProviderFactory.ts` | 先处理 DEBUG mock，再按宿主选择 TapTap 或抖音真实适配 |
| `platform/shared/ClassicLeaderboard.ts` | 统一榜单接口；Tap 返回列表模式，抖音返回 native 模式 |
| `platform/taptap/TapRewardedAdProvider.ts` | 原 Tap 激励视频，仅移动目录 |
| `platform/taptap/TapClassicLeaderboard.ts` | 原 Tap 榜单，改为实现共用接口 |
| `platform/douyin/DouyinRewardedAdProvider.ts` | 抖音激励视频：单实例、`onClose.isEnded` 发奖、错误/超时/销毁收口 |
| `platform/douyin/DouyinClassicLeaderboard.ts` | 抖音登录 → 写入本机最高分 → 拉起 native 总榜 |
| `persistence/LocalSaveRepository.ts` | 存档租约与提交路径对 `tap` / `tt` 共用 |
| `presentation/GameRoot.ts` | 榜单页增加 native 模式文案、确认与入口；不改玩法 |

`providerName` 合同新增 `douyin`，根 `contracts/types.ts` 与工程镜像同步。`simulated` 只对非 Tap/非抖音的调试 provider 为真，真实抖音广告不再被误标为模拟。

## 5. 平台配置与构建

- TapTap：`platforms/taptap/config/taptap-minigame.json`、`rewarded-ad-policy.json`、`spill-revive-policy.json`；构建入口 `platforms/taptap/tools/build_taptap_minigame.py`。
- 抖音：`platforms/douyin/config/douyin-minigame.json`、两份广告策略；构建入口 `platforms/douyin/tools/build_douyin_minigame.py`。
- 两份广告策略默认 `enabled=false`、`adUnitId=null`。构建会把对应平台策略注入 staging 的 `assets/resources/config/`，并把哈希写入证据。
- 抖音 `appId` 当前为空。Creator 会写入占位 `testappId`，构建脚本会改为空字符串并标记 `requiresAppId=true`，防止把占位包当成可上传包。

构建命令：

```powershell
python -X utf8 platforms/douyin/tools/build_douyin_minigame.py --build-id NEW_UNIQUE_DOUYIN_ID --version 1.8.0
python -X utf8 platforms/taptap/tools/build_taptap_minigame.py --build-id NEW_UNIQUE_TAP_ID --version 1.8.0
```

## 6. 本轮本地结果

### 2026-11-15 AppID 已配置重建（当前抖音候选）

AppID `tte1ac97117fd35a1302` 已写入 `platforms/douyin/config/douyin-minigame.json` 并重建：

- 输出：`build-artifacts/cocos-douyin-minigame-build/20261115-douyin-appid-01/`
- ZIP：`douyin-minigame.zip`，**2,975,985 字节**，SHA256 `42b7af0b8b5efbf2392c6a5986fe7b95cc28d1d556b096b245c15f38003fec03`
- 212 条目，解压 4,885,675 字节，75 PNG；包内 `project.config.json` 的 `appid` 已核验为 `tte1ac97117fd35a1302`，`projectname` 为「奶茶挤挤」。
- `game.json`：`deviceOrientation=portrait`，含 `common`、`classic` 两个分包。
- 门禁：release-assets 0、release-code 0、typecheck 0、`verify_host_utf8` PASS（110/660/6）；包内信号 `createRewardedVideoAd`、`getImRankList`、`isEnded` 均为 true；`originalSourceChanges=[]`。
- 状态：`LOCAL_BUILD_PASS_NOT_HOST_VALIDATED`，`runtimeVerified=false`。广告策略仍为 `enabled=false`（无真实广告位 ID）。

### 2026-11-15 首轮本地候选（appid 为空，已被取代）

候选 `20261115-douyin-port-02`：

- 输出：`build-artifacts/cocos-douyin-minigame-build/20261115-douyin-port-02/`
- ZIP：`douyin-minigame.zip`，**2,975,981 字节**，SHA256 `c610cf95f7fbbb45daa279b6b907a4818a9647c272a7e07895de79ef55efcbfe`
- 条目 212，解压 4,885,710 字节，75 PNG；`game.json` 为竖屏并含 common/classic 分包；`project.config.json` 的 `appid` 已置空。
- 包内 buildId 唯一；含 `design-v0.8-cup-relief-01`、`createRewardedVideoAd`、`getImRankList`、`isEnded`；未发现 `debug-mock`、`FakeRewardedAdProvider`、`__P1B_*`。
- 门禁：`release-assets` 0、`release-code` 0、typecheck 0、`verify_host_utf8` PASS（110 样本 / 660 比较 / 6 模式）；`verify_rewarded_shake.cjs` **211/211**（新增 DY-01～DY-04）。
- 状态：`LOCAL_BUILD_PASS_NOT_HOST_VALIDATED`，`runtimeVerified=false`。

同一份共用内核的 TapTap 构建路径回归：候选 `20261115-shared-core-tapcheck-01` 通过 release-assets、release-code、typecheck、host-utf8 与 Tap 转换，`game.zip` **3,050,332 字节**，SHA256 `4bd9467194e22623ba86ddfd7a794b9039f5cf79087510fa2930ac376679f124`，394 条目 / 77 PNG，`status=LOCAL_CONVERSION_PASS_NOT_HOST_VALIDATED`。该包只证明共用源码仍能走 Tap 构建与转换，不是新的上传播放候选，也未上传或真机验证；包体已于 2026-11-15 清理，证据保留。

证据：`evidence/Douyin/20261115-douyin-port-02/result.json`、`evidence/TapTap/20261115-shared-core-tapcheck-01/`。

## 7. 未完成与阻断

| 项 | 状态 | 关闭条件 |
| --- | --- | --- |
| 抖音 AppID | CONFIGURED | 已填 `tte1ac97117fd35a1302` 并重建 `20261115-douyin-appid-01`；后续改 AppID 需用新 buildId 重建 |
| 抖音开发者工具导入/预览 | NOT_RUN | 安装抖音开发者工具，导入候选目录，记录启动与截图 |
| 真实激励视频 | BLOCKED | 开通流量主、创建激励视频广告位、填入真实 adUnitId、`enabled=true`，宿主内验证 `isEnded` 发奖和未看完不发奖 |
| 抖音 native 排行榜 | NOT_RUN | 真机/工具内登录后拉起总榜，核对昵称、分数、`all` 周期与异常提示 |
| 真机启动/性能 | NOT_RUN | 抖音宿主内实机启动、首局、两处广告入口、内存与帧率证据 |
| 上架资质/隐私/版号 | NOT_RUN | 按抖音开放平台要求准备主体资质、软著/版号、隐私政策与实名防沉迷说明后再提审 |
| TapTap 回归 | 本地构建 PASS / 宿主 NOT_RUN | 已用新路径重建 `20261115-shared-core-tapcheck-01`；未上传、未真机，不能据此更新正式候选 |

抖音排行榜是平台 native UI，无法复刻 TapTap 的站内前 10 列表，也无法提供永久周期；这是平台能力差异，不是客户端缺陷。截图模板、配置文本和本地构建都不能替代宿主证据。

## 8. 下一步

1. 填写抖音 AppID 与（如已开通）广告位 ID。
2. 安装抖音开发者工具，导入 `bytedance-mini-game` 目录，完成启动与预览。
3. 真机验证开局、存档、榜单登录、两处广告的完整/中断路径。
4. 通过后再评估开放数据域好友榜、分享与录屏能力；未验证前不写入商店或审核材料。
