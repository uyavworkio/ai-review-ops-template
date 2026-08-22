import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // テストコード自体は計測対象から外し、実装コードのみを見る
      include: ['src/**/*.ts'],
      exclude: ['src/__tests__/**'],
    },
  },
});
