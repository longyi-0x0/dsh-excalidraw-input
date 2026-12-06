window.__ModuleLoader__.load({
  id: 'dsh-excalidraw-input',
  factory(require) {
    const React = require('react')
    const CHANNEL = 'dsh-excalidraw-input'
    const EDITOR_SRC = '/plugins/dsh-excalidraw-input/editor/index.html'
    const emptyScene = () => ({elements:[], appState:{viewBackgroundColor:'#ffffff'}, files:{}})
    const preferredTheme = () => window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    function CanvasOverlay({ sessionId, onClose, conversation, sessions }) {
      const frameRef = React.useRef(null)
      const [busy, setBusy] = React.useState(false)
      const [ready, setReady] = React.useState(false)
      const [error, setError] = React.useState('')
      const request = React.useRef(false)
      React.useEffect(() => {
        const listener = (event) => {
          const frame = frameRef.current
          if (!frame || event.source !== frame.contentWindow || event.origin !== window.location.origin) return
          const data = event.data
          if (!data || data.channel !== CHANNEL) return
          if (data.type === 'ready') {
            frame.contentWindow.postMessage({ channel: CHANNEL, type: 'load', scene: emptyScene(), theme: preferredTheme() }, window.location.origin)
            setReady(true)
          }
          if (data.type === 'exported' && request.current) {
            request.current = false
            try {
              if (data.error) throw new Error(data.error)
              if (!(data.bytes instanceof ArrayBuffer) || data.mimeType !== 'image/png') throw new Error('Invalid PNG')
              const blob = new Blob([data.bytes], { type: data.mimeType })
              const binding = sessions.binding(sessionId)
              if (!binding) throw new Error('Session is no longer open')
              const input = conversation.input.for(binding.ctx)
              if (input.state.getSnapshot().phase !== 'plain') throw new Error('Composer is busy')
              const file = new File([blob], `drawing-${Date.now()}.png`, { type: 'image/png' })
              const ordinary = binding.session.getSnapshot().subagent === null
              const drafts = conversation.createDrafts(sessionId, [file], ordinary)
              try {
                if (!input.addAttachments(drafts.map(draft => draft.id))) throw new Error('Could not attach image')
              } catch (error) {
                conversation.releaseDraftAttachments(drafts)
                throw error
              }
              onClose()
            } catch (error) { setError(String(error.message || error)) }
            finally { setBusy(false) }
          }
        }
        window.addEventListener('message', listener)
        return () => window.removeEventListener('message', listener)
      }, [sessionId, onClose, conversation, sessions])
      const exportImage = () => {
        if (request.current || !ready) return
        request.current = true; setBusy(true); setError('')
        frameRef.current?.contentWindow?.postMessage({ channel: CHANNEL, type: 'export' }, window.location.origin)
      }
      return React.createElement('div', {role:'dialog', 'aria-modal':true, 'aria-label':'Excalidraw', style: { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' } },
        React.createElement('div', { style: { width: 'min(1100px,94vw)', height: 'min(800px,92vh)', background: 'var(--dsw-alias-bg-base,#fff)', color:'var(--dsw-alias-label-primary)', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' } },
          React.createElement('div', { style: { padding: 12, display: 'flex', alignItems:'center', gap: 12 } },
            React.createElement('strong', {style:{flex:1}}, 'Excalidraw'),
            React.createElement('span', {role:'status'}, error),
            React.createElement('button', { type: 'button', onClick: onClose }, '取消'),
            React.createElement('button', { type: 'button', disabled: busy || !ready, onClick: exportImage }, busy ? '处理中…' : '添加图片'),
          ),
          React.createElement('iframe', { ref: frameRef, src: EDITOR_SRC, title: 'Excalidraw', style: { flex: 1, width:'100%', minHeight:0, border: 0 } }),
        ),
      )
    }

    return {
      inject: ['slots', 'locale', 'conversation', 'sessions', 'commandUi'],
      apply(ctx) {
        const listeners = new Set()
        let sessionId = null
        const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
        const snapshot = () => sessionId
        const change = (id) => { sessionId = id; for (const fn of listeners) fn() }
        const close = () => change(null)
        function Overlay() {
          const id = React.useSyncExternalStore(subscribe, snapshot, snapshot)
          return id ? React.createElement(CanvasOverlay, { key: id, sessionId:id, onClose:close, conversation:ctx.conversation, sessions:ctx.sessions }) : null
        }
        ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({name:'shell.overlay', id:'excalidraw-input'}, Overlay)))
        ctx.effect(() => ctx.commandUi.register({
          name: 'draw', label: () => '画板', description: () => '打开 Excalidraw，绘图并添加图片附件', available: () => true,
          ui: {kind:'action', run: session => { if (session?.sessionId) change(session.sessionId) }},
        }))
      },
    }
  },
})
