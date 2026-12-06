import { useEffect, useMemo, useState } from 'react'
import { LanguageContext, STORAGE_KEY, initialLanguage, type Language } from './context'

/** Holds the chosen language and remembers it. */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage)

  useEffect(() => {
    // Screen readers and hyphenation both need the document to say which
    // language it is in.
    document.documentElement.lang = language
  }, [language])

  const value = useMemo(
    () => ({
      language,
      setLanguage: (next: Language) => {
        localStorage.setItem(STORAGE_KEY, next)
        setLanguageState(next)
      },
    }),
    [language]
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
