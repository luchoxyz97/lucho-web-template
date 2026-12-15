/*
| Builds manual.html from README.md, so that there is a single text to maintain.
|
|   npm run manual
*/
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { marked, Renderer } from 'marked'

const ROOT = new URL('../', import.meta.url)

const STYLE = `
body { font-family: "Segoe UI", system-ui, sans-serif; font-size: 15px; color: #333; }
.layout { display: flex; gap: 40px; max-width: 1200px; margin: 0 auto; padding: 0 24px; }
nav { width: 240px; flex: none; position: sticky; top: 0; align-self: flex-start; max-height: 100vh; overflow-y: auto; padding: 24px 0; box-sizing: border-box; }
nav ul { list-style: none; margin: 0; padding: 0; line-height: 1.5; }
nav ul ul { padding-left: 14px; }
nav li { margin: 0; }
nav a { display: block; padding: 4px 0; color: #333; }
nav ul ul a { color: #666; font-size: 14px; }
nav a:hover { color: #1e87f0; text-decoration: none; }
main { flex: 1; min-width: 0; padding: 24px 0 60px; }
h1, h2, h3, h4 { font-weight: 600; }
main img { display: block; max-width: 100%; height: auto; margin: 12px 0 24px; border: 1px solid #dde; border-radius: 6px; box-shadow: 0 4px 16px rgba(0,0,0,.1); }
h2 { margin-top: 44px; padding-bottom: 6px; border-bottom: 2px solid #1e87f0; }
h3 { font-size: 1.2rem; }
h4 { font-size: 1.05rem; }
pre { background: #f6f8fa; border: 1px solid #e1e4e8; border-radius: 6px; padding: 12px 14px; font-size: 13px; line-height: 1.5; }
code { color: #9b2c5a; font-size: 13px; }
pre code { color: #24292f; }
p code, li code { white-space: normal; overflow-wrap: anywhere; }
@media (max-width: 800px) { .layout { display: block; padding: 0 14px; } nav { position: static; width: auto; max-height: none; padding-bottom: 0; } }
@media print { nav { display: none; } pre { white-space: pre-wrap; } h2, h3 { break-after: avoid; } img { break-inside: avoid; } }
`

// The same anchors that GitHub gives to the headings, so that links work in both places
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-')

export async function renderManual() {
  const markdown = await readFile(new URL('README.md', ROOT), 'utf8')
  const headings: { level: number; id: string; html: string }[] = []
  const used = new Map<string, number>()
  const renderer = new Renderer()

  renderer.heading = function ({ tokens, depth, text }) {
    const base = slug(text)
    const repeated = used.get(base) ?? 0
    used.set(base, repeated + 1)
    const id = repeated ? `${base}-${repeated}` : base
    const html = this.parser.parseInline(tokens)
    if (depth === 2 || depth === 3) headings.push({ level: depth, id, html })
    return `<h${depth} id="${id}">${html}</h${depth}>\n`
  }

  renderer.table = function (token) {
    const table = Renderer.prototype.table
      .call(this, token)
      .replace('<table>', '<table class="uk-table uk-table-divider uk-table-small">')
    return `<div class="uk-overflow-auto">${table}</div>\n`
  }

  renderer.image = function (token) {
    if (!existsSync(new URL(token.href, ROOT))) throw new Error(`Missing image: ${token.href}`)
    return Renderer.prototype.image.call(this, token)
  }

  const content = await marked.parse(markdown, { renderer })

  let contents = '<ul>'
  let open = false // is there a list of level 3 open?
  headings.forEach(({ level, id, html }, index) => {
    const link = `<a href="#${id}">${html}</a>`
    const next = headings[index + 1]?.level
    if (level === 2) {
      contents += `<li>${link}`
      open = next === 3
      contents += open ? '<ul>' : '</li>'
    } else {
      contents += `<li>${link}</li>`
      if (open && next !== 3) contents += '</ul></li>'
    }
    contents += '\n'
  })
  contents += '</ul>'

  const title = markdown.match(/^# (.*)$/m)?.[1] ?? 'Manual'

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Manual - ${title}</title>
<link rel="icon" href="public/img/favicon.svg">
<link rel="stylesheet" href="public/css/uikit.min.css">
<style>${STYLE}</style>
</head>
<body>
<div class="layout">
<nav aria-label="Contenido">
${contents}
</nav>
<main>
${content}</main>
</div>
</body>
</html>
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(new URL('manual.html', ROOT), await renderManual())
  console.log('manual.html written')
}
