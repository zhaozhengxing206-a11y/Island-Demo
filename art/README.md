# 风栖岛美术工作台

要改灯塔外墙、看守小屋或旅行者，请打开 [Workshop.blend](Workshop.blend)。只想玩游戏或构建网页时，直接使用 [已导出的模型](../public/assets/)，无需安装 Blender。

十种热带树在 [Grove.blend](Grove.blend)，两排摆放，原点在树根。用 `npm run grove` 打开。十个网格共享顶点颜色材质，颜色层为 `Paint`。保持集合 `Nursery` 与网格名，修改树冠、树干或根系后保存。导出时脚本只在后台进程里将树根移动到原点，工作台的两排陈列保持不变。

## 两端共用的动作

在 Workshop 的非线性动画编辑器查看 `Body`、`ArmL`、`ArmR`、`LegL`、`LegR`、`Scarf`。它们是可编辑的刚性部件转轴。每个转轴都带 `Run`、`Chop`、`Swim` 轨道。工作台默认静止。预览时只解除同名轨道的静音，时间轴回到第 1 帧，在 30 fps 下运行。要改动作，可选中条带，按 Tab 进入编辑状态，调整关键帧。导出前恢复各轨静音，保留轨道名和人物静止姿势。

保存后执行 `npm run update` 更新 Windows、网页与迁移包。只更新模型用 `npm run export`，已有 GLB 只同步 Unity 用 `npm run sync:unity`。Unity 自动导入成原生网格、材质和三个 AnimationClip，运行时通过 `Explorer.cs` 按动作阶段采样。详见 [Unity 工作流](../docs/UNITY.md)。

[快速修改](#快速修改) · [工具定位](#工具定位) · [资源清单](#资源清单) · [角色层级](#角色层级) · [脚本重建](#脚本重建) · [排查问题](#排查问题)

## 快速修改

1. 在项目根目录（含 `package.json` 的目录）运行 `npm run blender`。Windows 也可双击 [Edit.cmd](../Edit.cmd)。先备份工作文件，日常手改保存在 `art/Workshop.blend`。
2. 试着在大纲视图展开 `Beacon`，选择 `Beacon_Coral`，在材质属性中调整「原理化 BSDF」的「基础色」。这个物体包含多处共用珊瑚红的表面。若只想改旗帜或一段墙面，可进入编辑模式，指向目标并按 L 选择相连的网格，再为选中面指定新材质。
3. 用小键盘 0 查看摄影棚相机，按 F12 渲染预览。保存后，在另一个终端运行 `npm run export` 或双击 [Export.cmd](../Export.cmd)。导出器读取磁盘上最后一次保存的工程，后台运行期间可以继续打开编辑器。
4. 刷新开发页面，检查材质、门口、地面和手持工具的位置。若要更新独立 HTML 或静态网站，再运行 `npm run build`。游戏启动及打包方法见 [项目说明](../README.md)。

## 工具定位

推荐使用 Blender 4.5 LTS。当前源文件和两次后台重导都在 Windows 的 Blender 4.5.18 上验证过。脚本使用 Blender 内置的 Python、Cycles 和 glTF 2.0 导出器，启动器使用 Node.js 内置模块。

[启动器](blender.mjs) 优先读取 `BLENDER_EXE`。该值应为可执行文件的完整路径，路径有空格时把引号写在终端命令里。设置后只对当前终端及其子进程生效，建议在同一终端启动下列命令。

| 系统 | 终端示例 |
| --- | --- |
| Windows PowerShell | `$env:BLENDER_EXE = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'` |
| macOS | `export BLENDER_EXE='/Applications/Blender.app/Contents/MacOS/Blender'` |
| Linux | `export BLENDER_EXE='/opt/blender/blender'` |

未指定时，启动器依次尝试本机常用安装位置和 `PATH` 中的 `blender`。在同一安装目录发现多个带版本号的安装时优先选择 4.5。

- Windows 先查找项目内的 `.tools/blender-4.5.18-windows-x64/blender.exe`，再尝试旧版的相邻目录、系统和当前用户的 Blender 安装目录。便携版会随整个工作区移动，仅在本机使用，不纳入 Git 或迁移 ZIP。请只放入来自可信来源的 Blender 程序。
- macOS 查找 `/Applications` 与 `~/Applications` 下的 Blender 应用包，以及 Homebrew 常用路径。
- Linux 查找 `~/.local/bin`、`/opt/blender`、`/opt/blender-*`、`/usr/local/bin`、`/usr/bin` 与 `/snap/bin`。

Windows 如遇 PowerShell 脚本限制，可将命令中的 `npm` 写为 `npm.cmd`。后台导出和预览在三种平台都用同一套命令。

## 资源清单

下表统计随项目提供的模型。编辑后网格和三角形数量可能变化。

| 修改目标 | Blender 集合 | 脚本源 | 运行资源 | 原版规模 |
| --- | --- | --- | --- | --- |
| 灯塔与看守小屋外观、窗灯、旗帜、台阶、盆栽 | `Beacon` | [beacon.py](beacon.py) | [beacon.glb](../public/assets/beacon.glb) | 30 个网格、30 个材质、19,356 个三角形 |
| 旅行者的身体、背包、帽子、四肢和围巾 | `Scout` | [traveler.py](traveler.py) | [traveler.glb](../public/assets/traveler.glb) | 6 个网格、7 个空物体、1 个材质、17,548 个三角形 |
| 十种热带树 | `Nursery` | [grove.py](grove.py) | [grove.glb](../public/assets/grove.glb) | 10 个网格，分布在 29 个资源点 |
| 砍树、奔跑、自由泳 | `Scout` | [motion.py](motion.py) | 与角色一起导出 | 6 个转轴，3 段动作 |
| 摄影棚地台、正交相机和两盏面光源 | 场景根集合 | [pipeline.py](pipeline.py) | `npm run render` 写入 `.aitest/studio.png` | 随工程保存，导出时排除 |

三份 GLB 都是独立的二进制 glTF 2.0 文件。塔身模型按材质合并，发光部件使用自发光材质。Blender 在摄影棚用 Cycles 计算静帧，Unity 和 Three.js 在游戏中按实时天气、昼夜及相机位置重新打光，亮度可能不同。

海岛地形、海浪、天空、天气、地标与室内场景、可采集资源、营地建筑、工具、特效和地图由游戏代码生成。修改这类内容请查阅项目说明中的代码导航。改灯塔外观不会自动改变住宅内部，也不会移动入口或碰撞体。调整建筑尺度或门的位置时，同步检查物理边界、地图导航、入口触发区和灯光位置。

## 角色层级

保留集合名 `Beacon`、`Scout` 和下列空物体名称，大小写也要一致。游戏通过这些节点控制走路、跳跃、挥动工具和围巾摆动。工具会挂在 `ArmR`。

```text
Scout
└─ Traveler
   ├─ Body
   │  ├─ Scout_Body
   │  └─ Scarf
   │     └─ Scout_Scarf
   ├─ ArmL → Scout_ArmL
   ├─ ArmR → Scout_ArmR
   ├─ LegL → Scout_LegL
   └─ LegR → Scout_LegR
```

- 各部件的空物体位于关节转轴。改造型时优先编辑子网格，新增配件挂在相应转轴下，并放进 `Scout` 集合。
- 六个网格共享材质 `Scout_Canvas`。顶点颜色属性 `Color` 存在点域，连接到材质基础色，导出后对应 `COLOR_0`。可在顶点绘制模式改色，避免移除或重命名这个属性。
- 工程采用米制，Blender 的 +Z 朝上，角色朝 +Y。GLB 导出后 +Y 朝上，角色朝 −Z。摄影棚中的 `Traveler` 位于 `(-2.8, -2, 0)`，导出时临时移到原点。灯塔底部中心在世界原点，小屋中心沿 +X 偏移 3.7 米。

## 脚本重建

| 命令 | 结果 |
| --- | --- |
| `npm run blender` | 打开已有工程进行手改 |
| `npm run grove` | 打开苗圃工程 |
| `npm run export` | 从已保存的两个工程重导三份 GLB，保留 Blender 源文件 |
| `npm run render` | 用工程里的相机渲染 PNG 预览 |
| `npm run art` | 从 Python 脚本生成摄影棚、模型与 GLB。发现已有工程时停止 |
| `npm run art -- --replace` | **覆盖现有 Workshop.blend 和 GLB**。仅在确认已备份手改版本、要重新生成原始模型时使用 |

脚本和 Blender 工程各自保存修改。调整生成逻辑时，在 `beacon.py` 的 `COLORS` 和各建筑生成函数，或 `traveler.py` 的调色板与部件函数中编辑。仅运行导出不会执行这两个生成脚本。若要保留手改和生成结果，可在项目副本中重建，再用 Blender 的「追加」选择需要的对象。

## 排查问题

- **找不到 Blender**　确认 `BLENDER_EXE` 指向程序本身。macOS 请指向应用包内部的可执行文件。更改环境变量后在同一终端重试。
- **导出失败或缺部件**　检查集合是否在当前视图层中启用，目标对象是否可见、可选择，角色根节点与六个转轴是否保留。后台导出在 `.aitest` 暂存 GLB，检查模型和角色转轴后再更新 `public/assets`。出现报错时先修正工程，保留已有模型。
- **画面没更新**　先保存工程并重导，再刷新开发页。已打包版本需要重新构建。改色时留意顶点颜色与共享材质。
- **分享源文件**　生成脚本会将 Blender 文件浏览器的本机起始目录改为项目相对目录。手动另存后请重新检查绝对路径、外部依赖和本机信息。原工程使用内置画笔预设，两个游戏模型均无外部贴图依赖。
