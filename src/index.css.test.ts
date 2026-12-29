import postcss from 'postcss'
import { describe, expect, it } from 'vitest'
import stylesheet from './index.css?raw'

const css = postcss.parse(stylesheet)

/** The colours a theme ends up with: the light values, with the dark ones on top. */
function themeColours(theme: 'light' | 'dark'): Record<string, string> {
  const colours: Record<string, string> = {}
  for (const selector of theme === 'dark' ? [':root', '.dark'] : [':root']) {
    css.walkRules(selector, (rule) => {
      rule.walkDecls(/^--color-/, (declaration) => {
        colours[declaration.prop.replace('--color-', '')] = declaration.value
      })
    })
  }
  return colours
}

/** WCAG 2 relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(one: string, other: string): number {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((a, b) => a - b)
  return (lighter + 0.05) / (darker + 0.05)
}

const TEXTS = ['text-primary', 'text-secondary', 'text-muted']
const GROUNDS = ['canvas', 'bg', 'surface', 'surface-muted', 'accent-light']

describe.each(['light', 'dark'] as const)('text in the %s theme', (theme) => {
  const colours = themeColours(theme)

  it.each(TEXTS)('%s is readable on every ground', (text) => {
    const tooFaint = GROUNDS.map((ground) => ({ ground, ratio: contrast(colours[text], colours[ground]) })).filter(
      ({ ratio }) => ratio < 4.5
    )
    expect(tooFaint).toEqual([])
  })
})

/** The colour token a shared class writes its text in, e.g. `.form-error` → `danger-fg`. */
function textColourOf(selector: string): string | undefined {
  let token: string | undefined
  css.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return
    rule.walkDecls('color', (declaration) => {
      token = declaration.value.replace(/^var\(--color-(.+)\)$/, '$1')
    })
  })
  return token
}

describe.each(['light', 'dark'] as const)('shared class in the %s theme', (theme) => {
  const colours = themeColours(theme)

  it.each([
    ['.input::placeholder', 'surface'],
    ['.textarea::placeholder', 'surface'],
    ['.form-error', 'surface'],
    ['.btn-danger', 'danger-bg'],
    ['.note-warning', 'warning-bg'],
    ['.note-bad', 'bad-bg'],
    ['.tab', 'canvas'],
    ['.tab-count', 'bg'],
  ])('%s is readable on %s', (selector, ground) => {
    const token = textColourOf(selector)
    expect(token, `${selector} sets no text colour`).toBeDefined()
    expect(contrast(colours[token!], colours[ground])).toBeGreaterThanOrEqual(4.5)
  })
})

describe.each(['light', 'dark'] as const)('status family in the %s theme', (theme) => {
  const colours = themeColours(theme)

  it.each(['good', 'warning', 'bad', 'quiet', 'running'])('%s is readable on its own ground', (family) => {
    expect(colours).toHaveProperty(`${family}-fg`)
    expect(colours).toHaveProperty(`${family}-bg`)
    expect(contrast(colours[`${family}-fg`], colours[`${family}-bg`])).toBeGreaterThanOrEqual(4.5)
  })
})

describe.each(['light', 'dark'] as const)('changed code in the %s theme', (theme) => {
  const colours = themeColours(theme)

  it.each([
    ['text-primary', 'good-bg'],
    ['text-secondary', 'good-bg'],
    ['good-fg', 'surface-muted'],
    ['text-primary', 'bad-bg'],
    ['text-secondary', 'bad-bg'],
    ['bad-fg', 'surface-muted'],
  ])('%s is readable on %s', (text, ground) => {
    expect(contrast(colours[text], colours[ground])).toBeGreaterThanOrEqual(4.5)
  })
})

describe('raw log', () => {
  // It is dark in both themes, so it borrows the dark theme's texts.
  it.each(TEXTS)('%s is readable on it', (text) => {
    expect(contrast(themeColours('dark')[text], '#0F0F0E')).toBeGreaterThanOrEqual(4.5)
  })
})

describe('text size', () => {
  it('is never set below 12 pixels', () => {
    const tooSmall: string[] = []
    css.walkDecls('font-size', (declaration) => {
      if (declaration.value.endsWith('px') && parseFloat(declaration.value) < 12) {
        tooSmall.push(`${(declaration.parent as postcss.Rule).selector}: ${declaration.value}`)
      }
    })
    expect(tooSmall).toEqual([])
  })
})
