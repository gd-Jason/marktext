import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { KeyboardInputEvent } from 'electron'
import type { ElectronApplication, Page } from 'playwright'
import {
  clickMenuById,
  expectNoRendererErrors,
  getMarkdownContent,
  launchWithMarkdown
} from './helpers'

const split = 'splitModeMenuItem'
const preview = '.split-reading .mu-editor'
const source = '.source-code'
const splitScroller = '.source-code .CodeMirror-scroll'

const toggle = (app: ElectronApplication) => clickMenuById(app, split)

const scrollToEnd = async(page: Page, selector: string) => {
  await page.locator(selector).evaluate(el => { el.scrollTop = el.scrollHeight })
}

test('split view edits, undoes and hands off a single document', async() => {
  const { app, page } = await launchWithMarkdown('# Original\n\nText\n', {
    preferences: { language: 'zh-CN' },
    suppressErrorDialog: true
  })
  try {
    const layout = await app.evaluate(({ Menu }) => {
      const item = Menu.getApplicationMenu()?.getMenuItemById('focusModeMenuItem')
      if (!item) return null
      const items = item.menu.items
      return items[items.indexOf(item) + 1]?.label
    })
    expect(layout).toBe('分屏模式')
    await toggle(app)
    const reader = page.locator(preview)
    await expect(reader).toHaveAttribute('contenteditable', 'false')
    await expect(reader.locator('h1')).toContainText('Original')
    const left = await page.locator(source).boundingBox()
    const right = await reader.boundingBox()
    if (!left || !right) throw new Error('Both panes must be visible')
    expect(left.x + left.width).toBeCloseTo(right.x, 0)
    expect(left.width).toBeCloseTo(right.width, 0)

    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('# 测试标题\n\n**同步内容**')
    await expect(reader.locator('strong')).toHaveText('同步内容')
    await expect(reader.locator('h1')).toContainText('测试标题')
    await expect(page.locator('.CodeMirror textarea')).toBeFocused()
    await clickMenuById(app, 'undoMenuItem')
    await expect(reader.locator('h1')).toContainText('Original')
    await clickMenuById(app, 'redoMenuItem')
    await expect(reader.locator('strong')).toHaveText('同步内容')

    const divider = page.locator('.split-divider')
    await page.mouse.move(right.x, right.y + 100)
    await page.mouse.down()
    await page.mouse.move(right.x - left.width / 5, right.y + 100, { steps: 5 })
    await page.mouse.up()
    await expect(divider).toHaveAttribute('aria-valuenow', '40')
    await divider.dblclick()
    await expect(divider).toHaveAttribute('aria-valuenow', '50')
    await divider.press('ArrowRight')
    await expect(page.locator('.split-divider')).toHaveAttribute('aria-valuenow', '55')
    await clickMenuById(app, 'sourceCodeModeMenuItem')
    await expect(reader).toHaveCount(0)
    await expect(page.locator(source)).toBeVisible()
    expect(await getMarkdownContent(page, app)).toContain('**同步内容**')
    await toggle(app)
    await expect(reader.locator('strong')).toHaveText('同步内容')
    await toggle(app)
    await expect(reader).toHaveCount(0)
    await clickMenuById(app, 'sourceCodeModeMenuItem')
    await expect(page.locator('.editor-component strong')).toContainText('同步内容')
    await clickMenuById(app, 'undoMenuItem')
    await expect(page.locator('.editor-component h1')).toContainText('Original')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('split view links scrolling in both directions and follows the active tab', async() => {
  const markdown = Array.from({ length: 50 }, (_, i) => '## Section ' + i + '\n\nBody').join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    windowLayout: { showTabBar: true },
    suppressErrorDialog: true
  })
  try {
    await toggle(app)
    const reader = page.locator(preview)
    await expect(reader.locator('h2')).toHaveCount(50)
    await scrollToEnd(page, splitScroller)
    await expect.poll(() => reader.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2)
    await reader.evaluate(el => { el.scrollTop = 0 })
    await expect.poll(() => page.locator(splitScroller).evaluate(el => el.scrollTop)).toBe(0)

    await page.locator('.editor-tabs .new-file').click()
    await expect(reader.locator('h2')).toHaveCount(0)
    await page.locator('.CodeMirror-lines').click()
    await page.keyboard.insertText('## Second tab')
    await expect(reader.locator('h2')).toContainText('Second tab')
    await page.locator('.tabs-container li').first().click()
    await expect(reader.locator('h2')).toHaveCount(50)
    await toggle(app)
    await expect(page.locator(source)).toHaveCount(0)
    await expect(page.locator('.editor-component h2')).toHaveCount(50)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('saving and locking split view use the latest Markdown, even before preview refresh', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Before', {
    suppressErrorDialog: true
  })
  try {
    await toggle(app)
    const reader = page.locator(preview)
    await expect(reader).toBeVisible()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('## Saved\n\n| A | B |\n|---|---|\n| 1 | 2 |')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('| 1 | 2 |')
    await expect(reader.locator('table td').last()).toContainText('2')
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('**Unsaved**')
    await clickMenuById(app, 'readOnlyModeMenuItem')
    await expect(page.locator(source)).toHaveCount(0)
    await expect(page.locator('.editor-component.mu-read-only strong')).toContainText('Unsaved')
    await expect.poll(() => app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()?.getMenuItemById('splitModeMenuItem')?.enabled
    )).toBe(false)
    await clickMenuById(app, 'readOnlyModeMenuItem')
    await expect(reader.locator('strong')).toHaveText('Unsaved')
    expect(await getMarkdownContent(page, app)).toContain('**Unsaved**')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the split shortcut opens a reading pane with interactive diagrams', async() => {
  const markdown =
    '# 分屏模式\n\n在左侧编辑 **Markdown**，右侧实时显示阅读效果。\n\n' +
    '| 窗格 | 功能 |\n| --- | --- |\n| 左侧 | 源码编辑 |\n| 右侧 | 阅读预览 |\n\n' +
    '## 流程图\n\n```mermaid\nflowchart LR\nA[编辑] --> B[预览]\n```\n'
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN' },
    suppressErrorDialog: true
  })
  try {
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0]
      const modifiers: KeyboardInputEvent['modifiers'] =
        process.platform === 'darwin' ? ['meta', 'alt'] : ['control', 'alt']
      win.focus()
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'P', modifiers })
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'P', modifiers })
    })
    const svg = page.locator(preview).locator('.mu-diagram-preview svg').first()
    await expect(svg).toBeVisible({ timeout: 15000 })
    await svg.click()
    await expect(page.locator('.image-viewer')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.image-viewer')).toBeHidden()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('wheel scrolling a long split document keeps the source windowed and aligned', async() => {
  const markdown = Array.from({ length: 220 }, (_, i) =>
    '## Part ' + i + '\n\n' + 'A **wrapped** paragraph with inline code `example`. '.repeat(4)
  ).join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, { suppressErrorDialog: true })
  try {
    await expect(page.locator('.editor-component h2')).toHaveCount(220)
    await toggle(app)
    const left = page.locator(splitScroller)
    const right = page.locator(preview)
    await expect(right.locator('h2')).toHaveCount(220)
    const lines = left.locator('.CodeMirror-line')
    await expect.poll(() => lines.count()).toBeLessThan(220)
    await left.hover()
    await page.mouse.wheel(0, 650)
    await expect.poll(() => right.evaluate(el => el.scrollTop)).toBeGreaterThan(200)
    await right.hover()
    await page.mouse.wheel(0, -350)
    await expect.poll(() => left.evaluate(el => el.scrollTop)).toBeLessThan(550)
    await right.evaluate(el => {
      const heading = el.querySelectorAll('h2')[150]
      el.scrollTop += heading.getBoundingClientRect().top - el.getBoundingClientRect().top
    })
    const heading = page.locator('.source-code .CodeMirror-line').filter({ hasText: 'Part 150' })
    await expect(heading).toBeInViewport()
    await toggle(app)
    await expect(page.locator(source)).toHaveCount(0)
    await clickMenuById(app, 'sourceCodeModeMenuItem')
    await page.locator(source).evaluate(el => {
      const heading = Array.from(el.querySelectorAll('.CodeMirror-line')).find(line => line.textContent?.includes('Part 150'))
      if (!heading) throw new Error('Missing source heading')
      el.scrollTop += heading.getBoundingClientRect().top - el.getBoundingClientRect().top - 30
    })
    await expect(heading).toBeInViewport()
    await toggle(app)
    await expect(heading).toBeInViewport()
    await expect(right.locator('h2').nth(150)).toBeInViewport()
    await toggle(app)
    await expect(heading).toBeInViewport()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
