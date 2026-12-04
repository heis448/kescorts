import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Play, Lock, ArrowRight, Film } from 'lucide-react'
import api from '../../utils/api'
import ScrollRail from '../ui/ScrollRail'
import { contentSrc, fmtCount } from '../../utils/content'

// Home page: a row of vertical reel covers. Tapping one opens the full-screen feed at that reel.
export default function ReelsStrip() {
  const [items, setItems] = useState([])
  useEffect(() => { api.get('/content/feed?limit=12').then(r => setItems(r.data?.items || [])).catch(() => {}) }, [])
  if (!items.length) return null
  return (
    <section className="mt-5" data-testid="reels-strip">
      <div className="flex items-center justify-between px-4 mb-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2"><Film size={16} className="text-brand-400" /> Reels</h2>
        <Link to="/reels" className="text-xs text-brand-400 flex items-center gap-1" data-testid="reels-see-all">Watch all <ArrowRight size={12} /></Link>
      </div>
      <ScrollRail className="flex gap-3 overflow-x-auto snap-x no-scrollbar px-4 pb-1">
        {items.map(p => {
          const cover = contentSrc(p.thumb_url || p.preview_url)
          return (
            <Link key={p.id} to={`/reels/${p.id}`} data-testid="reel-card"
              className="relative flex-shrink-0 snap-start w-[34vw] max-w-[150px] sm:w-36 aspect-[9/16] rounded-2xl overflow-hidden bg-dark-700 border border-dark-600 group">
              {cover ? <img src={cover} alt="" loading="lazy" className={`w-full h-full object-cover ${p.locked ? 'scale-110' : ''}`} draggable={false} />
                     : <div className="w-full h-full bg-gradient-to-b from-brand-900/50 to-dark-800" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
                {p.locked ? <span className="w-6 h-6 rounded-full bg-black/60 flex items-center justify-center"><Lock size={12} className="text-white" /></span> : <span />}
                {p.access === 'paid' && <span className="text-[10px] font-bold bg-amber-400 text-black px-1.5 py-0.5 rounded-full">⭐{p.price_stars}</span>}
                {p.access === 'subscribers' && <span className="text-[10px] font-bold bg-brand-600 text-white px-1.5 py-0.5 rounded-full">PASS</span>}
              </div>
              {!p.locked && <span className="absolute inset-0 flex items-center justify-center"><span className="w-9 h-9 rounded-full bg-black/45 flex items-center justify-center"><Play size={16} className="text-white ml-0.5" fill="white" /></span></span>}
              <div className="absolute bottom-2 left-2 right-2">
                <p className="text-white text-xs font-semibold truncate">{p.model?.name}</p>
                {p.views > 0 && <p className="text-white/70 text-[10px]">{fmtCount(p.views)} views</p>}
              </div>
            </Link>
          )
        })}
      </ScrollRail>
    </section>
  )
}
