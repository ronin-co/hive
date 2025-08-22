import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  resolve:
    process.env.NODE_ENV === 'production'
      ? {
          alias: {
            'react-dom/server': 'react-dom/server.node',
          },
        }
      : {},
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
