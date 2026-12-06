/**
 * dsh-graphics · 编辑器构建配置
 *
 * 产物落在 editor/dist/，由宿主用 ctx.webServer 伺服到
 * /plugins/dsh-graphics/editor/。它是**自包含**的：JS/CSS/字体全部本地，
 * 不依赖任何 CDN（画布要能在离网环境用）。
 */

import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const editorRoot = fileURLToPath(new URL('./editor', import.meta.url))
const outDir = fileURLToPath(new URL('./editor/dist', import.meta.url))

export default defineConfig({
  root: editorRoot,
  // 相对路径：宿主把它挂在 /plugins/dsh-graphics/editor/ 下，绝对路径会 404
  base: './',
  plugins: [react()],
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2022',
    // Excalidraw 本体就很大，别被 chunk 体积警告刷屏
    chunkSizeWarningLimit: 5000,
  },
})
