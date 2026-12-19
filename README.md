# Gomoku — 跨平台三端通用五子棋（内置 Rapfi 开源 AI 引擎）

[![CI](https://github.com/kashima19960/Gomoku/actions/workflows/ci.yml/badge.svg)](https://github.com/kashima19960/Gomoku/actions/workflows/ci.yml)
[![Build & Publish Release Assets](https://github.com/kashima19960/Gomoku/actions/workflows/release-assets.yml/badge.svg)](https://github.com/kashima19960/Gomoku/actions/workflows/release-assets.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

一款面向 **Web 浏览器 + 桌面端（Windows / macOS / Linux）+ 移动端（Android / iOS）** 的三端通用五子棋游戏。  
项目采用 **pnpm Monorepo + React + TypeScript + Tauri v2** 工程架构，AI 对战直接封装五子棋世界冠军级开源引擎 **[Rapfi](https://github.com/dotb1ue/rapfi)**（WebAssembly + Web Worker），无需手写搜索算法即可在三端离线畅玩。

---

## 核心特性

- **真正三端通用**：一套 React + TypeScript 代码覆盖 Web、Tauri v2 桌面原生应用与 Tauri v2 移动端宿主。
- **世界冠军级开源 AI 引擎（Rapfi）**：内置预编译 Rapfi WebAssembly 引擎与数据权重，运行在独立 Web Worker 中不卡顿界面，支持 `入门 / 进阶 / 高手 / 大师` 四档难度及执黑先手 / 执白后手切换。
- **AI 落子提示（独立强度可选）**：人机对战与本地双人模式均支持随时请求 Rapfi 推荐最佳落点，可独立选择提示强度（`入门 / 进阶 / 高手 / 大师`），棋盘高亮虚线标示推荐点，支持直接点击棋盘落子或一键“采纳落子”。
- **完整五子棋规则支持**：
  - `无禁手（Freestyle）`：五连及以上获胜
  - `标准五连（Standard）`：正好五连获胜，长连不胜
  - `连珠禁手（Renju）`：支持黑棋三三、四四、长连禁手实时红叉标示与拦截
- **深色 / 浅色高对比度主题适配**：
  - 支持 `跟随系统 / 浅色 / 深色` 一键切换，自动响应浏览器 `prefers-color-scheme`
  - 深色模式下专门调校胡桃木棋盘与高对比度描边珍珠白子、高光曜石黑子，彻底解决深色模式看不清白子的问题
- **沉浸式对局体验**：本地双人对战、人机对战、智能悔棋（人机模式自动退两步）、认输、落子手数显示、落子历史记录与 Web Audio 木质落子音效。
- **自动化 CI 与 Release 资产构建**：每次推送到 `master` 自动运行代码规范检查、类型检查、单元测试，并在 GitHub Releases 自动打包发布 Web 静态压缩包与多平台桌面安装包。

---

## 项目架构

```text
Gomoku/
├── .github/workflows/
│   ├── ci.yml                     # Lint + Typecheck + Vitest + Rust Test
│   └── release-assets.yml         # 推送自动构建 Web / Windows / Linux / macOS Release Assets
├── apps/
│   └── app/                       # 三端统一应用（React 19 + Vite + Zustand + Tauri v2）
│       ├── public/engines/rapfi/  # 内置 Rapfi WASM 引擎与数据文件（GPL-3.0）
│       ├── src/                   # 前端界面、SVG 棋盘组件与状态管理
│       └── src-tauri/             # Tauri v2 跨端原生宿主（Desktop + Android + iOS）
├── packages/
│   ├── core/                      # @gomoku/core：纯 TS 棋盘模型、三套棋规与对局状态机
│   ├── engine/                    # @gomoku/engine：Gomocup 协议编解码与 Rapfi Worker 封装
│   └── platform/                  # @gomoku/platform：运行环境探测、主题、存储与音效适配
├── tests/                         # 根仓库规范与配置自检测试
├── docs/architecture.md           # 详细软件架构说明
├── biome.json                     # 统一代码格式化与静态检查配置
├── vitest.config.ts               # 单元测试配置
└── LICENSE                        # GNU GPL-3.0 开源协议
```

详细分层与数据流见 [docs/architecture.md](docs/architecture.md)。

---

## 技术栈

| 层级 | 技术选型 |
| :--- | :--- |
| **包管理 / Monorepo** | `pnpm` Workspace |
| **前端界面** | `React 19` + `TypeScript 5` + `Vite 6` + `Zustand` |
| **跨端原生容器** | `Tauri v2`（Rust） |
| **AI 对战引擎** | `Rapfi`（WASM + Gomocup 协议） |
| **代码检查与测试** | `Biome` + `Vitest` + `cargo test` |

---

## 零基础快速上手指南

> 如果您之前没有接触过 TypeScript / pnpm / Rust / Tauri，按照下面步骤直接复制命令执行即可运行。

### 1. 环境准备

确保本机已安装以下工具（终端输入对应 `-v` / `--version` 能输出版本号即正常）：

| 工具 | 用途 | 检查命令 |
| :--- | :--- | :--- |
| **Node.js**（>= 20） | 运行前端构建与开发服务器 | `node -v` |
| **pnpm**（>= 9） | 安装和管理项目依赖（类似 Python 的 pip / Java 的 Maven） | `pnpm -v` |
| **Rust & Cargo** | 仅运行/打包桌面端或移动端 Tauri 应用时需要 | `rustc -V` |

### 2. 克隆仓库并安装依赖

在终端（Windows PowerShell / macOS Terminal / Linux Shell）中执行：

```bash
git clone git@github.com:kashima19960/Gomoku.git
cd Gomoku
pnpm install
```

### 3. 启动 Web 网页版（最快体验）

```bash
pnpm dev:web
```

终端出现 `Local: http://127.0.0.1:1420/` 后，用任意浏览器打开该地址即可直接开始人机对战或本地双人对战！

### 4. 启动桌面客户端（Windows / macOS / Linux）

```bash
pnpm dev:desktop
```

首次运行会编译 Rust 依赖（约 1~2 分钟），编译完成后会自动弹出原生桌面窗口；之后再次启动只需数秒。

### 5. 打包发布产物

```bash
# 打包网页版静态文件（输出到 apps/app/dist/）
pnpm build:web

# 打包当前系统的桌面安装包（输出到 apps/app/src-tauri/target/release/bundle/）
pnpm build:desktop
```

> **移动端打包说明**：
> - **Android**：需额外安装 JDK 17、Android SDK/NDK 以及 Rust Android 目标（如 `rustup target add aarch64-linux-android`），之后可执行 `pnpm dev:android` / `pnpm build:android`。
> - **iOS**：需在 macOS 下安装 Xcode，再通过 Tauri v2 iOS CLI 构建。

### 6. 运行自动化测试与代码检查

```bash
pnpm test          # 运行全部 TypeScript 单元测试（核心棋规、平台适配、Rapfi 协议、前端状态机）
pnpm lint          # 运行 Biome 代码风格与静态错误检查
pnpm typecheck     # 运行全仓库 TypeScript 类型检查
cargo test --manifest-path apps/app/src-tauri/Cargo.toml  # 运行 Tauri Rust 单元测试
```

---

## GitHub Actions 自动构建产物

每次向 `master` 分支推送代码（或打 `v*` 版本标签）时，GitHub Actions 会自动触发：

1. **CI 检查（`ci.yml`）**：自动运行 `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build:web` 与 `cargo test`。
2. **Release Assets 自动打包（`release-assets.yml`）**：
   - 自动构建并发布 **Web 静态包**（`gomoku-web-dist.zip`）
   - 自动构建并发布 **Windows / Linux / macOS 桌面安装包**
   - 直接前往仓库右侧 **Releases** 页面即可下载最新版本体验。

---

## 致谢与开源协议

- **AI 引擎致谢**：本项目集成的五子棋 AI 引擎来自开源项目 [dotb1ue/rapfi](https://github.com/dotb1ue/rapfi) 及 [gomocalc.github.io](https://github.com/gomocalc/gomocalc.github.io) 预编译 WASM 产物。
- **开源协议**：本项目遵循 **[GNU General Public License v3.0 (GPL-3.0)](LICENSE)** 开源协议发布。
