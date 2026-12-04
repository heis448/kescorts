import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Upload, Film, Image as ImageIcon, Eye, Heart, Share2, Unlock, Star, Trash2, Loader2, Lock, Users, TrendingUp, Clock, AlertCircle, X } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { compressImage } from '../../utils/compressImage'
import { contentSrc, fmtCount, ACCESS_LABEL } from '../../utils/content'

const STATUS = {
  pending:  { label: 'In review', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  approved: { label: 'Live',      cls: 'bg-green-500/15 text-green-300 border-green-500/30' },
  rejected: { label: 'Not approved', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
  removed:  { label: 'Removed',   cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
}

// Read a video's length / size and grab a still frame (used for the cover and for the blurred teaser)
function inspectVideo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url
    const done = (r) => { URL.revokeObjectURL(url); resolve(r) }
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

export default function MyContent({ onNavigate }) {
  const [sub, setSub]         = useState('posts')   // posts | analytics
  const [mine, setMine]       = useState(null)
  const [stats, setStats]     = useState(null)
  const [days, setDays]       = useState(30)
  const reload = useCallback(() => api.get('/content/mine').then(r => setMine(r.data)).catch(() => setMine({ items: [], config: {} })), [])
  const loadStats = useCallback(() => api.get(`/content/analytics?days=${days}`).then(r => setStats(r.data)).catch(() => {}), [days])
  useEffect(() => { reload() }, [reload])
  useEffect(() => { if (sub === 'analytics') loadStats() }, [sub, loadStats])

  if (!mine) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-gray-500" /></div>
  const cfg = mine.config || {}

  return (
    <div className="space-y-5" data-testid="my-content">
      <div className="flex gap-1 bg-dark-800 p-1 rounded-xl">
        {[['posts', 'My posts'], ['analytics', 'Analytics & pass']].map(([id, label]) => (
          <button key={id} onClick={() => setSub(id)} className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${sub === id ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-white'}`}>{label}</button>
        ))}
      </div>

      {sub === 'posts' && <>
        <Composer cfg={cfg} subPrice={mine.sub_price_stars} onPosted={reload} onNavigate={onNavigate} goAnalytics={() => setSub('analytics')} />
        <PostList items={mine.items} onDeleted={reload} />
      </>}
      {sub === 'analytics' && <Analytics stats={stats} days={days} setDays={setDays} cfg={cfg} subPrice={mine.sub_price_stars} onSaved={() => { reload(); loadStats() }} />}
    </div>
  )
}

// ── upload form ────────────────────────────────────────────────────────────
function Composer({ cfg, subPrice, onPosted, onNavigate, goAnalytics }) {
  const [file, setFile]       = useState(null)
  const [preview, setPreview] = useState(null)       // object URL for the chosen file
  const [meta, setMeta]       = useState({})
  const [caption, setCaption] = useState('')
  const [access, setAccess]   = useState('public')
  const [price, setPrice]     = useState('')
  const [freeForSubs, setFreeForSubs] = useState(true)
  const [progress, setProgress] = useState(null)
  const fileRef = useRef()

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const choose = async (f) => {
    if (!f) return
    if (!/^(image|video)\//.test(f.type)) return toast.error('Choose a photo or video')
    if (f.size > (cfg.maxVideoMb || 150) * 1024 * 1024) return toast.error(`Too big. The limit is ${cfg.maxVideoMb || 150} MB.`)
    if (preview) URL.revokeObjectURL(preview)
    setFile(f); setPreview(URL.createObjectURL(f)); setMeta({})
    if (f.type.startsWith('video/')) setMeta(await inspectVideo(f))
  }
  const reset = () => { setFile(null); setPreview(null); setMeta({}); setCaption(''); setPrice(''); setAccess('public'); setFreeForSubs(true); if (fileRef.current) fileRef.current.value = '' }

  const blocked = !cfg.canPost
  const subsNeedPass = access === 'subscribers' && !subPrice
  const submit = async () => {
    if (!file) return toast.error('Choose a photo or video first')
    if (access === 'paid') {
      const p = parseInt(price)
      if (!p || p < cfg.priceMin || p > cfg.priceMax) return toast.error(`Price must be between ⭐${cfg.priceMin} and ⭐${cfg.priceMax}`)
    }
    if (subsNeedPass) return toast.error('Set your monthly pass price first')
    const fd = new FormData()
    fd.append('file', file.type.startsWith('image/') ? await compressImage(file) : file)
    if (meta.frame) fd.append('preview', meta.frame, 'frame.jpg')
    fd.append('caption', caption); fd.append('access', access)
    if (access === 'paid') { fd.append('price_stars', price); fd.append('free_for_subscribers', String(freeForSubs)) }
    if (meta.duration) fd.append('duration', meta.duration)
    if (meta.width) { fd.append('width', meta.width); fd.append('height', meta.height) }
    setProgress(0)
    try {
      const { data } = await api.post('/content', fd, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress: e => e.total && setProgress(Math.round((e.loaded / e.total) * 100)) })
      toast.success(data.status === 'approved' ? 'Posted! It is live now.' : 'Posted! Our team will review it shortly.')
      reset(); onPosted()
    } catch (err) { toast.error(err.response?.data?.error || 'Upload failed') }
    setProgress(null)
  }

  if (blocked) {
    const why = cfg.reasonBlocked
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        <p className="text-amber-300 font-semibold flex items-center gap-2"><AlertCircle size={16} /> {why === 'inactive' ? 'Activate your profile to post' : why === 'unverified' ? 'Get verified to post' : 'Posting is not available right now'}</p>
        <p className="text-gray-400 mt-1">{why === 'inactive' ? 'Your profile needs an active membership before you can post reels and paid content.' : why === 'unverified' ? 'Only verified models can post content. Send your verification selfie from My Profile.' : 'Please check back soon.'}</p>
        {why === 'inactive' && <Link to="/membership" className="btn-primary mt-3 inline-flex">See plans</Link>}
        {why === 'unverified' && <button onClick={() => onNavigate?.('profile')} className="btn-primary mt-3">Go to verification</button>}
      </div>
    )
  }

  return (
    <div className="bg-dark-800 border border-dark-700 rounded-2xl p-4 space-y-4" data-testid="composer">
      <h3 className="font-semibold text-white flex items-center gap-2"><Upload size={16} className="text-brand-400" /> New post</h3>

      <input ref={fileRef} type="file" accept="video/mp4,video/webm,video/quicktime,image/*" className="hidden" onChange={e => choose(e.target.files?.[0])} data-testid="content-file" />
      {!file ? (
        <button type="button" onClick={() => fileRef.current?.click()} className="w-full rounded-2xl border-2 border-dashed border-dark-500 hover:border-brand-500 px-4 py-8 text-center transition-colors">
          <Film size={26} className="mx-auto text-brand-400 mb-2" />
          <p className="text-sm font-semibold text-white">Choose a video or photo</p>
          <p className="text-xs text-gray-500 mt-0.5">MP4 or WebM up to {cfg.maxVideoMb || 150} MB · portrait (9:16) works best for reels</p>
        </button>
      ) : (
        <div className="flex gap-3 items-start">
          <div className="relative w-24 aspect-[3/4] rounded-xl overflow-hidden bg-dark-700 flex-shrink-0">
            {file.type.startsWith('video/') ? <video src={preview} className="w-full h-full object-cover" muted playsInline /> : <img src={preview} alt="" className="w-full h-full object-cover" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white truncate">{file.name}</p>
            <p className="text-xs text-gray-500">{(file.size / 1048576).toFixed(1)} MB{meta.duration ? ` · ${meta.duration}s` : ''}</p>
            <button onClick={reset} className="text-xs text-red-400 mt-1 flex items-center gap-1"><X size={12} /> Remove</button>
          </div>
        </div>
      )}

      <div>
        <label className="text-xs text-gray-400 mb-1 block font-medium">Caption (optional)</label>
        <textarea className="input min-h-[70px]" maxLength={300} placeholder="Say something about this post…" value={caption} onChange={e => setCaption(e.target.value)} />
      </div>

      <div>
        <label className="text-xs text-gray-400 mb-1.5 block font-medium">Who can watch?</label>
        <div className="grid grid-cols-3 gap-2">
          {[['public', 'Public', 'Free for everyone', Eye], ['paid', 'Paid', 'Unlock with stars', Lock], ['subscribers', 'Pass', 'Monthly subscribers', Users]].map(([id, label, hint, Icon]) => (
            <button key={id} type="button" onClick={() => setAccess(id)} data-testid={`access-${id}`}
              className={`rounded-xl border p-2.5 text-center transition-all ${access === id ? 'border-brand-500 bg-brand-500/10' : 'border-dark-600 hover:border-dark-400'}`}>
              <Icon size={16} className={`mx-auto mb-1 ${access === id ? 'text-brand-400' : 'text-gray-400'}`} />
              <p className="text-xs font-semibold text-white">{label}</p>
              <p className="text-[10px] text-gray-500 leading-tight mt-0.5">{hint}</p>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-500 mt-2">{access === 'public' ? 'Anyone can watch, even without an account. Great for getting seen.' : access === 'paid' ? 'Everyone sees a blurred preview. A member pays stars once to unlock it, and you earn your share.' : 'Only members with your monthly pass can watch. Everyone else sees a blurred preview.'}</p>
      </div>

      {access === 'paid' && (
        <div className="space-y-2">
          <div>
            <label className="text-xs text-gray-400 mb-1 block font-medium">Price in stars ({cfg.priceMin}–{cfg.priceMax})</label>
            <input type="number" className="input" inputMode="numeric" min={cfg.priceMin} max={cfg.priceMax} value={price} onChange={e => setPrice(e.target.value)} placeholder="e.g. 30" data-testid="price-input" />
          </div>
          {subPrice ? (
            <label className="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={freeForSubs} onChange={e => setFreeForSubs(e.target.checked)} /> Free for my monthly subscribers</label>
          ) : null}
        </div>
      )}
      {subsNeedPass && (
        <p className="text-xs text-amber-300 flex items-center gap-1.5"><AlertCircle size={13} /> Set your monthly pass price first. <button onClick={goAnalytics} className="underline">Open Analytics &amp; pass</button></p>
      )}

      {progress !== null ? (
        <div>
          <div className="h-2 rounded-full bg-dark-600 overflow-hidden"><div className="h-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="text-xs text-gray-400 mt-1.5 text-center">Uploading… {progress}%</p>
        </div>
      ) : (
        <button onClick={submit} disabled={!file} className="btn-primary w-full justify-center h-12" data-testid="content-post">Post</button>
      )}
      <p className="text-[11px] text-gray-600">By posting you confirm the content is yours, everyone in it is 18+ and agreed to it, and it follows our rules. Your first posts are reviewed by our team.</p>
    </div>
  )
}

// ── her posts ──────────────────────────────────────────────────────────────
function PostList({ items, onDeleted }) {
  const remove = async (p) => {
    if (!window.confirm('Delete this post? People who paid for it will lose access.')) return
    try { await api.delete(`/content/${p.id}`); toast.success('Deleted'); onDeleted() } catch { toast.error('Could not delete') }
  }
  if (!items.length) return <div className="text-center text-gray-500 py-8"><ImageIcon size={30} className="mx-auto mb-2 text-gray-600" /><p className="text-sm">You haven't posted anything yet</p></div>
  return (
    <div className="space-y-3" data-testid="post-list">
      {items.map(p => {
        const cover = contentSrc(p.kind === 'image' ? p.media_url : (p.thumb_url || p.preview_url))
        const st = STATUS[p.status] || STATUS.pending
        return (
          <div key={p.id} className="bg-dark-800 border border-dark-700 rounded-2xl p-3 flex gap-3" data-testid="my-post">
            <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden bg-dark-700 flex-shrink-0 relative">
              {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-600"><Film size={20} /></div>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${st.cls}`}>{st.label}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-dark-600 text-gray-300">{ACCESS_LABEL[p.access]}{p.access === 'paid' ? ` · ⭐${p.price_stars}` : ''}</span>
              </div>
              <p className="text-sm text-white line-clamp-2">{p.caption || <span className="text-gray-500">No caption</span>}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-gray-400">
                <span className="flex items-center gap-1"><Eye size={12} />{fmtCount(p.views)}</span>
                <span className="flex items-center gap-1"><Heart size={12} />{fmtCount(p.likes)}</span>
                <span className="flex items-center gap-1"><Share2 size={12} />{fmtCount(p.shares)}</span>
                {p.access !== 'public' && <span className="flex items-center gap-1"><Unlock size={12} />{p.unlocks}</span>}
                {p.earned > 0 && <span className="flex items-center gap-1 text-amber-300"><Star size={12} />{p.earned}</span>}
              </div>
            </div>
            <button onClick={() => remove(p)} aria-label="Delete" className="self-start p-2 text-gray-500 hover:text-red-400"><Trash2 size={16} /></button>
          </div>
        )
      })}
    </div>
  )
}

// ── analytics + monthly pass ───────────────────────────────────────────────
function Analytics({ stats, days, setDays, cfg, subPrice, onSaved }) {
  const [price, setPrice] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => { setPrice(subPrice ? String(subPrice) : '') }, [subPrice])

  const savePass = async () => {
    setSaving(true)
    try { await api.put('/content/settings', { sub_price_stars: price === '' ? null : parseInt(price) }); toast.success(price === '' ? 'Monthly pass turned off' : 'Monthly pass saved'); onSaved() }
    catch (err) { toast.error(err.response?.data?.error || 'Could not save') }
    setSaving(false)
  }

  const t = stats?.period
  const max = (k) => Math.max(1, ...(stats?.daily || []).map(d => d[k]))
  return (
    <div className="space-y-5" data-testid="analytics">
      {/* monthly pass */}
      <div className="bg-dark-800 border border-dark-700 rounded-2xl p-4">
        <h3 className="font-semibold text-white flex items-center gap-2"><Users size={16} className="text-brand-400" /> Monthly pass</h3>
        <p className="text-xs text-gray-500 mt-1 mb-3">Members pay once and watch all your subscriber posts for {cfg.subDays || 30} days. You earn your share of the stars, like chat. Leave empty to turn it off.</p>
        <div className="flex gap-2">
          <input type="number" className="input flex-1" inputMode="numeric" placeholder={`⭐ ${cfg.subMin}–${cfg.subMax}`} value={price} onChange={e => setPrice(e.target.value)} data-testid="pass-input" />
          <button onClick={savePass} disabled={saving} className="btn-primary px-5" data-testid="pass-save">{saving ? <Loader2 size={14} className="animate-spin" /> : 'Save'}</button>
        </div>
        {stats && <p className="text-xs text-gray-400 mt-3">{stats.subscribers.active} active subscriber{stats.subscribers.active === 1 ? '' : 's'}{stats.subscribers.expiring_soon ? ` · ${stats.subscribers.expiring_soon} expiring within 7 days` : ''}</p>}
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white flex items-center gap-2"><TrendingUp size={16} className="text-brand-400" /> Last {days} days</h3>
        <div className="flex gap-1">{[7, 30, 90].map(d => <button key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 text-xs rounded-lg ${days === d ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-400'}`}>{d}d</button>)}</div>
      </div>

      {!stats ? <div className="flex justify-center py-8"><Loader2 className="animate-spin text-gray-500" /></div> : <>
        <div className="grid grid-cols-2 gap-3">
          {[['Views', t.views, Eye], ['Likes', t.likes, Heart], ['Unlocks', t.unlocks, Unlock], ['Earned ⭐', t.earned, Star]].map(([label, val, Icon]) => (
            <div key={label} className="bg-dark-800 border border-dark-700 rounded-2xl p-3.5">
              <p className="text-2xl font-bold text-white">{fmtCount(val)}</p>
              <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><Icon size={12} />{label}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs text-gray-400">
          <div className="bg-dark-800 border border-dark-700 rounded-2xl p-3.5"><p className="text-white font-semibold text-lg">{stats.conversion}%</p>of viewers unlocked something</div>
          <div className="bg-dark-800 border border-dark-700 rounded-2xl p-3.5"><p className="text-white font-semibold text-lg">⭐{stats.total.earned}</p>earned all time</div>
        </div>

        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-4">
          <p className="text-sm text-white font-medium mb-3">Views per day</p>
          <div className="flex items-end gap-[2px] h-24" data-testid="chart-views">
            {stats.daily.map(d => <div key={d.day} title={`${new Date(d.day).toLocaleDateString()}: ${d.views} views`} className="flex-1 bg-brand-500/80 rounded-t min-h-[2px]" style={{ height: `${(d.views / max('views')) * 100}%` }} />)}
          </div>
          <p className="text-sm text-white font-medium mt-4 mb-3">Stars earned per day</p>
          <div className="flex items-end gap-[2px] h-16">
            {stats.daily.map(d => <div key={d.day} title={`${new Date(d.day).toLocaleDateString()}: ⭐${d.earned}`} className="flex-1 bg-amber-400/80 rounded-t min-h-[2px]" style={{ height: `${(d.earned / max('earned')) * 100}%` }} />)}
          </div>
        </div>

        <div>
          <p className="text-sm text-white font-medium mb-2 flex items-center gap-2"><Clock size={14} className="text-gray-400" /> Your best posts</p>
          {stats.top.length === 0 ? <p className="text-xs text-gray-500">Post something to see how it performs.</p> : (
            <div className="space-y-2">
              {stats.top.map((p, i) => (
                <div key={p.id} className="bg-dark-800 border border-dark-700 rounded-xl p-3 flex items-center gap-3">
                  <span className="text-xs text-gray-500 w-4">{i + 1}</span>
                  <div className="min-w-0 flex-1"><p className="text-sm text-white truncate">{p.caption || `${ACCESS_LABEL[p.access]} ${p.kind}`}</p>
                    <p className="text-[11px] text-gray-500">{fmtCount(p.views)} views · {p.likes} likes{p.access !== 'public' ? ` · ${p.unlocks} unlocks` : ''}</p></div>
                  {p.earned > 0 && <span className="text-xs text-amber-300 font-semibold">⭐{p.earned}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </>}
    </div>
  )
}
