import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The API's CORS rule and Keycloak's redirect URIs only allow this port, so
// fail when it is taken instead of moving to another one.
const server = { port: 3000, strictPort: true }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server,
  preview: server,
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // Styles load as empty files otherwise, and a test reads the colours.
    css: { include: /src\/index\.css/ },
    env: {
      VITE_API_URL: 'http://api.test',
      VITE_OIDC_AUTHORITY: 'http://keycloak.test/realms/fairshare-dev',
      VITE_OIDC_CLIENT_ID: 'fairshare-api',
    },
  },
})
