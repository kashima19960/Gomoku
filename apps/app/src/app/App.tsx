import { type RuleType, STONE, formatCoordLabel } from "@gomoku/core";
import { DIFFICULTY_PROFILES, type EngineDifficulty } from "@gomoku/engine";
import { type ThemePreference, watchSystemTheme } from "@gomoku/platform";
import { useEffect } from "react";
import { GomokuBoard } from "../components/GomokuBoard";
import { useGameStore } from "../stores/useGameStore";

const RULE_OPTIONS: ReadonlyArray<{ id: RuleType; label: string }> = [
  { id: "freestyle", label: "无禁手" },
  { id: "standard", label: "标准五连" },
  { id: "renju", label: "连珠禁手" },
];

const THEME_OPTIONS: ReadonlyArray<{ id: ThemePreference; label: string }> = [
  { id: "system", label: "跟随系统" },
  { id: "light", label: "浅色" },
  { id: "dark", label: "深色" },
];

const DIFFICULTY_LIST: ReadonlyArray<EngineDifficulty> = ["easy", "medium", "hard", "master"];

export function App() {
  const {
    runtime,
    mode,
    rule,
    humanColor,
    difficulty,
    hintDifficulty,
    snapshot,
    forbiddenCoords,
    hintCoord,
    hintThinking,
    hintInfo,
    hintElapsedMs,
    showMoveNumbers,
    soundEnabled,
    themePreference,
    resolvedTheme,
    engineReady,
    engineInitializing,
    aiThinking,
    aiInfo,
    aiLastElapsedMs,
    engineError,
    notice,
    initEngine,
    playAt,
    requestHint,
    applyHint,
    undo,
    resign,
    newGame,
    setDifficulty,
    setHintDifficulty,
    setShowMoveNumbers,
    setSoundEnabled,
    setThemePreference,
    syncSystemTheme,
  } = useGameStore();

  useEffect(() => {
    void initEngine();
  }, [initEngine]);

  useEffect(() => {
    return watchSystemTheme((prefersDark) => {
      syncSystemTheme(prefersDark);
    });
  }, [syncSystemTheme]);

  const boardDisabled =
    snapshot.status !== "playing" ||
    hintThinking ||
    (mode === "pve" && (aiThinking || snapshot.currentTurn !== humanColor));

  const canRequestHint =
    snapshot.status === "playing" &&
    !aiThinking &&
    !hintThinking &&
    (mode === "pvp" || snapshot.currentTurn === humanColor);

  const renderStatusText = () => {
    if (snapshot.status === "black_win") {
      return snapshot.endReason === "resign" ? "白方认输，黑棋获胜！" : "黑棋五连获胜！";
    }
    if (snapshot.status === "white_win") {
      return snapshot.endReason === "resign" ? "黑方认输，白棋获胜！" : "白棋五连获胜！";
    }
    if (snapshot.status === "draw") {
      return "棋盘已满，本局和棋！";
    }
    if (hintThinking) {
      return `Rapfi AI 正在计算提示（${DIFFICULTY_PROFILES[hintDifficulty].label}强度）...`;
    }
    if (mode === "pve" && aiThinking) {
      return "Rapfi AI 正在思考落子...";
    }
    const turnLabel = snapshot.currentTurn === STONE.BLACK ? "黑棋回合" : "白棋回合";
    if (mode === "pve") {
      return snapshot.currentTurn === humanColor
        ? `轮到您落子（${turnLabel}）`
        : `AI 回合（${turnLabel}）`;
    }
    return `本地双人 · ${turnLabel}`;
  };

  const platformLabel =
    runtime.target === "desktop"
      ? "Desktop (Tauri)"
      : runtime.target === "mobile"
        ? "Mobile"
        : "Web";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-icon" aria-hidden="true">
            <span className="stone-dot black" style={{ width: 12, height: 12, marginRight: -3 }} />
            <span className="stone-dot white" style={{ width: 12, height: 12 }} />
          </div>
          <div>
            <h1 className="brand-title">Gomoku 五子棋</h1>
            <p className="brand-subtitle">
              三端通用 ({platformLabel}) · Rapfi 开源 AI 引擎 · GPL-3.0
            </p>
          </div>
        </div>

        <div className="header-controls">
          <div className="segmented" aria-label="主题切换">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`theme-${opt.id}`}
                className={themePreference === opt.id ? "active" : ""}
                onClick={() => setThemePreference(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="main-grid">
        <section className="board-card">
          <div
            className={`status-banner ${
              snapshot.status !== "playing" ? "winner" : engineError ? "error" : ""
            }`}
            data-testid="game-status"
          >
            <span className="turn-indicator">
              <span
                className={`stone-dot ${
                  snapshot.winner === STONE.BLACK
                    ? "black"
                    : snapshot.winner === STONE.WHITE
                      ? "white"
                      : snapshot.currentTurn === STONE.BLACK
                        ? "black"
                        : "white"
                }`}
              />
              {renderStatusText()}
            </span>
            <span className="badge" data-testid="move-count">
              第 {snapshot.history.length} 手
            </span>
          </div>

          {notice && (
            <div className="toast-notice" role="alert" data-testid="game-notice">
              {notice}
            </div>
          )}

          {engineError && (
            <div className="toast-notice" role="alert" data-testid="engine-error">
              {engineError}
            </div>
          )}

          <GomokuBoard
            snapshot={snapshot}
            resolvedTheme={resolvedTheme}
            disabled={boardDisabled}
            showMoveNumbers={showMoveNumbers}
            forbiddenCoords={forbiddenCoords}
            hintCoord={hintCoord}
            onCellClick={(x, y) => {
              void playAt(x, y);
            }}
          />
        </section>

        <aside className="side-panel">
          <div className="panel-card">
            <h2 className="panel-title">
              对局控制
              <span
                className={`badge ${aiThinking || hintThinking ? "thinking" : engineReady ? "ready" : ""}`}
                data-testid="engine-badge"
              >
                {hintThinking
                  ? "提示分析中"
                  : aiThinking
                    ? "Rapfi 思考中"
                    : engineReady
                      ? "Rapfi 就绪"
                      : engineInitializing
                        ? "加载引擎中..."
                        : "未初始化"}
              </span>
            </h2>

            <div className="field-group">
              <span className="field-label">对战模式</span>
              <div className="btn-row">
                <button
                  type="button"
                  data-testid="mode-pve"
                  className={`btn ${mode === "pve" ? "active" : ""}`}
                  onClick={() => void newGame({ mode: "pve" })}
                >
                  人机对战 (AI)
                </button>
                <button
                  type="button"
                  data-testid="mode-pvp"
                  className={`btn ${mode === "pvp" ? "active" : ""}`}
                  onClick={() => void newGame({ mode: "pvp" })}
                >
                  本地双人
                </button>
              </div>
            </div>

            {mode === "pve" && (
              <>
                <div className="field-group">
                  <span className="field-label">玩家执子</span>
                  <div className="btn-row">
                    <button
                      type="button"
                      data-testid="side-black"
                      className={`btn ${humanColor === STONE.BLACK ? "active" : ""}`}
                      onClick={() => void newGame({ humanColor: STONE.BLACK })}
                    >
                      执黑先手
                    </button>
                    <button
                      type="button"
                      data-testid="side-white"
                      className={`btn ${humanColor === STONE.WHITE ? "active" : ""}`}
                      onClick={() => void newGame({ humanColor: STONE.WHITE })}
                    >
                      执白后手
                    </button>
                  </div>
                </div>

                <div className="field-group">
                  <span className="field-label">AI 难度（Rapfi 引擎）</span>
                  <div className="btn-row-4">
                    {DIFFICULTY_LIST.map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        data-testid={`diff-${diff}`}
                        className={`btn ${difficulty === diff ? "active" : ""}`}
                        onClick={() => setDifficulty(diff)}
                      >
                        {DIFFICULTY_PROFILES[diff].label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="field-group">
              <span className="field-label">棋规模式</span>
              <div className="btn-row-3">
                {RULE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`rule-${opt.id}`}
                    className={`btn ${rule === opt.id ? "active" : ""}`}
                    onClick={() => void newGame({ rule: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="btn-row-3">
              <button
                type="button"
                data-testid="btn-undo"
                className="btn"
                disabled={
                  snapshot.history.length === 0 ||
                  (mode === "pve" && humanColor === STONE.WHITE && snapshot.history.length <= 1)
                }
                onClick={() => undo()}
              >
                悔棋
              </button>
              <button
                type="button"
                data-testid="btn-resign"
                className="btn danger"
                disabled={snapshot.status !== "playing"}
                onClick={() => resign()}
              >
                认输
              </button>
              <button
                type="button"
                data-testid="btn-restart"
                className="btn primary"
                onClick={() => void newGame()}
              >
                新对局
              </button>
            </div>
          </div>

          <div className="panel-card">
            <h2 className="panel-title">
              AI 落子提示
              <span className="badge" data-testid="hint-strength-badge">
                {DIFFICULTY_PROFILES[hintDifficulty].label}强度
              </span>
            </h2>

            <div className="field-group">
              <span className="field-label">提示强度选择</span>
              <div className="btn-row-4">
                {DIFFICULTY_LIST.map((diff) => (
                  <button
                    key={`hint-${diff}`}
                    type="button"
                    data-testid={`hint-diff-${diff}`}
                    className={`btn ${hintDifficulty === diff ? "active" : ""}`}
                    disabled={hintThinking}
                    onClick={() => setHintDifficulty(diff)}
                  >
                    {DIFFICULTY_PROFILES[diff].label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              data-testid="btn-hint"
              className="btn primary"
              disabled={!canRequestHint}
              onClick={() => void requestHint()}
            >
              {hintThinking ? "Rapfi 正在分析最佳落点..." : "获取 AI 提示"}
            </button>

            {hintCoord && (
              <div className="hint-result-box" data-testid="hint-result">
                <div className="hint-result-meta">
                  <span className="hint-result-coord">
                    推荐落子：{formatCoordLabel(hintCoord, snapshot.boardSize)}
                  </span>
                  <span className="hint-result-detail">
                    强度：{DIFFICULTY_PROFILES[hintDifficulty].label}
                    {hintInfo.depth !== undefined ? ` · 深度 ${hintInfo.depth}` : ""}
                    {hintElapsedMs !== null ? ` · ${hintElapsedMs}ms` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="btn-apply-hint"
                  className="btn primary"
                  disabled={boardDisabled}
                  onClick={() => void applyHint()}
                >
                  采纳落子
                </button>
              </div>
            )}
          </div>

          <div className="panel-card">
            <h2 className="panel-title">显示与音效</h2>
            <label className="toggle-row">
              <span>显示落子手数</span>
              <input
                type="checkbox"
                data-testid="toggle-move-numbers"
                checked={showMoveNumbers}
                onChange={(e) => setShowMoveNumbers(e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>落子音效</span>
              <input
                type="checkbox"
                data-testid="toggle-sound"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
              />
            </label>
          </div>

          {mode === "pve" && (
            <div className="panel-card">
              <h2 className="panel-title">Rapfi 引擎分析</h2>
              <div className="engine-stats">
                <div className="stat-box">
                  <span className="stat-value">{aiInfo.depth ?? "-"}</span>
                  <span className="stat-label">搜索深度</span>
                </div>
                <div className="stat-box">
                  <span className="stat-value">
                    {aiInfo.winRate !== undefined
                      ? `${(aiInfo.winRate * 100).toFixed(1)}%`
                      : (aiInfo.evalText ?? "-")}
                  </span>
                  <span className="stat-label">
                    {aiInfo.winRate !== undefined ? "AI 胜率" : "局面评估"}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-value">
                    {aiLastElapsedMs !== null ? `${aiLastElapsedMs}ms` : "-"}
                  </span>
                  <span className="stat-label">上步耗时</span>
                </div>
              </div>
            </div>
          )}

          <div className="panel-card">
            <h2 className="panel-title">
              落子记录
              <span className="badge">{snapshot.history.length} 步</span>
            </h2>
            {snapshot.history.length === 0 ? (
              <p className="brand-subtitle" style={{ margin: 0 }}>
                尚未落子，点击棋盘交叉点开始对局。
              </p>
            ) : (
              <div className="history-list" data-testid="history-list">
                {snapshot.history.map((m) => (
                  <span
                    key={m.moveNumber}
                    className={`history-chip ${
                      snapshot.lastMove?.moveNumber === m.moveNumber ? "latest" : ""
                    }`}
                  >
                    #{m.moveNumber} {m.color === STONE.BLACK ? "●" : "○"}{" "}
                    {formatCoordLabel(m, snapshot.boardSize)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
