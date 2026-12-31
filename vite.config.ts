import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: true,
    // three.js is a single ~550 kB chunk (135 kB compressed), shared by the lazily loaded views.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      // The atlas, and the guide that explains it.
      input: ['index.html', 'learn/index.html'],
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } },
    },
  },
  // Shared CI runners are several times slower than a laptop, and run the files side by side.
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 180_000 },
});
