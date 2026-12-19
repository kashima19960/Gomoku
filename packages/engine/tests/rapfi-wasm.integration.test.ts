import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { isInsideBoard } from '@gomoku/core'
import { describe, expect, it } from 'vitest'
import { cmdBegin, cmdInfo, cmdRule, cmdStart, cmdTurn, parseEngineOutput } from '../src/index'

const require = createRequire(import.meta.url)
const ENGINE_DIR = resolve(import.meta.dirname, '../../../apps/app/public/engines/rapfi')

function loadRapfiFactory(): RapfiFactory {
  const scriptPath = resolve(ENGINE_DIR, 'rapfi-single.js')
  const code = readFileSync(scriptPath, 'utf8')
  const mod = { exports: {} as unknown }
  const runner = new Function('module', 'exports', 'require', '__dirname', '__filename', code)
  runner(mod, mod.exports, require, ENGINE_DIR, scriptPath)
  if (typeof mod.exports !== 'function') {
    throw new Error('Expected rapfi-single.js to export a factory function')
  }
  return mod.exports as RapfiFactory
}

interface RapfiModuleInstance {
  sendCommand: (command: string) => void
}

type RapfiFactory = (options: {
  locateFile: (file: string) => string
  onReceiveStdout: (line: string) => void
  onReceiveStderr: (line: string) => void
}) => Promise<RapfiModuleInstance>

describe('Rapfi WASM integration', () => {
  it('loads official rapfi-single.wasm and responds to START, BEGIN, and TURN', async () => {
    const Rapfi = loadRapfiFactory()
    const outputs: string[] = []
    const errors: string[] = []

    const engine = await Rapfi({
      locateFile: (file) => {
        const mapped = /^rapfi.*\.data$/.test(file) ? 'rapfi.data' : file
        return resolve(ENGINE_DIR, mapped)
      },
      onReceiveStdout: (line) => {
        outputs.push(line)
      },
      onReceiveStderr: (line) => {
        errors.push(line)
      },
    })

    engine.sendCommand(cmdStart(15))
    const startEvents = outputs.map((line) => parseEngineOutput(line))
    expect(startEvents.some((event) => event.type === 'ok')).toBe(true)

    outputs.length = 0
    engine.sendCommand(cmdRule('freestyle'))
    engine.sendCommand(cmdInfo('timeout_turn', 500))
    engine.sendCommand(cmdBegin())

    const firstMoveEvent = outputs
      .map((line) => parseEngineOutput(line))
      .find((event) => event.type === 'move')
    expect(firstMoveEvent).toBeDefined()
    if (!firstMoveEvent || firstMoveEvent.type !== 'move') {
      throw new Error(`Expected move after BEGIN, got: ${JSON.stringify(outputs)}`)
    }
    expect(isInsideBoard(firstMoveEvent.coord.x, firstMoveEvent.coord.y, 15)).toBe(true)

    // Pick an adjacent empty cell as the opponent move.
    const oppX =
      firstMoveEvent.coord.x < 14 ? firstMoveEvent.coord.x + 1 : firstMoveEvent.coord.x - 1
    const oppY = firstMoveEvent.coord.y

    outputs.length = 0
    engine.sendCommand(cmdTurn(oppX, oppY))

    const secondMoveEvent = outputs
      .map((line) => parseEngineOutput(line))
      .find((event) => event.type === 'move')
    expect(secondMoveEvent).toBeDefined()
    if (!secondMoveEvent || secondMoveEvent.type !== 'move') {
      throw new Error(`Expected move after TURN, got: ${JSON.stringify(outputs)}`)
    }
    expect(isInsideBoard(secondMoveEvent.coord.x, secondMoveEvent.coord.y, 15)).toBe(true)
    expect(
      secondMoveEvent.coord.x !== firstMoveEvent.coord.x ||
        secondMoveEvent.coord.y !== firstMoveEvent.coord.y,
    ).toBe(true)
    expect(secondMoveEvent.coord.x !== oppX || secondMoveEvent.coord.y !== oppY).toBe(true)
    expect(errors).toEqual([])
  }, 20000)
})
