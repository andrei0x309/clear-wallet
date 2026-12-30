import { expect, test } from 'bun:test'
import { getLastChangeLog } from '../create-release'

const testEnabled = {
  getLastLog: true,
}

const testOrSkip = testEnabled.getLastLog ? test : test.skip

testOrSkip('getLastChangeLog', async () => {
  const lastChangeLog = await getLastChangeLog()
  expect(lastChangeLog.length).toBeGreaterThan(0)
})
