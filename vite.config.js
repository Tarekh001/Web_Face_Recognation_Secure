import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function resolveBackendTarget(env) {
  const explicitTarget = (env.VITE_BACKEND_TARGET || '').trim()
  if (explicitTarget) return explicitTarget.replace(/\/+$/, '')

  const apiBase = (env.VITE_API_BASE || '').trim()
  if (/^https?:\/\//i.test(apiBase)) {
    try {
      return new URL(apiBase).origin
    } catch {
      // Fallback ke default lokal bila format URL tidak valid
    }
  }
  return 'http://127.0.0.1:5000'
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = resolveBackendTarget(env)

  const sharedProxy = {
    '/api': {
      target: backendTarget,
      changeOrigin: true,
      secure: false,
    },
    '/static': {
      target: backendTarget,
      changeOrigin: true,
      secure: false,
    },
  }

  const extraHosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)

  const allowedHosts = [
    'asng-lintas.tangerangkab.my.id',
    '.tangerangkab.my.id',
    'localhost',
    '127.0.0.1',
    ...extraHosts,
  ]

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5001,
      strictPort: true,
      cors: true,
      allowedHosts,
      proxy: sharedProxy,
    },
    preview: {
      host: true,
      port: 5001,
      strictPort: true,
      cors: true,
      allowedHosts,
      proxy: sharedProxy,
    },
  }
})
