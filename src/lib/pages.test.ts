import { describe, expect, it, vi } from 'vitest'
import type { PaginatedResponse } from '../types'
import { readEveryPage } from './pages'

type Item = { id: string }

function numbered(from: number, until: number): Item[] {
  return Array.from({ length: until - from }, (_, i) => ({ id: `t-${from + i}` }))
}

function listOf(items: Item[]) {
  return vi.fn(
    async ({ limit, offset }: { limit: number; offset: number }): Promise<PaginatedResponse<Item>> => ({
      items: items.slice(offset, offset + limit),
      total: items.length,
    })
  )
}

describe('readEveryPage', () => {
  it('asks once when the first page holds the whole list', async () => {
    const readPage = listOf(numbered(0, 3))

    expect(await readEveryPage(readPage)).toEqual(numbered(0, 3))
    expect(readPage).toHaveBeenCalledOnce()
  })

  it('reads a list longer than a page to its end', async () => {
    const readPage = listOf(numbered(0, 450))

    expect(await readEveryPage(readPage)).toEqual(numbered(0, 450))
    expect(readPage.mock.calls.map(([page]) => page)).toEqual([
      { limit: 200, offset: 0 },
      { limit: 200, offset: 200 },
      { limit: 200, offset: 400 },
    ])
  })

  it('takes an item once when a new one moved it on to the next page meanwhile', async () => {
    const readPage = vi
      .fn()
      .mockResolvedValueOnce({ items: numbered(0, 200), total: 201 })
      .mockResolvedValueOnce({ items: numbered(199, 201), total: 202 })

    expect(await readEveryPage(readPage)).toEqual(numbered(0, 201))
  })

  it('stops at an empty page, whatever total was promised', async () => {
    const readPage = vi
      .fn()
      .mockResolvedValueOnce({ items: numbered(0, 200), total: 300 })
      .mockResolvedValueOnce({ items: [], total: 300 })

    expect(await readEveryPage(readPage)).toEqual(numbered(0, 200))
  })
})
