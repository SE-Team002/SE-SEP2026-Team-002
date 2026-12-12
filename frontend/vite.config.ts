/// <reference types="vitest" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

/**
 * Content-Security-Policy for production builds. Dev is skipped because Vite's
 * HMR injects inline scripts. Limits where scripts can load from and where
 * data can be sent, which reduces the impact of any XSS bug.
 */
function cspPlugin(apiUrl: string | undefined): Plugin {
  let apiOrigins = ''
  if (apiUrl && /^https?:\/\//.test(apiUrl)) {
    const origin = new URL(apiUrl).origin
    // Chat WebSocket runs on the API origin as ws:// or wss://.
    apiOrigins = `${origin} ${origin.replace(/^http/, 'ws')}`
  }
  const google = 'https://accounts.google.com/gsi/'
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${google}client`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${google}style`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${google} ${apiOrigins}`.trim(),
    `frame-src ${google} blob:`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')

  return {
    name: 'mentorlink-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), cspPlugin(env.VITE_API_URL)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      port: 5173,
      allowedHosts: true,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
        '/socket.io': {
          target: 'http://localhost:8000',
          changeOrigin: true,
          ws: true,
        },
      },
    },
    preview: {
      port: 4173,
      allowedHosts: true,
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
    },
  }
})
