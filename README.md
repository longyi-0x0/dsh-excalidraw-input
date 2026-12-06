# Excalidraw 画板输入

在 DSH 输入框的 `+` 菜单中选择「画板」，打开 Excalidraw。绘制完成后点击「添加图片」，插件会将 PNG 通过 DSH 原生草稿附件管线加入当前消息。

## 安装

已在 DSH 0.2.2-rc.5 中验证画板图片可以作为消息附件发送。克隆本仓库后，在仓库目录运行：

```sh
pnpm install --frozen-lockfile
pnpm run build:editor
```

然后在 DSH 的「插件」→「添加插件」中选择构建后的本地仓库目录。如提示重启，请重启 DSH。不要将这个目录放在之后需要删除的项目里：本地安装会引用它。

## 来源与许可

本项目以 [dsh-graphics](https://github.com/JuerGenie/dsh-graphics) 的 Excalidraw 集成为基础，保留其 MIT 许可证及原版权声明。编辑器使用 [Excalidraw](https://github.com/excalidraw/excalidraw)。

## 使用

1. 打开一个会话。
2. 点击输入框旁的 `+`，选择「画板」。
3. 在 Excalidraw 中绘图。
4. 点击「添加图片」，随后像普通图片一样发送。

当前版本使用 DSH 0.2.2-rc.5 的 `conversation.createDrafts()` 和 `input.addAttachments()` 接口。画板窗口通过同源 iframe 提供，PNG 导出由 Excalidraw 完成。
