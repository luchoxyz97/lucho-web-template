import { readdir } from 'node:fs/promises'
import { test } from '@japa/runner'
import env from '#start/env'

const url = (path: string) => `http://${env.get('HOST')}:${env.get('PORT')}${path}`

test.group('Home', () => {
  test('serves the view and every file it loads', async ({ assert }) => {
    const response = await fetch(url('/'))
    assert.equal(response.status, 200)

    const html = await response.text()
    const files = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((match) => match[1])
    assert.isAbove(files.length, 0)
    for (const file of files) {
      const asset = await fetch(url(file))
      assert.equal(asset.status, 200, file)
    }
  })

  test('every compiled script is loaded by the view', async ({ assert }) => {
    const response = await fetch(url('/'))
    const html = await response.text()
    const compiled = await readdir('public/js', { recursive: true })
    for (const file of compiled.filter((name) => name.endsWith('.js'))) {
      assert.include(html, `"/js/${file}"`)
    }
  })
})
