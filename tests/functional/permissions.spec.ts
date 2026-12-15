import { PERMISSIONS } from '#services/permissions'
import { glob, readFile } from 'node:fs/promises'
import { test } from '@japa/runner'

// Finds "can('x.y')" and "permission: 'x.y'" in the files
async function used(pattern: string) {
  const found: { file: string; permission: string }[] = []
  for await (const file of glob(pattern)) {
    const text = await readFile(file, 'utf8')
    for (const match of text.matchAll(/(?:\bcan\(|\bpermission:\s*)'([^']+)'/g)) {
      found.push({ file, permission: match[1] })
    }
  }
  return found
}

test.group('Permissions', () => {
  test('every permission used in the routes and the client exists', async ({ assert }) => {
    const all = [...(await used('start/routes.ts')), ...(await used('resources/client/**/*.ts'))]
    assert.isAbove(all.length, 0)
    const unknown = all.filter(({ permission }) => !(PERMISSIONS as string[]).includes(permission))
    assert.deepEqual(unknown, [], 'Declare them in app/services/permissions.ts')
  })

  test('there are no duplicated permissions', ({ assert }) => {
    assert.lengthOf(new Set(PERMISSIONS), PERMISSIONS.length)
  })
})
