import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'build/**', '.local/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,mjs}'],
    rules: {
      'no-debugger': 'error',
      'no-unsafe-finally': 'error',
      'no-constant-binary-expression': 'error'
    }
  }
];
