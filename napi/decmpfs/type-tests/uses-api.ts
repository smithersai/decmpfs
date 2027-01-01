// Type-only fixture: `pnpm run typecheck` (tsc 7 native) compiles this against
// index.d.cts. It imports EVERY public export and uses it at the declared types,
// so a wrong or missing declaration fails the type-check; the `@ts-expect-error`
// lines assert the declarations reject misuse. Not executed — no runtime side
// effects — so the negative lines never run.

import {
  copyDecmpfsFile,
  copyDecmpfsFileSync,
  copyFile,
  COPYFILE_EXCL,
  COPYFILE_FICLONE,
  COPYFILE_FICLONE_FORCE,
  copyFileSync,
  createDecmpfsWriteStream,
  DecmpfsWriteStream,
  packExecutable,
  packExecutableSync,
  writeDecmpfsFile,
  writeDecmpfsFileSync,
} from '../index.cjs'
import type { DecmpfsResult, PackExeResult } from '../index.cjs'

declare function expectType<T>(value: T): void

export async function surface(): Promise<void> {
  expectType<number>(COPYFILE_EXCL + COPYFILE_FICLONE + COPYFILE_FICLONE_FORCE)

  const w: DecmpfsResult = writeDecmpfsFileSync('/tmp/a', new Uint8Array([1]), {
    force: true,
    errorOnExist: false,
    atomic: true,
    glob: '**/*.node',
    minSize: '>= 1MB',
  })
  expectType<boolean>(w.compressed)
  expectType<number>(w.before + w.after)
  expectType<string>(w.reason)
  expectType<DecmpfsResult>(
    await writeDecmpfsFile('/tmp/a', new Uint8Array([1])),
  )

  const stream = createDecmpfsWriteStream('/tmp/model.bin', {
    size: 1024,
    glob: '**/*.bin',
  })
  stream.write(new Uint8Array([1]))
  stream.end()
  expectType<DecmpfsResult | undefined>(stream.result)

  const direct: DecmpfsWriteStream = new DecmpfsWriteStream('/tmp/direct.bin', {
    size: 1,
    force: true,
  })
  direct.end(new Uint8Array([1]))

  const c: DecmpfsResult = copyDecmpfsFileSync('/a', '/b', { force: false })
  expectType<DecmpfsResult>(
    await copyDecmpfsFile('/a', '/b', { errorOnExist: true }),
  )

  expectType<DecmpfsResult>(copyFileSync('/a', '/b', COPYFILE_EXCL))
  expectType<DecmpfsResult>(await copyFile('/a', '/b'))

  const p: PackExeResult = packExecutableSync('/src', '/dest', {
    stub: '/stub',
    gateGlob: '**/*',
    gateSize: '>= 1MB',
  })
  expectType<boolean>(p.packed)
  expectType<boolean>(p.skippedGate)
  expectType<number>(p.before + p.after)
  expectType<PackExeResult>(
    await packExecutable('/src', '/dest', { stub: '/stub' }),
  )

  // packExecutable requires `stub` — omitting it is a type error.
  // @ts-expect-error stub is required
  packExecutableSync('/src', '/dest', {})

  // data must be bytes, not a string.
  // @ts-expect-error data is Uint8Array, not string
  writeDecmpfsFileSync('/tmp/a', 'not-bytes')

  // The stream constructor requires a path and options with a size.
  // @ts-expect-error path and options are required
  expectType<DecmpfsWriteStream>(new DecmpfsWriteStream())
  // @ts-expect-error options are required
  expectType<DecmpfsWriteStream>(new DecmpfsWriteStream('/tmp/direct.bin'))
  // @ts-expect-error size is required
  expectType<DecmpfsWriteStream>(new DecmpfsWriteStream('/tmp/direct.bin', {}))

  // reason is a string; treating it as a number is an error.
  // @ts-expect-error reason is a string
  expectType<number>(c.reason)
}
