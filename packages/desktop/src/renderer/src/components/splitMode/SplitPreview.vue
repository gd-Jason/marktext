<template>
  <div
    class="split-preview"
    :style="{ flexBasis: (100 - sourcePercent) + '%' }"
    :dir="textDirection"
  >
    <div
      class="split-divider"
      :class="{ 'is-resizing': dragging }"
      role="separator"
      aria-orientation="vertical"
      :aria-label="t('menu.view.splitMode')"
      :aria-valuemin="25"
      :aria-valuemax="75"
      :aria-valuenow="sourcePercent"
      tabindex="0"
      @pointerdown.prevent="startResize"
      @pointermove="resize"
      @lostpointercapture="dragging = false"
      @dblclick="sourcePercent = 50"
      @keydown.left.prevent="setWidth(sourcePercent - 5)"
      @keydown.right.prevent="setWidth(sourcePercent + 5)"
      @keydown.home.prevent="setWidth(25)"
      @keydown.end.prevent="setWidth(75)"
    />
    <div
      ref="host"
      class="split-reading"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type CodeMirror from 'codemirror'
import { Muya } from '@muyajs/core'
import { usePreferencesStore } from '@/store/preferences'
import { useEditorStore } from '@/store/editor'
import { documentOptions } from '../editorWithTabs/documentOptions'
import { syncScroll } from './syncScroll'

const props = defineProps<{
  source: CodeMirror.Editor
  textDirection: string
}>()

const emit = defineEmits<{ ready: [reader: Muya] }>()
const { t } = useI18n()
const preferences = usePreferencesStore()
const editor = useEditorStore()
const host = ref<HTMLElement | null>(null)
const sourcePercent = ref(50)
const dragging = ref(false)
let reader: Muya | undefined
let scroll: ReturnType<typeof syncScroll> | undefined
let timer: ReturnType<typeof setTimeout> | undefined

const setWidth = (percent: number) => {
  sourcePercent.value = Math.round(Math.min(75, Math.max(25, percent)))
}

const startResize = (event: PointerEvent) => {
  if (event.button !== 0) return
  const divider = event.currentTarget as HTMLElement
  divider.setPointerCapture(event.pointerId)
  dragging.value = true
}

const resize = (event: PointerEvent) => {
  if (!dragging.value) return
  const body = host.value?.closest('.document-body')?.getBoundingClientRect()
  if (body?.width) setWidth(((event.clientX - body.left) / body.width) * 100)
}

const render = () => {
  clearTimeout(timer)
  timer = undefined
  if (!reader) return
  const markdown = props.source.getValue()
  reader.setContent(markdown)
  editor.REFRESH_TOC(reader.getTOC())
  scroll?.refresh(markdown)
}

const scheduleRender = () => {
  // Read the latest buffer when the timer fires, even during continuous typing.
  if (!timer) timer = setTimeout(render, 60)
}

watch(() => editor.currentFile?.id, render, { flush: 'post' })
watch(() => documentOptions(preferences), (options, previous) => {
  if (!reader) return
  reader.setOptions(options)
  if (options.locale && options.locale !== previous.locale) reader.locale(options.locale)
  render()
})

onMounted(() => {
  if (!host.value) return
  // The editing engine keeps its pre-source undo boundary until CodeMirror unmounts.
  // This second instance never publishes edits or owns a document history.
  const markdown = props.source.getValue()
  reader = new Muya(host.value.appendChild(document.createElement('div')), {
    ...documentOptions(preferences),
    documentId: () => editor.currentFile?.pathname || editor.currentFile?.id || '',
    readOnly: true,
    spellcheckEnabled: false,
    markdown
  })
  reader.init({ focus: false, plugins: false })
  emit('ready', reader)
  editor.REFRESH_TOC(reader.getTOC())
  scroll = syncScroll(props.source, reader.domNode)
  scroll.refresh(markdown)
  props.source.on('changes', scheduleRender)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  props.source.off('changes', scheduleRender)
  scroll?.destroy()
  reader?.destroy()
})
</script>

<style scoped>
.split-preview {
  position: relative;
  height: 100%;
  min-width: 0;
  flex-shrink: 0;
  background: var(--editorBgColor);
  color: var(--editorColor);
}
.split-reading,
.split-reading :deep(.mu-editor) {
  height: 100%;
}
.split-reading :deep(.mu-editor) {
  overflow: auto;
  overflow-anchor: none;
  overscroll-behavior: contain;
  background: var(--editorBgColor);
  contain: layout paint;
  will-change: scroll-position;
}
.split-reading :deep(.mu-container) {
  padding: 20px clamp(16px, 3cqw, 44px) 32px;
  max-width: none;
}
.split-reading :deep(.mu-container > *) {
  isolation: isolate;
}
.split-reading :deep(.mu-container > :first-child) {
  margin-top: 0;
}
.split-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -4px;
  width: 9px;
  z-index: 1;
  cursor: col-resize;
  touch-action: none;
  outline: none;
}
.split-divider::after {
  content: '';
  position: absolute;
  inset: 0 3px;
  background: var(--editorColor10);
}
.split-divider::before {
  content: '';
  position: absolute;
  inset: 50% 3px auto;
  transform: translateY(-50%);
  height: 36px;
  border-radius: 2px;
  background: var(--editorColor30);
  z-index: 1;
}
.split-divider:is(:hover, :focus-visible, .is-resizing)::after {
  background: var(--focusColor);
}
</style>
