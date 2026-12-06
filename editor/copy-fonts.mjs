/**
 * dsh-graphics · 构建后处理：把 Excalidraw 的字体拷进产物。
 *
 * 为什么需要这一步：`editor/index.html` 把 `window.EXCALIDRAW_ASSET_PATH` 设成 `'./'`，
 * Excalidraw 会去 `./fonts/<Family>/<file>.woff2` 取字体。默认它走 CDN ——
 * 那样画布在离网时就没有手绘字体，字形会退化。字体来自已安装的
 * `@excalidraw/excalidraw/dist/prod/fonts`（13MB），随依赖就在本地，不需要额外下载。
 *
 * 跑法：node editor/copy-fonts.mjs
 */

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dist = join(here, 'dist')

if (!existsSync(dist)) {
  console.error('editor/dist 不存在 —— 先跑 vite build')
  process.exit(1)
}

const require = createRequire(import.meta.url)
// exports map 里没有 ./package.json，所以从入口文件反推包目录
const entry = require.resolve('@excalidraw/excalidraw')
const prodDir = dirname(entry)
const fontsSrc = join(prodDir, 'fonts')
const fontsDest = join(dist, 'fonts')

if (!existsSync(fontsSrc)) {
  console.error(`找不到字体目录：${fontsSrc}`)
  process.exit(1)
}

rmSync(fontsDest, { recursive: true, force: true })
mkdirSync(fontsDest, { recursive: true })
cpSync(fontsSrc, fontsDest, { recursive: true })
console.log(`fonts -> ${fontsDest}`)
