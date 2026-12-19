import { BLACK, WHITE } from '@gomoku/core'
import { describe, expect, it } from 'vitest'
import {
  cmdBegin,
  cmdBoard,
  cmdEnd,
  cmdInfo,
  cmdRule,
  cmdStart,
  cmdStop,
  cmdTurn,
  parseEngineOutput,
} from '../src/index'

describe('Gomocup protocol builders', () => {
  it('builds core commands', () => {
    expect(cmdStart(15)).toBe('START 15')
    expect(cmdBegin()).toBe('BEGIN')
    expect(cmdTurn(7, 8)).toBe('TURN 7,8')
    expect(cmdInfo('timeout_turn', 1000)).toBe('INFO timeout_turn 1000')
    expect(cmdRule('freestyle')).toBe('INFO rule 0')
    expect(cmdRule('standard')).toBe('INFO rule 1')
    expect(cmdRule('renju')).toBe('INFO rule 4')
    expect(cmdStop()).toBe('YXSTOP')
    expect(cmdEnd()).toBe('END')
  })

  it('formats BOARD command using 1 for engine stone and 2 for opponent stone', () => {
    const cmd = cmdBoard(
      [
        { x: 7, y: 7, stone: BLACK, step: 1 },
        { x: 7, y: 8, stone: WHITE, step: 2 },
      ],
      WHITE,
    )
    expect(cmd).toBe('BOARD\n7,7,2\n7,8,1\nDONE')
  })
})

describe('parseEngineOutput', () => {
  it('parses OK, SWAP, and coordinate responses', () => {
    expect(parseEngineOutput('OK')).toEqual({ type: 'ok' })
    expect(parseEngineOutput('SWAP')).toEqual({ type: 'swap' })
    expect(parseEngineOutput('7,7')).toEqual({ type: 'move', coord: { x: 7, y: 7 } })
    expect(parseEngineOutput('7,7 8,8')).toEqual({
      type: 'move',
      coord: { x: 7, y: 7 },
      coord2: { x: 8, y: 8 },
    })
  })

  it('parses INFO metrics and BESTLINE', () => {
    expect(parseEngineOutput('INFO DEPTH 12')).toEqual({ type: 'info', info: { depth: 12 } })
    expect(parseEngineOutput('INFO SELDEPTH 18')).toEqual({
      type: 'info',
      info: { seldepth: 18 },
    })
    expect(parseEngineOutput('INFO NODES 12345')).toEqual({
      type: 'info',
      info: { nodes: 12345 },
    })
    expect(parseEngineOutput('INFO SPEED 50000')).toEqual({
      type: 'info',
      info: { speed: 50000 },
    })
    expect(parseEngineOutput('INFO EVAL +120')).toEqual({
      type: 'info',
      info: { eval: '+120' },
    })
    expect(parseEngineOutput('INFO WINRATE 0.64')).toEqual({
      type: 'info',
      info: { winrate: 0.64 },
    })
    expect(parseEngineOutput('INFO BESTLINE 7,7 7,8 8,7')).toEqual({
      type: 'info',
      info: {
        bestline: [
          { x: 7, y: 7 },
          { x: 7, y: 8 },
          { x: 8, y: 7 },
        ],
      },
    })
  })

  it('parses MESSAGE, REALTIME, FORBID, ERROR, and unknown output', () => {
    expect(parseEngineOutput('MESSAGE hello rapfi')).toEqual({
      type: 'message',
      text: 'hello rapfi',
    })
    expect(parseEngineOutput('MESSAGE REALTIME POS 7,7')).toEqual({
      type: 'realtime',
      subtype: 'POS',
      coord: { x: 7, y: 7 },
    })
    expect(parseEngineOutput('FORBID 07070809')).toEqual({
      type: 'forbid',
      coords: [
        { x: 7, y: 7 },
        { x: 8, y: 9 },
      ],
    })
    expect(parseEngineOutput('ERROR invalid board')).toEqual({
      type: 'error',
      message: 'invalid board',
    })
    expect(parseEngineOutput('WEIRD_TOKEN')).toEqual({
      type: 'unknown',
      raw: 'WEIRD_TOKEN',
    })
  })
})
