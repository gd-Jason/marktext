import { describe, expect, it } from 'vitest'
import { formatLines } from '@/components/quickBar/sourceActions'
import { groups } from '@/components/quickBar/tools'

describe('quick bar', () => {
  it('exposes every inline formatting action without duplicate buttons', () => {
    const tools = groups.flat()
    expect(new Set(tools.map(tool => tool.action)).size).toBe(tools.length)
    expect(tools.filter(tool => tool.command.startsWith('format.')).map(tool => tool.action).sort())
      .toEqual(['strong', 'em', 'u', 'mark', 'del', 'sup', 'sub', 'inline_math', 'inline_code', 'link', 'image', 'clear'].sort())
  })

  it('changes heading levels and toggles them without stacking markers', () => {
    expect(formatLines(['## 标题'], 'heading 3')).toEqual(['### 标题'])
    expect(formatLines(['### 标题'], 'heading 3')).toEqual(['标题'])
    expect(formatLines(['#### 标题'], 'paragraph')).toEqual(['标题'])
    expect(formatLines(['## 标题'], 'upgrade heading')).toEqual(['# 标题'])
  })

  it('converts multi-line lists, preserving indentation and blank lines', () => {
    const lines = ['one', '  two']
    const tasks = formatLines(lines, 'ul-task')
    expect(tasks).toEqual(['- [ ] one', '  - [ ] two'])
    expect(formatLines(tasks, 'ul-task')).toEqual(lines)
    expect(formatLines(['- [x] one', '- [ ] two'], 'ol-order')).toEqual(['1. one', '2. two'])
    expect(formatLines(['1. one', '', '2. two'], 'ul-bullet')).toEqual(['- one', '', '- two'])
    expect(formatLines(['', 'content'], 'blockquote')).toEqual(['', '> content'])
    expect(formatLines([''], 'blockquote')).toEqual(['> '])
    expect(formatLines(['> text'], 'blockquote')).toEqual(['text'])
  })
})
