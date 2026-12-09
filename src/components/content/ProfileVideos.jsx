import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Video, Plus, Trash2, Loader2, Play } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { checkMediaFile, inspectVideo, uploadErrorMessage } from '../../utils/media'

// A model's profile videos (shown on her public profile). Upload, see progress, delete.
// "Max" comes from her membership plan; the server enforces it too and says so if she is over.
export default function ProfileVideos({ videos, onChange, max }) {
  const [progress, setProgress] = useState(null)       // { pct, stage }
  const fileRef = useRef()

  const upload = async (file) => {
    if (fileRef.current) fileRef.current.value = ''
    const problem = checkMediaFile(file, { allow: 'video' })
    if (problem) return toast.error(problem)
    if (max && videos.length >= max) return toast.error(`Your plan allows ${max} video${max === 1 ? '' : 's'}. Delete one or upgrade.`)
    setProgress({ pct: 0, stage: 'upload' })
    try {
      const cover = inspectVideo(file)                  // a cover picture for the video tile, grabbed in the browser
      const form = new FormData(); form.append('video', file)
      const { data } = await api.post('/profile/videos', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => e.total && setProgress({ pct: Math.round((e.loaded / e.total) * 100), stage: e.loaded >= e.total ? 'process' : 'upload' }),
      })
      let video = data
      const meta = await cover
      if (meta?.frame) {
        try {
          const f2 = new FormData(); f2.append('file', meta.frame, 'cover.jpg')
          const up = await api.post('/media/upload', f2, { headers: { 'Content-Type': 'multipart/form-data' } })
          const { data: withThumb } = await api.put(`/profile/videos/${data.id}/thumbnail`, { url: up.data.url })
          video = withThumb
        } catch { /* the video is saved; a cover picture is a bonus */ }
      }
      onChange([...videos, video])
      toast.success('Video uploaded')
    } catch (err) { toast.error(uploadErrorMessage(err)) }
    setProgress(null)
  }

  const remove = async (v) => {
    if (!window.confirm('Delete this video?')) return
    try { await api.delete(`/profile/videos/${v.id}`); onChange(videos.filter(x => x.id !== v.id)); toast.success('Video deleted') }
    catch (err) { toast.error(uploadErrorMessage(err, 'Could not delete')) }
  }

  const busy = !!progress
  return (
    <div className="bg-dark-800 border border-dark-700 rounded-2xl p-6 mt-4" data-testid="profile-videos">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-semibold text-white flex items-center gap-2 text-base"><Video size={18} className="text-brand-400" /> Videos</h2>
        <span className="text-xs text-gray-500">{videos.length}{max ? ` / ${max}` : ''}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-3">
        {videos.map(v => (
          <div key={v.id} className="relative aspect-square rounded-xl overflow-hidden bg-dark-700" data-testid="profile-video">
            {v.thumbnail ? <img src={v.thumbnail} alt="" className="w-full h-full object-cover" /> : <video src={v.url} preload="metadata" muted playsInline className="w-full h-full object-cover" />}
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="w-9 h-9 rounded-full bg-black/55 flex items-center justify-center"><Play size={15} className="text-white ml-0.5" fill="white" /></span></span>
            <button onClick={() => remove(v)} aria-label="Delete video" className="absolute top-1.5 right-1.5 w-8 h-8 bg-black/70 hover:bg-red-500 rounded-full flex items-center justify-center transition-colors"><Trash2 size={14} className="text-white" /></button>
          </div>
        ))}
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} data-testid="video-add"
          className="aspect-square border-2 border-dashed border-dark-500 hover:border-brand-500 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-colors group disabled:opacity-60">
          {busy ? (
            <>
              <Loader2 size={22} className="animate-spin text-brand-400" />
              <span className="text-xs text-gray-300 text-center px-2">{progress.stage === 'process' ? 'Processing…' : `Uploading ${progress.pct}%`}</span>
              {progress.stage === 'upload' && <span className="w-20 h-1.5 rounded-full bg-dark-600 overflow-hidden"><span className="block h-full bg-brand-500" style={{ width: `${progress.pct}%` }} /></span>}
            </>
          ) : (
            <><Plus size={22} className="text-gray-600 group-hover:text-brand-400" /><span className="text-xs text-gray-600 group-hover:text-brand-400">Add video</span></>
          )}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/3gpp,.mov,.mp4,.webm" className="hidden" onChange={e => e.target.files?.[0] && upload(e.target.files[0])} data-testid="video-file" />
      <p className="text-xs text-gray-600">MP4, MOV or WebM, up to 100 MB. Shorter clips upload and play faster.{' '}
        <Link to="/membership" className="text-brand-400 hover:text-brand-300">Need more videos? See plans</Link>
      </p>
    </div>
  )
}
