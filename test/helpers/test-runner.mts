// CI tests the compiled addon with Node. Coverage registers the same cases
// through Vitest, which exposes its API on the test file's import.meta.
import * as nodeTest from 'node:test'
import type * as Vitest from 'vitest'

export function testRunner(vitest: typeof Vitest | undefined) {
  if (vitest) {
    return {
      after: vitest.afterAll,
      before: vitest.beforeAll,
      test: vitest.test,
    }
  }
  return nodeTest
}
