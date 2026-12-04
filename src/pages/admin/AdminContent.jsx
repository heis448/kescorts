import { useState, useEffect, useCallback } from 'react'
import { Loader2, Check, X, Trash2, Flag, Film, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { contentSrc, ACCESS_LABEL } from '../../utils/content'

const FILTERS = [['pending', 'To review'], ['approved', 'Live'], ['rejected', 'Rejected'], ['removed', 'Removed'], ['', 'All']]

// Review queue for reels & paid content: approve, reject or remove. Posts reported by 3+ people come back here.
export default function AdminContent() {
  const [status, setStatus] = useState('pending')
  const [items, setItems]   = useState(null)
  const load = useCallback(() => { setItems(null); api.get(`/content/admin/list${status ? `?status=${status}` : ''}`).then(r => setItems(r.data.items || [])).catch(() => setItems([])) }, [status])
  useEffect(() => { load() }, [load])

  const setPostStatus = async (p, to) => {
    let note
    if (to === 'rejected' || to === 'removed') { note = window.prompt('Reason to show the model (optional):', 'This post broke the content rules.'); if (note === null) return }
    try { await api.put(`/content/admin/${p.id}/status`, { status: to, note }); toast.success(to === 'approved' ? 'Approved' : 'Done'); load() } catch { toast.error('Could not update') }
  }
  const del = async (p) => { if (!window.confirm('Delete this post and its files for good?')) return; try { await api.delete(`/content/${p.id}`); toast.success('Deleted'); load() } catch { toast.error('Could not delete') } }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6" data-testid="admin-content">
      <h1 className="text-2xl font-bold text-white flex items-center gap-2 mb-1"><Film size={22} className="text-brand-400" /> Reels &amp; Content</h1>
      <p className="text-sm text-gray-500 mb-4">Review what models post. Prices, the monthly pass limits and the on/off switch are in Admin → Stars → Settings.</p>

      <div className="flex gap-1.5 flex-wrap mb-5">
        {FILTERS.map(([v, label]) => <button key={v || 'all'} onClick={() => setStatus(v)} className={`px-3 py-1.5 text-sm rounded-lg ${status === v ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-400 hover:text-white'}`}>{label}</button>)}
      </div>

      {items === null ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-gray-500" /></div>
        : items.length === 0 ? <p className="text-center text-gray-500 py-16">Nothing here.</p>
        : <div className="space-y-4">
          {items.map(p => (
            <div key={p.id} className="bg-dark-800 border border-dark-700 rounded-2xl p-4 flex flex-col sm:flex-row gap-4" data-testid="admin-post">
              <div className="w-full sm:w-44 flex-shrink-0 rounded-xl overflow-hidden bg-black aspect-[9/16] sm:aspect-[3/4]">
                {p.kind === 'video'
                  ? <video src={contentSrc(p.media_url)} controls playsInline preload="metadata" className="w-full h-full object-contain" />
                  : <img src={contentSrc(p.media_url)} alt="" className="w-full h-full object-contain" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-white font-semibold">{p.model?.name}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-dark-600 text-gray-300 flex items-center gap-1">{p.access !== 'public' && <Lock size={10} />}{ACCESS_LABEL[p.access]}{p.access === 'paid' ? ` · ⭐${p.price_stars}` : ''}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-dark-600 text-gray-300 capitalize">{p.status}</span>
                  {p.reports > 0 && <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30 flex items-center gap-1"><Flag size={10} />{p.reports} report{p.reports === 1 ? '' : 's'}</span>}
                </div>
                <p className="text-sm text-gray-300 mb-2">{p.caption || <span className="text-gray-600">No caption</span>}</p>
                <p className="text-xs text-gray-500 mb-3">{new Date(p.created_at).toLocaleString()} · {p.views} views · {p.likes} likes · {p.unlocks} unlocks</p>
                <div className="flex flex-wrap gap-2">
                  {p.status !== 'approved' && <button onClick={() => setPostStatus(p, 'approved')} className="px-3 py-1.5 rounded-lg bg-green-600/20 text-green-300 border border-green-500/30 text-sm flex items-center gap-1.5"><Check size={14} /> Approve</button>}
                  {p.status !== 'rejected' && <button onClick={() => setPostStatus(p, 'rejected')} className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-sm flex items-center gap-1.5"><X size={14} /> Reject</button>}
                  {p.status !== 'removed' && <button onClick={() => setPostStatus(p, 'removed')} className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 text-sm flex items-center gap-1.5"><Flag size={14} /> Take down</button>}
                  <button onClick={() => del(p)} className="px-3 py-1.5 rounded-lg bg-dark-700 text-gray-400 hover:text-red-400 text-sm flex items-center gap-1.5"><Trash2 size={14} /> Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>}
    </div>
  )
}
