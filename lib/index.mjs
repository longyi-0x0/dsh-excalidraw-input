import { registerEditorRoutes } from './editor-assets.mjs'

export const name = 'dsh-excalidraw-input'
export const inject = ['webServer']
export function apply(ctx) {
  registerEditorRoutes(ctx)
}
