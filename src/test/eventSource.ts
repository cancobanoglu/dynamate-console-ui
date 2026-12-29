import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Stands in for the browser's EventSource — the live-log boundary of the console. */
export class FakeEventSource {
  static instances: FakeEventSource[] = []
  readonly url: string
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  close() {
    this.closed = true
  }

  open() {
    act(() => this.onopen?.())
  }

  emit(...payloads: unknown[]) {
    act(() => payloads.forEach((payload) => this.onmessage?.({ data: JSON.stringify(payload) })))
  }

  fail() {
    act(() => this.onerror?.())
  }

  static latest() {
    return FakeEventSource.instances.at(-1)!
  }

  static open() {
    return FakeEventSource.instances.filter((source) => !source.closed)
  }
}

/** Call in `beforeEach`; undo with `vi.unstubAllGlobals()`. */
export function stubEventSource() {
  FakeEventSource.instances = []
  vi.stubGlobal('EventSource', FakeEventSource)
}
