# 风栖岛协作约定

先读 [AI_HANDOFF.md](AI_HANDOFF.md) 了解玩法、历史决策和存档约束，再按需求查 [源码导览](src/README.md)、[配表手册](config/README.md)、[美术工作台](art/README.md) 或 [部署说明](docs/DEPLOY.md)。

- 使用中文沟通。项目根目录包含 `package.json`、`art`、`config`、`src` 和 `public`。使用相对路径，避免写死某台电脑的目录。
- 所有临时文件、测试、实验、截图、预览、备份和临时依赖缓存放在项目根目录的 `.aitest/` 下，缺少时创建。该目录无需提交 Git。`dist/` 和 `releases/` 是可再生交付物，源码分支忽略它们。
- 调整平衡优先编辑 `config/*.json`。`catalog/*.csv` 由 `npm run catalog` 生成。更新运行时代码或配表后执行 `npm run check` 和 `npm run build`。要交付完整迁移包时执行 `npm run bundle`，此命令会先检查并重建。
- 保留现有手工美术、角色挂点与玩家进度。日常从已有工程运行 `npm run export`。`npm run art -- --replace` 会重建工程并覆盖已有模型，动用前先备份并确认用户要求。
- 修改 Unity 版先读 [双端工作流](docs/UNITY.md)。保留 `WindrestUnity` 的 .meta 文件，配表与模型在源文件修改，运行 `npm run sync:unity` 生成导入资源。双端交付用 `npm run update`，复核 Windows、网页和存档交换，分别检查两份 ZIP 与校验值。
- 本地测试用独立端口，避免替换玩家进度。发布前审查待发布文件，勿提交账号信息、保存数据、缓存、软件安装包或测试产物。
