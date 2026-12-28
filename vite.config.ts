import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

import { hostingFiles } from './build/hostingFiles.ts'
import { preloadSignedIn } from './build/preloadSignedIn.ts'
import { previewPicture } from './build/previewPicture.ts'

// The API's CORS rule and Keycloak's redirect URIs only allow this port, so
// fail when it is taken instead of moving to another one.
const server = { port: 3000, strictPort: true }

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    preloadSignedIn(),
    previewPicture(),
    hostingFiles(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server,
  preview: server,
  build: {
    rolldownOptions: {
      output: {
        // Left alone, what pages share comes in dozens of tiny files, which
        // compress badly and each have to be asked for. This makes it three:
        // what the first screen needs, what pages behind sign-in share, and
        // the little of that which the landing page draws with.
        codeSplitting: {
          groups: [
            { name: 'first', tags: ['$initial'], priority: 1 },
            {
              name: 'blocks',
              test: /src\/components\/(Block|ui\/avatar)\.tsx$/,
              priority: 1,
            },
            { name: 'shared', minShareCount: 2 },
          ],
        },
      },
    },
  },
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
