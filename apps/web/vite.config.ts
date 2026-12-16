import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // The dev proxy target is configurable so the local web server and the E2E
  // stack can address different API origins without editing source.
  // Default: the local Laravel API.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000'

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        // The proxy must forward the session cookie unchanged: the cookie stays
        // host-scoped (no Domain attribute) so the browser accepts it on every
        // local hostname. A rewritten domain makes the browser reject the
        // cookie and the next authenticated request returns 401.
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/sanctum': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
