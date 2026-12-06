import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

// The app version shown in the footer, from VERSION at the repo root ("dev" if it is missing).
const readVersion = () => { try { return readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim() } catch { return 'dev' } }

// Dev server settings come from .env (see .env.example); the VITE_* keys are for the app itself (src/config.js).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '') // '' = all keys, not only VITE_*
  return {
    plugins: [react()],
    define: { 'import.meta.env.APP_VERSION': JSON.stringify(readVersion()) },
    server: {
      host: env.HOST || 'localhost',
      port: Number(env.PORT) || 5173,
      // only used while VITE_API_BASE_URL is a path like /api
      proxy: { '/api': { target: env.API_PROXY_TARGET || 'http://localhost:5148', ws: true } }, // ws: the /api/live socket
    },
  }
})
