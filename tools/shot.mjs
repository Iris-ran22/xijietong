#!/usr/bin/env node
// 系解通 · 手机视口截图工具（复用本机 Edge，不下载浏览器）
// 用法：
//   node tools/shot.mjs                          → 截 4 个标签页，前缀「预览」
//   node tools/shot.mjs S2.3                     → 截 4 个标签页，文件名前缀 S2.3-
//   node tools/shot.mjs S2.3 today=主页 quiz=答题页  → 只截指定路由 route=文件名
//   文件名末尾加 @full 表示截整页（用于长页面，如 preview=组件预览@full）
// 输出：开发日志/截图/<文件名>.png（390×844，2 倍清晰度）
// 环境变量：SHOT_BASE 可改地址（默认 http://localhost:5173）
import puppeteer from 'puppeteer-core'
import { existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, '开发日志', '截图')
mkdirSync(outDir, { recursive: true })

const EDGE_CANDIDATES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
]
const executablePath = EDGE_CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('❌ 没找到 Edge 或 Chrome，无法截图')
  process.exit(1)
}

const base = process.env.SHOT_BASE || 'http://localhost:5173'
const args = process.argv.slice(2)
const tag = args[0] && !args[0].includes('=') ? args.shift() : ''
const pairs = args.filter((a) => a.includes('=')).map((a) => a.split('='))
const shots =
  pairs.length > 0
    ? pairs
    : [
        ['today', '1-今日'],
        ['quiz', '2-刷题'],
        ['knowledge', '3-知识'],
        ['me', '4-我的'],
      ]

const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  for (const [route, rawName] of shots) {
    const fullPage = rawName.endsWith('@full')
    const name = fullPage ? rawName.slice(0, -'@full'.length) : rawName
    const file = join(outDir, `${tag ? tag + '-' : ''}${name}.png`)
    await page.goto(`${base}/#/${route}`, { waitUntil: 'networkidle0', timeout: 30000 })
    await new Promise((r) => setTimeout(r, 400))
    await page.screenshot({ path: file, fullPage })
    const sw = await page.evaluate(() => `${document.documentElement.scrollWidth}x${window.innerWidth}`)
    console.log(`📸 ${route} → ${file}  （页面宽x视口宽: ${sw}${sw.split('x')[0] !== sw.split('x')[1] ? ' ⚠️ 有横向溢出' : ''}）`)
  }
} finally {
  await browser.close()
}
