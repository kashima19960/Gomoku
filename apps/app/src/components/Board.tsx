import { BLACK, type GameSnapshot, WHITE } from '@gomoku/core'

const LETTERS = 'ABCDEFGHIJKLMNO'
const STAR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [3, 3],
  [11, 3],
  [7, 7],
  [3, 11],
  [11, 11],
]

export interface BoardProps {
  snapshot: GameSnapshot
  disabled?: boolean
  onCellClick: (x: number, y: number) => void
}

export function Board({ snapshot, disabled = false, onCellClick }: BoardProps) {
  const { size, board, lastMove, winLine } = snapshot
  const cell = 36
  const margin = 34
  const boardSpan = (size - 1) * cell
  const totalSize = boardSpan + margin * 2

  const winSet = new Set(winLine?.map((c) => `${c.x},${c.y}`) ?? [])
  const indices = Array.from({ length: size }, (_, idx) => idx)

  return (
    <div className="board-shell">
      <svg
        viewBox={`0 0 ${totalSize} ${totalSize}`}
        className="board-svg"
        role="img"
        aria-label="15 by 15 Gomoku board"
      >
        <defs>
          <radialGradient id="stone-black" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#555" />
            <stop offset="65%" stopColor="#1c1c1c" />
            <stop offset="100%" stopColor="#090909" />
          </radialGradient>
          <radialGradient id="stone-white" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#eceae4" />
            <stop offset="100%" stopColor="#c7c2b8" />
          </radialGradient>
          <linearGradient id="wood-bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e8c383" />
            <stop offset="50%" stopColor="#dfb26c" />
            <stop offset="100%" stopColor="#d19d55" />
          </linearGradient>
        </defs>

        <rect x={0} y={0} width={totalSize} height={totalSize} rx={14} fill="url(#wood-bg)" />

        {indices.map((i) => {
          const pos = margin + i * cell
          return (
            <g key={`grid-${pos}`}>
              <line
                x1={margin}
                y1={pos}
                x2={margin + boardSpan}
                y2={pos}
                stroke="#5c3f1d"
                strokeWidth={i === 0 || i === size - 1 ? 1.8 : 1}
              />
              <line
                x1={pos}
                y1={margin}
                x2={pos}
                y2={margin + boardSpan}
                stroke="#5c3f1d"
                strokeWidth={i === 0 || i === size - 1 ? 1.8 : 1}
              />
              <text x={pos} y={margin - 16} textAnchor="middle" className="board-label">
                {LETTERS[i]}
              </text>
              <text x={margin - 18} y={pos + 4} textAnchor="middle" className="board-label">
                {size - i}
              </text>
            </g>
          )
        })}

        {size === 15 &&
          STAR_POINTS.map(([sx, sy]) => (
            <circle
              key={`star-${sx}-${sy}`}
              cx={margin + sx * cell}
              cy={margin + sy * cell}
              r={3.5}
              fill="#4a3114"
            />
          ))}

        {indices.map((y) =>
          indices.map((x) => {
            const cellId = y * size + x
            const stone = board[cellId] ?? 0
            const cx = margin + x * cell
            const cy = margin + y * cell
            const isLast = lastMove?.x === x && lastMove?.y === y
            const isWin = winSet.has(`${x},${y}`)
            const canPlace = !disabled && stone === 0

            const handleActivate = () => {
              if (canPlace) {
                onCellClick(x, y)
              }
            }

            return (
              <g
                key={`cell-${cellId}`}
                className={canPlace ? 'board-cell interactive' : 'board-cell'}
                role={canPlace ? 'button' : undefined}
                tabIndex={canPlace ? 0 : undefined}
                aria-label={canPlace ? `Place stone at ${LETTERS[x] ?? x}${size - y}` : undefined}
                onClick={handleActivate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleActivate()
                  }
                }}
              >
                <rect
                  x={cx - cell / 2}
                  y={cy - cell / 2}
                  width={cell}
                  height={cell}
                  fill="transparent"
                />
                {stone !== 0 && (
                  <>
                    <circle
                      cx={cx + 1.5}
                      cy={cy + 2}
                      r={cell * 0.43}
                      fill="rgba(35, 22, 8, 0.28)"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={cell * 0.43}
                      fill={
                        stone === BLACK
                          ? 'url(#stone-black)'
                          : stone === WHITE
                            ? 'url(#stone-white)'
                            : 'none'
                      }
                      stroke={stone === WHITE ? '#b0a99d' : '#111'}
                      strokeWidth={0.8}
                    />
                  </>
                )}
                {isLast && (
                  <circle cx={cx} cy={cy} r={4.2} fill={stone === BLACK ? '#f59e0b' : '#dc2626'} />
                )}
                {isWin && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cell * 0.45}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth={2.6}
                  />
                )}
              </g>
            )
          }),
        )}
      </svg>
    </div>
  )
}
