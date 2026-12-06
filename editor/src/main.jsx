/**
 * dsh-excalidraw-input · 画布编辑器（iframe 内运行的独立应用）
 *
 * 为什么是独立应用而不是宿主页面里的一个 React 组件：
 * 客户端模块表里**没有 react-dom**（只有 ctx / React / host / styles / console 五个内置符号），
 * 所以插件不能自己 createRoot 去挂载 Excalidraw；
 * 而把 react-dom 打进插件 bundle 又会与宿主的 React 形成双实例，hooks 直接炸。
 * 详见 docs/design.md §10。
 *
 * **不做自动保存**：改动只上报给父窗口，落盘由用户点父窗口工具栏的「保存」触发。
 * 早期版本用 600ms 去抖自动保存，被否掉了——画原型时频繁写盘既吵又危险
 * （手一滑就覆盖了上一版），而且用户没法决定"这一版算不算数"。
 *
 * 通信协议（与父窗口之间，channel = 'dsh-excalidraw-input'）：
 *
 *   编辑器 → 父窗口
 *     { type: 'ready' }                     编辑器已挂载，请把画布给我
 *     { type: 'dirty', scene }              画布有改动（**未落盘**），父窗口留作待保存内容
 *
 *   父窗口 → 编辑器
 *     { type: 'load', scene, theme }        初始画布与主题
 *     { type: 'saved', ok, error? }         落盘结果（ok 时清除"未保存"标记）
 *     { type: 'theme', theme }              主题变更
 */

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Excalidraw, exportToBlob } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'

const CHANNEL = 'dsh-excalidraw-input'

const toParent = (type, payload = {}) => {
  window.parent.postMessage({ channel: CHANNEL, type, ...payload }, window.location.origin)
}

/** 只取真正需要落盘的字段。Excalidraw 的 appState 有上百个字段，整份存下去又大又吵。 */
function sceneFromEditor(elements, appState, files) {
  return {
    elements,
    appState: {
      viewBackgroundColor: appState?.viewBackgroundColor ?? '#ffffff',
      gridSize: appState?.gridSize ?? null,
    },
    files: files ?? {},
  }
}

function Editor() {
  const [scene, setScene] = useState(null)
  const [theme, setTheme] = useState('light')
  const [status, setStatus] = useState('loading')
  const [detail, setDetail] = useState('')

  const loadedRef = useRef(false)
  const excalidrawApiRef = useRef(null)

  useEffect(() => {
    window.__excalidrawApi = excalidrawApiRef.current
    return () => { if (window.__excalidrawApi === excalidrawApiRef.current) window.__excalidrawApi = null }
  }, [])

  const onApiChange = useCallback((api) => {
    excalidrawApiRef.current = api
    window.__excalidrawApi = api
  }, [])

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return
      const data = event.data
      if (data === null || typeof data !== 'object' || data.channel !== CHANNEL) return

      if (data.type === 'load') {
        const incoming = data.scene ?? {}
        // 只有拿到 load 之后才允许上报改动，否则挂载时 Excalidraw 自己的初始化
        // 会立刻触发一次 onChange，把空画布覆盖掉真实内容。
        setScene({
          elements: Array.isArray(incoming.elements) ? incoming.elements : [],
          appState: {
            viewBackgroundColor: incoming.appState?.viewBackgroundColor ?? '#ffffff',
            gridSize: incoming.appState?.gridSize ?? null,
          },
          files: incoming.files ?? {},
          scrollToContent: true,
        })
        setTheme(data.theme === 'dark' ? 'dark' : 'light')
        setStatus('clean')
        loadedRef.current = true
        return
      }

      if (data.type === 'saved') {
        if (data.ok === true) {
          setStatus('clean')
          setDetail('')
        } else {
          setStatus('error')
          setDetail(typeof data.error === 'string' ? data.error : '保存失败')
        }
        return
      }

      if (data.type === 'export') {
        const api = excalidrawApiRef.current
        if (!api) { toParent('exported', { error: '画板尚未加载' }); return }
        const elements = api.getSceneElements().filter(element => !element.isDeleted)
        if (!elements.length) { toParent('exported', { error: '请先绘制内容' }); return }
        exportToBlob({ elements, appState: { ...api.getAppState(), exportBackground: true, exportWithDarkMode: false }, files: api.getFiles(), mimeType: 'image/png', maxWidthOrHeight: 2048 })
          .then(blob => blob.arrayBuffer())
          .then(bytes => toParent('exported', { bytes, mimeType: 'image/png' }))
          .catch(error => toParent('exported', { error: error?.message ?? String(error) }))
        return
      }

      if (data.type === 'theme') {
        setTheme(data.theme === 'dark' ? 'dark' : 'light')
      }
    }

    window.addEventListener('message', onMessage)
    toParent('ready')
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const onChange = useCallback((elements, appState, files) => {
    if (!loadedRef.current) return
    // 只上报，不落盘。父窗口把它留作"待保存内容"，等用户点保存。
    setStatus('dirty')
    toParent('dirty', { scene: sceneFromEditor(elements, appState, files) })
  }, [])

  if (scene === null) {
    return React.createElement(
      'div',
      { style: { display: 'grid', placeItems: 'center', height: '100%', color: '#888' } },
      '正在加载画布…',
    )
  }

  // 编辑器自己只报"保存失败"这种必须立刻看见的错误；
  // "有未保存改动"与"保存"按钮由父窗口的工具栏呈现（那里才有 inputActions 与按钮位）。
  const failure = status === 'error' ? `保存失败：${detail}` : ''

  return React.createElement(
    'div',
    { style: { position: 'absolute', inset: 0 } },
    React.createElement(Excalidraw, {
      excalidrawAPI: onApiChange,
      initialData: scene,
      theme,
      onChange,
      langCode: 'zh-CN',
      UIOptions: { canvasActions: { loadScene: false, saveToActiveFile: false, export: false } },
    }),
    failure === ''
      ? null
      : React.createElement(
        'div',
        {
          style: {
            position: 'absolute', right: 12, bottom: 12, zIndex: 10,
            padding: '4px 10px', borderRadius: 999, fontSize: 12,
            background: '#ffe3e3', color: '#c92a2a',
            border: '1px solid rgba(0,0,0,.08)', pointerEvents: 'none',
          },
        },
        failure,
      ),
  )
}

createRoot(document.getElementById('root')).render(React.createElement(Editor))
