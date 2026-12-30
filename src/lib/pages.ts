import type { PaginatedResponse } from '../types'

/** The longest page the platform hands out. */
const PAGE_SIZE = 200

/** Reads a list of the platform to its end. An item that moves on to the next page meanwhile is taken once. */
export async function readEveryPage<Item extends { id: string }>(
  readPage: (page: { limit: number; offset: number }) => Promise<PaginatedResponse<Item>>
): Promise<Item[]> {
  const found = new Map<string, Item>()
  let offset = 0
  let total = Infinity
  while (offset < total) {
    const page = await readPage({ limit: PAGE_SIZE, offset })
    if (page.items.length === 0) break
    for (const item of page.items) found.set(item.id, item)
    offset += page.items.length
    total = page.total
  }
  return [...found.values()]
}
