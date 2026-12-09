import { useState, useEffect, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Play, Star, Loader2, Film, Check, X, Image as ImageIcon, Users, LayoutGrid } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import api from '../../utils/api'
import useContentActions from './useContentActions'
import PostCard from './PostCard'
import { MediaLightbox } from '../ui/MediaGallery'
import { contentSrc, fmtCount } from '../../utils/content'

// The "Content" tab on a model's profile, laid out like a creator page:
//   monthly-pass card  ·  Posts (feed) / Photos / Videos tabs  ·  free posts open, paid ones are blurred until unlocked.
export default function ProfileContent({ uuid, name, onCount }) {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab]         = useState('posts')        // posts | photos | videos
  const [openId, setOpenId]   = useState(null)           // post shown in the popup (from a grid tile / shared link)
  const [lightbox, setLightbox] = useState(null)         // { items, start }
  const navigate = useNavigate()
  const [sp] = useSearchParams()

  const load = useCallback(() => api.get(`/content/model/${uuid}`).then(r => {
    setData(r.data)
    onCount?.((r.data.counts?.photos || 0) + (r.data.counts?.videos || 0))
  }).catch(() => setData({ items: [], counts: { photos: 0, videos: 0, likes: 0 } })).finally(() => setLoading(false)), [uuid]) // eslint-disable-line
  useEffect(() => { load() }, [load])

  // a shared link (?post=ID) opens that post straight away
  const wanted = sp.get('post')
  useEffect(() => { if (wanted && data?.items?.some(p => String(p.id) === wanted)) setOpenId(Number(wanted)) }, [wanted, data])

  const patch = (pid, ch) => setData(d => ({ ...d, items: d.items.map(p => (p.id === pid ? { ...p, ...ch } : p)) }))
  const actions = useContentActions({ onPatch: patch, onRefresh: load, from: `/escort/${uuid}?tab=content` })

  const items   = data?.items || []
  const photos  = useMemo(() => items.filter(p => p.kind === 'image'), [items])
  const videos  = useMemo(() => items.filter(p => p.kind === 'video'), [items])
  const counts  = data?.counts || { photos: 0, videos: 0, likes: 0 }
  const model   = { uuid, name, sub_price_stars: data?.sub_price_stars }
  const opened  = items.find(p => p.id === openId)

  // photos you can see right now → one swipeable viewer
  const openPhoto = (post) => {
    const seen = photos.filter(p => !p.locked)
    const items = seen.map(p => ({ url: contentSrc(p.media_url), type: 'image' }))
    const idx = Math.max(0, seen.findIndex(p => p.id === post.id))
    setLightbox({ items, start: idx })
  }

  // tapping a tile: free video → the Reels viewer (videos only); anything else → the post card in a popup
  const tapTile = (p) => {
    if (p.kind === 'video' && !p.locked) navigate(`/reels/${p.id}?model=${uuid}`)
    else if (p.kind === 'image' && !p.locked) openPhoto(p)
    else setOpenId(p.id)
  }

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="animate-spin text-gray-500" /></div>

  const TABS = [['posts', 'Posts', items.length, LayoutGrid], ['photos', 'Photos', counts.photos, ImageIcon], ['videos', 'Videos', counts.videos, Film]]

  return (
    <div data-testid="profile-content">
      {/* monthly pass */}
      {data?.sub_price_stars ? (
        <div className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-600/15 via-dark-800 to-dark-800 p-4 mb-4" data-testid="pass-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-white font-bold flex items-center gap-1.5"><Users size={16} className="text-brand-400" /> Subscribe to {name}</p>
              <ul className="text-xs text-gray-400 mt-2 space-y-1">
                <li className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> All her subscriber-only posts</li>
                <li className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> {data.sub_days || 30} days of access, renew any time</li>
                <li className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> Many paid posts are free for subscribers</li>
              </ul>
            </div>
            <p className="text-right flex-shrink-0"><span className="block font-mono font-bold text-xl text-white">⭐{data.sub_price_stars}</span><span className="text-[11px] text-gray-500">/ {data.sub_days || 30} days</span></p>
          </div>
          {data.subscribed
            ? <p className="mt-3 text-sm text-green-400 flex items-center gap-1.5"><Check size={15} /> Subscribed until {new Date(data.expires_at).toLocaleDateString()}</p>
            : <button onClick={() => actions.subscribe(model)} disabled={actions.busy === `sub-${uuid}`} className="btn-primary w-full justify-center h-11 mt-3" data-testid="profile-subscribe">
                {actions.busy === `sub-${uuid}` ? <Loader2 size={15} className="animate-spin" /> : <Star size={15} />} Subscribe · ⭐{data.sub_price_stars}
              </button>}
        </div>
      ) : null}

      {/* numbers + tabs */}
      <div className="flex items-center gap-4 text-xs text-gray-400 mb-3">
        <span><b className="text-white">{counts.photos}</b> photos</span>
        <span><b className="text-white">{counts.videos}</b> videos</span>
        <span><b className="text-white">{fmtCount(counts.likes)}</b> likes</span>
      </div>
      <div className="flex gap-1 bg-dark-800 p-1 rounded-xl mb-4" role="tablist">
        {TABS.map(([id, label, n, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-testid={`ctab-${id}`}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-lg transition-all ${tab === id ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-white'}`}>
            <Icon size={14} /> {label}{n ? <span className="text-[11px] opacity-70">{n}</span> : null}
          </button>
        ))}
      </div>

      {/* POSTS: the feed */}
      {tab === 'posts' && (items.length === 0
        ? <Empty text="No posts yet" />
        : <div className="space-y-4">{items.map(p => <PostCard key={p.id} post={p} actions={actions} onOpenPhoto={openPhoto} showHeader={false} />)}</div>)}

      {/* PHOTOS / VIDEOS: grids */}
      {tab !== 'posts' && (() => {
        const list = tab === 'photos' ? photos : videos
        if (!list.length) return <Empty text={tab === 'photos' ? 'No photos yet' : 'No videos yet'} />
        return (
          <div className="grid grid-cols-3 gap-1.5" data-testid={`grid-${tab}`}>
            {list.map(p => {
              const cover = contentSrc(p.thumb_url || p.preview_url)
              return (
                <button key={p.id} onClick={() => tapTile(p)} data-testid="content-tile" className="relative aspect-[3/4] rounded-xl overflow-hidden bg-dark-700 block text-left">
                  {cover ? <img src={cover} alt="" loading="lazy" className={`w-full h-full object-cover ${p.locked ? 'scale-110' : ''}`} /> : <div className="w-full h-full bg-gradient-to-b from-brand-900/40 to-dark-800" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  {p.locked
                    ? <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white"><Lock size={18} /><span className="text-[11px] font-bold">{p.access === 'paid' ? `⭐${p.price_stars}` : 'Pass'}</span></span>
                    : p.kind === 'video' && <span className="absolute bottom-1.5 left-1.5"><Play size={14} className="text-white" fill="white" /></span>}
                </button>
              )
            })}
          </div>
        )
      })()}

      {/* popup for locked posts, shared links, etc. */}
      {opened && createPortal(
        <div className="fixed inset-0 z-50 bg-black/80 overflow-y-auto" onClick={() => setOpenId(null)} data-testid="post-popup">
          <div className="min-h-full flex items-center justify-center p-3" >
            <div className="w-full max-w-md relative" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setOpenId(null)} aria-label="Close" className="absolute -top-1 right-0 -translate-y-full w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X size={18} className="text-white" /></button>
              <PostCard post={opened} actions={actions} onOpenPhoto={openPhoto} />
            </div>
          </div>
        </div>, document.body)}

      <AnimatePresence>
        {lightbox && <MediaLightbox items={lightbox.items} startIndex={lightbox.start} onClose={() => setLightbox(null)} />}
      </AnimatePresence>
      {actions.modals}
    </div>
  )
}

const Empty = ({ text }) => <div className="text-center text-gray-500 py-10"><Film size={32} className="mx-auto mb-2 text-gray-600" /><p className="text-sm">{text}</p></div>
