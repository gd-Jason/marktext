import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { clickMenuById, expectNoRendererErrors, getMarkdownContent, launchWithMarkdown } from './helpers'

test('the Chinese quick bar follows Command Palette and edits the Muya selection', async() => {
  const { page, app } = await launchWithMarkdown('Example', {
    preferences: { language: 'zh-CN' }, suppressErrorDialog: true
  })
  try {
    const bar = page.getByRole('toolbar', { name: '快捷栏' })
    await expect(bar).toBeVisible()
    const order = await app.evaluate(({ Menu }) => {
      const item = Menu.getApplicationMenu()?.getMenuItemById('quickBarMenuItem')
      if (!item) return null
      return [item.menu.items[item.menu.items.indexOf(item) - 1]?.label, item.label, item.checked]
    })
    expect(order).toEqual(['命令面板', '快捷栏', true])
    await clickMenuById(app, 'quickBarMenuItem')
    await expect(bar).toHaveCount(0)
    await clickMenuById(app, 'quickBarMenuItem')
    await expect(bar).toBeVisible()
    await page.locator('.editor-component .mu-paragraph-content').first().click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toBe('Example')
    const bold = bar.getByRole('button', { name: /^粗体/ })
    await bold.click()
    await expect(page.locator('.editor-component strong')).toContainText('Example')
    await expect(bold).toHaveAttribute('aria-pressed', 'true')
    await bold.click()
    await expect(page.locator('.editor-component strong')).toHaveCount(0)
    await bar.getByRole('button', { name: /^斜体/ }).click()
    await expect(page.locator('.editor-component em')).toContainText('Example')
    await bar.locator('[data-action="heading 2"]').click()
    await expect(page.locator('.editor-component h2')).toContainText('Example')
    await clickMenuById(app, 'readOnlyModeMenuItem')
    await expect(bar).toHaveCount(0)
    await clickMenuById(app, 'readOnlyModeMenuItem')
    await expect(bar).toBeVisible()
    const win = await app.browserWindow(page)
    await win.evaluate(w => w.setContentSize(800, 640))
    await expect.poll(() => bar.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await expect(bar.locator('[data-action="more"]')).toBeInViewport()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('quick bar edits CodeMirror in split and source mode, with undo and live preview', async() => {
  const { page, app, filePath } = await launchWithMarkdown('Hello', {
    preferences: { language: 'zh-CN' }, suppressErrorDialog: true
  })
  try {
    await clickMenuById(app, 'splitModeMenuItem')
    const preview = page.locator('.split-reading .mu-editor')
    const tool = (name: string) => page.locator('.quick-bar [data-action="' + name + '"]')
    await expect(preview).toContainText('Hello')
    await page.keyboard.press('ControlOrMeta+a')
    await tool('strong').click()
    await expect(preview.locator('strong')).toHaveText('Hello')
    await expect(page.locator('.CodeMirror textarea')).toBeFocused()
    await tool('strong').click()
    await expect(preview.locator('strong')).toHaveCount(0)
    await tool('undo').click()
    await expect(preview.locator('strong')).toHaveText('Hello')
    await tool('redo').click()
    await expect(preview.locator('strong')).toHaveCount(0)
    await tool('em').click()
    await expect(preview.locator('em')).toHaveText('Hello')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('# 快捷栏\n\n在上方选择工具，为文字添加 **粗体** 或 *斜体*。\n\n任务一\n任务二')
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+ControlOrMeta+End')
    await tool('ul-task').click()
    await expect(preview.locator('li')).toHaveCount(2)
    await tool('save').click()
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('- [ ] 任务二')
    await clickMenuById(app, 'sourceCodeModeMenuItem')
    await expect(preview).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('Source')
    await page.keyboard.press('ControlOrMeta+a')
    await tool('u').click()
    expect((await getMarkdownContent(page, app)).trim()).toBe('<u>Source</u>')
    await tool('clear').click()
    expect((await getMarkdownContent(page, app)).trim()).toBe('Source')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('quick bar forwards clipboard actions to the active Electron window', async() => {
  const { page, app } = await launchWithMarkdown('Clipboard actions', { suppressErrorDialog: true })
  try {
    // Keep the system clipboard unchanged, including any non-text formats.
    await app.evaluate(({ BrowserWindow }) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents
      const actions: string[] = []
      Object.assign(contents, { actions })
      for (const action of ['cut', 'copy', 'paste'] as const) {
        contents[action] = () => { actions.push(action) }
      }
    })
    for (const action of ['cut', 'copy', 'paste']) {
      await page.locator('.quick-bar [data-action="' + action + '"]').click()
    }
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents
      return Reflect.get(contents, 'actions')
    })).toEqual(['cut', 'copy', 'paste'])
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
