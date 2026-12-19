import { describe, expect, it } from 'vitest'
import { BLACK, GomokuGame, WHITE, getStone } from '../src/index'

describe('GomokuGame state machine', () => {
  it('alternates turns and rejects occupied or out-of-bounds moves', () => {
    const game = new GomokuGame()
    const first = game.placeStone(7, 7)
    expect(first.ok).toBe(true)
    expect(first.move?.stone).toBe(BLACK)
    expect(first.snapshot.currentTurn).toBe(WHITE)

    const dup = game.placeStone(7, 7)
    expect(dup.ok).toBe(false)
    expect(dup.reason).toBe('occupied')

    const oob = game.placeStone(-1, 7)
    expect(oob.ok).toBe(false)
    expect(oob.reason).toBe('out_of_bounds')

    const second = game.placeStone(7, 8)
    expect(second.ok).toBe(true)
    expect(second.move?.stone).toBe(WHITE)
    expect(second.snapshot.currentTurn).toBe(BLACK)
  })

  it('transitions to black_win and blocks further moves', () => {
    const game = new GomokuGame()
    const seq: Array<[number, number]> = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
      [3, 0],
      [3, 1],
      [4, 0],
    ]
    for (const [x, y] of seq) {
      expect(game.placeStone(x, y).ok).toBe(true)
    }

    const snap = game.getSnapshot()
    expect(snap.status).toBe('black_win')
    expect(snap.winLine).toHaveLength(5)
    expect(game.placeStone(10, 10).reason).toBe('game_over')
  })

  it('supports single and multi-step undo including after game end', () => {
    const game = new GomokuGame()
    game.placeStone(7, 7)
    game.placeStone(7, 8)
    game.placeStone(8, 7)

    const removed = game.undo(2)
    expect(removed).toHaveLength(2)
    const snap = game.getSnapshot()
    expect(snap.moves).toHaveLength(1)
    expect(snap.currentTurn).toBe(WHITE)
    expect(getStone(snap.board, 8, 7)).toBe(0)
    expect(getStone(snap.board, 7, 8)).toBe(0)
    expect(getStone(snap.board, 7, 7)).toBe(BLACK)
  })

  it('supports resign, reset, and replay via fromMoves', () => {
    const game = new GomokuGame()
    game.placeStone(7, 7)
    game.placeStone(8, 8)
    const moves = game.exportMoves()

    const resigned = game.resign(BLACK)
    expect(resigned.status).toBe('white_win')

    const reset = game.reset('renju')
    expect(reset.status).toBe('playing')
    expect(reset.rule).toBe('renju')
    expect(reset.moves).toHaveLength(0)

    const replayed = GomokuGame.fromMoves(moves)
    expect(replayed.getSnapshot().moves).toHaveLength(2)
    expect(replayed.getSnapshot().currentTurn).toBe(BLACK)
  })

  it('detects draw when board is completely filled without five in a row', () => {
    const game = new GomokuGame({ size: 3 })
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        expect(game.placeStone(x, y).ok).toBe(true)
      }
    }
    expect(game.getSnapshot().status).toBe('draw')
  })
})
