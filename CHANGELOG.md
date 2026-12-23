# MarkText 本地开发变更记录

## 0.25.0-dev（未发布） · 2026-12-23

本次 Windows 中文版包含以下三项功能。可直接运行 `dist/drop-loading/win-unpacked/marktext.exe`。

### 1. 分屏模式与滚动优化

- 在「视图」菜单的「专注模式」下方新增「分屏模式」。Windows 和 Linux 可按 `Ctrl+Alt+P` 切换，macOS 可按 `Command+Option+P` 切换。
- 左侧编辑 Markdown 源码，右侧实时显示只读预览。拖动中间分隔线可调整两侧宽度，双击可恢复等宽。
- 两侧支持双向同步滚动。长文档只渲染可视区域附近的源码，滚动时按动画帧合并位置更新，避免两侧反复触发滚动，减少滚轮卡顿。

相关代码见 [分屏组件](packages/desktop/src/renderer/src/components/splitMode/) 和 [源码编辑器](packages/desktop/src/renderer/src/components/editorWithTabs/sourceCode.vue)。

### 2. 顶部快捷栏

- 在「视图」菜单的「命令面板」下方新增「快捷栏」开关。快捷栏默认显示在编辑区顶部，窗口会记住显示状态。
- 提供保存、撤销、重做、剪切、复制、粘贴，以及粗体、斜体、高亮、各级标题、列表、引用、代码、公式、链接、图片和表格等操作。点击「…」可使用更多编辑命令。
- 支持普通编辑、源码和分屏模式。分屏时，操作应用到左侧源码，右侧预览同步更新。只读文档自动隐藏快捷栏。

相关代码见 [快捷栏组件](packages/desktop/src/renderer/src/components/quickBar/) 和 [窗口布局设置](packages/desktop/src/renderer/src/store/layout.ts)。

### 3. 拖放文件加载提示

- 将文档拖入窗口并松开鼠标后，窗口中央显示旋转动画、「正在打开文件…」和文件名。打开完成后提示自动消失。
- 异步检查文件路径，按顺序处理连续拖入的文件。遇到不支持或无法打开的文件时，提示失败的文件名并继续处理其余文件。
- 保留「在新窗口中打开文件」设置的行为。拖入单张图片时仍走图片插入流程，不显示文档加载提示。

相关代码见 [拖放界面](packages/desktop/src/renderer/src/components/import/index.vue)、[文件处理](packages/desktop/src/main/menu/actions/file.ts) 和 [窗口打开逻辑](packages/desktop/src/main/app/index.ts)。
