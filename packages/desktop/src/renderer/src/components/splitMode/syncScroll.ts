import type CodeMirror from 'codemirror'
import { getMarkdownHeadingLines } from '@/util/sourceModeToc'
import { TOP_LEVEL_HEADINGS_SELECTOR } from '@/util/tocNavigation'

type Heading = { line: number; top: number }
type Position = [source: number, preview: number]

// CodeMirror refines wrapped line heights as they enter the viewport.
// Resolve only the anchors needed for this scroll against its live line tree.
export const mapScroll = (
  headings: Heading[],
  end: Position,
  heightAtLine: (line: number) => number,
  top: number,
  reverse: boolean
): number => {
  const from = reverse ? 1 : 0
  const to = reverse ? 0 : 1
  if (top <= 0 || end[from] <= 0 || end[to] <= 0) return 0
  if (top >= end[from]) return end[to]

  let start: Position = [0, 0]
  let stop = end
  let low = 0
  let high = headings.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    const heading = headings[mid]
    const point: Position = [heightAtLine(heading.line), heading.top]
    if (point[0] >= end[0] || point[1] >= end[1]) {
      high = mid
    } else if (point[from] <= top) {
      start = point
      low = mid + 1
    } else {
      stop = point
      high = mid
    }
  }
  return start[to] + ((top - start[from]) / (stop[from] - start[from])) * (stop[to] - start[to])
}

const measure = (lines: number[], preview: HTMLElement): Heading[] => {
  const headings = preview.querySelectorAll(TOP_LEVEL_HEADINGS_SELECTOR)
  if (lines.length !== headings.length) return []
  const origin = preview.getBoundingClientRect().top - preview.scrollTop
  const result: Heading[] = []
  headings.forEach((heading, index) => {
    const top = heading.getBoundingClientRect().top - origin
    if (top > (result.at(-1)?.top ?? 0)) result.push({ line: lines[index], top })
  })
  return result
}

export const syncScroll = (cm: CodeMirror.Editor, preview: HTMLElement) => {
  const source = cm.getScrollerElement()
  const heightAtLine = (line: number) => cm.heightAtLine(line, 'local')
  let headings: Heading[] = []
  let lines: number[] = []
  let frame = 0
  let layoutDirty = false
  let driver = source

  // Ignore the asynchronous echo of a programmatic scroll, but allow the
  // user to take over the other pane immediately, even within the same frame.
  const pending = new WeakMap<HTMLElement, number>()
  const flush = () => {
    frame = 0
    if (layoutDirty) {
      headings = measure(lines, preview)
      layoutDirty = false
    }
    const target = driver === source ? preview : source
    const end: Position = [
      source.scrollHeight - source.clientHeight,
      preview.scrollHeight - preview.clientHeight
    ]
    if (end[0] <= 0 || end[1] <= 0) return
    const top = mapScroll(headings, end, heightAtLine, driver.scrollTop, driver === preview)
    if (Math.abs(top - target.scrollTop) < 0.5) return
    target.scrollTop = top
    pending.set(target, target.scrollTop)
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }
  const onScroll = (event: Event) => {
    const pane = event.currentTarget as HTMLElement
    const expected = pending.get(pane)
    pending.delete(pane)
    if (expected === pane.scrollTop) return
    driver = pane
    schedule()
  }
  const resize = () => {
    layoutDirty = true
    schedule()
  }
  const refresh = (markdown: string) => {
    driver = source
    lines = getMarkdownHeadingLines(markdown)
    resize()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(source)
  observer.observe(preview)
  if (preview.firstElementChild) observer.observe(preview.firstElementChild)
  source.addEventListener('scroll', onScroll, { passive: true })
  preview.addEventListener('scroll', onScroll, { passive: true })
  return {
    refresh,
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      source.removeEventListener('scroll', onScroll)
      preview.removeEventListener('scroll', onScroll)
    }
  }
}
