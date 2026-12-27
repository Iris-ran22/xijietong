#!/usr/bin/env node
// 系解通 · 生成应用图标
// 用法：npm run icons
// 源文件：tools/icon-source.svg（512×512 全铺满）
// 输出：public/icons/icon-192.png、icon-512.png、icon-maskable-512.png、
//       apple-touch-icon-180.png、favicon-32.png；public/favicon.ico（Windows 快捷方式用）
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcSvg = readFileSync(join(root, 'tools', 'icon-source.svg'))
const outDir = join(root, 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const svgBuf = Buffer.from(srcSvg)

/** 全铺满方形（maskable / apple-touch 用，由系统自己裁圆角） */
function square(size) {
  return sharp(svgBuf).resize(size, size).png().toBuffer()
}

/** 圆角方形（普通图标用，四角透明） */
async function rounded(size, radiusRatio = 0.22) {
  const base = await square(size)
  const r = Math.round(size * radiusRatio)
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" fill="#fff"/></svg>`,
  )
  return sharp(base).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
}

/** 把多张 PNG 打包成 Windows .ico（ICO 内嵌 PNG，Vista 及以上支持） */
function toIco(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(entries.length, 4)
  const dir = Buffer.alloc(16 * entries.length)
  let offset = 6 + 16 * entries.length
  entries.forEach((e, i) => {
    const b = i * 16
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, b)
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, b + 1)
    dir.writeUInt8(0, b + 2)
    dir.writeUInt8(0, b + 3)
    dir.writeUInt16LE(1, b + 4)
    dir.writeUInt16LE(32, b + 6)
    dir.writeUInt32LE(e.data.length, b + 8)
    dir.writeUInt32LE(offset, b + 12)
    offset += e.data.length
  })
  return Buffer.concat([header, dir, ...entries.map((e) => e.data)])
}

const files = {
  'icon-192.png': await rounded(192),
  'icon-512.png': await rounded(512),
  'icon-maskable-512.png': await square(512),
  'apple-touch-icon-180.png': await square(180),
  'favicon-32.png': await rounded(32, 0.2),
}
for (const [name, buf] of Object.entries(files)) {
  writeFileSync(join(outDir, name), buf)
}

const ico = toIco([
  { size: 32, data: await rounded(32, 0.2) },
  { size: 48, data: await rounded(48, 0.2) },
  { size: 256, data: await rounded(256) },
])
writeFileSync(join(root, 'public', 'favicon.ico'), ico)

console.log('✅ 图标已生成：')
for (const name of Object.keys(files)) console.log('   public/icons/' + name)
console.log('   public/favicon.ico')
