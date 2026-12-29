import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import {
  copyFile,
  mkdir,
  mkdtempDisposable,
  readFile,
  writeFile,
} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { test } from 'node:test'
import { promisify } from 'node:util'

import { TARGETS } from '../scripts/targets.mts'

const run = promisify(execFile)

void test('publishing restores every target pin without changing unrelated dependencies', async () => {
  const tmp = await mkdtempDisposable(path.join(os.tmpdir(), 'decmpfs-pins-'))
  try {
    const scripts = path.join(tmp.path, 'scripts')
    await mkdir(scripts)
    for (const file of ['LICENSE', 'scripts/make-npm-dirs.mts', 'scripts/targets.mts']) {
      await copyFile(new URL(`../${file}`, import.meta.url), path.join(tmp.path, file))
    }
    const source = await readFile(new URL('../package.json', import.meta.url), 'utf8')
    const dest = path.join(tmp.path, 'package.json')
    const generate = () => run(process.execPath, [path.join(scripts, 'make-npm-dirs.mts')])
    for (const deps of [undefined, { unrelated: '1.0.0' }]) {
      const manifest = JSON.parse(source)
      manifest.optionalDependencies = deps
      await writeFile(dest, JSON.stringify(manifest))
      await generate()
      const first = await readFile(dest, 'utf8')
      const pins = JSON.parse(first).optionalDependencies
      for (const target of TARGETS) {
        assert.equal(pins?.[`@decmpfs/${target.triple}`], manifest.version)
      }
      assert.equal(pins.unrelated, deps?.unrelated)
      await generate()
      assert.equal(await readFile(dest, 'utf8'), first)
    }
  } finally {
    await tmp.remove()
  }
})
