import jetbrainsMono from '@fontsource-variable/jetbrains-mono/index.css?raw'
import jetbrainsMonoLicence from '@fontsource-variable/jetbrains-mono/LICENSE?raw'
import plusJakartaSans from '@fontsource-variable/plus-jakarta-sans/index.css?raw'
import plusJakartaSansLicence from '@fontsource-variable/plus-jakarta-sans/LICENSE?raw'
import spaceGrotesk from '@fontsource-variable/space-grotesk/index.css?raw'
import spaceGroteskLicence from '@fontsource-variable/space-grotesk/LICENSE?raw'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'
import page from '../index.html?raw'
import stylesheet from './index.css?raw'

const PACKAGES: Record<string, { stylesheet: string; licence: string }> = {
  'plus-jakarta-sans': { stylesheet: plusJakartaSans, licence: plusJakartaSansLicence },
  'space-grotesk': { stylesheet: spaceGrotesk, licence: spaceGroteskLicence },
  'jetbrains-mono': { stylesheet: jetbrainsMono, licence: jetbrainsMonoLicence },
}

const shippedLicences = import.meta.glob<string>('../public/licenses/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const css = postcss.parse(stylesheet)

interface FontFace {
  family: string
  source: string
  weights: [number, number]
  covers: (letter: string) => boolean
}

function fontFacesIn(packageStylesheet: string): FontFace[] {
  const faces: FontFace[] = []
  postcss.parse(packageStylesheet).walkAtRules('font-face', (rule) => {
    const value: Record<string, string> = {}
    rule.walkDecls((declaration) => {
      value[declaration.prop] = declaration.value
    })
    const [lightest, heaviest] = value['font-weight'].split(' ').map(Number)
    const ranges = value['unicode-range'].split(',').map((range) => {
      const [first, last = first] = range.trim().replace('U+', '').split('-')
      return [parseInt(first, 16), parseInt(last, 16)]
    })
    faces.push({
      family: value['font-family'].replace(/['"]/g, ''),
      source: value.src,
      weights: [lightest, heaviest],
      covers: (letter) => ranges.some(([first, last]) => letter.codePointAt(0)! >= first && letter.codePointAt(0)! <= last),
    })
  })
  return faces
}

/** The font faces the console's stylesheet brings in from its packages. */
function importedFaces(): FontFace[] {
  const faces: FontFace[] = []
  css.walkAtRules('import', (rule) => {
    const name = /^['"]@fontsource-variable\/([\w-]+)(?:\/index\.css)?['"]$/.exec(rule.params)?.[1]
    if (name && PACKAGES[name]) faces.push(...fontFacesIn(PACKAGES[name].stylesheet))
  })
  return faces
}

/** The typeface a font token asks for first, e.g. `--font-mono` → `JetBrains Mono Variable`. */
function firstChoiceOf(token: string): string | undefined {
  let family: string | undefined
  css.walkDecls(token, (declaration) => {
    family = declaration.value.split(',')[0].replace(/['"]/g, '')
  })
  return family
}

describe.each(['--font-sans', '--font-display', '--font-mono'])('typeface of %s', (token) => {
  const faces = importedFaces().filter(({ family }) => family === firstChoiceOf(token))

  it('comes with the app', () => {
    expect(faces).not.toEqual([])
    expect(faces.filter(({ source }) => !source.startsWith('url(./files/'))).toEqual([])
  })

  it.each([400, 500, 600, 700])('has the weight %i', (weight) => {
    expect(faces.some(({ weights: [lightest, heaviest] }) => lightest <= weight && weight <= heaviest)).toBe(true)
  })

  it('has the Turkish letters', () => {
    const missing = [...'çğıöşüÇĞİÖŞÜ'].filter((letter) => !faces.some((face) => face.covers(letter)))
    expect(missing).toEqual([])
  })
})

describe('console page', () => {
  it('asks no outside address for a style, a font or a script', () => {
    expect(page.match(/(?:href|src)="(?:https?:)?\/\/[^"]*"/g) ?? []).toEqual([])
    expect(stylesheet.match(/(?:@import\s+|url\()['"]?(?:url\()?['"]?(?:https?:)?\/\/[^'")]*/g) ?? []).toEqual([])
  })
})

describe('font licence', () => {
  it.each(Object.entries(PACKAGES))('of %s is handed out with the app', (name, { licence }) => {
    expect(shippedLicences[`../public/licenses/${name}.txt`]).toBe(licence)
  })
})
