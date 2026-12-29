import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// Sizes and colours have names in index.css and tailwind.config.js; screens use the names,
// so that the look changes in one place. These screens are left out because they are
// about to be written anew (MIMARI-KARARLAR.md, slices KD7 and KD9); drop them from here then.
const SCREENS_TO_BE_REWRITTEN = [
  'src/components/repositories/ImportRepositoriesModal.tsx',
  'src/pages/connections/ConnectionsPage.tsx',
  'src/pages/repositories/RepositoryDetail.tsx',
]

const HANDWRITTEN_STYLES = [
  {
    pattern: String.raw`(^|[\s:!])text-\[[\d.]+(px|rem|em)\]`,
    message: 'Use a named text size (text-xs, text-sm, text-base, text-lg…) instead of a handwritten one.',
  },
  {
    pattern: String.raw`-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b`,
    message: 'Use a named colour (bg-good-bg, text-text-secondary…) instead of a palette one: it follows the theme.',
  },
  {
    pattern: String.raw`(^|[\s:!])(bg|text|border|ring|from|via|to|fill|stroke|divide|outline|placeholder)-(white|black)\b`,
    message: 'Use a named colour (bg-surface, text-accent-contrast, bg-scrim…): white and black do not follow the theme.',
  },
  {
    pattern: String.raw`-\[[^\]]*(#[\da-fA-F]{3,8}|rgba?\(|hsla?\()`,
    message: 'Give the colour a name in index.css and tailwind.config.js instead of writing its value here.',
  },
]

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: SCREENS_TO_BE_REWRITTEN,
    rules: {
      'no-restricted-syntax': [
        'error',
        ...HANDWRITTEN_STYLES.map(({ pattern, message }) => ({
          selector: `:matches(Literal[value=/${pattern}/], TemplateElement[value.raw=/${pattern}/])`,
          message,
        })),
      ],
    },
  },
])
