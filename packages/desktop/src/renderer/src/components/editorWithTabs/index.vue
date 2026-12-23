<template>
  <div
    class="editor-with-tabs"
    :style="{ 'max-width': `calc(100vw - ${effectiveSideBarWidth}px)`, '--editor-min-width': `${MIN_EDITOR_WIDTH}px` }"
  >
    <tabs v-show="showTabBar" />
    <quick-bar
      v-if="showQuickBar"
      :source="sourceCode ? sourceEditor?.getEditor() : null"
      :source-mode="sourceCode"
    />
    <div class="container">
      <document-outline />
      <div
        class="document-body"
        :class="{ 'is-split': sourceCode && splitMode }"
      >
        <editor
          ref="renderedEditor"
          :markdown="markdown"
          :cursor="cursor"
          :text-direction="textDirection"
          :platform="platform"
        />
        <source-code
          v-if="sourceCode"
          ref="sourceEditor"
          v-slot="{ source }"
          :markdown="markdown"
          :muya-index-cursor="muyaIndexCursor"
          :text-direction="textDirection"
        >
          <split-preview
            v-if="splitMode"
            :source="source"
            :text-direction="textDirection"
            @ready="renderedEditor?.bindReadingActions($event)"
          />
        </source-code>
      </div>
    </div>
    <tab-notifications />
  </div>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { MIN_EDITOR_WIDTH } from '@/util/editorLayout'
import { storeToRefs } from 'pinia'
import DocumentOutline from './outline.vue'
import Tabs from './tabs.vue'
import Editor from './editor.vue'
import SourceCode from './sourceCode.vue'
import QuickBar from '../quickBar/index.vue'
import SplitPreview from '../splitMode/SplitPreview.vue'
import TabNotifications from './notifications.vue'

defineProps<{
  markdown: string
  // Tab cursor payloads cross the store boundary as unknown.
  cursor: unknown
  muyaIndexCursor?: unknown
  sourceCode: boolean
  showTabBar: boolean
  textDirection: string
  platform: string
}>()

const sourceEditor = useTemplateRef<InstanceType<typeof SourceCode>>('sourceEditor')
const renderedEditor = useTemplateRef<InstanceType<typeof Editor>>('renderedEditor')
const { splitMode } = storeToRefs(usePreferencesStore())
const { effectiveSideBarWidth, showQuickBar } = storeToRefs(useLayoutStore())
</script>

<style scoped>
.editor-with-tabs {
  position: relative;
  height: 100%;
  flex: 1;
  min-width: 0;
  container-type: inline-size;
  display: flex;
  flex-direction: column;

  overflow: hidden;
  background: var(--editorBgColor);
  & > .container {
    display: flex;
    position: relative;
    min-height: 0;
    flex: 1;
    overflow-x: auto;
    overflow-y: hidden;
  }
}
.document-body {
  flex: 1;
  min-width: var(--editor-min-width);
  container-type: inline-size;
  height: 100%;
  overflow: hidden;
}
.document-body.is-split {
  display: flex;
  & > :deep(.source-code) {
    flex: 1;
    min-width: 0;
    background: var(--editorBgColor);
  }
  & > :deep(.source-code .CodeMirror) {
    margin: 0;
    height: 100%;
    max-width: none;
  }
  & > :deep(.source-code .CodeMirror-lines) {
    padding-block: 20px;
  }
  & > :deep(.editor-wrapper.source) {
    display: none;
  }
}
.container:has(.is-resizing) {
  cursor: col-resize;
  user-select: none;
}
</style>
