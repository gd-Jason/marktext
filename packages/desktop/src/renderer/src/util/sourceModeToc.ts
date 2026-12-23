import type CodeMirror from 'codemirror'

type ISourceEditor = Pick<CodeMirror.Editor, 'setCursor' | 'heightAtLine'>

// Keep the cursor from competing with the animation. The caller supplies
// the active scroller, which differs between source-only and split views.
export function scrollSourceEditorToLine(
  editor: ISourceEditor,
  line: number,
  scrollContainer: HTMLElement | null | undefined
): void {
  // `ch` is a positional filler: CodeMirror ignores it when `pos` is an object.
  editor.setCursor({ line, ch: 0 }, undefined, { scroll: false })

  if (!scrollContainer) return
  const top = editor.heightAtLine(line, 'local')
  scrollContainer.scrollTo({ top, behavior: 'smooth' })
}

/**
 * Find the 0-based line number of the `headingIndex`-th markdown heading
 * (ATX `# foo` or setext `foo\n===`) in document order, skipping fenced code
 * blocks. Returns -1 when not found.
 *
 * Used by Source Code mode to resolve a TOC entry (whose order matches the
 * document heading order muya builds the TOC from) to a CodeMirror line.
 */
export function findMarkdownHeadingLine(markdown: string, headingIndex: number): number {
  return getMarkdownHeadingLines(markdown)[headingIndex] ?? -1
}

export function getMarkdownHeadingLines(markdown: string): number[] {
  const result: number[] = []
  const lines = markdown.split(/\r\n|[\r\n]/)
  let fence: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      if (fence === null) fence = marker
      else if (marker === fence) fence = null
      continue
    }
    if (fence !== null) continue

    if (/^ {0,3}#{1,6}(?:[ \t]|$)/.test(line)) {
      result.push(i)
      continue
    }

    const next = lines[i + 1]
    if (line.trim() !== '' && next !== undefined && /^ {0,3}(?:=+|-+)\s*$/.test(next)) {
      result.push(i)
      i++ // consume the underline line
    }
  }

  return result
}

export function headingIndexAtLine(lines: number[], line: number, tocLength: number): number {
  let low = 0
  let high = Math.min(lines.length, tocLength)
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (lines[mid] <= line) low = mid + 1
    else high = mid
  }
  return low - 1
}
