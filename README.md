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

## 三端支持矩阵

| 平台 | 运行形态 | 状态 | AI 运行时 |
| :--- | :--- | :--- | :--- |
| **Web** | 浏览器静态站点（支持 COOP/COEP 多线程） | ✅ 已就绪（CI 自动打包） | Rapfi WASM + Web Worker |
| **Windows / macOS / Linux** | Tauri v2 原生桌面应用 | ✅ 已就绪（CI 自动打包） | Rapfi WASM（预留 Sidecar 扩展） |
| **Android / iOS** | Tauri v2 移动应用 | 🛠️ 工程结构与图标已就绪 | Rapfi WASM + Web Worker |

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

## 快速开始

### 环境要求

- Node.js ≥ 22（推荐 LTS）
- pnpm ≥ 10
- Rust & Cargo（仅构建/测试 Tauri 桌面端或移动端时需要）

### 常用命令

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
