import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, Link, X, Play, Loader2, Plus, ImagePlus } from 'lucide-react'
import api from '../../utils/api'
import { compressImage } from '../../utils/compressImage'
import { checkMediaFile, inspectVideo, uploadErrorMessage, isVideoFile } from '../../utils/media'
import toast from 'react-hot-toast'

// items: [{ type, url, public_id, thumbnail, source, position }]
// onChange: (items) => void
// maxImages, maxVideos: optional limits   ·   hint: optional line under the drop zone (e.g. recommended size)
export default function MediaUploader({ items = [], onChange, maxImages = 10, maxVideos = 5, label = 'Add Media', hint }) {
  const [urlInput, setUrlInput]   = useState('')
  const [urlType, setUrlType]     = useState('image')
  const [showUrl, setShowUrl]     = useState(false)
  const [progress, setProgress]   = useState(null)      // { done, total } while uploading
  const [dragging, setDragging]   = useState(false)
  const fileRef = useRef()

  const images = items.filter(i => i.type === 'image')
  const videos = items.filter(i => i.type === 'video')
  const canAddImage = images.length < maxImages
  const canAddVideo = videos.length < maxVideos
  const uploading = !!progress

  // Upload one or many files. `next` is built up locally, so choosing several files at once keeps ALL of them
  // (the old version rebuilt the list from the stale `items` on every file and only the last one survived).
  const uploadFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    let next = [...items]
    let imgs = images.length, vids = videos.length
    setProgress({ done: 0, total: files.length, pct: 0 })
    const step = () => setProgress(p => (p ? { ...p, done: p.done + 1, pct: 0 } : p))
    for (const file of files) {
      const problem = checkMediaFile(file)                          // wrong type / too big: say so BEFORE uploading
      if (problem) { toast.error(`${file.name}: ${problem}`); step(); continue }
      const isVideo = isVideoFile(file)
      if (isVideo && vids >= maxVideos) { toast.error(`Max ${maxVideos} videos`); step(); continue }
      if (!isVideo && imgs >= maxImages) { toast.error(`Max ${maxImages} images`); step(); continue }
      try {
        const cover = isVideo ? inspectVideo(file) : null          // grab a cover picture while the video uploads
        const form = new FormData()
        form.append('file', isVideo ? file : await compressImage(file))
        const { data } = await api.post('/media/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => e.total && setProgress(p => (p ? { ...p, pct: Math.round((e.loaded / e.total) * 100) } : p)),
        })
        let thumbnail = data.thumbnail || null
        if (isVideo && !thumbnail) {
          const meta = await cover
          if (meta?.frame) {
            try {
              const f2 = new FormData(); f2.append('file', meta.frame, 'cover.jpg')
              thumbnail = (await api.post('/media/upload', f2, { headers: { 'Content-Type': 'multipart/form-data' } })).data.url
            } catch { /* a missing cover picture is not worth failing the upload */ }
          }
        }
        next = [...next, { ...data, thumbnail, position: next.length }]
        isVideo ? vids++ : imgs++
        onChange(next)
      } catch (err) {
        toast.error(`${file.name}: ${uploadErrorMessage(err, 'Upload failed')}`)
      }
      step()
    }
    setProgress(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const addUrl = () => {
    if (!urlInput.trim()) return
    if (urlType === 'image' && !canAddImage) return toast.error(`Max ${maxImages} images`)
    if (urlType === 'video' && !canAddVideo) return toast.error(`Max ${maxVideos} videos`)

    const isYoutube = urlInput.includes('youtube.com') || urlInput.includes('youtu.be')
    let thumbnail = null
    if (isYoutube) {
      const match = urlInput.match(/(?:v=|youtu\.be\/)([^&\s]+)/)
      if (match) thumbnail = `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg`
    }
    onChange([...items, { type: urlType, url: urlInput.trim(), public_id: null, thumbnail, source: 'url', position: items.length }])
    setUrlInput('')
    setShowUrl(false)
  }

  const removeItem = (index) => {
    onChange(items.filter((_, i) => i !== index).map((item, i) => ({ ...item, position: i })))
  }

  const full = !canAddImage && !canAddVideo
  const onDrop = (e) => { e.preventDefault(); setDragging(false); if (!uploading && !full) uploadFiles(e.dataTransfer.files) }

  return (
    <div>
      {label && <label className="text-xs text-gray-400 mb-2 block font-medium uppercase tracking-wider">{label}</label>}

      {/* Drop zone — tap to choose files on a phone, or drag files in on a computer */}
      <div
        role="button" tabIndex={0} aria-label="Upload photos or videos" data-testid="media-dropzone"
        onClick={() => !uploading && !full && fileRef.current?.click()}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !uploading && !full) { e.preventDefault(); fileRef.current?.click() } }}
        onDragOver={(e) => { e.preventDefault(); if (!uploading && !full) setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-all select-none ${
          full ? 'border-dark-600 opacity-60 cursor-not-allowed'
          : dragging ? 'border-brand-500 bg-brand-500/10 cursor-copy'
          : 'border-dark-500 hover:border-brand-500 hover:bg-dark-700/40 cursor-pointer'}`}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-1.5 text-gray-300">
            <Loader2 size={22} className="animate-spin text-brand-400" />
            <p className="text-sm font-medium">Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…{progress.pct ? ` ${progress.pct}%` : ''}</p>
            {progress.pct > 0 && <div className="w-40 h-1.5 rounded-full bg-dark-600 overflow-hidden"><div className="h-full bg-brand-500 transition-all" style={{ width: `${progress.pct}%` }} /></div>}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-11 h-11 rounded-full bg-brand-500/15 flex items-center justify-center"><ImagePlus size={20} className="text-brand-400" /></div>
            <p className="text-sm font-semibold text-white">{full ? 'Limit reached' : items.length ? 'Add more photos or videos' : 'Upload photos or videos'}</p>
            <p className="text-xs text-gray-500">{full ? 'Remove one to add another' : 'Tap to choose from your phone, or drag files here'}</p>
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" multiple accept="image/*,video/*" className="hidden" onChange={(e) => uploadFiles(e.target.files)} />

      <div className="flex items-center justify-between mt-1.5 gap-3">
        <p className="text-xs text-gray-500">
          {images.length}/{maxImages} images · {videos.length}/{maxVideos} videos{hint ? <> · <span className="text-gray-400">{hint}</span></> : null}
        </p>
        <button type="button" onClick={() => setShowUrl(!showUrl)} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 flex-shrink-0">
          <Link size={12} /> {showUrl ? 'Hide link' : 'Add by link'}
        </button>
      </div>

      {/* Preview grid — remove buttons are always visible (hover does not exist on a phone) */}
      {items.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3">
          {items.map((item, i) => (
            <div key={`${item.url}-${i}`} className="relative aspect-square rounded-xl overflow-hidden bg-dark-700">
              {item.type === 'image' ? (
                <img src={item.url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-dark-600 relative">
                  {item.thumbnail ? <img src={item.thumbnail} alt="" className="w-full h-full object-cover" /> : <video src={item.url} className="w-full h-full object-cover" muted preload="metadata" />}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-9 h-9 bg-black/60 rounded-full flex items-center justify-center"><Play size={15} className="text-white ml-0.5" fill="white" /></div>
                  </div>
                </div>
              )}
              <button type="button" aria-label="Remove" onClick={() => removeItem(i)}
                className="absolute top-1.5 right-1.5 w-7 h-7 bg-black/70 hover:bg-red-500 rounded-full flex items-center justify-center transition-colors">
                <X size={13} className="text-white" />
              </button>
              <span className={`absolute bottom-1.5 left-1.5 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${item.type === 'video' ? 'bg-purple-500/80 text-white' : 'bg-black/60 text-white'}`}>
                {item.type === 'video' ? '▶ Video' : '🖼 Photo'}
              </span>
            </div>
          ))}
          {uploading && Array.from({ length: Math.max(0, progress.total - progress.done) }).map((_, k) => (
            <div key={`up-${k}`} className="aspect-square rounded-xl bg-dark-700 flex items-center justify-center animate-pulse"><Loader2 size={16} className="animate-spin text-gray-500" /></div>
          ))}
        </div>
      )}

      {/* Add by link */}
      <AnimatePresence>
        {showUrl && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden mt-3">
            <div className="bg-dark-700/50 border border-dark-600 rounded-xl p-3 space-y-2">
              <div className="flex gap-2">
                {['image', 'video'].map(t => (
                  <button key={t} type="button" onClick={() => setUrlType(t)}
                    className={`flex-1 py-1.5 text-xs rounded-lg capitalize transition-all ${urlType === t ? 'bg-brand-600 text-white' : 'text-gray-400 border border-dark-500'}`}>
                    {t === 'image' ? '🖼 Image URL' : '▶ Video URL'}
                  </button>
                ))}
              </div>
              <input type="url" className="input text-sm"
                placeholder={urlType === 'video' ? 'https://youtube.com/... or https://...mp4' : 'https://example.com/image.jpg'}
                value={urlInput} onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addUrl())} />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowUrl(false)} className="btn-ghost text-xs py-1.5 flex-1">Cancel</button>
                <button type="button" onClick={addUrl} disabled={!urlInput.trim()} className="btn-primary text-xs py-1.5 flex-1"><Plus size={12} /> Add</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
