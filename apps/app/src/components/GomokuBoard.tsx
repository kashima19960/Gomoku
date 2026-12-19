import { type Coord, type GameSnapshot, STONE, getStone } from "@gomoku/core";
import type { ResolvedTheme } from "@gomoku/platform";
import { useMemo, useState } from "react";

interface GomokuBoardProps {
  snapshot: GameSnapshot;
  resolvedTheme: ResolvedTheme;
  disabled: boolean;
  showMoveNumbers: boolean;
  forbiddenCoords: ReadonlyArray<{ x: number; y: number }>;
  hintCoord: Coord | null;
  onCellClick: (x: number, y: number) => void;
}

const CELL = 36;
const MARGIN = 46;
const STAR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [3, 3],
  [11, 3],
  [7, 7],
  [3, 11],
  [11, 11],
];

export function GomokuBoard({
  snapshot,
  resolvedTheme,
  disabled,
  showMoveNumbers,
  forbiddenCoords,
  hintCoord,
  onCellClick,
}: GomokuBoardProps) {
  const [hoverCoord, setHoverCoord] = useState<Coord | null>(null);
  const size = snapshot.boardSize;
  const viewSize = MARGIN * 2 + CELL * (size - 1);
  const isDark = resolvedTheme === "dark";

  const winKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const c of snapshot.winLine) {
      set.add(`${c.x},${c.y}`);
    }
    return set;
  }, [snapshot.winLine]);

  const forbiddenKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const c of forbiddenCoords) {
      set.add(`${c.x},${c.y}`);
    }
    return set;
  }, [forbiddenCoords]);

  const moveNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const move of snapshot.history) {
      map.set(`${move.x},${move.y}`, move.moveNumber);
    }
    return map;
  }, [snapshot.history]);

  const coordToPos = (idx: number) => MARGIN + idx * CELL;

  const gridLines = [];
  for (let i = 0; i < size; i++) {
    const pos = coordToPos(i);
    const start = coordToPos(0);
    const end = coordToPos(size - 1);
    gridLines.push(
      <line
        key={`h-${i}`}
        x1={start}
        y1={pos}
        x2={end}
        y2={pos}
        stroke="var(--board-grid)"
        strokeWidth={i === 0 || i === size - 1 ? 1.8 : 1.05}
      />,
      <line
        key={`v-${i}`}
        x1={pos}
        y1={start}
        x2={pos}
        y2={end}
        stroke="var(--board-grid)"
        strokeWidth={i === 0 || i === size - 1 ? 1.8 : 1.05}
      />,
    );
  }

  return (
    <div className="board-wrapper">
      <svg
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        className={`board-svg ${disabled ? "disabled" : ""}`}
        role="img"
        aria-label="五子棋棋盘"
        onMouseLeave={() => setHoverCoord(null)}
      >
        <defs>
          <linearGradient id="board-wood" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--board-wood-start)" />
            <stop offset="100%" stopColor="var(--board-wood-end)" />
          </linearGradient>

          {/* Black stone: rich obsidian with crisp rim & highlight for both light and dark modes */}
          <radialGradient id="stone-black" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor={isDark ? "#5b6578" : "#4b515d"} />
            <stop offset="35%" stopColor={isDark ? "#1c212b" : "#1c1f26"} />
            <stop offset="100%" stopColor="#050608" />
          </radialGradient>

          {/* White stone: luminous pearl with crisp outer definition so it NEVER washes out in dark mode */}
          <radialGradient id="stone-white" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor={isDark ? "#eef3f9" : "#f1f3f6"} />
            <stop offset="100%" stopColor={isDark ? "#c8d3e0" : "#c7cdd7"} />
          </radialGradient>

          <filter id="stone-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="1.2"
              dy="2"
              stdDeviation="1.8"
              floodColor={isDark ? "#000000" : "#261708"}
              floodOpacity={isDark ? 0.72 : 0.4}
            />
          </filter>
        </defs>

        {/* Board Surface */}
        <rect x="0" y="0" width={viewSize} height={viewSize} rx="6" fill="url(#board-wood)" />

        {/* Coordinate labels */}
        {Array.from({ length: size }, (_, i) => i).map((idx) => {
          const pos = coordToPos(idx);
          const colLabel = String.fromCharCode(65 + idx);
          const rowLabel = String(size - idx);
          return (
            <g
              key={`coord-${colLabel}-${rowLabel}`}
              fill="var(--board-coord)"
              fontSize="10.5"
              fontWeight="600"
            >
              <text x={pos} y={14} textAnchor="middle" dominantBaseline="middle">
                {colLabel}
              </text>
              <text x={pos} y={viewSize - 13} textAnchor="middle" dominantBaseline="middle">
                {colLabel}
              </text>
              <text x={14} y={pos} textAnchor="middle" dominantBaseline="middle">
                {rowLabel}
              </text>
              <text x={viewSize - 14} y={pos} textAnchor="middle" dominantBaseline="middle">
                {rowLabel}
              </text>
            </g>
          );
        })}

        {/* Grid lines */}
        <g>{gridLines}</g>

        {/* Star points (天元 & 四星位) */}
        {size === 15 &&
          STAR_POINTS.map(([sx, sy]) => (
            <circle
              key={`star-${sx}-${sy}`}
              cx={coordToPos(sx)}
              cy={coordToPos(sy)}
              r={3.8}
              fill="var(--board-star)"
            />
          ))}

        {/* Interactive intersections & stones */}
        {Array.from({ length: size }, (_, y) =>
          Array.from({ length: size }, (_, x) => {
            const cx = coordToPos(x);
            const cy = coordToPos(y);
            const key = `${x},${y}`;
            const stone = getStone(snapshot.board, size, x, y);
            const isLast =
              snapshot.lastMove !== null && snapshot.lastMove.x === x && snapshot.lastMove.y === y;
            const isWin = winKeySet.has(key);
            const isForbidden = stone === STONE.EMPTY && forbiddenKeySet.has(key);
            const isHint =
              stone === STONE.EMPTY && hintCoord !== null && hintCoord.x === x && hintCoord.y === y;
            const isHover =
              !disabled &&
              stone === STONE.EMPTY &&
              !isForbidden &&
              hoverCoord !== null &&
              hoverCoord.x === x &&
              hoverCoord.y === y;
            const moveNum = moveNumberMap.get(key);

            return (
              <g
                key={key}
                data-testid={`cell-${x}-${y}`}
                data-stone={
                  stone === STONE.BLACK ? "black" : stone === STONE.WHITE ? "white" : "empty"
                }
                data-hint={isHint ? "true" : undefined}
                onMouseEnter={() => {
                  if (!disabled && stone === STONE.EMPTY) {
                    setHoverCoord({ x, y });
                  }
                }}
                onClick={() => {
                  if (!disabled && stone === STONE.EMPTY) {
                    onCellClick(x, y);
                  }
                }}
                onKeyDown={(event) => {
                  if (
                    (event.key === "Enter" || event.key === " ") &&
                    !disabled &&
                    stone === STONE.EMPTY
                  ) {
                    event.preventDefault();
                    onCellClick(x, y);
                  }
                }}
              >
                {/* Invisible hit target covering the full grid cell */}
                <rect
                  x={cx - CELL / 2}
                  y={cy - CELL / 2}
                  width={CELL}
                  height={CELL}
                  fill="transparent"
                />

                {/* Renju forbidden marker */}
                {isForbidden && (
                  <g
                    stroke="var(--forbidden-mark)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    opacity="0.85"
                  >
                    <line x1={cx - 6} y1={cy - 6} x2={cx + 6} y2={cy + 6} />
                    <line x1={cx + 6} y1={cy - 6} x2={cx - 6} y2={cy + 6} />
                  </g>
                )}

                {/* AI Hint recommended move indicator */}
                {isHint && (
                  <g className="hint-marker-ring" style={{ pointerEvents: "none" }}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={CELL * 0.44}
                      fill="var(--hint-fill)"
                      stroke="var(--hint-ring)"
                      strokeWidth="2.4"
                      strokeDasharray="4 2.5"
                    />
                    <circle cx={cx} cy={cy} r={4.5} fill="var(--hint-ring)" />
                    <text
                      x={cx}
                      y={cy - CELL * 0.56}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="var(--hint-ring)"
                      stroke={isDark ? "#1e293b" : "#f8fafc"}
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      荐
                    </text>
                  </g>
                )}

                {/* Hover preview ghost stone */}
                {isHover && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL * 0.43}
                    fill={
                      snapshot.currentTurn === STONE.BLACK
                        ? "url(#stone-black)"
                        : "url(#stone-white)"
                    }
                    stroke={
                      snapshot.currentTurn === STONE.BLACK
                        ? isDark
                          ? "#94a3b8"
                          : "#111827"
                        : "#334155"
                    }
                    strokeWidth="1.2"
                    opacity="0.45"
                  />
                )}

                {/* Placed Stone */}
                {stone !== STONE.EMPTY && (
                  <g filter="url(#stone-shadow)">
                    <circle
                      cx={cx}
                      cy={cy}
                      r={CELL * 0.44}
                      fill={stone === STONE.BLACK ? "url(#stone-black)" : "url(#stone-white)"}
                      stroke={
                        stone === STONE.BLACK
                          ? isDark
                            ? "#64748b"
                            : "#0f172a"
                          : isDark
                            ? "#1e293b"
                            : "#8b95a5"
                      }
                      strokeWidth={isDark ? 1.45 : 1.05}
                    />
                    {/* Extra crisp inner ring on white stone in dark mode for unmistakable sheen & edge */}
                    {stone === STONE.WHITE && isDark && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={CELL * 0.44 - 1.4}
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.75)"
                        strokeWidth="0.9"
                      />
                    )}
                  </g>
                )}

                {/* Win-line highlight ring */}
                {isWin && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL * 0.47}
                    fill="none"
                    stroke="var(--win-ring)"
                    strokeWidth="3"
                  />
                )}

                {/* Move numbers or Last-move marker */}
                {stone !== STONE.EMPTY && showMoveNumbers && moveNum !== undefined ? (
                  <text
                    x={cx}
                    y={cy + 0.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={moveNum >= 100 ? "10" : "11.5"}
                    fontWeight="700"
                    fill={
                      isLast
                        ? stone === STONE.BLACK
                          ? "#fde047"
                          : "#dc2626"
                        : stone === STONE.BLACK
                          ? "#f8fafc"
                          : "#0f172a"
                    }
                    style={{ pointerEvents: "none" }}
                  >
                    {moveNum}
                  </text>
                ) : (
                  isLast && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4.2}
                      fill="var(--last-move-ring)"
                      stroke={stone === STONE.BLACK ? "#ffffff" : "#ffffff"}
                      strokeWidth="1.2"
                      style={{ pointerEvents: "none" }}
                    />
                  )
                )}
              </g>
            );
          }),
        )}
      </svg>
    </div>
  );
}
