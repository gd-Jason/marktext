import type CodeMirror from 'codemirror'

const marks: Record<string, [string, string]> = {
  strong: ['**', '**'],
  em: ['*', '*'],
  u: ['<u>', '</u>'],
  del: ['~~', '~~'],
  mark: ['<mark>', '</mark>'],
  sup: ['<sup>', '</sup>'],
  sub: ['<sub>', '</sub>'],
  inline_code: ['`', '`'],
  inline_math: ['$', '$']
}

type Position = CodeMirror.Position
type Editor = CodeMirror.Editor

const replace = (cm: Editor, from: Position, to: Position, text: string, start: number, end = start) => {
  const offset = cm.indexFromPos(from)
  cm.operation(() => {
    cm.replaceRange(text, from, to, 'quickBar')
    cm.setSelection(cm.posFromIndex(offset + start), cm.posFromIndex(offset + end))
  })
}

const surrounds = (cm: Editor, from: Position, to: Position, left: string, right: string) => {
  const before = cm.getLine(from.line).slice(0, from.ch)
  const after = cm.getLine(to.line).slice(to.ch)
  if (!before.endsWith(left) || !after.startsWith(right)) return false
  // A pair of stars on each side is bold, not an italic selection.
  if (left === '*') return !before.endsWith('**') || before.endsWith('***')
  return true
}

const format = (cm: Editor, action: string, from: Position, to: Position) => {
  const value = cm.getRange(from, to)
  const text = value.trim() || value
  if (text && text !== value) {
    const start = cm.indexFromPos(from) + value.indexOf(text)
    from = cm.posFromIndex(start)
    to = cm.posFromIndex(start + text.length)
  }
  if (action === 'link' || action === 'image') {
    const prefix = action === 'image' ? '![' : '['
    replace(cm, from, to, prefix + text + ']()', prefix.length + text.length + (text ? 2 : 0))
    return
  }
  if (action === 'clear') {
    let start = from
    let end = to
    for (;;) {
      const match = Object.values(marks).find(([l, r]) => surrounds(cm, start, end, l, r))
      if (!match) break
      start = { line: start.line, ch: start.ch - match[0].length }
      end = { line: end.line, ch: end.ch + match[1].length }
    }
    const plain = text.replace(/<((?:u|mark|sup|sub))>(.*?)<\/\1>/gi, '$2')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|~~|\*|`|\$)(\S(?:.*?\S)?)\1/g, '$2')
    if (plain !== text || start !== from) replace(cm, start, end, plain, 0, plain.length)
    return
  }
  const [left, right] = marks[action]
  if (surrounds(cm, from, to, left, right)) {
    replace(cm, { ...from, ch: from.ch - left.length }, { ...to, ch: to.ch + right.length }, text, 0, text.length)
  } else if (
    text.length >= left.length + right.length && text.startsWith(left) && text.endsWith(right) &&
    !(action === 'em' && text.startsWith('**') && !text.startsWith('***')) &&
    !text.slice(left.length, -right.length).includes(right)
  ) {
    const plain = text.slice(left.length, -right.length)
    replace(cm, from, to, plain, 0, plain.length)
  } else {
    replace(cm, from, to, left + text + right, left.length, left.length + text.length)
  }
}

const listMarker = /^(?:[-+*](?: +\[[ xX]\])?|\d+[.)]) +/
const headingMarker = /^#{1,6} +/

export const formatLines = (lines: string[], action: string): string[] => {
  const heading = /^heading ([1-6])$/.exec(action)
  const marker = heading ? '#'.repeat(Number(heading[1])) + ' ' : ''
  const isActive = (body: string) => {
    if (marker) return body.startsWith(marker)
    if (action === 'ul-task') return /^[-+*] +\[[ xX]\] /.test(body)
    if (action === 'ul-bullet') return /^[-+*] +(?!\[[ xX]\] )/.test(body)
    if (action === 'ol-order') return /^\d+[.)] /.test(body)
    return action === 'blockquote' && /^> ?/.test(body)
  }
  const remove = lines.every(line => isActive(line.trimStart()))
  return lines.map((line, index) => {
    const body = line.trimStart()
    const indent = line.slice(0, line.length - body.length)
    if (lines.length > 1 && !body) return line
    if (marker) return indent + (remove ? '' : marker) + body.replace(headingMarker, '')
    if (action === 'paragraph') return indent + body.replace(headingMarker, '').replace(/^> ?/, '').replace(listMarker, '')
    if (action === 'blockquote') return remove ? indent + body.replace(/^> ?/, '') : indent + '> ' + body
    if (action === 'upgrade heading' || action === 'degrade heading') {
      const level = body.match(/^#+(?= )/)?.[0].length ?? 0
      const next = Math.max(0, Math.min(6, level + (action === 'upgrade heading' ? -1 : 1)))
      return indent + (next ? '#'.repeat(next) + ' ' : '') + body.replace(headingMarker, '')
    }
    if (!['ul-bullet', 'ul-task', 'ol-order'].includes(action)) return line
    const prefix = action === 'ol-order' ? (index + 1) + '. ' : action === 'ul-task' ? '- [ ] ' : '- '
    return indent + (remove ? '' : prefix) + body.replace(listMarker, '')
  })
}

const fences: Record<string, string> = { pre: '```', mathblock: '$$', html: '<div>' }

export const applySourceAction = (cm: Editor, action: string) => {
  cm.focus()
  const from = cm.getCursor('from')
  const to = cm.getCursor('to')
  if (marks[action] || ['clear', 'link', 'image'].includes(action)) {
    format(cm, action, from, to)
    return
  }

  if (action === 'front-matter') {
    const start = { line: 0, ch: 0 }
    if (cm.getLine(0) !== '---') replace(cm, start, start, '---\n\n---\n\n', 4)
    return
  }

  if (action === 'table' || action === 'hr') {
    const last = { line: to.line, ch: cm.getLine(to.line).length }
    const prefix = last.ch ? '\n\n' : ''
    const block = action === 'hr' ? '---\n\n' : '|  |  |  |\n| --- | --- | --- |\n|  |  |  |\n\n'
    replace(cm, last, last, prefix + block, prefix.length + (action === 'hr' ? block.length : 2))
    return
  }

  const start = { line: from.line, ch: 0 }
  const lastLine = to.ch === 0 && to.line > from.line ? to.line - 1 : to.line
  const end = { line: lastLine, ch: cm.getLine(lastLine).length }
  const text = cm.getRange(start, end)
  const fence = fences[action]
  if (fence) {
    const close = action === 'html' ? '</div>' : fence
    replace(cm, start, end, fence + '\n' + text + '\n' + close, fence.length + 1, fence.length + 1 + text.length)
    return
  }
  const result = formatLines(text.split('\n'), action).join('\n')
  if (result === text) return
  const caret = Math.max(0, from.ch + result.length - text.length)
  if (cm.somethingSelected()) replace(cm, start, end, result, 0, result.length)
  else replace(cm, start, end, result, caret)
}
