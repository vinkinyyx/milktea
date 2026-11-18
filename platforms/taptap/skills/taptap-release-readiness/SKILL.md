---
name: taptap-release-readiness
description: 项目自定义的 TapTap 上架准备检查。为《奶茶挤挤》核实游戏形态、当前构建产物、平台接口适用性、资质隐私、广告、商店素材和提审证据；用户提到 TapTap 发布、提审、构建验收或运行此检查时使用。不是 TapTap 官方 Skill。
---

# TapTap 发布准备检查（项目自定义）

本 Skill 是《奶茶挤挤》项目自定义流程，不代表 TapTap 官方发布或认证。官方文档和后台规则可能变化，每次涉及平台实现或提交前都要在线复核对应版本和适用游戏形态。

## 适用形态

先检查项目入口、`package.json`、Creator 设置、构建配置、构建产物、当前事实文档和证据，记录已证实事实及来源：

- H5：浏览器/H5 成品与 TapTap H5 托管流程。小游戏 MCP 的 H5 上传、H5 广告等能力只在其官方文档适用时使用。
- Cocos Creator/Unity 导出的 Tap 小游戏：核对目标引擎版本、TapTap 扩展或转换器、平台 SDK/API 与实际 Tap 包体。不要将 H5 MCP 的 JavaScript API 或上传工作流当作此形态的支持声明。
- APK/PC：按对应 TapSDK、包体类别和后台规则检查。
- TapTap Maker：仅在项目实际为 Maker/UrhoX 时使用 Maker 官方工具和规则；不与小游戏 MCP/SDK 混用，也不因本 Skill 自动迁移项目。

若形态不能从工程证据确认，输出 `NEEDS_VERIFICATION`，不猜接口、包体格式或发布命令。

## 检查流程

1. 读取 `AGENTS.md`、`platforms/taptap/docs/README.md`、`docs/project/current.md` 及本轮相关验收文档；仅扩展到问题相关的技术分册。
2. 读取官方 TapTap CLI/MCP/开发文档与所需 Skills。记录检查日期、文档地址、版本/更新时间（如文档未标注则写“未标注”）及它适用的游戏形态。优先引用：
   - https://developer.taptap.cn/agents.md
   - https://developer.taptap.cn/v3/cli/
   - https://developer.taptap.cn/v3/cli/skill-reference.md
   - https://developer.taptap.cn/minigameapidoc/
   - https://developer.taptap.cn/minigameapidoc/quick-start/mcp-guide/mcp-setup/
   - https://github.com/taptap/instant-games-open-mcp
3. 路由到已安装官方 Skills：`taptap-cli`、`taptap-identity`、`taptap-app-edit`、`taptap-qualification`、`taptap-package-management`、`taptap-test-plan`、`taptap-dashboard-stats`、`taptap-asset-library`、`taptap-materials`、`taptap-player-feedback`。按具体工作读取而非把全部流程都判为本次必需。
4. 核实构建命令、输出路径、目标平台和包体类别；检查产物是否存在、可读、格式与当前形态相符，并使用项目已有校验脚本及当前 CLI schema。CLI 的可用上传命令不等于已获授权上传。
5. 检查登录/存档、排行榜/成就、广告、素材、资质/备案、隐私政策/未成年人保护和提审前校验。每项先判断功能是否实际使用以及平台规则是否明确；没有证据或存在平台口径冲突时写“待核实”，不得将推断写成强制规则或通过结论。
6. 按风险执行本地静态检查、项目既有构建校验、转换器/包体校验和可用的设备或宿主检查。分别标出静态检查、编辑器运行、真机、Tap 宿主与平台审核结果；一种证据不得替代另一种。
7. 只读查询可在授权账号可用时执行。上传、提审、发布、删除、付费或修改线上数据须先取得用户对具体动作的明确确认；不因检查 Skill 被调用而执行这些动作。

## 输出

每次检查给出：

- 游戏形态、引擎版本、目标发布路线和其证据。
- 每个检查项的 `PASS`、`FAIL`、`NEEDS_VERIFICATION` 或 `NOT_APPLICABLE`，附证据/官方链接。
- 不合规项、影响、最小修复建议、复验方式及责任边界。
- 结论仅用 `READY_TO_REVIEW`、`BLOCKED` 或 `NEEDS_VERIFICATION`。本地检查通过不代表平台审核通过、已发布或资质获批。
- 仍需用户在 TapTap App/开发者中心完成的登录、选择账号/应用或人工决定。

不得输出或保存密码、Token、OAuth device code、签名密钥、私人用户数据。若账号尚未授权，报告管理操作无法验证并提示用户自行扫码登录。
