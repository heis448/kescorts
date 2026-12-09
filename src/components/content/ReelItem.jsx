import { useRef, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Share2, Volume2, VolumeX, Lock, Star, Flag, Play, Loader2, BadgeCheck, Film } from 'lucide-react'
import { contentSrc, fmtCount } from '../../utils/content'
import api from '../../utils/api'
import { viewerId } from '../../utils/content'
import useAuthStore from '../../store/authStore'

// One full-screen reel. Free reels play; locked reels show a blurred teaser + what it takes to unlock.
export default function ReelItem({ post, active, muted, onToggleMute, actions }) {
  const { user } = useAuthStore()
  const vref = useRef(null)
  const [paused, setPaused] = useState(false)
  const [counted, setCounted] = useState(false)
  const [broken, setBroken] = useState(false)   // this browser can't play the file (e.g. an iPhone HEVC .mov in Chrome)
  const locked = post.locked
  const isVideo = post.kind === 'video'
  const m = post.model || {}

  // play only the reel that is on screen
  useEffect(() => {
    const v = vref.current
    if (!v) return
    if (active && !paused) v.play?.().catch(() => {})
    else { v.pause?.(); if (!active) { try { v.currentTime = 0 } catch {} } }
  }, [active, paused, post.media_url])
  useEffect(() => { if (!active) setPaused(false) }, [active])

  // count a view once it is actually watched
  useEffect(() => {
    if (!active || counted || locked) return
    const t = setTimeout(() => { setCounted(true); api.post(`/content/${post.id}/view`, { viewer: viewerId() }).catch(() => {}) }, 1500)
    return () => clearTimeout(t)
  }, [active, counted, locked, post.id])

  const cover = contentSrc(post.thumb_url || post.preview_url)
  const showPaySubscribe = locked && post.model?.sub_price_stars && (post.access === 'subscribers' || post.free_for_subscribers)
  const watermark = !locked && post.access !== 'public'

  return (
    <section className="relative w-full h-[100dvh] snap-start snap-always bg-black overflow-hidden flex items-center justify-center" data-testid="reel" data-reel-id={post.id}>
      {/* media */}
      {!locked && isVideo && (
        <video ref={vref} src={contentSrc(post.media_url)} poster={cover || undefined} loop muted={muted} playsInline preload={active ? 'auto' : 'metadata'}
          className="absolute inset-0 w-full h-full object-contain bg-black" onClick={() => setPaused(p => !p)} controlsList="nodownload noplaybackrate" disablePictureInPicture onContextMenu={(e) => e.preventDefault()} onError={() => setBroken(true)} />
      )}
      {!locked && !isVideo && <img src={contentSrc(post.media_url)} alt={post.caption || ''} className="absolute inset-0 w-full h-full object-contain" draggable={false} onContextMenu={(e) => e.preventDefault()} />}
      {locked && (
        <>
          {cover ? <img src={cover} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-90" /> : <div className="absolute inset-0 bg-gradient-to-b from-brand-900/60 via-dark-800 to-black" />}
          <div className="absolute inset-0 bg-black/45" />
          <div className="relative z-10 w-[66%] max-w-[260px] mr-10 text-center" data-testid="reel-locked">
            <div className="w-14 h-14 rounded-full bg-black/55 border border-white/20 flex items-center justify-center mx-auto mb-3"><Lock size={24} className="text-white" /></div>
            <p className="text-white font-semibold text-lg leading-tight">{post.access === 'subscribers' ? 'Subscribers only' : 'Locked video'}</p>
            <p className="text-gray-300 text-xs mt-1 mb-4">{post.access === 'subscribers' ? `Get ${m.name}'s monthly pass to watch` : `Unlock once, watch any time`}</p>
            {post.access === 'paid' && (
              <button onClick={() => actions.unlock(post)} disabled={actions.busy === post.id} className="btn-primary w-full justify-center h-12" data-testid="reel-unlock">
                {actions.busy === post.id ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} />} Unlock · ⭐{post.price_stars}
              </button>
            )}
            {showPaySubscribe && (
              <button onClick={() => actions.subscribe(m)} disabled={actions.busy === `sub-${m.uuid}`}
                className={`w-full justify-center h-12 flex items-center gap-2 rounded-xl font-semibold text-sm mt-2 ${post.access === 'paid' ? 'btn-ghost' : 'btn-primary'}`} data-testid="reel-subscribe">
                <Star size={15} /> {post.access === 'paid' ? 'Or subscribe' : 'Subscribe'} · ⭐{m.sub_price_stars}/month
              </button>
            )}
            {!user && <p className="text-[11px] text-gray-400 mt-3">Free to join. You'll be asked to sign up.</p>}
          </div>
        </>
      )}

      {broken && !locked && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-10 bg-black/80">
          <Film size={30} className="text-gray-500 mb-2" />
          <p className="text-white font-semibold text-sm">This video can't play on your device</p>
          <p className="text-gray-400 text-xs mt-1">Its format isn't supported by this browser. Try Safari or another device.</p>
        </div>
      )}

      {/* paused indicator */}
      {!locked && isVideo && paused && active && <div className="absolute z-10 w-16 h-16 rounded-full bg-black/50 flex items-center justify-center pointer-events-none"><Play size={28} className="text-white ml-1" fill="white" /></div>}

      {/* watermark on paid media, to discourage leaks */}
      {watermark && (
        <div className="absolute inset-x-0 top-[38%] z-10 pointer-events-none select-none text-center text-white/25 text-xs tracking-widest" aria-hidden="true">
          RedRoom254 · {user?.name || user?.email?.split('@')[0] || 'member'}
        </div>
      )}

      {/* mute */}
      {!locked && isVideo && (
        <button aria-label={muted ? 'Unmute' : 'Mute'} onClick={onToggleMute} className="absolute top-14 right-3 z-20 w-9 h-9 rounded-full bg-black/45 flex items-center justify-center">
          {muted ? <VolumeX size={17} className="text-white" /> : <Volume2 size={17} className="text-white" />}
        </button>
      )}

      {/* right rail */}
      <div className="absolute right-2.5 bottom-24 z-20 flex flex-col items-center gap-4">
        <Link to={`/escort/${m.uuid}`} aria-label={`${m.name} profile`} className="relative">
          <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white bg-dark-700">{m.avatar && <img src={m.avatar} alt="" className="w-full h-full object-cover" />}</div>
        </Link>
        <RailButton label={fmtCount(post.likes)} onClick={() => actions.like(post)} testid="reel-like" aria="Like">
          <Heart size={26} className={post.liked ? 'text-brand-500' : 'text-white'} fill={post.liked ? 'currentColor' : 'none'} />
        </RailButton>
        <RailButton label="Chat" onClick={() => actions.chat(m)} testid="reel-chat" aria="Chat"><MessageCircle size={25} className="text-white" /></RailButton>
        <RailButton label="Share" onClick={() => actions.share(post)} testid="reel-share" aria="Share"><Share2 size={24} className="text-white" /></RailButton>
        <RailButton label="" onClick={() => actions.report(post)} aria="Report"><Flag size={17} className="text-white/70" /></RailButton>
      </div>

      {/* caption */}
      <div className="absolute left-3 right-16 bottom-6 z-20 text-left" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <Link to={`/escort/${m.uuid}`} className="inline-flex items-center gap-1.5 text-white font-bold text-[15px] drop-shadow">
          @{m.name}{m.verified && <BadgeCheck size={15} className="text-sky-400" />}
        </Link>
        {post.caption && <p className="text-white/90 text-sm mt-1 line-clamp-3 drop-shadow">{post.caption}</p>}
        <div className="flex items-center gap-2 mt-2 text-[11px]">
          <span className="px-2 py-0.5 rounded-full bg-black/50 text-white">{post.access === 'public' ? 'Free' : post.access === 'paid' ? `⭐${post.price_stars}` : 'Subscribers'}</span>
          {post.views > 0 && <span className="text-white/70">{fmtCount(post.views)} views</span>}
        </div>
      </div>
    </section>
  )
}

function RailButton({ children, label, onClick, testid, aria }) {
  return (
    <button onClick={onClick} aria-label={aria} data-testid={testid} className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform">
      <span className="w-11 h-11 rounded-full bg-black/35 flex items-center justify-center">{children}</span>
      {label ? <span className="text-[11px] text-white drop-shadow">{label}</span> : null}
    </button>
  )
}
