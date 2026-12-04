import api from './api'

// Media paths from the API are relative to the API base ("/content/media/12?...") — add the host.
export const contentSrc = (p) => {
  if (!p) return null
  if (/^(https?:|blob:|data:|file:)/.test(p)) return p
  return `${(api.defaults?.baseURL || '/api').replace(/\/+$/, '')}${p}`
}

// A random id kept in this browser, so a guest's view is counted once a day instead of on every swipe
export const viewerId = () => {
  try {
    let k = localStorage.getItem('rr_viewer')
    if (!k) { k = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('rr_viewer', k) }
    return k
  } catch { return 'anon' }
}

export const fmtCount = (n = 0) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '')}k` : String(n))

export const fmtDuration = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '')

export const ACCESS_LABEL = { public: 'Free', paid: 'Paid', subscribers: 'Subscribers' }
