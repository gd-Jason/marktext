<template>
  <div
    v-if="!editor.currentFile?.readOnly"
    class="quick-bar"
    role="toolbar"
    :aria-label="t('menu.view.quickBar')"
    @mousedown.prevent
    @keydown="navigate"
  >
    <div
      v-for="group in groups"
      :key="group[0].action"
      class="quick-group"
    >
      <icon-tooltip
        v-for="tool in group"
        :key="tool.action"
        :content="tooltip(tool)"
      >
        <button
          type="button"
          :data-action="tool.action"
          :aria-label="tooltip(tool)"
          :aria-pressed="pressed(tool)"
          :disabled="disabled(tool)"
          :tabindex="tool.action === 'save' ? 0 : -1"
          @click="run(tool)"
        >
          <svg
            v-if="tool.icon.startsWith('M')"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path :d="tool.icon" />
          </svg>
          <span
            v-else
            aria-hidden="true"
          >{{ tool.icon }}</span>
        </button>
      </icon-tooltip>
    </div>
    <div class="quick-group">
      <icon-tooltip :content="t('menu.view.quickBarMore')">
        <span>
          <button
            type="button"
            data-action="more"
            aria-haspopup="menu"
            :aria-label="t('menu.view.quickBarMore')"
            tabindex="-1"
            @click="openMore"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M4 12h.1M12 12h.1M20 12h.1" />
            </svg>
          </button>
        </span>
      </icon-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type CodeMirror from 'codemirror'
import IconTooltip from '@/components/iconTooltip/index.vue'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import { useCommandCenterStore } from '@/store/commandCenter'
import { popupContextMenu, type ContextMenuItem } from '@/contextMenu/popupMenu'
import { acceleratorToLabel } from '@/util/accelerator'
import { isMac } from '@/util'
import bus from '@/bus'
import { groups, extraParagraphs, type Tool } from './tools'
import { applySourceAction } from './sourceActions'

const props = defineProps<{ source?: CodeMirror.Editor | null; sourceMode: boolean }>()
const editor = useEditorStore()
const preferences = usePreferencesStore()
const commands = useCommandCenterStore()
const { t } = useI18n()

const tooltip = (tool: Tool) => {
  const key = props.sourceMode && /^(format|paragraph)\./.test(tool.command)
    ? undefined
    : commands.getAccelerator(tool.command)
  return key ? t(tool.label) + '  ' + acceleratorToLabel(key, isMac) : t(tool.label)
}

const pressed = (tool: Tool) => {
  if (!tool.active || tool.action === 'clear' || props.sourceMode) return undefined
  const state = tool.command.startsWith('format.') ? editor.selectionFormats : editor.selectionMenu?.affiliation
  return !!state?.[tool.active]
}

const disabled = (tool: Tool) => {
  const { action, command } = tool
  if (!editor.currentFile || editor.currentFile.modeChanging || editor.currentFile.readOnly) return true
  if (action === 'mathblock' && !preferences.texMathDollars) return true
  if (props.sourceMode) return !props.source
  const state = editor.selectionMenu
  if (!state) return false
  if (command.startsWith('format.')) {
    return (state.isCodeFences && !state.isTable) || (state.isMultiline && ['image', 'link'].includes(action))
  }
  if (!command.startsWith('paragraph.')) return false
  if (state.isDisabled) return true
  if (state.isCodeFences) return action !== 'pre' || !state.isCodeContent
  if (action === 'front-matter' && state.hasFrontMatter) return true
  if (action === 'loose-list-item') {
    const { ul, ol, task } = state.affiliation
    return !(ul || ol || task)
  }
  return state.isMultiline && !['pre', 'blockquote', 'ul-bullet', 'ol-order', 'ul-task'].includes(action)
}

const run = (tool: Tool) => {
  if (disabled(tool)) return
  const { action } = tool
  if (action === 'save') {
    bus.emit('mt::editor-ask-file-save')
  } else if (action === 'cut' || action === 'copy' || action === 'paste') {
    window.electron.ipcRenderer.send('mt::win::clipboard-action', action)
  } else if (action === 'undo' || action === 'redo') {
    bus.emit(action, action)
  } else if (props.sourceMode) {
    if (props.source) applySourceAction(props.source, action)
  } else {
    bus.emit(tool.command.startsWith('format.') ? 'format' : 'paragraph', action)
  }
}

const openMore = (event: MouseEvent) => {
  const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const items: ContextMenuItem[] = extraParagraphs
    .filter(tool => !props.sourceMode || tool.action !== 'loose-list-item')
    .map(tool => ({
      label: t(tool.label),
      enabled: !disabled(tool),
      click: () => run(tool)
    }))
  if (preferences.githubAlerts && !props.sourceMode) {
    items.push({
      label: t('menu.paragraph.githubAlerts'),
      enabled: editor.selectionMenu?.canGithubAlerts === true,
      submenu: ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'].map(label => ({
        label,
        click: () => bus.emit('paragraph', 'github-alert ' + label)
      }))
    })
  }
  items.push({ type: 'separator' })
  const edits = props.sourceMode ? ['selectAll'] : [
    'selectAll', 'copyAsRich', 'copyAsHtml', 'pasteAsPlainText',
    'duplicate', 'createParagraph', 'deleteParagraph', 'find', 'replace'
  ]
  for (const action of edits) {
    items.push({ label: t('menu.edit.' + action), click: () => bus.emit(action, action) })
  }
  popupContextMenu(items, { x: Math.round(left), y: Math.round(bottom) })
}

const navigate = (event: KeyboardEvent) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(event.key)) return
  event.preventDefault()
  if (event.key === 'Escape') {
    if (props.sourceMode) props.source?.focus()
    else bus.emit('editor-focus')
    return
  }
  const bar = event.currentTarget as HTMLElement
  const buttons = Array.from(bar.querySelectorAll<HTMLButtonElement>('button:enabled'))
  const current = buttons.indexOf(event.target as HTMLButtonElement)
  const offset = event.key === 'ArrowLeft' ? -1 : 1
  let index = (current + offset + buttons.length) % buttons.length
  if (event.key === 'Home') index = 0
  if (event.key === 'End') index = buttons.length - 1
  buttons[index]?.focus()
}
</script>

<style scoped>
.quick-bar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 3px 0;
  padding: 5px 6px;
  background: var(--editorBgColor);
  border-bottom: 1px solid var(--editorColor10);
  color: var(--editorColor80);
  user-select: none;
}
.quick-group {
  display: flex;
  align-items: center;
  padding: 0 5px;
  gap: 1px;
}
.quick-group + .quick-group {
  position: relative;
  &::before {
    position: absolute;
    content: '';
    left: 0;
    height: 16px;
    width: 1px;
    background: var(--editorColor10);
  }
}
button {
  display: grid;
  place-items: center;
  padding: 0;
  width: 29px;
  height: 28px;
  border: 0;
  border-radius: 5px;
  font: 600 13px/1 system-ui, sans-serif;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
button:enabled:hover {
  background: var(--floatHoverColor);
  color: var(--editorColor);
}
button:enabled:active,
button[aria-pressed='true'] {
  background: var(--themeColor10);
  color: var(--themeColor);
}
button:disabled {
  opacity: 0.35;
  cursor: default;
}
button:focus-visible {
  outline: 2px solid var(--focusColor);
}
svg {
  width: 17px;
  height: 17px;
  stroke: currentColor;
  stroke-width: 1.85;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
}
[data-action='strong'] svg,
[data-action='more'] svg {
  stroke-width: 3.2;
}
[data-action='em'] svg {
  stroke-width: 2.5;
}
[data-action='sub'], [data-action='sup'], [data-action='inline_math'] {
  font: italic 600 16px/1 Georgia, serif;
}
@container (width < 1120px) {
  .quick-group {
    padding: 0 3px;
    gap: 0;
  }
  button {
    width: 26px;
  }
}
</style>
