import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Share2, Lock, Star, Eye, Loader2, Flag, BadgeCheck } from 'lucide-react'
import api from '../../utils/api'
import { contentSrc, fmtCount, timeAgo, viewerId } from '../../utils/content'

// One post in a model's feed (like a creator page): her name + time, the photo/video, caption, like / share.
// Free and unlocked posts show the real media; locked ones show a blurred teaser with the unlock / pass buttons.
export default function PostCard({ post, actions, onOpenPhoto, showHeader = true }) {
  const m = post.model || {}
  const [counted, setCounted] = useState(false)
  const cover = contentSrc(post.thumb_url || post.preview_url)
  const locked = post.locked
  const vref = useRef(null)
  const canPass = locked && m.sub_price_stars && (post.access === 'subscribers' || post.free_for_subscribers)

  const onPlay = () => {
    if (counted) return
    setCounted(true)
    api.post(`/content/${post.id}/view`, { viewer: viewerId() }).catch(() => {})
  }

  return (
    <article className="bg-dark-800 border border-dark-700 rounded-2xl overflow-hidden" data-testid="post-card" data-post-id={post.id}>
      {showHeader && (
        <header className="flex items-center gap-3 px-3.5 py-3">
          <Link to={`/escort/${m.uuid}`} className="w-10 h-10 rounded-full overflow-hidden bg-dark-700 flex-shrink-0">{m.avatar && <img src={m.avatar} alt="" className="w-full h-full object-cover" />}</Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white flex items-center gap-1 truncate">{m.name}{m.verified && <BadgeCheck size={14} className="text-sky-400 flex-shrink-0" />}</p>
            <p className="text-[11px] text-gray-500">{timeAgo(post.created_at)} · {post.kind === 'video' ? 'Video' : 'Photo'}</p>
          </div>
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${post.access === 'public' ? 'bg-green-500/15 text-green-300' : post.access === 'paid' ? 'bg-amber-400 text-black' : 'bg-brand-600 text-white'}`}>
            {post.access === 'public' ? 'Free' : post.access === 'paid' ? `⭐${post.price_stars}` : 'Pass'}
          </span>
        </header>
      )}

      {/* media */}
      {!locked && post.kind === 'video' && (
        <video ref={vref} src={contentSrc(post.media_url)} poster={cover || undefined} controls playsInline preload="metadata" onPlay={onPlay}
          controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} className="w-full max-h-[75vh] bg-black object-contain" data-testid="post-video" />
      )}
      {!locked && post.kind === 'image' && (
        <button type="button" onClick={() => onOpenPhoto?.(post)} className="block w-full bg-black" aria-label="View photo">
          <img src={contentSrc(post.media_url)} alt={post.caption || ''} loading="lazy" draggable={false} onContextMenu={(e) => e.preventDefault()} className="w-full max-h-[75vh] object-contain cursor-zoom-in" data-testid="post-image" />
        </button>
      )}
      {locked && (
        <div className="relative w-full aspect-[4/5] bg-dark-700 overflow-hidden flex items-center justify-center" data-testid="post-locked">
          {cover ? <img src={cover} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl" /> : <div className="absolute inset-0 bg-gradient-to-b from-brand-900/50 to-dark-800" />}
          <div className="absolute inset-0 bg-black/45" />
          <div className="relative z-10 w-[75%] max-w-[260px] text-center">
            <div className="w-12 h-12 rounded-full bg-black/55 border border-white/20 flex items-center justify-center mx-auto mb-2.5"><Lock size={20} className="text-white" /></div>
            <p className="text-white font-semibold">{post.access === 'subscribers' ? 'Subscribers only' : `Locked ${post.kind}`}</p>
            <p className="text-gray-300 text-xs mt-0.5 mb-3.5">{post.access === 'subscribers' ? `Get ${m.name}'s monthly pass to see this` : 'Unlock once, keep it'}</p>
            {post.access === 'paid' && (
              <button onClick={() => actions.unlock(post)} disabled={actions.busy === post.id} className="btn-primary w-full justify-center h-11" data-testid="post-unlock">
                {actions.busy === post.id ? <Loader2 size={15} className="animate-spin" /> : <Star size={15} />} Unlock · ⭐{post.price_stars}
              </button>
            )}
            {canPass && (
              <button onClick={() => actions.subscribe(m)} disabled={actions.busy === `sub-${m.uuid}`}
                className={`w-full h-11 flex items-center justify-center gap-2 rounded-xl font-semibold text-sm mt-2 ${post.access === 'paid' ? 'btn-ghost' : 'btn-primary'}`} data-testid="post-subscribe">
                <Star size={14} /> {post.access === 'paid' ? 'Or subscribe' : 'Subscribe'} · ⭐{m.sub_price_stars}/month
              </button>
            )}
          </div>
        </div>
      )}

      {/* caption + actions */}
      <div className="px-3.5 py-3">
        {post.caption && <p className="text-sm text-gray-200 mb-2.5 whitespace-pre-line">{post.caption}</p>}
        <div className="flex items-center gap-5 text-gray-400">
          <button onClick={() => actions.like(post)} className="flex items-center gap-1.5 text-sm hover:text-white" aria-label="Like" data-testid="post-like">
            <Heart size={20} className={post.liked ? 'text-brand-500' : ''} fill={post.liked ? 'currentColor' : 'none'} /> {fmtCount(post.likes)}
          </button>
          <button onClick={() => actions.share(post)} className="flex items-center gap-1.5 text-sm hover:text-white" aria-label="Share"><Share2 size={19} /> Share</button>
          {post.views > 0 && <span className="flex items-center gap-1 text-xs ml-auto"><Eye size={14} /> {fmtCount(post.views)}</span>}
          <button onClick={() => actions.report(post)} aria-label="Report" className={`${post.views > 0 ? '' : 'ml-auto'} text-gray-600 hover:text-gray-300`}><Flag size={14} /></button>
        </div>
      </div>
    </article>
  )
}
