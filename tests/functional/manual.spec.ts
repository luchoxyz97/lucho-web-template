import { readFile } from 'node:fs/promises'
import { test } from '@japa/runner'
import { renderManual } from '../../scripts/manual.js'

test.group('Manual', () => {
  test('manual.html is up to date with the README', async ({ assert }) => {
    const current = await readFile('manual.html', 'utf8')
    assert.isTrue(current === (await renderManual()), 'Run "npm run manual"')
  })
})
