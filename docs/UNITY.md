# 风栖岛的 Unity 和 Blender 工作流

[回项目](../README.md) · [游玩手册](PLAY.md) · [网页版](https://zhaozhengxing206-a11y.github.io/Island-Demo/) · [美术工作台](../art/README.md)

## 先跑起来

Windows 开发建议使用短路径。以项目根目录 `D:\AI-Projects\Windrest` 为例，Unity Hub 应添加 `D:\AI-Projects\Windrest\WindrestUnity`。双击根目录的 `Edit.cmd` 可打开 Blender 工作台，`Play.cmd` 可启动 Three.js 网页版。首次打开时如果看到 `PackageCache` 下的 `.urtshader` 报 `DirectoryNotFoundException`，先检查 `WindrestUnity` 的完整路径。请在新短目录解压一份完整工程，再从 Hub 打开。一般不需要修改系统设置。

- **只玩 Windows 版**　把 `releases/Windrest-Windows.zip` 完整解压到可写目录，打开 `Windrest-Windows/Windrest.exe`。保留同目录的数据、运行库和许可文件。朋友无需安装 Unity、Blender 或 Node。
- **打开 Unity 工程**　安装与 [ProjectVersion.txt](../WindrestUnity/ProjectSettings/ProjectVersion.txt) 匹配的 Unity 6 编辑器和 Windows x64 Mono 支持，在自己的设备登录并激活有效的 Unity 许可。用 Hub 添加 `WindrestUnity` 文件夹，首次打开等待包解析和资源导入。打开 `Assets/Windrest/Scenes/Island.unity`，按播放。初次安装和包还原可能要联网。
- **只改网页**　安装 Node.js 22 和 npm。根目录运行 `npm ci`、`npm run dev`。默认试玩地址为 `http://127.0.0.1:5186/`。也可打开迁移包里的 `dist/Windrest.html`。
- **改美术或两端共用内容**　使用 Blender 4.5 LTS、Node.js 22 和 Unity。在项目根目录运行 `npm ci`。Blender 自带所需 Python 与 glTF 导出器。后台导出读取上次保存的工程。日常开发无需 MCP。

如果使用本地便携版，可以把 Blender 4.5.18 Windows x64 整个文件夹放到工程根目录下的 `.tools/blender-4.5.18-windows-x64/`。`BLENDER_EXE` 有更高优先级。将已有工作区搬到新目录后，用 Hub 添加新路径下的 `WindrestUnity`，首次运行 `Update.cmd` 以登记该路径的自动构建设置。若保留了网页发布工作树，在仓库根目录运行 `git worktree list` 检查它也在新路径。

## 保存修改和构建

Windows 也可以双击根目录的 [Update.cmd](../Update.cmd)，它会检查本地依赖并运行完整更新。首次安装依赖需要网络。命令行支持 `Update.cmd --no-art` 沿用现有模型，以及 `--no-pause` 在完成后自动退出。

| 操作 | 结果 |
| --- | --- |
| `npm run blender` 或 `npm run grove` | 打开角色、灯塔工作台或热带苗圃 |
| `npm run export` | 两个 .blend 导出三份 GLB，保存于 `public/assets` |
| `npm run sync:unity` | 从现有 GLB、共享代码和配置生成 Unity 资源 |
| `npm run sync:both` | 重新导出 Blender，构建网页与离线 HTML，同步 Unity 资源 |
| `npm run update` | 完整更新两端，生成 Windows 文件夹与 ZIP、离线网页、源码迁移包 |
| `npm run update -- --no-art` | 沿用现成 GLB，适用于只改代码或配表 |
| `npm run bundle` | 重建网页，把已有 Unity 工程源码和网页一起做迁移包 |
| Unity 菜单 `Windrest → Open island scene` | 打开主岛，切换前提示是否保存已修改的场景 |
| Unity 菜单 `Windrest → Build Windows now` | 本机立即请求 Windows 构建 |
| Unity 菜单 `Windrest → Build Windows on saved changes` | 查看或切换这份工程在本机的自动构建设置 |

Windows 下可用 `npm.cmd`。通过 `UNITY_EDITOR` 指定 Unity.exe 完整路径，`BLENDER_EXE` 指定 blender.exe，`WINDREST_NODE` 指定 node.exe。路径含空格可以使用 PowerShell 的单引号。安装路径不写进工程。

首次执行完整更新成功后开启本机自动构建。Unity 编辑器打开时，保存改动后等候约 7 秒，待编辑器编译通过、退出播放模式、场景全部保存，再合并构建。覆盖 Assets、ProjectSettings、依赖清单、配表、模型、网页代码与打包脚本的变动。修改两个美术工程会先调用 Blender，再构建共享内容。仅修改 Unity 的 C# 或场景会重建 Windows 版，网页玩法脚本仍需同步维护。切到其他电脑需要在新机重新开启。

编辑器关闭时使用 `npm run update`，它会调用 Unity 批处理。编辑器已打开时它会把请求交给当前工程，避免第二个编辑器争用同一目录。构建期间请关闭正在运行的同一份 Windows 游戏，或从 ZIP 另解压一份试玩。编译、打包或校验失败会保留上一份可用游戏，详细信息见 Unity 控制台与 `.aitest/delivery/`。本地构建不会向 GitHub 自动推送。发布流程见 [部署说明](DEPLOY.md)。

## 共享数据和原生运行时

1. [Workshop.blend](../art/Workshop.blend) 提供灯塔与带有 NLA 动作的角色。[Grove.blend](../art/Grove.blend) 提供十种树。根据 [grove.json](../config/grove.json) 在现有 29 处树木位置选用，保留原采集编号与再生规则。
2. Three.js 直接读取 GLB、[配置](../config) 与 TypeScript 地图生成器。Node 在构建时执行同一份生成逻辑，[island-source.mjs](../scripts/island-source.mjs) 生成地形、建筑、室内机关的三种姿态、碰撞体、图标、天气和海面着色代码。
3. Unity 通过 [WindrestImporter.cs](../WindrestUnity/Assets/Windrest/Editor/WindrestImporter.cs) 导入 `.isle`。文件为 gzip 压缩的 WRI1，含 JSON 头、网格顶点、索引和曲线。Unity 资产库内得到可选取的 GameObject、Mesh、Material 和 AnimationClip。编辑器选中 `Assets/Windrest/Resources/Port/traveler.isle` 展开即可查看三段动作。导入目录和 `SkyWater.hlsl` 会被重新生成，修改源文件并重新同步。
4. Unity 的 [IslandGame](../WindrestUnity/Assets/Windrest/Runtime/IslandGame.cs) 负责单人会话。Explorer 用 Input System 和 CharacterController 处理移动、相机与动作。Harvest、Camp、Expedition 分别负责采集、营地与室内。物理使用 Unity 的 3D 碰撞体、角色控制器及刚体。Environment、IslandEffects、IslandAudio 处理天气、画面和环境音。中文界面在 `UI/`，由 UI Toolkit 的 Panel Renderer 显示。运行 Windows 游戏无需调用浏览器或 Node。
5. 配表中的岛屿北方为负 Z，Unity 在导入边界反转 Z，保存时转回。室内场景使用独立的局部坐标。菜单 `Windrest → Update map preview from the shared tables` 用共享表刷新场景中的采集点预览，支持撤销。重新导出的同名模型会更新已放置的预制件实例。改变点位后以配表为准，避免直接改预览位置。

## 存档交换

Windows 版在 `%USERPROFILE%/AppData/LocalLow/Windrest/风栖岛/` 下使用 `windrest.survival.v1.json`。Unity 编辑器播放使用根目录 `.aitest/editor-save` 隔离试玩进度。网页版使用当前浏览器来源的 localStorage。所有版本保留 v1 资源键、物品总数、建筑与室内进度。`pockets` 单独保存格子排列。旧档第一次打开背包时会根据数量分配格子。

用 Esc 手册导出 JSON。网页能直接选择 Windows 导出的文件。Windows 的导入按钮可打开 Exchange 文件夹，把网页存档改名为 `Windrest.json` 放入其中，再确认导入。替换前会保留原进度，校验不通过时继续使用旧档。导入会替换整份进度，无法自动合并两端同时游玩的记录。

## 排查

- 网页和 Unity 的某处资源不一致时，用 `npm run check` 核对 CSV，再执行 `npm run sync:unity`，等待 Unity 刷新。实机以最近成功构建的 EXE 为准。
- 修改 NLA 后如动画不动，检查六个转轴、同名 NLA 轨道和 [动作目录](../catalog/motions.csv)。三个轨道分别为 Chop、Run、Swim。
- 自动构建没有开始时，确认菜单开关、Windows x64 构建目标、未保存场景、编译错误以及 Node 和 Blender 的可执行路径。中断过更新时，确认没有任何构建在运行后可清理 `.aitest/delivery` 的过期请求文件。
- 首次导入若在 `Library/PackageCache` 出现 `EPERM ... rename`，先保存并关闭这个工程，运行 `Update.cmd --no-art`。批处理遇到这类错误会检查编辑器占用状态并重试一次。在本项目指定的 Unity 6000.7.1f1 版本上，脚本会核对包名、版本、编辑器自带包指纹与文件内容，补齐缺失的本地缓存目录和索引。已存在且内容不同的包会保留。脚本不会修改 Packages 清单、全局缓存或系统权限。首次日志和旧索引备份保存在 `.aitest/delivery`。若仍失败，查看 `windows.log` 中列出的包名，并在 Hub 确认对应版本安装完整。
- 新机只需保留 Unity 工程的 Assets、Packages、ProjectSettings，保留所有 .meta。请把完整迁移包作为工作区，以保留 Blender、网页和跨端构建工具。Unity 会重新生成 Library 和缓存。
