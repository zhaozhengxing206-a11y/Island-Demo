# Island-Demo

Xing‘s Game Test - Island Demo

## 风栖岛 · 海岛生存

[**立即试玩**](https://zhaozhengxing206-a11y.github.io/Island-Demo/)　·　[**下载完整迁移包**](https://zhaozhengxing206-a11y.github.io/Island-Demo/Island-Demo.zip)　·　[游玩手册](docs/PLAY.md)

沿海岸采集木材与蓝晶，搭一处营地，或者沿北边的小路回到灯塔之家。风车磨坊、晶石岭矿井与赤帆号船舱里各藏着一段搁浅往事。第三人称单人游戏，支持键鼠和触屏。

**第一次玩**　WASD 行走，拖动鼠标转向，长按 E 采集，I 打开背包，B 建造，M 导航，T 调整天气面板里的时间流速。走近建筑按 E 可以使用、搬迁或拆除自建物。进度保存在当前浏览器和访问地址下。

## 带到另一台电脑

- **只试玩**　打开上面的链接，或解压完整迁移包，双击 `dist/Windrest.html`。离线版已内嵌模型、代码和物理引擎。
- **继续开发**　安装 Node.js 22.23.5 并保留 npm，在包含 `package.json` 的目录执行 `npm ci` 和 `npm run dev`。Windows 也可以双击 `Play.cmd`。
- **修改模型**　安装 Blender 4.5 LTS，打开 [美术工作台](art/README.md)。模型已预先导出，开发网页时可以直接用。
- **让另一台设备的 AI 接手**　把整个根目录交给它，先读 [AGENTS.md](AGENTS.md) 与 [AI_HANDOFF.md](AI_HANDOFF.md)。

GitHub 的 Code → Download ZIP 只含版本库源码。上方的完整迁移包另含构建好的游戏和文件校验清单。[换机、校验、部署及更新步骤](docs/DEPLOY.md)

## 项目索引

| 想做什么 | 打开哪里 |
| --- | --- |
| 调整资源、配方、容量和模型路径 | [七张 JSON 配表](config/README.md) |
| 调整天气、日长、地图和宝箱 | [世界调参说明](config/WORLD.md) |
| 用电子表格检查平衡 | [区域产量](catalog/regions.csv) · [145 个资源点](catalog/resource-sites.csv) · [建造](catalog/buildings.csv) · [天气](catalog/weather.csv) · [宝箱](catalog/exploration.csv) |
| 编辑 Blender 文件和导出脚本 | [美术资源](art/) · [模型清单](catalog/models.csv) · [运行时模型](public/assets/) |
| 修改程序美术、室内场景、物理或玩法 | [源码导览](src/README.md) · [游戏入口](src/main.ts) |
| 检查、打包网页或生成迁移包 | [打包脚本](scripts/) · [部署说明](docs/DEPLOY.md) |

`config/*.json` 由运行时代码读取，`catalog/*.csv` 是根据实际读取结果生成的表格。改 JSON 后执行 `npm run check`，会检查类型、配置和模型节点，同时更新 CSV。

## 技术与授权

使用 Three.js、TypeScript、Vite、Rapier 3D 和 Blender。模型以 GLB 交付，海岛、室内、天气、营地和音效由程序生成。构建时保留 [Three.js](https://github.com/mrdoob/three) 和 [Rapier](https://github.com/dimforge/rapier.js) 的随包许可。未为原创代码和美术指定额外的开源许可。
