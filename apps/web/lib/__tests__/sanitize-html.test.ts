import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { marked } from 'marked'
import { sanitizeHtml } from '@/lib/markdown/sanitize-html'

const root = path.resolve(__dirname, '../../')

describe('sanitizeHtml', () => {
  it.each([
    ['script', '<script>alert(1)</script>'],
    ['event handler', '<img src="x" onerror="alert(1)">'],
    ['javascript link', '<a href="javascript:alert(1)">x</a>'],
    ['obfuscated javascript link', '<a href="java&#x09;script:alert(1)">x</a>'],
    ['data link', '<a href="data:text/html,<script>alert(1)</script>">x</a>'],
    ['svg', '<svg onload="alert(1)"><script>alert(1)</script></svg>'],
    ['mathml namespace trick', '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></mglyph></table></mtext></math>'],
    ['iframe', '<iframe srcdoc="<script>alert(1)</script>"></iframe>'],
    ['form', '<form action="https://evil.example"><input name="alert(1)"><button>go</button></form>'],
    ['style', '<p style="background:url(javascript:alert(1))">x</p><style>alert(1)</style>'],
  ])('removes %s payloads', (_name, payload) => {
    const out = sanitizeHtml(payload)
    expect(out).not.toMatch(/alert|<script|<svg|<math|<iframe|<form|<input|<button|<style|style=|javascript:|data:/i)
  })

  it('drops target and rel from links, so a capstone cannot open a window with an opener', () => {
    expect(sanitizeHtml('<a href="https://x.example" target="_blank" rel="opener">x</a>')).toBe('<a href="https://x.example">x</a>')
  })

  it('keeps everything the markdown renderer produces', () => {
    const html = marked.parse(
      '# T\n\n**b** _i_ ~~d~~ `c` [l](https://prodily.app "t") [r](/lessons) ![a](/x.png)\n\n3. three\n\n- [x] done\n\n> q\n\n| a |\n|:-:|\n| 1 |\n'
    ) as string
    const out = sanitizeHtml(html)
    for (const part of ['<h1>', '<strong>', '<em>', '<del>', '<code>', 'href="https://prodily.app"', 'href="/lessons"', 'src="/x.png"', '<ol start="3">', 'type="checkbox"', '<blockquote>', 'align="center"']) {
      expect(out).toContain(part)
    }
  })
})

describe('server render path has no jsdom', () => {
  // Every signed-in lesson page returned a 500 on 2026-12-22 because a production dependency
  // pulled in jsdom. Next require()s jsdom at runtime, so nothing fails until a request does.
  it('no production dependency installs jsdom', () => {
    const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf-8')) as {
      packages: Record<string, { dev?: boolean; devOptional?: boolean }>
    }
    const production = Object.entries(lock.packages)
      .filter(([name, pkg]) => name.endsWith('node_modules/jsdom') && !pkg.dev && !pkg.devOptional)
      .map(([name]) => name)
    expect(production).toEqual([])
  })
})
