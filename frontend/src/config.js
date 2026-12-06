// Settings from frontend/.env (see .env.example); Vite bakes VITE_* values in at build time.
export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Melodizh'
// "/api" goes through the dev proxy (vite.config.js); a full URL calls the backend directly (then set CORS_ORIGINS there)
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
// From VERSION at the repo root, read by vite.config.js at build time
export const APP_VERSION = import.meta.env.APP_VERSION
