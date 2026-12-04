// Public URL of the site. Used for canonical links, share links and invite links.
// If VITE_SITE_URL is set (Vercel → Environment Variables) it is the official domain and is always used.
// Otherwise it follows whatever domain the page is opened on — nothing is hard-coded.
export const SITE = (import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '')
