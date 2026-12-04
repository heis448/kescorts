import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Play, Star, Loader2, Film, Check } from 'lucide-react'
import api from '../../utils/api'
import useContentActions from './useContentActions'
import { contentSrc } from '../../utils/content'

// The "Content" tab on a model's profile: her posts (free ones play, paid ones are blurred) + her monthly pass.
export default function ProfileContent({ uuid, name, onCount }) {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => api.get(`/content/model/${uuid}`).then(r => { setData(r.data); onCount?.(r.data.items?.length || 0) }).catch(() => setData({ items: [] })).finally(() => setLoading(false)), [uuid]) // eslint-disable-line
  useEffect(() => { load() }, [load])

  const patch = (pid, ch) => setData(d => ({ ...d, items: d.items.map(p => (p.id === pid ? { ...p, ...ch } : p)) }))
  const actions = useContentActions({ onPatch: patch, onRefresh: load, from: `/escort/${uuid}` })

  if (loading) return <div className="flex justify-center py-10"><Loader2 className="animate-spin text-gray-500" /></div>
  const items = data?.items || []
  const model = { uuid, name, sub_price_stars: data?.sub_price_stars }

  return (
    <div data-testid="profile-content">
      {data?.sub_price_stars ? (
        <div className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-600/15 to-transparent p-4 mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-white font-semibold text-sm flex items-center gap-1.5"><Star size={14} className="text-amber-400" /> Monthly pass · ⭐{data.sub_price_stars}</p>
            <p className="text-xs text-gray-400 mt-0.5">{data.subscribed ? `Active until ${new Date(data.expires_at).toLocaleDateString()}` : `Watch all her subscriber posts for ${data.sub_days || 30} days`}</p>
          </div>
          {data.subscribed
            ? <span className="flex items-center gap-1 text-xs text-green-400"><Check size={14} /> Subscribed</span>
            : <button onClick={() => actions.subscribe(model)} disabled={actions.busy === `sub-${uuid}`} className="btn-primary text-sm px-4" data-testid="profile-subscribe">
                {actions.busy === `sub-${uuid}` ? <Loader2 size={14} className="animate-spin" /> : 'Subscribe'}
              </button>}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="text-center text-gray-500 py-10"><Film size={32} className="mx-auto mb-2 text-gray-600" /><p className="text-sm">No posts yet</p></div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {items.map(p => {
            const cover = contentSrc(p.thumb_url || p.preview_url)
            return (
              <Link key={p.id} to={`/reels/${p.id}?model=${uuid}`} data-testid="content-tile"
                className="relative aspect-[3/4] rounded-xl overflow-hidden bg-dark-700 block">
                {cover ? <img src={cover} alt="" loading="lazy" className={`w-full h-full object-cover ${p.locked ? 'scale-110' : ''}`} /> : <div className="w-full h-full bg-gradient-to-b from-brand-900/40 to-dark-800" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                {p.locked
                  ? <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white"><Lock size={18} /><span className="text-[11px] font-bold">{p.access === 'paid' ? `⭐${p.price_stars}` : 'Pass'}</span></span>
                  : p.kind === 'video' && <span className="absolute bottom-1.5 left-1.5"><Play size={14} className="text-white" fill="white" /></span>}
              </Link>
            )
          })}
        </div>
      )}
      {actions.modals}
    </div>
  )
}
