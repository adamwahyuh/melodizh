import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Dev server settings come from .env (see .env.example); the VITE_* keys are for the app itself (src/config.js).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '') // '' = all keys, not only VITE_*
  return {
    plugins: [react()],
    server: {
      host: env.HOST || 'localhost',
      port: Number(env.PORT) || 5173,
      // only used while VITE_API_BASE_URL is a path like /api
      proxy: { '/api': { target: env.API_PROXY_TARGET || 'http://localhost:5148', ws: true } }, // ws: the /api/live socket
    },
  }
})
