import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const EDITOR_ROUTE = '/plugins/dsh-excalidraw-input/editor'
const EDITOR_ROOT = resolve(fileURLToPath(new URL('../editor/dist', import.meta.url)))
const CONTENT_TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf', '.wasm':'application/wasm' }

async function serveEditorAsset(req, res) {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
  // `..` 会被 URL 解析提前折叠，所以先自查前缀
  if (pathname !== EDITOR_ROUTE && !pathname.startsWith(`${EDITOR_ROUTE}/`)) {
    res.writeHead(403).end('forbidden')
    return
  }
  const relative = pathname.slice(EDITOR_ROUTE.length + 1) || 'index.html'
  let decoded
  try {
    decoded = decodeURIComponent(relative)
  } catch {
    res.writeHead(400).end('bad request')
    return
  }
  const file = resolve(EDITOR_ROOT, normalize(decoded))
  // 路径穿越防护：解析后必须仍在产物根内
  if (file !== EDITOR_ROOT && !file.startsWith(EDITOR_ROOT + sep)) {
    res.writeHead(403).end('forbidden')
    return
  }
  try {
    const info = await stat(file)
    if (!info.isFile()) throw new Error('not a file')
    res.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': String(info.size),
      // 产物带内容哈希，可以长缓存；index.html 不缓存以便重新构建后立即生效
      'cache-control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=86400',
    })
    createReadStream(file).pipe(res)
  } catch {
    res.writeHead(404).end('not found')
  }
}

// ─────────────────────────────────────────── 注册


export function registerEditorRoutes(ctx) {
  ctx.effect(() => ctx.webServer.register({kind:'prefix', path:EDITOR_ROUTE, handler:serveEditorAsset}))
}
