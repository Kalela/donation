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
        // Default imports of classes are legitimately PascalCase (e.g. DonationService).
        { selector: 'import', format: ['camelCase', 'PascalCase'] },
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: 'enumMember', format: ['camelCase', 'PascalCase'] },
        // leadingUnderscore for framework-mandated fields (e.g. typeorm-auditing's _modifiedAt).
        { selector: 'property', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'typeProperty', format: ['camelCase'] },
        // PascalCase allowed for keys that name a type/entity (e.g. repository mock maps); snake_case still rejected.
        { selector: 'objectLiteralProperty', format: ['camelCase', 'PascalCase'] },
      ],
    },
  },
);
