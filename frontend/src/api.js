import { API_BASE } from './config'

const TOKEN_KEY = 'token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
// images in backend/Data/avatars, served without auth
export const avatarUrl = (file) => `${API_BASE}/avatars/${encodeURIComponent(file)}`
// GIFs in backend/Data/GuidanceAssets for the guide page, also served without auth
export const guidanceUrl = (file) => `${API_BASE}/guidance/${encodeURIComponent(file)}`

export const logout = () => localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export async function api(path, { body, method } = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        ...(getToken() && { Authorization: `Bearer ${getToken()}` }),
      },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server. Apakah backend sudah jalan?', 0)
  }
  // every response is { statusCode, message, data } (backend Dtos/ApiResponse.cs)
  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  if (!res.ok) {
    if (res.status === 401 && getToken()) {
      logout()
      window.location.assign('/login') // token expired: back to login
    }
    throw new ApiError(json?.message ?? `Terjadi kesalahan (${res.status})`, res.status)
  }
  return json?.data ?? null
}

// Students and teachers sign in on separate pages; there is no self-registration (teachers create student accounts).
export async function login(username, password, teacher = false) {
  const { accessToken } = await api(teacher ? '/auth/teacher/login' : '/auth/login', { body: { username, password } })
  localStorage.setItem(TOKEN_KEY, accessToken)
}
