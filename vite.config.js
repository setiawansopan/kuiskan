import { defineConfig } from 'vite';
export default defineConfig({
  build: { outDir: 'dist', target: 'es2020' },
  test: { include: ['tests/**/*.test.js'] }
});
