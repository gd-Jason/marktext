import { describe, expect, it, vi } from 'vitest'
import { mapScroll } from '@/components/splitMode/syncScroll'
import { headingIndexAtLine } from '@/util/sourceModeToc'

describe('split view scroll mapping', () => {
  const height = (line: number) => line * 20
  const headings = [{ line: 10, top: 900 }, { line: 50, top: 1100 }]

  it('interpolates between shared headings and the last reachable scroll positions', () => {
    expect(mapScroll(headings, [800, 1200], height, 200, false)).toBe(900)
    expect(mapScroll(headings, [800, 1200], height, 100, false)).toBe(450)
    expect(mapScroll(headings, [800, 1200], height, 1050, true)).toBe(500)
    expect(mapScroll(headings, [800, 1200], height, 800, false)).toBe(1200)
    expect(mapScroll(headings, [800, 1200], height, 1200, true)).toBe(800)
  })

  it('supports documents without headings and non-scrolling panes', () => {
    expect(mapScroll([], [500, 800], height, 125, false)).toBe(200)
    expect(mapScroll([], [0, 800], height, 400, true)).toBe(0)
    expect(mapScroll([], [500, 0], height, 125, false)).toBe(0)
    expect(mapScroll([], [0, 0], height, 0, true)).toBe(0)
  })

  it('resolves live line heights with logarithmic lookups even near the end', () => {
    const many = Array.from({ length: 4096 }, (_, line) => ({ line, top: line * 30 }))
    const measure = vi.fn(height)
    expect(mapScroll(many, [100000, 150000], measure, 80000, false)).toBe(120000)
    expect(measure.mock.calls.length).toBeLessThanOrEqual(13)
    expect(mapScroll(many, [100000, 150000], line => line * 22, 120000, true)).toBe(88000)
  })

  it('keeps the active heading bounded by the current outline during an edit', () => {
    expect(headingIndexAtLine([2, 8, 20], 1, 3)).toBe(-1)
    expect(headingIndexAtLine([2, 8, 20], 8, 3)).toBe(1)
    expect(headingIndexAtLine([2, 8, 20], 22, 2)).toBe(1)
    expect(headingIndexAtLine([], 15, 3)).toBe(-1)
  })
})
