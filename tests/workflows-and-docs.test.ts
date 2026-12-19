import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')

describe('GitHub Actions workflows and documentation', () => {
  it('defines CI workflow covering master push/PR, tests, build, and Rust checks', () => {
    const ciPath = resolve(ROOT, '.github/workflows/ci.yml')
    expect(existsSync(ciPath)).toBe(true)

    const ci = readFileSync(ciPath, 'utf8')
    expect(ci).toContain('branches: [master]')
    expect(ci).toContain('pull_request:')
    expect(ci).toContain('pnpm lint')
    expect(ci).toContain('pnpm typecheck')
    expect(ci).toContain('pnpm test')
    expect(ci).toContain('pnpm build:web')
    expect(ci).toContain('cargo test --manifest-path apps/app/src-tauri/Cargo.toml')
  })

  it('defines release-assets workflow triggered on master push and v* tags', () => {
    const wfPath = resolve(ROOT, '.github/workflows/release-assets.yml')
    expect(existsSync(wfPath)).toBe(true)

    const wf = readFileSync(wfPath, 'utf8')
    expect(wf).toContain('contents: write')
    expect(wf).toContain('branches: [master]')
    expect(wf).toContain("tags: ['v*']")
    expect(wf).toContain('actions/upload-artifact@v4')
    expect(wf).toContain('softprops/action-gh-release@v2')
    expect(wf).toContain('tag_name: nightly')
    expect(wf).toContain('windows-latest')
    expect(wf).toContain('macos-latest')
    expect(wf).toContain('ubuntu-22.04')
  })

  it('provides GitHub-standard README.md and architecture documentation', () => {
    const readmePath = resolve(ROOT, 'README.md')
    const archPath = resolve(ROOT, 'docs/architecture.md')
    expect(existsSync(readmePath)).toBe(true)
    expect(existsSync(archPath)).toBe(true)

    const readme = readFileSync(readmePath, 'utf8')
    expect(readme).toContain('actions/workflows/ci.yml/badge.svg')
    expect(readme).toContain('actions/workflows/release-assets.yml/badge.svg')
    expect(readme).toContain('GPL-3.0')
    expect(readme).toContain('Rapfi')
    expect(readme).toContain('```mermaid')
    expect(readme).toContain('docs/architecture.md')
    expect(readme).toContain('零基础技术栈速懂')
    expect(readme).toContain('手把手使用指南')
    expect(readme).toContain('我想修改功能，应该改哪个文件？')
    expect(readme).toContain('常见问题排查（FAQ）')
    expect(readme).not.toMatch(/[A-Za-z]:\\/)
  })
})
