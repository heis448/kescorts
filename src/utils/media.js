// Shared helpers for uploading photos and videos.

// Matches the server's default limit (MEDIA_MAX_MB). Content posts have their own limit.
export const MAX_UPLOAD_MB = 100

const VIDEO_TYPES = /^video\/(mp4|quicktime|webm|x-matroska|3gpp|x-m4v)$/
const VIDEO_EXT   = /\.(mp4|m4v|mov|webm|mkv|3gp)$/i
const IMAGE_TYPES = /^image\/(jpe?g|png|webp|gif)$/
const IMAGE_EXT   = /\.(jpe?g|png|webp|gif)$/i

export const isVideoFile = (f) => !!f && (/^video\//.test(f.type) || (!f.type && VIDEO_EXT.test(f.name || '')))
export const isImageFile = (f) => !!f && (/^image\//.test(f.type) || (!f.type && IMAGE_EXT.test(f.name || '')))

// Returns a plain-language problem ("" when the file is fine) BEFORE anything is uploaded
export function checkMediaFile(file, { maxMb = MAX_UPLOAD_MB, allow = 'both' } = {}) {
  if (!file) return 'No file chosen.'
  const video = isVideoFile(file), image = isImageFile(file)
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '')) return 'HEIC photos are not supported. Choose a JPG, or set your iPhone camera to "Most Compatible".'
  if (!video && !image) return 'Choose a photo (JPG, PNG, WebP) or a video (MP4, MOV, WebM).'
  if (allow === 'video' && !video) return 'Please choose a video (MP4, MOV or WebM).'
  if (allow === 'image' && !image) return 'Please choose a photo (JPG, PNG or WebP).'
  if (video && file.type && !VIDEO_TYPES.test(file.type)) return 'That video format is not supported. Use MP4, MOV or WebM.'
  if (file.size > maxMb * 1024 * 1024) return `That file is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${maxMb} MB. Trim the video or lower its quality and try again.`
  return ''
}

// Read a video's length / size and grab a still frame (the cover picture; also used for the blurred teaser of paid posts).
// Resolves {} if the browser can't read the file (e.g. a codec it doesn't support) — callers must cope with that.
export function inspectVideo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url
    const done = (r) => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(r) }
    const timer = setTimeout(() => done({}), 8000)   // never hang the upload on a video the browser can't decode
    v.onerror = () => done({})
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2) }
    v.onseeked = () => {
      try {
        const w = v.videoWidth, h = v.videoHeight, k = Math.min(1, 720 / Math.max(w, h))
        const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k)
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height)
        c.toBlob(b => done({ duration: Math.round(v.duration || 0), width: w, height: h, frame: b }), 'image/jpeg', 0.8)
      } catch { done({}) }
    }
  })
}

// Friendly text for an upload error (server message when there is one, a useful hint otherwise)
export function uploadErrorMessage(err, fallback = 'Upload failed') {
  const msg = err?.response?.data?.error
  if (msg) return msg
  if (err?.code === 'ECONNABORTED') return 'The upload took too long. Check your connection, or try a shorter / smaller video.'
  if (err?.response?.status === 413) return `That file is too big (limit ${MAX_UPLOAD_MB} MB).`
  if (err?.response?.status === 504 || err?.response?.status === 502) return 'The server took too long to process the video. Try a shorter or smaller one.'
  if (!err?.response) return 'Network problem. Check your connection and try again.'
  return fallback
}
