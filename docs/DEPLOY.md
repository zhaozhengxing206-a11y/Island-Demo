# 风栖岛换机、打包与发布

[返回项目](../README.md) · [在线试玩](https://zhaozhengxing206-a11y.github.io/Island-Demo/) · [Windows x64](https://zhaozhengxing206-a11y.github.io/Island-Demo/Windrest-Windows.zip) ([SHA256](https://zhaozhengxing206-a11y.github.io/Island-Demo/Windrest-Windows.zip.sha256)) · [源码与离线网页](https://zhaozhengxing206-a11y.github.io/Island-Demo/Island-Demo.zip) ([SHA256](https://zhaozhengxing206-a11y.github.io/Island-Demo/Island-Demo.zip.sha256))

## 选择安装方式

| 目标 | 所需环境 | 做法 |
| --- | --- | --- |
| 发给别人在线试玩 | 现代浏览器，支持 WebGL 2 与 WebAssembly | 分享上方试玩链接，直接进入游戏 |
| Windows 电脑直接玩 | Windows x64，支持 Direct3D 11 或 12 | 解压 Windrest-Windows.zip 的全部文件，运行 Windrest.exe |
| 继续开发 Unity 版 | Unity 6000.7.1f1 与 Windows x64 Mono，使用自己的有效许可 | 用 Hub 添加 `WindrestUnity`，打开 `Assets/Windrest/Scenes/Island.unity`，详见 [Unity 工作流](UNITY.md) |
| 离线玩网页版 | 支持 WebGL 2 与 WebAssembly 的浏览器 | 解压源码包，打开 `Island-Demo/dist/Windrest.html`。也可以单独复制该 HTML |
| 改代码或配表 | [Node.js](https://nodejs.org/en/download) 与 npm | 使用下方安装命令，首次需要联网取得依赖 |
| 改灯塔或角色模型 | 另装 [Blender 4.5 LTS](https://www.blender.org/download/lts/4-5/) | 用内置 Python 和 glTF 导出器，不需要另装 Python |
| 用 Git 继续开发 | 另装 [Git](https://git-scm.com/downloads) | 克隆源仓库，配置你自己的 GitHub 身份，禁止将访问凭据写入项目 |

本机验证环境为 Windows x64、Node.js 22.23.5、npm 10.9.9、Blender 4.5.18 LTS。依赖实际版本由 `package-lock.json` 固定。macOS 和 Linux 使用相同 npm 命令，已检查启动器路径逻辑，未在这两个系统上运行完整游戏或 Blender。无需搭建数据库、API 服务、付费账号或环境密钥。

## 解压与校验

Windows 上建议使用短路径。以 `D:\AI-Projects\Windrest` 为例，可以把解压得到的 `Island-Demo` 整个文件夹移到 `D:\AI-Projects`，再将它改名为 `Windrest`。确认 `package.json` 直接位于 `Windrest` 下，Unity Hub 应添加其中的 `WindrestUnity`。不要把工程放进多层嵌套的下载或备份目录。实测 Unity 6.7 的渲染依赖会在 `WindrestUnity` 目录下再增加最多 155 个字符的着色器路径。路径过长时，首次导入即使正常退出，也可能漏掉个别渲染包文件。

完整迁移包直接解压到可写目录。根目录有 `package.json`、`art/Workshop.blend`、`art/Grove.blend`、`WindrestUnity`、`src/main.ts` 和 `AI_HANDOFF.md`。请保留点号开头的项目配置文件。ZIP 自带 `dist` 和 `SHA256SUMS.txt`，不携带 `.git`、`node_modules`、用户存档、已安装的软件、缓存或测试目录。Windows 试玩版单独打包。

在解压前将计算值与旁边的 `Island-Demo.zip.sha256` 对照。Windows PowerShell 执行 `Get-FileHash -Algorithm SHA256 .\Island-Demo.zip`，macOS 执行 `shasum -a 256 Island-Demo.zip`，Linux 执行 `sha256sum Island-Demo.zip`。解压后可用 `SHA256SUMS.txt` 逐项检查。改过代码或重建之后文件摘要会发生变化。

## 开发环境

**从完整 ZIP 接手**　解压后在包含 `package.json` 的项目根目录打开终端。**从 Git 接手**　如需原始历史，在终端执行以下两条命令。仓库源码不带 `dist`，随后可自行构建。

```sh
git clone https://github.com/zhaozhengxing206-a11y/Island-Demo.git
cd Island-Demo
```

在上述两种方式得到的项目根目录中执行以下命令。

```sh
node --version
npm --version
npm ci
npm run dev
```

Windows PowerShell 如果限制执行 `npm.ps1`，将上面命令中的 `npm` 换为 `npm.cmd`。也可在 Windows 双击 `Play.cmd`。安装过 Node 时，启动器会在缺少核心依赖时运行 `npm ci`。没有 Node 且存在独立版时，它会打开独立版。

默认开发入口为 [127.0.0.1:5186](http://127.0.0.1:5186/)，用 Ctrl+C 关闭。独立测试可运行 `npx --no-install vite --host 127.0.0.1 --port 5286 --strictPort`。浏览器存档随访问地址区分，使用相同端口和同一浏览器才能接续该地址已有的本地进度。**迁移工程不会复制个人进度**。

## 制作与构建

| 命令 | 结果 |
| --- | --- |
| `npm run blender` | 在 Blender 中打开源工程。Windows 可用 Edit.cmd |
| `npm run export` | 从两个磁盘工程重新导出三份 GLB。Windows 可用 Export.cmd |
| `npm run update` | 从 Blender 更新两端、Windows ZIP 与迁移包，见 [Unity 工作流](UNITY.md) |
| `npm run update -- --no-art` | 使用现有三份 GLB，跳过 Blender 导出，其余与上面相同 |
| `npm run render` | 输出 Cycles 预览到 .aitest |
| `npm run catalog` | 按实际配置生成八份 UTF-8 CSV，并检查资源、配方、品种与角色动作 |
| `npm run check` | TypeScript 类型检查与目录生成 |
| `npm run build` | 在检查后生成 `dist/index.html`、相对路径资源、许可和 `dist/Windrest.html` |
| `npm run preview` | 本地预览上一次构建 |
| `npm run bundle` | 重新检查、构建，生成 `releases/Island-Demo.zip` 及同名 .sha256 文件，并回读核验 |

模型编辑详见 [art/README.md](../art/README.md)。在新设备上找不到 Blender 时，指定 `BLENDER_EXE` 为可执行文件的完整路径。不要直接用生成脚本覆盖已有手工工程。

## 上线与更新

当前使用 GitHub Pages。`main` 存源码、美术、文档和参数表，`gh-pages` 根目录存静态网页、完整 ZIP 与校验文件。修改 `main` 后还需要更新发布分支。站点目录为 `/Island-Demo/`，所有资源采用相对路径。其他静态服务也可以直接上传 `dist` 的内容，以 `index.html` 为首页。

1. 在 Windows 源码工作区运行 `npm run update`，检查 `git status`，提交明确需要的源码和生成的 CSV。先在本地独立端口试玩网页并运行解压出的 Windows 游戏。只更新说明时用 `npm run bundle` 即可。
2. 需要更新正式站时，在独立目录取得最新 `gh-pages`。在项目根目录运行 `git worktree add .aitest/pages gh-pages`。新克隆若未创建本地分支，先执行 `git fetch origin` 和 `git branch --track gh-pages origin/gh-pages`。已有工作树可直接进入并执行 `git pull --ff-only`。
3. 把 `dist/` **里面的文件**复制到该工作树根目录，并把 `releases/` 内的 `Island-Demo.zip`、`Windrest-Windows.zip` 和两份 `.sha256` 放到根目录。保留 `.nojekyll` 与 Git 工作树元数据，只清理经确认不再被首页引用的旧构建文件。
4. 在发布工作树检查 `git status`，确认没有源码以外的本机信息，提交这次发布并用 `git push origin gh-pages` 正常推送。不要强推。新仓库首次部署时，在 Settings → Pages 选择 Deploy from a branch，指定 `gh-pages` 和 `/ (root)`。[GitHub 发布来源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
5. 等待部署完成，用未登录窗口检查首页、角色、灯塔、天气面板，核对下载包摘要。迁移到新仓库时同步更新文档中的仓库名和站点 URL。

## 常见问题

- **只有白屏或停在加载界面**　检查 WebGL 2、硬件加速与浏览器控制台。直接打开本地文件请用 `Windrest.html`，拆分版 `index.html` 用 HTTP 服务访问。
- **模型 404**　确认随站点上传了 `assets/`、文件名大小写一致、子路径没有重复。不要单独上传拆分版首页。
- **端口占用**　先检查现有窗口，或换上面的独立测试端口。无需结束其他项目。
- **改表后仍显示旧参数**　开发时刷新浏览器。独立版与公开站需要重新构建和发布。只改 CSV 不会更改游戏。
- **安装失败**　核对 Node 版本、网络和官方 npm 源是否可用。重新执行 `npm ci`，不要从其他系统复制 `node_modules`。
