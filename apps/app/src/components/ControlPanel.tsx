import { BLACK, type RuleType } from '@gomoku/core'
import type { PlatformTarget } from '@gomoku/platform'
import type { GameMode, GameStoreState } from '../stores/gameStore'

export interface ControlPanelProps {
  state: GameStoreState
  platform: PlatformTarget
  onUndo: () => void
  onReset: () => void
  onRetryEngine: () => void
  onModeChange: (mode: GameMode) => void
  onRuleChange: (rule: RuleType) => void
  onTimeoutChange: (ms: number) => void
}

const RULE_LABELS: Record<RuleType, string> = {
  freestyle: '无禁手 (Freestyle)',
  standard: '标准五连 (Standard)',
  renju: '连珠禁手 (Renju)',
}

const ENGINE_STATUS_LABELS: Record<GameStoreState['engineStatus'], string> = {
  idle: '未初始化',
  loading: '加载 Rapfi 引擎中...',
  ready: 'Rapfi 已就绪',
  thinking: 'Rapfi 思考中...',
  error: '引擎异常',
  disposed: '已释放',
}

export function ControlPanel({
  state,
  platform,
  onUndo,
  onReset,
  onRetryEngine,
  onModeChange,
  onRuleChange,
  onTimeoutChange,
}: ControlPanelProps) {
  const { snapshot, mode, rule, timeoutTurnMs, engineStatus, engineVariant, thinkingInfo, error } =
    state

  const statusText =
    snapshot.status === 'black_win'
      ? '黑棋获胜！'
      : snapshot.status === 'white_win'
        ? '白棋获胜！'
        : snapshot.status === 'draw'
          ? '平局'
          : snapshot.currentTurn === BLACK
            ? '轮到黑棋落子'
            : '轮到白棋落子'

  return (
    <aside className="panel">
      <div className="panel-header">
        <div>
          <h1 className="title">Gomoku</h1>
          <p className="subtitle">三端通用五子棋 · Rapfi AI</p>
        </div>
        <span className="badge">{platform.toUpperCase()}</span>
      </div>

      <section className="card status-card">
        <div className="status-main">{statusText}</div>
        <div className="status-meta">
          <span>步数：{snapshot.moves.length}</span>
          <span>
            {ENGINE_STATUS_LABELS[engineStatus]}
            {engineVariant ? ` (${engineVariant})` : ''}
          </span>
        </div>
        {thinkingInfo &&
          (thinkingInfo.depth !== undefined || thinkingInfo.winrate !== undefined) && (
            <div className="thinking-metrics">
              {thinkingInfo.depth !== undefined && <span>深度 {thinkingInfo.depth}</span>}
              {thinkingInfo.winrate !== undefined && (
                <span>胜率 {(thinkingInfo.winrate * 100).toFixed(1)}%</span>
              )}
              {thinkingInfo.eval && <span>评估 {thinkingInfo.eval}</span>}
            </div>
          )}
        {error && (
          <div className="error-box">
            <span>{error}</span>
            <button type="button" className="btn-link" onClick={onRetryEngine}>
              重试加载
            </button>
          </div>
        )}
      </section>

      <section className="card">
        <label className="field-label" htmlFor="mode-select">
          对战模式
        </label>
        <div className="segmented" id="mode-select">
          <button
            type="button"
            className={mode === 'pve' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => onModeChange('pve')}
          >
            人机对战
          </button>
          <button
            type="button"
            className={mode === 'pvp' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => onModeChange('pvp')}
          >
            本地双人
          </button>
        </div>

        <label className="field-label" htmlFor="rule-select">
          规则
        </label>
        <select
          id="rule-select"
          className="select"
          value={rule}
          onChange={(e) => onRuleChange(e.target.value as RuleType)}
        >
          {Object.entries(RULE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        {mode === 'pve' && (
          <>
            <label className="field-label" htmlFor="difficulty-select">
              AI 思考时间（棋力）
            </label>
            <select
              id="difficulty-select"
              className="select"
              value={String(timeoutTurnMs)}
              onChange={(e) => onTimeoutChange(Number(e.target.value))}
            >
              <option value="300">入门 (0.3s / 步)</option>
              <option value="1000">进阶 (1.0s / 步)</option>
              <option value="2500">大师 (2.5s / 步)</option>
            </select>
          </>
        )}
      </section>

      <div className="actions">
        <button
          type="button"
          className="btn secondary"
          disabled={snapshot.moves.length === 0}
          onClick={onUndo}
        >
          悔棋
        </button>
        <button type="button" className="btn primary" onClick={onReset}>
          重新开始
        </button>
      </div>
    </aside>
  )
}
