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
import { promisify } from 'node:util'
import { testRunner } from '../../../test/helpers/test-runner.mts'

import { TARGETS } from '../scripts/targets.mts'

const runner = testRunner(import.meta.vitest)

const run = promisify(execFile)

runner.test(
  'publishing restores every target pin without changing unrelated dependencies',
  async () => {
    const tmp = await mkdtempDisposable(path.join(os.tmpdir(), 'decmpfs-pins-'))
    try {
      const root = new URL('../../../', import.meta.url)
      const addon = path.join(tmp.path, 'napi/decmpfs')
      const check = path.join(tmp.path, 'scripts/repo/check-versions.mts')
      for (const file of [
        'crates/decmpfs/Cargo.toml',
        'napi/decmpfs/LICENSE',
        'napi/decmpfs/scripts/make-npm-dirs.mts',
        'napi/decmpfs/scripts/targets.mts',
        'scripts/repo/check-versions.mts',
      ]) {
        const dest = path.join(tmp.path, file)
        await mkdir(path.dirname(dest), { recursive: true })
        await copyFile(new URL(file, root), dest)
      }
      const source = await readFile(
        new URL('../package.json', import.meta.url),
        'utf8',
      )
      const dest = path.join(addon, 'package.json')
      const generate = () =>
        run(process.execPath, [path.join(addon, 'scripts/make-npm-dirs.mts')])
      const stale = { ...JSON.parse(source).optionalDependencies }
      stale[`@decmpfs/${TARGETS[0]!.triple}`] = '0.0.0'
      for (const deps of [undefined, { unrelated: '1.0.0' }, stale]) {
        const manifest = JSON.parse(source)
        manifest.optionalDependencies = deps
        await writeFile(dest, JSON.stringify(manifest))
        await assert.rejects(
          run(process.execPath, [check]),
          /platform package pin/,
        )
        await generate()
        await run(process.execPath, [check])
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
  },
)
