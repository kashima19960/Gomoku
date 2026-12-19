# Gomoku 软件工程架构说明

## 1. 分层设计原则

本项目采用 **pnpm Monorepo** 将游戏规则、AI 引擎集成、跨端能力与表现层严格隔离：

```mermaid
flowchart TD
    UI["apps/app\nReact + Vite + Zustand + Tauri v2"] --> Core["@gomoku/core\n棋盘 / 规则 / 状态机"]
    UI --> Engine["@gomoku/engine\nIGomokuEngine / Gomocup 协议"]
    UI --> Platform["@gomoku/platform\n环境探测 / 主题 / 存储 / 音效"]
    Engine --> Wasm["Rapfi WASM (Web Worker)\n默认三端通用"]
    Engine -. 预留扩展 .-> Sidecar["Rapfi Native Sidecar\n未来桌面端原生进程"]
```

- **`@gomoku/core`**：零 DOM、零网络、零平台依赖的纯 TypeScript 领域包，所有规则判定（无禁手、标准五连、连珠禁手）均可脱离界面独立做单元测试。
- **`@gomoku/platform`**：隔离浏览器与 Tauri 运行时差异，统一处理系统深浅色主题订阅、容错存储与音效合成。
- **`@gomoku/engine`**：封装开源引擎 Rapfi 的 Gomocup 协议编解码与 Web Worker 通信。每次新开局（空棋盘 `BEGIN`）均会发送 `START <size>` 确保引擎内部状态与前端完全一致。
- **`apps/app`**：三端统一 UI 与 Tauri v2 宿主（`src-tauri/src/lib.rs` 已内置 `#[tauri::mobile_entry_point]` 支持移动与桌面双入口）。

## 2. 深浅色模式与棋子可读性设计

传统五子棋在浏览器深色模式下常见问题是：纯黑背景导致黑子融入背景，或强反差白光导致白子边缘发虚。本项目通过 CSS 变量（`:root[data-theme="dark"]`）采用三层对比度方案：

1. **中间亮度胡桃木棋盘**（`#322c24` → `#26211b`）配暖金色棋线（`#8a785c`），处于黑子与白子亮度的正中间。
2. **曜石黑子**：径向渐变高光 + 钢灰色外轮廓描边（`#64748b`），在暗色棋盘上轮廓清晰。
3. **珍珠白子**：珍珠白渐变 + 深石墨外轮廓描边（`#1e293b`）+ 内圈柔光描边 + 阴影，在深色模式下边界锐利、手数文字清晰可读。

## 3. Rapfi WASM 协议交互流程

1. 前端加载 `/engines/rapfi/rapfi-single.js` 作为独立 Web Worker，引擎初始化完成后回调 `{ ready: true }`。
2. 轮到 AI 回合时，`RapfiWasmEngine` 按顺序发送：
   - `START 15`（首次或新开空局时重置引擎棋盘）
   - `INFO RULE <0|1|4>`（0=无禁手，1=标准，4=连珠禁手）
   - `INFO TIMEOUT_TURN / MAX_DEPTH / MAX_NODE / STRENGTH / SHOW_DETAIL 2`
   - `BEGIN`（空盘先手）或单行 `BOARD x1,y1,field1 ... DONE`（完整同步棋盘状态，天然兼容悔棋与规则切换）
3. 引擎计算完成后输出 `x,y` 坐标，前端经 `@gomoku/core` 校验落子并更新棋盘状态。
