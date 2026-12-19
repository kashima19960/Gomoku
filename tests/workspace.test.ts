import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')

describe('workspace scaffold', () => {
  it('excludes .agents/ privacy files via .gitignore', () => {
    const gitignore = readFileSync(resolve(ROOT, '.gitignore'), 'utf8')
    expect(gitignore).toContain('.agents/')

    const ignored = execFileSync('git', ['check-ignore', '.agents/rules/environment.md'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim()
    expect(ignored).toBe('.agents/rules/environment.md')
  })

  it('includes the full GNU GPL-3.0 license', () => {
    const license = readFileSync(resolve(ROOT, 'LICENSE'), 'utf8')
    expect(license).toContain('GNU GENERAL PUBLIC LICENSE')
    expect(license).toContain('Version 3, 29 June 2007')
    expect(license.length).toBeGreaterThan(30000)
  })

  it('declares GPL-3.0-only and required scripts in package.json', () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
      license: string
      scripts: Record<string, string>
    }
    const ws = readFileSync(resolve(ROOT, 'pnpm-workspace.yaml'), 'utf8')

    expect(pkg.license).toBe('GPL-3.0-only')
    expect(ws).toContain('apps/*')
    expect(ws).toContain('packages/*')

    for (const script of [
      'dev:web',
      'build:web',
      'dev:desktop',
      'build:desktop',
      'dev:android',
      'build:android',
      'lint',
      'typecheck',
      'test',
      'test:rust',
    ]) {
      expect(pkg.scripts[script]).toBeTruthy()
    }
  })
})
