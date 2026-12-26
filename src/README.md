# 源码导览

[项目主页](../README.md) · [配表手册](../config/README.md) · [Unity 工程](../docs/UNITY.md) · [AI 交接](../AI_HANDOFF.md)

## 从启动到第一帧

1. [index.html](../index.html) 提供画布、菜单与触控容器。[main.ts](main.ts) 创建渲染器和相机，按 [模型表](../config/models.json) 加载 GLB，同时启动 Rapier。独立版从网页内嵌数据读模型，普通网页从站点相对路径加载。
2. [world/island.ts](world/island.ts) 基于地形与道路建岛，生成固定障碍和地标。[core/physics.ts](core/physics.ts) 使用同一份地表三角网格，并添加静态碰撞体和角色胶囊。
3. [game/survival.ts](game/survival.ts) 组装存档、界面、气候、采集建造和室内探索。[core/controls.ts](core/controls.ts) 绑定键鼠与触控并恢复角色位置。
4. 每帧先更新移动和碰撞，再处理采集、生存、时间与提示，最后选择室内或室外场景渲染。打开菜单或页面隐藏会暂停。进入室内后保留岛上返回位置，室内坐标和岛上坐标分开使用。

## 修改入口

| 目录 | 文件与责任 |
| --- | --- |
| [core](core/) | `geometry.ts` 合批、颜色、数学与随机数。`physics.ts` 负责 60 Hz Rapier 步进、台阶、建造检测、碎块和室内相机。`controls.ts` 控制移动、视角和角色动画。`audio.ts` 使用 Web Audio 合成环境与交互音效。 |
| [game](game/) | `store.ts` 管理数据定义、道具、配方、存档兼容和时钟。`survival.ts` 分发操作与生存消耗。`wilderness.ts` 管理采集点、刷新、预览、放置和搬迁。`expedition.ts` 切换房间、判断入口、交互距离和图标。 |
| [world](world/) | `terrain.ts` 管理海岸线、高度、分区和路径。`island.ts` 生成室外世界。`resources.ts` 展开资源点与区域覆盖值。`climate.ts` 推算日照、天气、预报和野莓成熟时间。`discovery.ts` 组合地图入口和探索进度。 |
| [visuals](visuals/) | `forageArt.ts`、`beachArt.ts`、`campArt.ts` 绘制工具、采集物与营地。`landmarks.ts`、`ridge.ts` 绘制地标与升降架。`ocean.ts`、`precipitation.ts`、`effects.ts` 绘制天空海浪、雨水和星芒等特效。 |
| [rooms](rooms/) | `room.ts` 约定场景、出生点、碰撞盒、交互点和更新函数。`homeRoom.ts`、`millRoom.ts`、`mineRoom.ts`、`wreckRoom.ts` 分别生成灯塔、磨坊、矿井、船舱。 |
| [ui](ui/) | `hud.ts` 管理状态、背包、建造、提示和弹窗。`journal.ts` 绘制天气、岛图和室内图。`icons.ts`、`chartIcons.ts` 生成矢量图标。`ui.css`、`survival.css`、`journal.css` 按入口导入顺序叠加。 |

## 与 Unity 对照修改

| 功能 | Three.js | Unity 的 Assets/Windrest |
| --- | --- | --- |
| 启动与存档 | `main.ts`、`game/store.ts` | `Runtime/IslandGame.cs`、`IslandData.cs`、`JourneyFile.cs` |
| 地表、角色与交互 | `world/island.ts`、`core/physics.ts`、`core/controls.ts` | `Runtime/Explorer.cs`、`Harvest.cs`、`Camp.cs` |
| 室内与机关 | `rooms/`、`game/expedition.ts` | `Runtime/Expedition.cs`、`Mechanism.cs` |
| 热带树与角色动作 | `visuals/nursery.ts`、`core/controls.ts`、`game/survival.ts` | `Editor/WindrestImporter.cs`、`Runtime/Explorer.cs` |
| 拖动和转移 | `game/pack.ts`、`ui/pack.ts`、`ui/pack.css` | `Runtime/Backpack.cs`、`UI/Inventory.cs`、`UI/Windrest.uss` |
| 昼夜与天气 | `world/climate.ts`、`visuals/ocean.ts` | `Runtime/WeatherBook.cs`、`Environment.cs`、`Shaders/` |

[共享资源生成器](../scripts/island-source.mjs) 从 TypeScript 读取地形、场景、图标和天气着色器。网格、碰撞体及动作导入 Unity 后由 C# 驱动。修改控制、物品或生存规则时仍需独立实现和测试两端的行为。

## 需要同时检查的地方

- **角色**　[Workshop.blend](../art/Workshop.blend) 的 Scout 集合导出为 traveler.glb。相机与控制器使用角色节点，工具挂在 ArmR。移动挂点后检查手、工具、影子与脚底高度。
- **场景**　Blender 用 Z 轴朝上，Three.js 用 Y 轴朝上。平面坐标写成 `[x,z]`，高度单列，缩放约每单位一米。固定模型位置、地面整平、入口提示、物理和地图需要相互对齐。室内为独立场景，碰撞在物理世界中上移 48 米，共用角色控制器。
- **采集和建造**　采集完成时移除碰撞并记录绝对成熟时刻。升级、满背包、建筑覆盖和角色占位都会影响结果。移动模式确认前保留原物件，确认后更新原建筑数据和碰撞体。拆除核对返料、箱内物资与背包容量。
- **配表**　调整 JSON 后运行 `npm run check` 并实玩。改变地形或点位须重新走道路、入口和楼梯。改变数值时同步界面说明与[游玩手册](../docs/PLAY.md)。CSV 为生成物，游戏读取 JSON。
- **网页和独立版**　[打包脚本](../scripts/package-game.mjs) 会内联 Vite 生成的样式、主程序、图标、三份 GLB 与许可。新增异步模块或外部资源时记得验证断网下的独立版。
