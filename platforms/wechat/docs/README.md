# 微信小游戏接入

《奶茶挤挤》微信首版提供微信本地存档、同玩好友排行榜与微信转发。实现和独立构建入口位于 `runtime/`、`open-data/` 与 `tools/`。最终本地候选为 `20261129-wechat-v1-16`，包体清单、回归记录和未验项按 buildId 保存在仓库根 `build-artifacts/`、`evidence/Wechat/`；体验权限与双账号真机回读仍需实际账号和微信客户端完成。

- [微信首版技术设计](development-design.md) 包含共享层边界、微信目录职责、好友榜协议、隐私与分享行为、构建及验收。
- [好友排行榜界面精简改版说明](friend-rank-ui-redesign.md) 基于当前菜单截图，规定与菜单一致的视觉、唯一返回按钮、成绩行内操作和所需素材标准。
- [微信两轮复核与下一轮改进设计](next-iteration-review-design.md) 记录现有候选问题、改进规格与回归矩阵，附 [给开发负责人的交接提示词](next-iteration-prompt.md)。
- [个人主体上架清单](release-checklist.md) 包含注册、软著核实、适龄提示、隐私指引、版本审核、两项备案及双方材料。
- [本地候选与真机待验记录](validation-record.md) 记录 buildId、包体摘要、静态与宿主验收状态。

微信使用 Cocos Creator 3.8.8 的独立 `wechatgame` 构建，在隔离副本装入本端代码。 [三端构建入口](../../README.md) · [Cocos 微信发布](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)
