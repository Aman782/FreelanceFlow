import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * In development the browser only talks to Vite (http://localhost:5173).
 * Vite forwards every /api request to the Express API on port 5000.
 *
 * Production does the same thing: Render's static site rewrites /api/* to the
 * API service. In both environments the browser sees ONE origin, which means:
 *   - the login cookie is first-party (works in Safari and other strict browsers)
 *   - no CORS configuration is needed
 *   - frontend code always calls relative URLs like fetch('/api/clients')
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
  // Vitest reads this section (npm test).
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: false,
  },
});
