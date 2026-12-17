import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
test('a standalone skill directory can render without the repository', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'routedag-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('skills/routedag', join(dir, 'skill'), { recursive: true })
  const run = (...args) =>
    spawnSync(process.execPath, ['skill/scripts/render.mjs', 'in.json', ...args], {
      cwd: dir,
      encoding: 'utf8',
    })
  const input = join(dir, 'in.json')
  writeFileSync(input, '\ufeff' + readFileSync('examples/shared.json', 'utf8'))
  const opts = ['--check', '--svg', 'test.svg', '--html', 'test.html', '--lang', 'zh']
  const first = run(...opts)
  assert.equal(first.status, 0, first.stderr)
  assert.match(first.stderr, /4 nodes, 4 edges/)
  assert.equal(run().stdout, readFileSync(join(dir, 'test.svg'), 'utf8'))
  assert.match(readFileSync(join(dir, 'test.html'), 'utf8'), /点击节点/)
  assert.notEqual(run(...opts).status, 0)
  assert.equal(run(...opts, '--force').status, 0)
  writeFileSync(input, '{"nodes":[{"id":"x","dependsOn":["x"]}]}')
  assert.match(run('--check').stderr, /cycle/)
})
