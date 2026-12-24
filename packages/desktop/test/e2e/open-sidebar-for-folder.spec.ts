import { expect, test } from '@playwright/test'
import type { Page } from 'playwright'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { clickMenuById, launchElectron } from './helpers'

const expectFolderLayout = async(page: Page) => {
  await expect(page.locator('.tree-wrapper').getByText('note.md', { exact: true })).toBeAttached()
  await expect(page.locator('.side-bar')).toBeHidden()
  await expect(page.locator('.document-outline')).toHaveClass(/is-expanded/)
  await expect(page.locator('.editor-tabs')).toBeVisible()
}

const createFolder = (): string => {
  const folder = mkdtempSync(path.join(tmpdir(), 'marktext-open-folder-'))
  writeFileSync(path.join(folder, 'note.md'), '# note\n')
  return folder
}

test('a command-line folder loads in the background until the sidebar is requested', async() => {
  const folder = createFolder()
  const { app, page } = await launchElectron([folder])
  try {
    await expectFolderLayout(page)
    await clickMenuById(app, 'sideBarMenuItem')
    await expect(page.locator('.tree-wrapper').getByText('note.md', { exact: true })).toBeVisible()
    await expect(page.locator('.document-outline')).toHaveClass(/is-expanded/)
    await clickMenuById(app, 'tocMenuItem')
    await expect(page.locator('.document-outline')).not.toHaveClass(/is-expanded/)
    await expect(page.locator('.side-bar')).toBeVisible()
    await expect(page.locator('.editor-tabs')).toBeVisible()
  } finally {
    await app.close()
    rmSync(folder, { recursive: true, force: true })
  }
})

test('opening a folder in a new window keeps its file tree hidden by default', async() => {
  const folder = createFolder()
  const { app } = await launchElectron([], {
    preferences: { language: 'en', openFolderInNewWindow: true }
  })
  try {
    const opened = app.waitForEvent('window')
    // The same channel as File > Open Folder after the folder dialog closes.
    await app.evaluate(({ BrowserWindow, ipcMain }, target) => {
      const win = BrowserWindow.getAllWindows()[0]
      if (!win) throw new Error('no editor window')
      ipcMain.emit('app-open-directory-by-id', win.id, target)
    }, folder)
    const page = await opened
    await expectFolderLayout(page)
  } finally {
    await app.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
