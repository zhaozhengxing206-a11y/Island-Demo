# 风栖岛 · 给下一台设备上的 AI

这是项目交接文档。任何能读文件的编程助手都可以从这里恢复开发上下文。它不包含用户对话、个人信息、账号凭据或浏览器存档。

## 当前基线

游戏名为「风栖岛」，仓库为 [Island-Demo](https://github.com/zhaozhengxing206-a11y/Island-Demo)，[公开试玩](https://zhaozhengxing206-a11y.github.io/Island-Demo/)。第三人称、低多边形风格、中文、单机、支持触屏。玩家是橘红帽旅行者，灯塔是家。首要目标是探索、采集、建造与慢节奏生活。当前没有账号、服务器存档、联网协作或付费系统。

项目由可自由移动的 Three.js 小岛演变而来，陆续加入 Rapier 物理、生存建造、大地图、天气、室内探索和灯塔基地。用户明确希望时间慢一些、资源稀密有别、楼梯实用、建筑可回收和移动。保持这些体验，具体值以当前代码和 JSON 为准。

## 从哪里继续

已保留独立的 Three.js 游戏和 Unity 工程。详细入口、环境、自动构建和存档交换见 [Unity 工作流](docs/UNITY.md)。Windows 用 Unity，朋友的即时链接仍指向 Three.js。两端是独立的运行时代码。修改交互时同时检查 `src/game`、`src/ui` 和 `WindrestUnity/Assets/Windrest/{Runtime,UI}`。

1. 用包含 `package.json` 的文件夹作为工作区。先看 [AGENTS.md](AGENTS.md) 与 [目录说明](src/README.md)。有仓库时检查 `git status` 和当前分支，保留用户修改。
2. Node.js 22.23.5、npm 10.9.9 是已验证组合。运行 `npm ci`，再运行 `npm run dev`。默认 `http://127.0.0.1:5186/`，菜单内暂停。没有 Node 时，可先打开完整迁移包中的 `dist/Windrest.html` 熟悉玩法。
3. 网页入口是 [src/main.ts](src/main.ts)。Unity 入口是 [Island.unity](WindrestUnity/Assets/Windrest/Scenes/Island.unity) 和 [IslandGame.cs](WindrestUnity/Assets/Windrest/Runtime/IslandGame.cs)。使用 [ProjectVersion.txt](WindrestUnity/ProjectSettings/ProjectVersion.txt) 对应的 Unity 6 编辑器，以 Windows x64 为构建目标。调参数看 [config/README.md](config/README.md)，编辑模型看 [art/README.md](art/README.md)，跨设备打包看 [docs/DEPLOY.md](docs/DEPLOY.md)。
4. 在新对话中可告诉助手「先读根目录 AGENTS.md 和 AI_HANDOFF.md，在这个项目上继续开发，保留现有进度兼容和美术。我的下一项需求是……」。

## 设计与关键数值

| 模块 | 当前约定 |
| --- | --- |
| 节奏 | 默认一天从最初 8 分钟调到 24 分钟。T 提供 0.5、1、2、4 倍。舒缓和正常会保存，临时加速在睡醒、重生或重载后结束。移动、挥击、取暖回血使用现实秒数。 |
| 地形 | 五区、六条主路线、10 颗星芒。岛屿平面用 X 和 Z，北方为负 Z。入口和地图位置见 `config/world.json`。 |
| 资源 | 曾从 231 处减至 66 处，当前保留原 66 并补回 79，共 145 处。灯塔岬 42、晶石岭 21、松涛林 41、风车草甸 23、落帆湾 18。保留成片林地、富矿带与大块空地。 |
| 再生 | 野莓 3、漂流物 4、树木 6、岩石 8、蓝晶 12 个游戏小时。雨中野莓生长为 1.5 倍。足下和建筑占地延迟刷新。靠近采集点看倒计时，睡觉会推进计时。 |
| 营地 | 背包 48、单个营地箱 80、家庭储物 160。6 种图纸。移动不扣料，保留原 ID 和箱内物资。拆除需腾出背包并先清空箱子。 |
| 苗圃与动作 | 29 处既有树使用 `art/Grove.blend` 十种网格，分布见 `config/grove.json`。Workshop 的六个角色转轴都有 Run、Chop、Swim 轨道。落帆湾南侧浮标内可游泳，其他海岸仍保留边界。 |
| 家与探索 | 灯塔一楼有炉灶、床、箱子，二楼有工作台和旋转透镜。独立海景按昼夜天气调光。家不计入三处探险完成度。磨坊、矿洞、船舱各有手记、机关和一次性宝箱。 |
| 晶石岭 | 中间客梯按 E 切换场景，右侧为静态运矿车道，左梯宽 1.52 米，登上高 1.28 米的检修台。`src/visuals/ridge.ts` 与矿洞场景共享轨距。核对视图、楼梯碰撞和门前判定。 |

## 保持存档兼容

- Unity 存档遵循同一套数据模型。数量以 `bag`、`storage` 和 `homeStorage` 为准，`pockets` 只记录排列。两端对应 `pack.ts` 和 `Backpack.cs`。浏览器和 Windows 玩家用 Esc 手册交换文件，编辑器测试进度保留在 `.aitest/editor-save`。
- 导出 `.isle` 时反转 Z 和绕序，Unity 读写坐标经 `IslandData.Point` 及其反向换算。保留所有 Unity .meta GUID。共享地形、程序模型、GLB 和配表改动用 `npm run sync:unity`，不要手工改 `Resources/Port` 或 `SkyWater.hlsl`。调整 C# 或场景不会自动转换成 TypeScript。

- 当前键 `windrest.survival.v1`，结构见 [store.ts](src/game/store.ts)。存储位置是浏览器 localStorage，受浏览器配置、协议、主机和端口限制。不同网站、离线文件、设备之间不自动同步。无效存档会停止覆盖。**不要把真实存档提交到仓库**。
- 资源键为 `kind_x_z`，改变类型或坐标会影响旧存档里的采集进度与再生。点位顺序还影响外观随机种子。星芒以原数组下标标识，新增时追加。变更存档字段要补齐旧值并做兼容验证。
- `inside` 记录室内 ID。进入时保存岛上坐标，室内重载从室内入口开始。`discoveries` 只含 `mill/mine/wreck`。灯塔复用 `note/lever/chest/bench` 作为炉灶、床、箱子和工作台标识，不应走宝箱奖励逻辑。
- 建筑上限、箱子和背包容量进入读档校验。下调容量前考虑已有玩家物资。矿场与早期建筑冲突时会在附近重新安置。新资源与营地重叠时等待移开。

## 每次交付前

- Windows 运行 `npm run update` 完整刷新两端。只改代码可加 `-- --no-art`。验证 `releases/Windrest-Windows.zip` 在独立目录解压后可直接运行，核对 `releases/Island-Demo.zip` 是否含两个 Blender 文件、三份 GLB、Unity 源码和网页。检查 Unity 控制台、自动构建开关和当前编辑器播放状态。
- Windows 解压请优先用短路径。首次还原 Unity 包若有 `PackageCache` 目录重命名失败，见 [导入排查](docs/UNITY.md#排查)。缓存恢复仅针对对应版本编辑器自带的已核对包。不要迁移 Library，不要把本机的包缓存或机器配置加入仓库。

- 跑 `npm run bundle`，它校验配置、GLB、类型和打包，再逐项核对压缩前后的内容。确认 `catalog` 和改动相符。单独核验网页与独立版，注意 GitHub Pages 的项目子路径。
- 改动相关玩法时检查采集到背包、满包拒绝、取消选址、带物资搬箱与拆除返料。屋内检查进出、过夜、灯塔储物、宝箱只发一次。室外检查道路双向通行、主入口、星芒与斜坡，步行和奔跑都要能上下楼梯。
- 原开发机的测试、预览和备份按用户要求保留在 `.aitest/`，没有随包交付。新设备可使用[游玩手册](docs/PLAY.md)与上面的清单复验。当前已实测 Windows 开发和 Blender 导出，其他系统运行前请核对工具路径。
- 发布按用户当前要求操作。`main` 是完整源码，`gh-pages` 是可直接托管的构建产物与下载包。不要向源码分支提交本地安装目录、临时文件或访问密钥。

手册与实际代码有出入时，先核对代码和配表，再把确认过的变化写回本文件和相关手册。
