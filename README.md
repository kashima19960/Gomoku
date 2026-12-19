<div align="center">

# Gomoku

**三端通用五子棋游戏（Web · Desktop · Mobile）· 内置世界冠军级开源 AI 引擎 [Rapfi](https://github.com/dotb1ue/rapfi)**

[![CI](https://github.com/kashima19960/Gomoku/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/kashima19960/Gomoku/actions/workflows/ci.yml)
[![Release Assets](https://github.com/kashima19960/Gomoku/actions/workflows/release-assets.yml/badge.svg?branch=master)](https://github.com/kashima19960/Gomoku/actions/workflows/release-assets.yml)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8D8.svg)](https://v2.tauri.app/)

</div>

---

## 项目简介

**Gomoku** 是一个基于 **pnpm Monorepo + React 19 + TypeScript + Vite + Tauri v2** 构建的三端通用五子棋工程。项目严格将领域规则、跨端平台能力、AI 引擎协议与 UI 表现分层解耦，并**直接集成开源五子棋 AI 引擎 Rapfi（WebAssembly）**，不手写对战搜索算法。

### 核心特性

- **三端同源**：一套 React + TypeScript 代码覆盖 **Web / 桌面端（Windows、macOS、Linux）/ 移动端（Android、iOS）**。
- **顶级开源 AI 引擎**：直接集成 **Rapfi**（2024 Gomocup 世界冠军，Alpha-Beta + NNUE 评估），通过 Web Worker 运行，不阻塞 UI 线程。
- **完整规则支持**：无禁手（Freestyle）、标准五连（Standard）、连珠禁手（Renju），支持人机对战与本地双人对战。
- **自动能力降级**：运行环境支持 `SharedArrayBuffer` 与 `crossOriginIsolated` 时自动启用多线程 WASM（`rapfi-multi`），否则无缝降级为单线程 WASM（`rapfi-single`）。
- **逐模块测试保障**：每个包与原生壳均配备自动化单元测试，包含基于真实 Rapfi WASM 的 Node 集成测试与 Rust 单元测试。

---

## 零基础技术栈速懂

没接触过这些语言和工具也没关系！你不需要全部学完才能用这个项目——**日常改棋盘、规则、界面时，95% 以上的代码都在 TypeScript 中**，通常无需写 Rust 或 C++。

| 语言 / 工具 | 你可以把它理解成 | 在本项目里的作用 | 新手是否需要手动修改 |
| :--- | :--- | :--- | :--- |
| **Node.js + pnpm** | 运行工具与“软件管家” | 安装项目依赖、启动网页、统一执行测试和打包命令 | 只需要会敲 `pnpm ...` 命令 |
| **TypeScript** | 带类型检查的 JavaScript | 编写五子棋规则、对局状态、AI 通信与页面逻辑 | **主要修改它** |
| **React + Vite** | 界面框架 + 网页开发服务器 | 画出棋盘与按钮，改完代码保存后浏览器实时刷新 | 改界面时会用到 |
| **WebAssembly (Rapfi)** | 已经编译好的高性能 AI “黑盒” | 在浏览器/App 后台负责下棋计算 | **不用改**，已内置在仓库里 |
| **Rust + Tauri v2** | 跨端“外壳打包器” | 把同一套网页界面打包成 Windows / macOS / Linux / Android / iOS 原生程序 | 一般不用改，除非调整窗口、权限或调用系统能力 |
| **Biome / Vitest** | 自动排版质检员 / 自动测试员 | 检查代码格式与常见错误，自动跑测试用例防止改坏功能 | 改完代码后跑一下命令即可 |

---

## 三端支持矩阵

| 平台 | 运行形态 | 状态 | AI 运行时 |
| :--- | :--- | :--- | :--- |
| **Web** | 浏览器静态站点（支持 COOP/COEP 多线程） | ✅ 已就绪（CI 自动打包） | Rapfi WASM + Web Worker |
| **Windows / macOS / Linux** | Tauri v2 原生桌面应用 | ✅ 已就绪（CI 自动打包） | Rapfi WASM（预留 Sidecar 扩展） |
| **Android / iOS** | Tauri v2 移动应用 | 🛠️ 工程结构与图标已就绪 | Rapfi WASM + Web Worker |

---

## 手把手使用指南（快速开始）

你可以根据自己的目标，选择下面任意一种方式开始：

### 方式 1：只想直接试玩（不写代码）

1. 打开本仓库的 **[Releases 页面](https://github.com/kashima19960/Gomoku/releases)**。
2. 选择最新的 **`nightly`**（跟随 `master` 分支自动构建）或正式版本标签（如 `v0.1.0`）。
3. 在 **Assets** 中下载对应平台文件：
   - **Windows**：`.exe` 或 `.msi` 安装包
   - **macOS**：`.dmg` 安装镜像
   - **Linux**：`.AppImage` / `.deb` / `.rpm`
   - **Web 静态部署包**：`gomoku-web.zip` 或 `gomoku-web.tar.gz`（校验文件：`SHA256SUMS-web.txt`）

### 方式 2：本地运行网页版（推荐新手第一步）

环境要求：**Node.js ≥ 22**、**pnpm ≥ 10**、**Git**。

```bash
# 1. 下载项目代码并进入目录（如果你已经在本地项目目录中，可跳过这两行）
git clone git@github.com:kashima19960/Gomoku.git
cd Gomoku

# 2. 安装项目依赖（首次运行需要联网，只需执行一次；更新依赖后再跑一次）
pnpm install

# 3. 启动网页版开发服务器
pnpm dev:web
```

看到终端输出 `http://localhost:1420` 后，用浏览器打开该地址即可开玩！  
想停止服务器时，在终端按 **`Ctrl + C`** 即可。

### 方式 3：本地运行与打包桌面端（Windows / macOS / Linux）

在“方式 2”基础上，额外需要安装对应系统的 Tauri 编译环境：

- **通用**：Rust & Cargo（通过 `rustup` 安装）
- **Windows**：Visual Studio Build Tools（勾选“使用 C++ 的桌面开发”）与 WebView2 Runtime（Win11 一般已自带）
- **macOS**：Xcode Command Line Tools（`xcode-select --install`）
- **Linux（Ubuntu/Debian）**：`libwebkit2gtk-4.1-dev`、`libappindicator3-dev`、`librsvg2-dev`、`patchelf`、`build-essential`、`libssl-dev`

```bash
# 启动桌面端开发窗口（会弹出原生窗口，修改界面代码可实时预览）
pnpm dev:desktop

# 打包当前操作系统的正式安装包（首次编译可能需要数分钟）
pnpm build:desktop
```

打包完成后，安装包位于：`apps/app/src-tauri/target/release/bundle/`。  
> 小提示：如果你不想在本地折腾编译环境，直接把代码推送到 GitHub `master` 分支，GitHub Actions 会自动帮你打好 Windows / macOS / Linux 三个平台的安装包！

### 方式 4：移动端构建说明（Android / iOS）

项目已预置 Tauri v2 移动端入口（`#[tauri::mobile_entry_point]`）与全套应用图标：

- **Android**：需自行安装 JDK 17、Android SDK / NDK 并通过 `rustup target add` 添加 Android 目标架构，然后依次执行：
  ```bash
  pnpm --filter @gomoku/app tauri android init
  pnpm dev:android     # 连接真机或模拟器调试
  pnpm build:android   # 构建 APK / AAB
  ```
- **iOS**：需在 **macOS + Xcode** 环境下执行：
  ```bash
  pnpm --filter @gomoku/app tauri ios init
  pnpm --filter @gomoku/app tauri ios dev
  ```

---

## 我想修改功能，应该改哪个文件？

不知道代码放在哪时，直接对照下表找文件即可：

| 我想做什么 | 对应文件 / 目录 |
| :--- | :--- |
| 改棋盘样式、棋子外观、配色、手机适配 | `apps/app/src/components/Board.tsx`、`apps/app/src/styles/index.css` |
| 改右侧控制面板按钮、文字、难度选项 | `apps/app/src/components/ControlPanel.tsx` |
| 改对战流程（人机/双人、悔棋、重开、设置保存） | `apps/app/src/stores/gameStore.ts` |
| 改五子棋规则与胜负判定逻辑 | `packages/core/src/board.ts`、`packages/core/src/game.ts` |
| 改 AI 通信协议、默认思考时间或切换线程策略 | `packages/engine/src/protocol.ts`、`packages/engine/src/wasm-adapter.ts` |
| 改桌面窗口标题、大小、应用名称、包名 | `apps/app/src-tauri/tauri.conf.json` |
| 替换桌面/手机应用图标 | `apps/app/src-tauri/icons/`（可用 `pnpm --filter @gomoku/app tauri icon 你的图片.png` 一键生成） |
| 改跨平台环境检测或本地存储逻辑 | `packages/platform/src/env.ts`、`packages/platform/src/storage.ts` |
| 改 GitHub 自动检查或自动发版流程 | `.github/workflows/ci.yml`、`.github/workflows/release-assets.yml` |

---

## 改完代码后的标准开发与发布流程

每次修改完代码后，建议按下面 **4 步**执行，确保不改坏功能：

```bash
# 第 1 步：自动整理代码排版（可选，但推荐）
pnpm format

# 第 2 步：检查代码规范与 TypeScript 类型错误
pnpm lint
pnpm typecheck

# 第 3 步：运行自动测试（含真实 Rapfi AI 握手测试；改过 Rust 外壳时再跑 test:rust）
pnpm test
pnpm test:rust

# 第 4 步：确认无误后提交并推送到 GitHub（会自动触发 CI 和 nightly 构建）
git status
git add .
git commit -m "feat(app): 描述你的改动"
git push origin master
```

当你想发布一个**正式版本号**（例如 `v0.1.0`）时，打标签并推送即可：

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions 会自动在 **Releases** 页面创建正式版本并上传所有平台安装包。

---

## 常用命令速查表

| 命令 | 用途 |
| :--- | :--- |
| `pnpm install` | 安装全部 Workspace 依赖 |
| `pnpm dev:web` | 启动 Web 开发服务器（默认 `http://localhost:1420`，已配置 COOP/COEP 头） |
| `pnpm build:web` | 构建 Web 生产产物（输出至 `apps/app/dist`） |
| `pnpm dev:desktop` | 启动 Tauri v2 桌面端开发窗口 |
| `pnpm build:desktop` | 构建当前平台的 Tauri v2 原生桌面安装包 |
| `pnpm dev:android` | 启动 Tauri v2 Android 开发调试（需本地配置 Android SDK/NDK 与 JDK） |
| `pnpm build:android` | 构建 Android 安装包 |
| `pnpm lint` | 运行 Biome 代码规范与格式检查 |
| `pnpm format` | 使用 Biome 自动格式化代码 |
| `pnpm typecheck` | 运行全 Workspace TypeScript 类型检查 |
| `pnpm test` | 运行 Vitest 单元测试与真实 Rapfi WASM 集成测试 |
| `pnpm test:rust` | 运行 Tauri Rust 单元测试 |

---

## 常见问题排查（FAQ）

<details>
<summary><b>1. 提示 <code>pnpm</code> / <code>node</code> / <code>cargo</code> 不是内部或外部命令？</b></summary>

说明命令行还没读到工具的安装路径。请先确认对应工具已安装，然后**关闭当前终端并重新打开一个新的终端窗口**；若仍找不到，请把工具的 `bin` 目录添加到系统环境变量 `PATH` 中。

</details>

<details>
<summary><b>2. 第一次运行 <code>pnpm dev:desktop</code>、<code>pnpm build:desktop</code> 或 <code>pnpm test:rust</code> 非常慢？</b></summary>

这是正常现象。第一次编译 Rust / Tauri 需要下载并编译所有原生依赖库，通常需要 **3～5 分钟**；之后有本地缓存，增量编译一般只需几秒钟。

</details>

<details>
<summary><b>3. Windows 编译 Tauri 时报错找不到或调用了错误的 <code>link.exe</code>？</b></summary>

如果系统中同时安装了其他 Unix 命令行工具包（如 coreutils），它的 `link.exe` 可能会覆盖 Visual Studio 的链接器。解决方法二选一：
- 使用 **“Developer PowerShell for VS”** 打开终端后再执行命令；
- 或在当前终端里，临时把 MSVC 的 `Hostx64\x64` 目录放到环境变量 `PATH` 最前面。

</details>

<details>
<summary><b>4. 网页版部署到静态托管后，Rapfi 显示 <code>(single)</code> 而不是 <code>(multi)</code>？</b></summary>

浏览器只有在同时返回下面两个 HTTP 响应头时，才会允许启用多线程 WebAssembly（`SharedArrayBuffer`）：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

本地 `pnpm dev:web` 已经自动配置好了；如果部署到不支持自定义响应头的纯静态空间，项目会自动降级为单线程版本 `rapfi-single`，游戏仍可正常运行。

</details>

---

## 架构与目录结构

```mermaid
flowchart TD
    subgraph UI["apps/app (React 19 + Vite + Tauri v2)"]
        Web["Web"]
        Desktop["Desktop (Win / macOS / Linux)"]
        Mobile["Mobile (Android / iOS)"]
    end

    subgraph Packages["packages/ (共享 TypeScript 层)"]
        Core["@gomoku/core\n棋盘模型 · 胜负判定 · 状态机"]
        Engine["@gomoku/engine\nGomocup 协议 · Worker 适配"]
        Platform["@gomoku/platform\n环境检测 · 存储抽象"]
    end

    subgraph Runtime["AI 引擎运行时"]
        Wasm["Rapfi WASM (Web Worker)\n直接集成至仓库"]
        Sidecar["Native Sidecar (预留接口)"]
    end

    UI --> Core
    UI --> Engine
    UI --> Platform
    Engine --> Wasm
    Engine -. 预留扩展 .-> Sidecar
```

| 路径 | 说明 |
| :--- | :--- |
| `apps/app/` | 三端统一前端应用（React + Vite + Zustand + SVG 响应式棋盘） |
| `apps/app/public/engines/rapfi/` | 官方预编译 Rapfi WASM 产物与 `rapfi.worker.js`（已直接集成至 Git，详见 [`NOTICE.md`](apps/app/public/engines/rapfi/NOTICE.md)） |
| `apps/app/src-tauri/` | Tauri v2 桌面端与移动端原生宿主壳（含全平台图标与 Rust 单元测试） |
| `packages/core/` | `@gomoku/core`：纯 TypeScript 棋盘、规则校验与对局状态机 |
| `packages/engine/` | `@gomoku/engine`：Gomocup 协议编解码、`IGomokuEngine` 抽象与 Rapfi WASM 适配器 |
| `packages/platform/` | `@gomoku/platform`：运行平台检测（Web/Desktop/Mobile）与统一存储接口 |
| `.github/workflows/` | `ci.yml`（质量门禁）与 `release-assets.yml`（自动构建并发布 GitHub Release Assets） |
| `docs/architecture.md` | 架构详解、Gomocup 协议参考与三端构建指南 |

---

## AI 引擎说明（Rapfi）

本项目**不自行实现棋力搜索算法**，直接封装五子棋开源强引擎 **Rapfi**：

- 上游源码仓库：[`dotb1ue/rapfi`](https://github.com/dotb1ue/rapfi)
- WASM 分发来源：[`gomocalc.com/build/fallback/`](https://gomocalc.com/build/fallback/)
- 开源协议：**GNU General Public License v3.0 (GPL-3.0)**

仓库内已直接内置 `rapfi-single.{js,wasm}`、`rapfi-multi.{js,wasm}` 与 `rapfi.data`（合计约 2.4 MB），克隆后即可离线运行，无需额外下载步骤。详见 [docs/architecture.md](docs/architecture.md)。

---

## 自动化 CI 与 GitHub Release Assets

仓库配置了两条 GitHub Actions 工作流：

1. **CI（[`.github/workflows/ci.yml`](.github/workflows/ci.yml)）**  
   每次推送至 `master` 或发起 PR 时自动执行：`lint` → `typecheck` → `test`（含真实 Rapfi WASM 握手测试）→ `build:web` → `cargo test`。
2. **Release Assets（[`.github/workflows/release-assets.yml`](.github/workflows/release-assets.yml)）**
   - **推送至 `master`（或手动触发）**：自动构建 Web 静态包（`gomoku-web.zip`、`gomoku-web.tar.gz`、`SHA256SUMS-web.txt`）与 **Windows / macOS / Linux** 桌面安装包，并更新至预发布标签 **`nightly`** 的 GitHub Release Assets。
   - **推送版本标签 `v*`**：发布对应版本的正式 GitHub Release 并附带全部三端构建产物。

---

## 参与贡献

欢迎提交 Issue 或 Pull Request！请遵循以下约定：

- 使用 [Conventional Commits](https://www.conventionalcommits.org/)（如 `feat(core): ...`、`fix(engine): ...`、`docs(ci): ...`）
- 每次提交保持模块边界清晰，并确保本地通过 `pnpm lint`、`pnpm typecheck`、`pnpm test`

---

## 开源协议

本项目基于 **GNU General Public License v3.0 (GPL-3.0)** 协议开源，详见 [LICENSE](LICENSE)。
