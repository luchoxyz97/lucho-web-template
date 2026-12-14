import { defineConfig } from '@adonisjs/static'

export default defineConfig({
  enabled: true,
  // Add here each file or folder that you put in "public"
  prefixes: ['/css', '/img', '/js', '/vendor'],
  etag: true,
  lastModified: true,
  dotFiles: 'ignore',
})
