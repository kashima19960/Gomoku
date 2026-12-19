import { BOARD_SIZE, type Coord, type Move, type PlayerStone, type RuleType } from '@gomoku/core'
import type { EngineThinkingInfo } from './types'

export const RULE_TO_GOMOCUP_CODE: Record<RuleType, number> = {
  freestyle: 0,
  standard: 1,
  renju: 4,
}

export function cmdStart(size: number = BOARD_SIZE): string {
  return `START ${size}`
}

export function cmdBegin(): string {
  return 'BEGIN'
}

export function cmdTurn(x: number, y: number): string {
  return `TURN ${x},${y}`
}

export function cmdInfo(key: string, value: string | number): string {
  return `INFO ${key} ${value}`
}

export function cmdRule(rule: RuleType): string {
  return cmdInfo('rule', RULE_TO_GOMOCUP_CODE[rule])
}

export function cmdStop(): string {
  return 'YXSTOP'
}

export function cmdEnd(): string {
  return 'END'
}

/**
 * Formats a full board command for Gomocup engines.
 * Field code 1 = engine's own stone, 2 = opponent's stone.
 */
export function cmdBoard(moves: readonly Move[], engineStone: PlayerStone): string {
  const lines = ['BOARD']
  for (const move of moves) {
    const field = move.stone === engineStone ? 1 : 2
    lines.push(`${move.x},${move.y},${field}`)
  }
  lines.push('DONE')
  return lines.join('\n')
}

export type ParsedEngineEvent =
  | { type: 'ok' }
  | { type: 'swap' }
  | { type: 'move'; coord: Coord; coord2?: Coord }
  | { type: 'message'; text: string }
  | { type: 'realtime'; subtype: string; coord?: Coord }
  | { type: 'info'; info: EngineThinkingInfo }
  | { type: 'forbid'; coords: Coord[] }
  | { type: 'error'; message: string }
  | { type: 'unknown'; raw: string }

function parseCoordPair(token: string): Coord | null {
  const parts = token.split(',')
  if (parts.length !== 2) {
    return null
  }
  const x = Number(parts[0])
  const y = Number(parts[1])
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    return null
  }
  return { x, y }
}

export function parseEngineOutput(rawLine: string): ParsedEngineEvent {
  const output = rawLine.trim()
  if (output.length === 0) {
    return { type: 'unknown', raw: output }
  }

  const spaceIdx = output.indexOf(' ')
  if (spaceIdx === -1) {
    if (output === 'OK') {
      return { type: 'ok' }
    }
    if (output === 'SWAP') {
      return { type: 'swap' }
    }
    const coord = parseCoordPair(output)
    if (coord) {
      return { type: 'move', coord }
    }
    return { type: 'unknown', raw: output }
  }

  const head = output.slice(0, spaceIdx)
  const tail = output.slice(spaceIdx + 1).trim()

  if (head === 'MESSAGE') {
    if (tail.startsWith('REALTIME')) {
      const parts = tail.split(/\s+/)
      const subtype = parts[1] ?? ''
      const coord = parts[2] ? (parseCoordPair(parts[2]) ?? undefined) : undefined
      return { type: 'realtime', subtype, coord }
    }
    return { type: 'message', text: tail }
  }

  if (head === 'INFO') {
    const subIdx = tail.indexOf(' ')
    if (subIdx === -1) {
      return { type: 'unknown', raw: output }
    }
    const key = tail.slice(0, subIdx)
    const value = tail.slice(subIdx + 1).trim()
    switch (key) {
      case 'DEPTH':
        return { type: 'info', info: { depth: Number(value) } }
      case 'SELDEPTH':
        return { type: 'info', info: { seldepth: Number(value) } }
      case 'NODES':
        return { type: 'info', info: { nodes: Number(value) } }
      case 'TOTALNODES':
        return { type: 'info', info: { totalnodes: Number(value) } }
      case 'TOTALTIME':
        return { type: 'info', info: { totaltime: Number(value) } }
      case 'SPEED':
        return { type: 'info', info: { speed: Number(value) } }
      case 'EVAL':
        return { type: 'info', info: { eval: value } }
      case 'WINRATE':
        return { type: 'info', info: { winrate: Number.parseFloat(value) } }
      case 'BESTLINE': {
        const matches = value.match(/\d+,\d+/g) ?? []
        const bestline = matches
          .map((token) => parseCoordPair(token))
          .filter((coord): coord is Coord => coord !== null)
        return { type: 'info', info: { bestline } }
      }
      default:
        return { type: 'unknown', raw: output }
    }
  }

  if (head === 'FORBID') {
    const chunks = tail.match(/\d{4}/g) ?? []
    const coords = chunks.map((chunk) => ({
      x: Number(chunk.slice(0, 2)),
      y: Number(chunk.slice(2, 4)),
    }))
    return { type: 'forbid', coords }
  }

  if (head === 'ERROR') {
    return { type: 'error', message: tail }
  }

  const firstCoord = parseCoordPair(head)
  const secondCoord = parseCoordPair(tail)
  if (firstCoord && secondCoord) {
    return { type: 'move', coord: firstCoord, coord2: secondCoord }
  }

  return { type: 'unknown', raw: output }
}
