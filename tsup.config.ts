import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'api/feedback': 'src/api/feedback.ts',
    'api/telegram-webhook': 'src/api/telegram-webhook.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  external: ['react', 'react-dom', 'next'],
  treeshake: true,
  splitting: true,
});
