<template>
  <Teleport to="body">
    <div
      v-if="dragging || opening"
      class="import-overlay"
      :class="{ loading: opening }"
    >
      <div
        v-if="opening"
        class="import-card import-progress"
        role="status"
        aria-live="polite"
      >
        <span
          class="import-spinner"
          aria-hidden="true"
        />
        <div class="import-details">
          <strong>{{ t('import.opening') }}</strong>
          <div
            class="import-name"
            dir="auto"
          >
            {{ opening }}
          </div>
        </div>
      </div>
      <div
        v-else
        class="import-card drop-container"
      >
        <img
          :src="importIconUrl"
          alt=""
        >
        <strong>{{ t('import.title') }}</strong>
        <p>{{ t('import.description') }}</p>
        <div class="file-list">
          <span
            v-for="ext in extensions"
            :key="ext"
          >{{ ext }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { escapeHTML } from '@muyajs/core'
import { useEditorStore } from '@/store/editor'
import notice from '@/services/notification'
import importIconUrl from '@/assets/icons/import_file.svg?url'

const { t } = useI18n()
const editor = useEditorStore()
const extensions = ['.md', '.html', '.docx', '.tex', '.wiki']
const dragging = ref(false)
const opening = ref('')
let queue = Promise.resolve()

const isDocumentDrop = (transfer: DataTransfer): boolean =>
  transfer.types.includes('Files') &&
  !(transfer.items.length === 1 && transfer.items[0]?.type.startsWith('image/'))

const dragOverHandler = (event: DragEvent) => {
  const transfer = event.dataTransfer
  if (!transfer?.types.length) return
  if (isDocumentDrop(transfer)) {
    event.preventDefault()
    transfer.dropEffect = 'copy'
    dragging.value = true
  } else if (
    editor.currentFile?.readOnly &&
    event.target instanceof Element &&
    event.target.closest('.mu-editor')
  ) {
    event.preventDefault()
    event.stopPropagation()
  } else if (transfer.types.includes('Files')) {
    transfer.dropEffect = 'copy'
  } else if (!transfer.types.includes('text/uri-list')) {
    event.stopPropagation()
    transfer.dropEffect = 'none'
  }
}

const dragLeaveHandler = (event: DragEvent) => {
  if (!event.relatedTarget) dragging.value = false
}

// Let Chromium commit the spinner before synchronous Markdown rendering starts.
// Background windows may stop receiving animation frames.
const afterPaint = (): Promise<void> => new Promise(resolve => {
  const frame = requestAnimationFrame(() => {
    clearTimeout(fallback)
    setTimeout(resolve, 0)
  })
  const fallback = setTimeout(() => {
    cancelAnimationFrame(frame)
    resolve()
  }, 100)
})

const openFiles = async(paths: string[], name: string) => {
  opening.value = name
  try {
    await afterPaint()
    const failed = await window.electron.ipcRenderer.invoke('mt::window::drop', paths)
    if (failed.length) {
      void notice.notify({
        title: t('import.failed'),
        message: escapeHTML(failed.join(', ')),
        type: 'error'
      })
    }
    await afterPaint()
  } catch (error) {
    console.error('Failed to open dropped files', error)
    void notice.notify({ title: t('import.failed'), message: escapeHTML(name), type: 'error' })
  } finally {
    opening.value = ''
  }
}

const dropHandler = (event: DragEvent) => {
  dragging.value = false
  const transfer = event.dataTransfer
  if (!transfer || !isDocumentDrop(transfer)) return
  event.preventDefault()
  event.stopPropagation()

  // Chromium revokes access to dropped files once this event returns.
  const files = transfer.files.length
    ? Array.from(transfer.files)
    : Array.from(transfer.items, item => item.getAsFile()).filter((file): file is File => !!file)
  const paths = files.map(file => window.electron.webUtils.getPathForFile(file)).filter(Boolean)
  if (!paths.length) return
  const name = files.map(file => file.name).join(', ')
  queue = queue.then(() => openFiles(paths, name))
}

onMounted(() => {
  window.addEventListener('dragover', dragOverHandler)
  window.addEventListener('dragleave', dragLeaveHandler)
  window.addEventListener('dragend', dragLeaveHandler)
  window.addEventListener('drop', dropHandler, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('dragover', dragOverHandler)
  window.removeEventListener('dragleave', dragLeaveHandler)
  window.removeEventListener('dragend', dragLeaveHandler)
  window.removeEventListener('drop', dropHandler, true)
})
</script>

<style scoped>
.import-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: grid;
  place-items: center;
  pointer-events: none;
  background: rgb(0 0 0 / 18%);
  user-select: none;
}
.import-overlay.loading {
  background: rgb(0 0 0 / 7%);
}
.import-card {
  color: var(--editorColor);
  background: var(--floatBgColor);
  box-shadow: var(--floatShadow);
  border: 1px solid var(--editorColor10);
  border-radius: 12px;
  font-size: 14px;
  max-width: 80vw;
}
.import-progress {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 24px;
}
.import-details {
  min-width: 0;
}
.import-name {
  max-width: 320px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--editorColor60);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.import-spinner {
  flex: none;
  width: 28px;
  height: 28px;
  border: 3px solid var(--themeColor20);
  border-top-color: var(--themeColor);
  border-radius: 50%;
  will-change: transform;
  animation: import-spin 0.8s linear infinite;
}
@keyframes import-spin {
  to { transform: rotate(360deg); }
}
.drop-container {
  text-align: center;
  padding: 32px;
  outline: 1px dashed var(--themeColor);
  outline-offset: -9px;
}
.drop-container img {
  display: block;
  width: 44px;
  margin: 0 auto 16px;
}
.drop-container p {
  margin: 6px 0 20px;
  color: var(--editorColor60);
}
.file-list {
  display: flex;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
}
.file-list span {
  padding: 4px 8px;
  border-radius: 4px;
  background: var(--themeColor10);
}
</style>
