# Komodo 自动发版

发布本仓库的正式 GitHub Release（published）后，构建 linux/amd64 镜像、推送 GHCR、通知 Komodo 部署并等待容器健康检查。普通 push 和预发布版不会部署。只有标签 push 不会单独触发；请创建对应 Release。

Actions → Komodo Release → Run workflow 默认 deploy=false，只构建，用于首次初始化镜像。确认 GHCR 各组件 Package 为 Public 后，正式 Release 即可自动部署。NAS 和 Komodo 凭证不会进入镜像。

- Stack：`tooldeck`。凭证来自本仓库 Secrets：`KOMODO_API_KEY` / `KOMODO_API_SECRET`，与其他项目隔离。
- 多仓库组件由 `release.json` 中的完整 40 位 commit 固定。更新前端后，把选定 commit 写入清单并提交，再在本仓库发 Release。不要把 ref 改为 main/latest。
- 部署按镜像 sha256 摘要；组件全部构建成功才会部署。并发发布串行执行，正在执行的部署不会被取消。
- NAS 保留现有 Compose 中的端口、数据目录、资源限制和外部 MySQL/Redis；增加镜像覆盖文件和发布前准备脚本。
- 不自动迁移、建表或导入数据库。含 schema 变更的版本须先按项目发布手册单独审批处理。
- 失败时查看 Komodo 对应 Update；超时不表示 NAS 已停止。先检查运行状态，再决定是否重试。
- 回退应用可在包含该流程的旧 ref 上手动 Run workflow 并设置 deploy=true；它会重新构建该版本清单，镜界静态资源使用新的隔离目录。数据库回滚须另行处理。
- 镜像记录保留为各次 Actions 的 image-* artifacts（90 天），请保留需要长期回滚的镜像 digest。

## AutoCICD 发布入口

GitHub 托管的检查、计划和部署任务通过 OIDC 访问 https://autocicd-relay.janmas-cromwell.workers.dev/v1/notify，Worker 验签后通过 Workers VPC 和群晖 Tunnel 私有回源至 AutoCICD 的 /v1/notify。OIDC 受众固定为 https://autocicd.moyuu.ink。正式 Release 及手工构建、部署条件沿用原设置。检查任务只读，部署按同一运行的提交和镜像摘要执行。网关在 NAS 本地合并发布字段，其他环境变量不传回 Actions。

保留仓库中的 KOMODO_API_KEY 和 KOMODO_API_SECRET。autocicd.pub 仅含网关公钥，用于加密每次请求的项目凭据。更换网关密钥需同步公钥。正常发布不再使用 ZeroTier。旧版本仍依赖历史专网配置。部署超时请先检查 Komodo 的更新状态，避免重复执行。
