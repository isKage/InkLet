<div align="center">

<img src="apps/desktop/src-tauri/icons/icon.png" width="120" alt="InkLet" />

# InkLet（墨点）

**面向学术写作的 Markdown 编辑器：公式照 LaTeX 写，文件仍是普通的 `.md`，写完直接导出 PDF / HTML / LaTeX / Word**

[![Version](https://img.shields.io/badge/version-0.2.0-a8792f.svg)](docs/releases/v0.2.0.md)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-2-24c8db.svg)](https://tauri.app/)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-lightgrey.svg)](#下载)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-ff69b4.svg)](https://github.com/isKage/InkLet/pulls)

</div>

InkLet 想解决的是 LaTeX 的排版能力与 Markdown 的写作成本之间的落差：写的时候看到的是排好版的样子，而不是一堆符号。文件就是普通的 `.md`，没有数据库，也不依赖专有格式。


## 学术排版与 Typora 写作体验

Front Matter 属性卡片、`\label` / `\eqref` 公式自动编号与跳转、学术 Callout / 定理环境、GFM 脚注、零依赖内置 Mermaid 图表、可点击任务复选框、增强对齐表格与带复制按钮的高亮代码块，全部在本地实时渲染。

![学术排版与 0.2.0 新特性](docs/screenshots/features-v020.png)

## 核心功能

### 写作与视图

- **三种视图切换**：实时渲染（`⌘1`）、左右对照（`⌘2`）、全屏等宽源代码模式（`⌘3`），顶栏居中胶囊分段控制
- **沉浸写作**：专注模式（`F8`）与打字机模式（`F9`），支持自动保存（1.5 秒防抖）与桌面端会话恢复
- **查找、替换与全局搜索**：当前文档查找替换（`⌘F` / `⌘⌥F`）、跨文件全文搜索（`⌘⇧F`）、文件/标题快速打开（`⌘P`）
- **LaTeX 学术数学套件**：
  - 行内 `$…$` 与行间 `$$…$$` / `\[…\]`，回车自动补全闭合符
  - 公式片段自动补全（`\alpha`、`\frac`、`\begin{aligned}` 及文档自定义宏）
  - 行内公式实时预览气泡 + 行间公式下方预览卡
  - `\label{eq:xxx}` 自动递增编号与 `\eqref{eq:xxx}` 点击跳转
- **学术结构增强**：YAML Front Matter 属性卡片、Callout / 定理环境（`> [!NOTE]` / `TIP` / `IMPORTANT` / `WARNING` / `CAUTION` / `THEOREM` / `LEMMA` / `PROOF` / `DEFINITION` / `EXAMPLE`）、GFM 脚注（`[^1]`）、内置纯 SVG **Mermaid 图表**（flowchart / sequenceDiagram / pie）
- **交互式任务与增强表格**：可点击复选框；表格支持 `Tab` / `Shift+Tab` 导航（末格自动加行）、`Enter` 下移、悬停浮动工具栏（对齐与增删行列）
- **代码块与右键菜单**：16 种语言高亮、语言徽标与一键复制；编辑器右键菜单、智能开关式格式包裹、字数与文档统计浮层

### 文件、工作区与主题

- 拖拽文件夹或 Markdown 文件切换工作区，欢迎页记录最近打开的文件夹
- **正文直接粘贴图片**：自动归档至 `assets/`（可在设置中自定义路径）并插入 Markdown 图片链接
- **工作区文件监视**：外部增删文件自动刷新文件树；外部修改未脏文件自动热重载，脏文件提示冲突
- 文件树筛选、大纲跟随高亮、标签页拖拽排序与右键菜单（关闭、关闭其他、关闭右侧、复制相对路径、在文件管理器中显示）
- 内置终端、图片/PDF 预览、语法诊断点击跳行
- 界面与快捷键提示自动适配 macOS（`⌘` / `⌥`）与 Windows（`Ctrl` / `Alt`），支持中 / 英双语切换

### 八套内置主题 + 自定义 CSS 主题

不只是换色：正文字体、标题样式与下划线、首行缩进、列表圆点、引用块、代码框和表格样式均随主题变化；也可以打开主题目录放入 `.css` 覆写 `--ink-*` 变量。

![八套主题](docs/screenshots/themes.png)

| 主题 | 类型 | 风格 |
| --- | --- | --- |
| 浅色 | 浅色 | 学术：衬线正文，二级标题下细线 |
| 暖纸 | 浅色 | 报刊：居中双线标题，首行缩进，三线表 |
| 蓝灰 | 浅色 | 极简：全无衬线，白底描边代码框 |
| 水墨 | 浅色 | 宣纸：楷体标题，朱红圆点与勾选框，三线表 |
| 等宽 | 浅色 | 打字机：全文等宽，方形圆点，虚线边框 |
| **青苔** | 浅色 | 护眼：柔和森绿纸面与强调色，衬线正文配无衬线标题 |
| 深色 | 深色 | 夜间：柔炭底色，琥珀金强调色 |
| **暮蓝** | 深色 | 深邃：青蓝夜间底色，柔和蓝紫高亮 |

<div align="center">
<img src="docs/screenshots/editor-dark.png" width="49%" alt="暮蓝主题与悬浮查找栏" />
<img src="docs/screenshots/settings.png" width="49%" alt="偏好设置与八套主题预览" />
</div>

### 多格式导出（`⌘⇧E`）

- **PDF**：可选学术打印 / 跟随当前主题、A4 / Letter、自动目录（TOC）与页码
- **HTML**：单个自包含 `.html` 文件，内联公式、图片、Mermaid 图表与代码高亮
- **LaTeX（`.tex`）**：纯前端转换生成可编译源码（中文自动启用 `ctex`）
- **Word（`.docx`）**：探测本机 `pandoc` 一键导出

## 常用快捷键

| 操作 | 快捷键（macOS / Windows） |
| --- | --- |
| 保存 | `⌘S` / `Ctrl+S` |
| 打开文件夹 / 快速打开 | `⌘O` / `⌘P`（`Ctrl+O` / `Ctrl+P`） |
| 全局全文搜索 | `⌘⇧F` / `Ctrl+Shift+F` |
| 查找 / 查找与替换 | `⌘F` / `⌘⌥F` |
| 实时 / 对照 / 源代码模式 | `⌘1` / `⌘2` / `⌘3` |
| 专注模式 / 打字机模式 | `F8` / `F9` |
| 显示 / 隐藏侧栏 | `⌘⇧B` / `Ctrl+Shift+B` |
| 切换浅色 / 深色 | `⌘⇧L` / `Ctrl+Shift+L` |
| 标题 1–6 / 正文 | `⌘⌥1–6` / `⌘⌥0` |
| 公式块 / 代码块 / 表格 | `⌘⇧M` / `⌘⌥C` / `⌘⌥T` |
| 加粗 / 斜体 / 下划线 / 删除线 | `⌘B` / `⌘I` / `⌘U` / `⌘⇧X` |
| 行内代码 / 超链接 / 图片 | ``⌘` `` / `⌘K` / `⌘⇧I` |
| 导出配置弹窗 | `⌘⇧E` / `Ctrl+Shift+E` |
| 设置 / 使用指南 | `⌘,` / `⌘⇧H` |

## 下载

安装包在 [Releases](https://github.com/isKage/InkLet/releases) 页面。

| 平台 | 文件 | 安装 |
| --- | --- | --- |
| macOS（Apple Silicon） | `InkLet_0.2.0_aarch64.dmg` | 打开后把 InkLet 拖进「应用程序」 |
| Windows（64 位） | `InkLet_0.2.0_x64-setup.exe` | 双击安装，默认装进当前用户目录 |

未签名版本首次打开提示时：
- **macOS**：按住 Control 点按打开，或执行 `xattr -dr com.apple.quarantine /Applications/InkLet.app`
- **Windows**：SmartScreen 点「更多信息 → 仍要运行」

## 从源码运行

需要 macOS 或 Windows、Node 22.12 以上、pnpm，以及 Rust 工具链（可装在仓库内 `.toolchains/`，不影响系统环境）：

```bash
bash scripts/packaging/install-rust.sh     # 首次；已有 rustup 可跳过
pnpm install
pnpm dev:tauri                             # 启动桌面窗口（带热更新）
```

仅在浏览器中预览界面（内存示例工作区，无本地文件系统访问）：

```bash
pnpm --filter @inklet/desktop dev          # 打开 http://localhost:5174/#demo
```

检查与测试：

```bash
pnpm check              # 类型检查、lint、单元测试、冒烟构建
pnpm test:rust          # Rust 侧命令与文件监视测试
pnpm ui:check           # 无头浏览器界面回归断言与截图
```

## 打包

```bash
pnpm package:mac        # macOS：产出 .dmg 到 dist/
pnpm package:win        # Windows：产出 NSIS 安装包 .exe（+ .msi）到 dist/
```

每次打包前会清空根目录的 `dist/`。Windows 安装包需在 Windows 上构建。

## 目录结构

```
apps/desktop              桌面应用（前端 + src-tauri/Rust 外壳与文件监视）
apps/playground           语法树与数学渲染调试页（pnpm dev）
packages/academic-md-core Markdown 解析、Mermaid SVG、LaTeX 转换与 HTML 渲染
packages/editor-ui        CodeMirror 实时渲染、数学补全、查找、专注/打字机、表格与主题
packages/math-render      MathJax 包装（SVG，同步，离线）
scripts/                  图标、打包、开发启动与测试脚本
docs/releases             版本发布说明
docs/screenshots          界面与主题截图
```

## 已知限制

- 仅提供 Apple Silicon 的 macOS 包和 64 位 Windows 包
- 导出 PDF 依赖本机安装 Chrome 或 Edge（可用环境变量 `INKLET_CHROME` 指定路径）
- 导出 Word（`.docx`）依赖本机安装 `pandoc`
- 每个窗口打开一个工作区文件夹

## 发布说明

每个版本的说明放在 [docs/releases](docs/releases)。当前版本：[0.2.0](docs/releases/v0.2.0.md)。

## 许可证

InkLet 以 [GNU General Public License v3.0](LICENSE) 发布，第三方组件许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
