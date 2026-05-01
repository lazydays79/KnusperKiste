// ESLint 9 Flat Config for the Knusperkiste frontend.
// web-frontend.md §UI-Sprache: German strings (incl. umlauts) are only allowed
// inside src/strings/. Other source files must not contain such literals.
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import jsxA11yPlugin from 'eslint-plugin-jsx-a11y';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      'src/api/generated.ts',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2022,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
      'jsx-a11y': jsxA11yPlugin,
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      ...reactPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      ...jsxA11yPlugin.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    },
  },
  {
    // Ban hex colors and arbitrary Tailwind colors in component source.
    // web-frontend.md §Token-Architektur.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/strings/**', 'src/lib/contrast.ts', 'src/test/**', 'src/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
          message:
            'Hex color literals are forbidden in component code. Use semantic Tailwind tokens (web-frontend.md §Token-Architektur).',
        },
      ],
    },
  },
  {
    // Ban German umlauts and long German string literals outside src/strings/.
    // web-frontend.md §UI-Sprache.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/strings/**',
      'src/test/**',
      'src/**/*.test.{ts,tsx}',
      // Comments are not literals; this rule only fires on string literals.
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Literal[value=/[\\u00C4\\u00D6\\u00DC\\u00E4\\u00F6\\u00FC\\u00DF]/]",
          message:
            'German umlauts in literals must live in src/strings/ (web-frontend.md §UI-Sprache).',
        },
        {
          selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
          message:
            'Hex color literals are forbidden in component code (web-frontend.md §Token-Architektur).',
        },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}', 'e2e/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2022,
      },
    },
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['*.config.{ts,js,mjs,cjs}', 'scripts/**/*.{ts,js,mjs}'],
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
];
