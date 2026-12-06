// @ts-check
import tseslint from 'typescript-eslint';

// Focused on ADR-0002: camelCase identifiers and JSON payloads.
// Only the naming-convention rule is enabled for now; broader recommended
// rule sets can be layered in as a separate decision.
export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  tseslint.configs.base,
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'variable', format: ['camelCase', 'UPPER_CASE'], leadingUnderscore: 'allow' },
        { selector: 'parameter', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: 'enumMember', format: ['PascalCase'] },
        { selector: 'property', format: ['camelCase'] },
        { selector: 'typeProperty', format: ['camelCase'] },
        { selector: 'objectLiteralProperty', format: ['camelCase'] },
      ],
    },
  },
);
