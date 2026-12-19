# 架构设计与开发指南

本文档描述 Gomoku 三端通用五子棋项目的分层设计、Gomocup 协议契约以及桌面端 / 移动端构建说明。

## 1. 分层依赖原则

依赖方向严格自上而下，禁止反向引用：

```text
apps/app  ──►  @gomoku/engine  ──►  @gomoku/core
   │                 │
   └─────────────────┴──────────►  @gomoku/platform
```

- **`@gomoku/core`**：纯逻辑领域层，零 DOM、零 Node、零 Tauri 依赖。
  - `board.ts`：一维扁平棋盘（`y * size + x`）、越界校验与四向连子胜负判定。
  - `game.ts`：`GomokuGame` 状态机（`placeStone`、`undo`、`resign`、`reset`、`fromMoves`）。
- **`@gomoku/platform`**：环境与存储抽象层，屏蔽浏览器与 WebView 差异。
  - `env.ts`：检测 `web` / `desktop` / `mobile`、`isTauri`、`SharedArrayBuffer`、`crossOriginIsolated`、`WebAssembly`。
  - `storage.ts`：统一 KV 存储接口（带命名空间前缀与内存回退）。
- **`@gomoku/engine`**：AI 引擎协议与运行时封装层。
  - `protocol.ts`：Gomocup 纯文本指令构建与响应解析。
  - `wasm-adapter.ts`：`RapfiWasmAdapter` 管理 Web Worker 生命周期、超时控制、多线程/单线程自动切换与中断重启。
  - `native-adapter.ts`：预留桌面端 Tauri Sidecar 原生 Rapfi 可执行文件适配器骨架。
- **`apps/app`**：React 19 + Vite + Zustand UI 壳与 `src-tauri` Tauri v2 原生壳。

## 2. Gomocup 协议常用指令速查

| 指令 | 方向 | 说明 |
| :--- | :--- | :--- |
| `START <size>` | Host → Engine | 初始化棋盘尺寸（默认 `15`），引擎返回 `OK` |
| `INFO rule <code>` | Host → Engine | 设置规则：`0` = Freestyle，`1` = Standard，`4` = Renju |
| `INFO timeout_turn <ms>` | Host → Engine | 单步思考上限（毫秒） |
| `INFO timeout_match <ms>` | Host → Engine | 整局思考上限（毫秒） |
| `BEGIN` | Host → Engine | 要求引擎执黑先行并返回 `x,y` |
| `TURN <x>,<y>` | Host → Engine | 通知对手落子并要求引擎应对并返回 `x,y` |
| `BOARD ... DONE` | Host → Engine | 同步完整棋局（`1` = 引擎自身，`2` = 对手） |
| `YXSTOP` | Host → Engine | 中断当前思考（多线程模式） |
| `END` | Host → Engine | 结束引擎进程 |

## 3. Rapfi WASM 资产与多线程说明

预编译的 Rapfi WASM 文件位于 `apps/app/public/engines/rapfi/`：

- `rapfi-multi.js` / `rapfi-multi.wasm`：支持 `SharedArrayBuffer` 的多线程版本。
- `rapfi-single.js` / `rapfi-single.wasm`：兼容受限环境的单线程降级版本。
- `rapfi.data`：评估数据文件（经 `locateFile` 重定向统一加载）。
- `rapfi.worker.js`：Classic Web Worker 宿主，避免打包器干扰 `importScripts()`。

Vite 开发与预览服务器已配置以下响应头以启用 `SharedArrayBuffer`：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

## 4. 三端构建指引

### Web
```bash
pnpm build:web
# 输出目录：apps/app/dist（包含 engines/rapfi/*）
```

### Desktop（Windows / macOS / Linux）
```bash
pnpm build:desktop
# 产物目录：apps/app/src-tauri/target/release/bundle/
```
> 提示：在 Windows 上若 shell `PATH` 中存在其它 `link.exe`（如 coreutils），请先将 MSVC `Hostx64\x64` 目录置于 `PATH` 最前。

### Mobile（Android / iOS）
- **Android**：需本地安装 JDK 17、Android SDK/NDK 并通过 `rustup target add` 添加 Android target 后，运行 `pnpm --filter @gomoku/app tauri android init` 与 `pnpm build:android`。
- **iOS**：需在 macOS + Xcode 环境下执行 `pnpm --filter @gomoku/app tauri ios init` 与 `tauri ios build`。
