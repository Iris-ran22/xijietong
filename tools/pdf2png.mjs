#!/usr/bin/env node
// 系解通 · 把 PDF 每一页渲染成 PNG 图片（供我识读；本批老师 PDF 字体编码特殊，直接提文字提不出来）
// 用法：node tools/pdf2png.mjs <pdf路径> [输出目录] [缩放倍数，默认 2]
// 默认输出到 资料/_rendered/<pdf文件名>/page-01.png …（该目录不进 git）
// 同时打印页数与每页尺寸
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas } from '@napi-rs/canvas'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pdfPath = process.argv[2]
if (!pdfPath) {
  console.error('用法：node tools/pdf2png.mjs <pdf路径> [输出目录] [缩放倍数]')
  process.exit(1)
}
const name = basename(pdfPath, extname(pdfPath))
const outDir = process.argv[3] ?? join(root, '资料', '_rendered', name)
const scale = Number(process.argv[4] ?? 2)
mkdirSync(outDir, { recursive: true })

const data = new Uint8Array(readFileSync(pdfPath))
const doc = await getDocument({ data, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise
const total = doc.numPages
const sizes = []
for (let i = 1; i <= total; i++) {
  const page = await doc.getPage(i)
  const viewport = page.getViewport({ scale })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvas, canvasContext: ctx, viewport }).promise
  const file = join(outDir, `page-${String(i).padStart(2, '0')}.png`)
  writeFileSync(file, canvas.toBuffer('image/png'))
  sizes.push(`${Math.ceil(viewport.width)}x${Math.ceil(viewport.height)}`)
  page.cleanup()
}
console.log(`✅ ${name}.pdf：共 ${total} 页 → ${outDir}`)
console.log(`   页面尺寸（像素）：${[...new Set(sizes)].join(', ')}`)
