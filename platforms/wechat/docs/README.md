# 微信小游戏接入

《奶茶挤挤》微信首版提供微信本地存档、同玩好友排行榜与微信转发。实现和独立构建入口位于 `runtime/`、`open-data/` 与 `tools/`。当前本地候选为 `20261201-wechat-v1-31-share-cover`；构建、包体清单和回归证据按 buildId 保存在仓库根 `build-artifacts/`、`evidence/Wechat/`。同包 DevTools GUI、体验权限与双账号真机回读仍需实际环境完成。

- [微信首版技术设计](development-design.md) 包含共享层边界、微信目录职责、好友榜协议、隐私与分享行为、构建及验收。
- [好友排行榜界面精简改版说明](friend-rank-ui-redesign.md) 基于当前菜单截图，规定与菜单一致的视觉、唯一返回按钮、成绩行内操作和所需素材标准。
- [微信 v1-20 整改设计与验收](v1-20-remediation-design.md) 覆盖授权失败、占位页、拖动定位与真实分享，附 [开发负责人提示词](v1-20-remediation-prompt.md)。
- [v1-16 复查整改设计](v1-16-remediation-design.md) 记录本轮修复与验证要求，附 [开发负责人提示词](v1-16-remediation-prompt.md)。
- [微信两轮复核与下一轮改进设计](next-iteration-review-design.md) 记录现有候选问题、改进规格与回归矩阵，附 [给开发负责人的交接提示词](next-iteration-prompt.md)。
- [个人主体上架清单](release-checklist.md) 包含注册、软著核实、适龄提示、隐私指引、版本审核、两项备案及双方材料。
- [本地候选与真机待验记录](validation-record.md) 记录 buildId、包体摘要、静态与宿主验收状态。

微信使用 Cocos Creator 3.8.8 的独立 `wechatgame` 构建，在隔离副本装入本端代码。 [三端构建入口](../../README.md) · [Cocos 微信发布](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)
