import { createContext, useCallback, useContext } from 'react'
import { en } from './en'
import { tr } from './tr'

/**
 * Two languages, one dictionary, no framework.
 *
 * What this needs is a lookup and a stored preference. A full i18n library
 * brings plurals, dates, namespaces and lazy bundles — none of which this
 * console asks for — so it is about fifty lines instead of a dependency.
 *
 * Technical terms stay English inside the Turkish strings on purpose. The team
 * says "pull request", "commit", "snapshot", "branch", "BOM" and "build"; a
 * translation of those would be less clear, not more. What gets translated is
 * everything around them — the sentences, the labels, the explanations.
 */

export type Language = 'tr' | 'en'

const DICTIONARIES = { tr, en } as const
export const STORAGE_KEY = 'dynamate-language'

type Dictionary = Record<keyof typeof en, string>

export const LanguageContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
}>({ language: 'en', setLanguage: () => {} })

export function initialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'tr' || stored === 'en') return stored
  return navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

export function useLanguage() {
  return useContext(LanguageContext)
}

/**
 * Translate one key, with optional substitutions.
 *
 * A missing key falls back to English and then to the key itself, so a gap shows
 * up as an English sentence rather than a blank space — visible to whoever is
 * translating, harmless to whoever is reading.
 */
export function useT() {
  const { language } = useLanguage()
  return useCallback(
    (key: keyof Dictionary, vars?: Record<string, string | number>) => {
      const dictionary = DICTIONARIES[language] as Partial<Dictionary>
      let text = dictionary[key] ?? en[key] ?? String(key)
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value))
        }
      }
      return text
    },
    [language]
  )
}
