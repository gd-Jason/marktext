import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test, expect } from '@playwright/test'
import type { Page } from 'playwright'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown } from './helpers'

const dragFiles = async(page: Page, paths: string[], cancel = false) => {
  await page.evaluate(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.id = 'drop-fixture'
    input.multiple = true
    input.hidden = true
    document.body.append(input)
  })
  const input = page.locator('#drop-fixture')
  await input.setInputFiles(paths)
  await input.evaluate((element: HTMLInputElement, cancel) => {
    const target = document.querySelector('.document-body')
    if (!target || !element.files?.length) throw new Error('Missing file drop fixture')
    const dataTransfer = new DataTransfer()
    for (const file of Array.from(element.files)) dataTransfer.items.add(file)
    const options = { dataTransfer, bubbles: true, cancelable: true }
    target.dispatchEvent(new DragEvent('dragover', options))
    target.dispatchEvent(new DragEvent(cancel ? 'dragleave' : 'drop', options))
    element.remove()
  }, cancel)
}

test('file drop shows an animated status until the document is ready', async() => {
  const { app, page, filePath } = await launchWithMarkdown('# Original', {
    preferences: { language: 'zh-CN', openFilesInNewWindow: false },
    suppressErrorDialog: true
  })
  try {
    const next = join(dirname(filePath), '项目说明.md')
    writeFileSync(next, '# 新的文档\n\n' + '包含 **粗体** 和链接的正文段落。\n\n'.repeat(1200) + '文档末尾')
    await dragFiles(page, [next], true)
    await expect(page.locator('.import-overlay')).toHaveCount(0)

    // Hold the editor checkpoint so the test controls completion independently of disk speed.
    type Gate = { releaseDrop?: () => void }
    await app.evaluate(({ BrowserWindow }) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents
      const send = contents.send.bind(contents)
      contents.send = (channel, ...args) => {
        if (channel === 'mt::state::prepare-close') {
          contents.send = send
          const gate = globalThis as Gate
          gate.releaseDrop = () => send(channel, ...args)
          return
        }
        send(channel, ...args)
      }
    })
    await dragFiles(page, [next])
    await expect.poll(() => app.evaluate(() => !!(globalThis as Gate).releaseDrop)).toBe(true)
    const status = page.locator('.import-progress[role="status"]')
    await expect(status).toBeVisible()
    await expect(status).toContainText('正在打开文件…')
    await expect(status).toContainText('项目说明.md')
    const spinner = status.locator('.import-spinner')
    await expect(spinner).toBeVisible()
    await expect.poll(() => spinner.evaluate(el => el.getAnimations()[0]?.playState)).toBe('running')
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('.import-progress')) return
        observer.disconnect()
        const ready = document.querySelector('.mu-editor')?.textContent?.includes('文档末尾')
        document.body.dataset.readyAtDismissal = String(ready)
      })
      observer.observe(document.body, { childList: true })
    })
    await app.evaluate(() => (globalThis as Gate).releaseDrop?.())
    await expect(page.locator('.mu-editor h1')).toContainText('新的文档')
    await expect(status).toHaveCount(0)
    await expect(page.locator('body')).toHaveAttribute('data-ready-at-dismissal', 'true')
    await dragFiles(page, [filePath])
    await expect(page.locator('.mu-editor h1')).toContainText('Original')
    await expect(status).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('split mode recovers after unsupported files and consecutive drops', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Original', {
    preferences: { language: 'zh-CN', openFilesInNewWindow: false },
    suppressErrorDialog: true
  })
  try {
    await clickMenuById(app, 'splitModeMenuItem')
    const unsupported = join(dirname(filePath), 'unsupported.unknown')
    const next = join(dirname(filePath), 'next.MD')
    writeFileSync(unsupported, 'Unsupported')
    writeFileSync(next, '# Next')
    await dragFiles(page, [unsupported, next])
    await dragFiles(page, [filePath])
    await expect(page.locator('.mt-notification__text')).toContainText('unsupported.unknown')
    await expect(page.locator('.import-overlay')).toHaveCount(0)
    await expect(page.locator('.split-reading .mu-editor')).toContainText('Original')
    await dragFiles(page, [next])
    await expect(page.locator('.split-reading .mu-editor h1')).toContainText('Next')
    await expect(page.locator('.CodeMirror')).toContainText('Next')
    await expect(page.locator('.import-overlay')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('dropping into a window honors the new-window preference', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Original', {
    preferences: { openFilesInNewWindow: true },
    suppressErrorDialog: true
  })
  try {
    const next = join(dirname(filePath), 'next.md')
    writeFileSync(next, '# Second window')
    const opened = app.waitForEvent('window')
    await dragFiles(page, [next])
    const destination = await opened
    await expect(destination.locator('.mu-editor h1')).toContainText('Second window')
    await expect(page.locator('.import-overlay')).toHaveCount(0)
    await expect(page.locator('.mu-editor')).toContainText('Original')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
