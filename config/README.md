# 风栖岛调参手册

另见 [天气、地形与探索配表详解](WORLD.md) 与 [项目源码导览](../src/README.md)。

先改一项，保存 JSON，再刷新开发页面查看效果。项目会把这些表直接打包到网页里。修改后在项目目录运行 `npm.cmd run check`，打开游戏做一次实际操作。需要更新独立版时再运行 `npm.cmd run build`。所有文件使用 UTF-8、双引号和标准 JSON 语法，不加注释或尾逗号。

**用电子表格核对结果**。运行 `npm.cmd run catalog` 更新 [catalog 目录](../catalog/)。打开 [资源点明细](../catalog/resource-sites.csv) 可以按区域筛选每个点的坐标、工具、产量和再生时间。[区域汇总](../catalog/regions.csv) 列出各地采完一轮能获得多少物资。游戏读取本目录中的 JSON，重新生成目录时会覆盖 CSV 中的手动修改。

| 想调整的内容 | 文件 | 常用入口 |
| --- | --- | --- |
| 树、矿、果丛、漂流物的位置和数量 | [resource-sites.json](./resource-sites.json) | 数组中的每行代表一处资源 |
| 掉落、采集次数、再生与区域特产 | [resources.json](./resources.json) | `reward`、`hits`、`regrowHours`、`zones` |
| 图纸、材料、建筑尺寸、工具强化与容量 | [buildings.json](./buildings.json) | `plans`、`upgrade`、`capacity`、`furniture` |
| 出生点、星芒、区域导航和道路 | [world.json](./world.json) | `start`、`stars`、`districts`、`trails` |
| 昼夜长度、天气与雨天生长 | [climate.json](./climate.json) | `dayLengthMinutes`、`conditions`、`rainGrowthRate` |
| 场景手记、提示和一次性奖励 | [discoveries.json](./discoveries.json) | `mill`、`mine`、`wreck` |
| Blender 工程与运行时模型 | [models.json](./models.json) | `source`、`collection`、`file`、`requiredNodes` |
| 热带树品种与分布 | [grove.json](./grove.json) | 键为 `Grove.blend` 的网格名，`sites` 为现有树木的 X、Z 坐标 |

两端共用八份配置。移动热带树时要同时更新 `resource-sites.json` 与 `grove.json`。只换品种时保留原资源种类和坐标，旧档保留采集进度。改完可执行 `npm run sync:unity` 导出 Unity 资源，或运行 `npm run update -- --no-art` 一起更新两个版本。

## 改一处资源的产量

想让风车草甸每丛野莓产 8 颗，其他区域继续产 4 颗，可以把 `resources.json` 中 `berry.zones.meadow.reward.berry` 从 6 调到 8。以下是改完后的整个 `berry` 条目。

```json
{
  "label": "采摘野莓", "tool": null, "hits": 1, "regrowHours": 3,
  "radius": 0.44, "height": 0.63, "reward": {"berry": 4},
  "zones": {"meadow": {"reward": {"berry": 8}}}
}
```

在背包留 8 个空位，按 M 前往风车草甸，采一丛野莓并对照背包数字。再到灯塔岬采一丛，核对普通产量。可以用另一浏览器配置做实验，避免改变常用存档。

### 资源规则

- `pine` 松树、`oak` 阔叶树、`ore` 蓝晶矿、`stone` 岩石、`berry` 野莓、`log` 浮木、`pebble` 卵石。调整类型时保留这些标识。新增类型还要实现美术、交互和地图图例。
- `label` 是靠近时的操作文字。`tool` 填 `"axe"`、`"pick"` 或 `null`，分别表示斧头、矿镐和徒手。`hits` 是完成采集所需的累计采集力，普通工具每次贡献 1，强化后为 2。
- `regrowHours` 使用游戏小时，可写正小数。野莓在雨中生长得更快。以正常速度、24 分钟一天、无雨且未暂停为例，3 个游戏小时相当于现实 3 分钟。测试再生时走开几步，避开建筑覆盖的点。
- `reward` 是整次采集的总掉落。它和建筑 `cost`、工具 `upgrade`、场景 `loot` 都使用物品标识。可用 `wood` 木材、`stone` 石块、`ore` 蓝晶矿、`berry` 野莓和 `meal` 烤莓串。写正整数，数量为零时删掉该物品。单次领取或支付的总件数应能装进背包。
- `radius` 和 `height` 是基础碰撞半径与高度，单位约为米。程序将它们乘以点位的 `scale`。
- `zones` 可省略。每个区域可以改写 `label`、`hits`、`regrowHours`、`reward`。未写的字段沿用基础值。**区域中的 reward 会替换整份掉落**，例如晶石岭富矿要同时写石块和蓝晶。松涛林的两种树分别设置产量。

### 资源点位

`resource-sites.json` 默认有 145 个点。每行有 `kind`、`x`、`z`、`scale` 四个字段。地图向东为 X 正向，向南为 Z 正向，地面高度由程序计算。`scale` 为正数，控制模型和碰撞体的大小，不影响产量。

区域由地形函数按坐标判定。`cape` 为灯塔岬，`ridge` 为晶石岭，`pines` 为松涛林，`meadow` 为风车草甸，`cove` 为落帆湾。移动点位跨过区域边界时，收益也会跟着变化。

- 要减少资源，删减同一片林地或矿带中的几行，再看地图上是否仍有清晰的采集路线。增加点位时优先追加到数组末尾。点位顺序影响模型的随机外形。
- 存档用 `kind_x_z` 识别资源。例如 `pine_-2.04_11.62`。仅改缩放或掉落可以沿用采集进度。修改类型或坐标后，游戏会把它视为一个新点。
- 游戏加载时会检查重复坐标、海岛边界、类型、尺寸和收益。调整后还要在游戏里检查坡度、入口、星芒和道路是否通畅。按 M 勾选「显示可采集资源」查看分布。
- 运行代码在 [src/world/resources.ts](../src/world/resources.ts)。

## 改建筑与背包

| 条目 | 含义 |
| --- | --- |
| `plans` | 六张图纸，按表中顺序显示。营火 `fire`、帐篷 `tent`、储物箱 `chest`、工作台 `bench`、木栅栏 `fence`、营灯 `lamp` |
| `plans.*.cost` | 建造所需物品。拆除时按当前图纸返还，旧建筑也会应用新配方 |
| `plans.*.size` | 依次为宽、高、深，对应 X、Y、Z。用于选址、碰撞和交互。改尺寸时请同步检查建筑模型 |
| `upgrade` | 营地工作台和灯室工作台共用的工具强化费用。采集力倍率由游戏逻辑控制 |
| `capacity` | `bag` 随身背包、`chest` 每个营地储物箱、`pantry` 灯塔家庭储物箱、`camp` 岛上可建建筑总数。均为正整数 |
| `furniture` | 灯塔固定设施名称和说明。历史交互标识 `note` 对应炉灶，`lever` 对应卧床，`chest` 对应家庭储物箱，`bench` 对应灯室工作台 |

例如，把 `plans.fire.cost.wood` 调为 2，进入游戏按 B 查看营火配方，建造再拆除，核对两次木材数量的变化。图纸说明中的 `{chest}` 会显示营地储物箱容量，`{upgrade}` 会显示工具强化用料。

**降低容量前先核对已有存档。** 如果存档中的物品或建筑数量超出新上限，游戏会暂停覆盖该存档。恢复原上限，刷新后先取走多余物品或拆除建筑，再降低容量。加载、校验和存档代码在 [src/game/store.ts](../src/game/store.ts)。

## 联动检查

- **世界与地标**。`world.json` 中的点和道路使用 `[x,z]`。星芒按数组下标记录进度，新增时追加在末尾。区域的 `x,z` 同时用于导航和对应场景的入口，移动后要检查地标模型、碰撞和入口是否对齐。
- **时间与天气**。`dayLengthMinutes` 为正常速度一昼夜所需的现实分钟，`transitionMinutes` 为天气过渡的游戏分钟，`rainGrowthRate` 为雨中野莓生长倍率。`opening` 从首日零点起按每两小时一格排列，`fronts` 每组包含四个后续天气时段。调整天气强度时一并检查预报文案 `hint`。
- **探索奖励**。`discoveries.json` 中的 `actions` 为操作文字，`note` 支持用 `\n` 分段。宝箱的 `loot` 每个存档只能领取一次，已开启的宝箱不会因修改配表而重置。
- **模型**。`models.json` 对照 Blender 源文件、集合和 GLB 文件。修改角色骨架或节点名后，检查 `requiredNodes` 和角色控制器，重新导出模型并验证行走、挥击动画。
- **文字与数值**。固定说明需要手动同步。调松涛林产量或富矿比例时，检查 `src/game/store.ts` 的 `desc` 和地图区域描述。若改变烹饪、过夜或强化规则，还要检查建筑与家具的 `description`、操作菜单和游戏手册。配置中的文字请用纯文本。

游戏在读取资源和建筑表时会检查字段与取值。错误信息会指出文件和字段，点位错误按第 1 个开始计数。修正 JSON 后刷新页面即可重试。
