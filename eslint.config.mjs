import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "client/**",
      "web/e2e/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  {
    files: [
      "packages/shared/src/**/*.{ts,tsx}",
      "server/src/**/*.{ts,tsx}",
      "web/src/**/*.{ts,tsx}",
      "mobile/src/**/*.{ts,tsx}",
      "mobile/app/**/*.{ts,tsx}",
    ],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
];
