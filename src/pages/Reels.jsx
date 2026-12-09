import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom'
import { X, Loader2, Film } from 'lucide-react'
import api from '../utils/api'
import Seo from '../components/Seo'
import ReelItem from '../components/content/ReelItem'
import useContentActions from '../components/content/useContentActions'

// Full-screen vertical feed (swipe up for the next one). /reels, /reels/:id (open one), ?model=<uuid> (only her posts).
export default function Reels() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const model = sp.get('model')
  const navigate = useNavigate()

  const [items, setItems]     = useState([])
  const [next, setNext]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [active, setActive]   = useState(0)
  const [muted, setMuted]     = useState(true)
  const colRef = useRef(null)
  const loadingMore = useRef(false)

  const patch = (pid, changes) => setItems(list => list.map(p => (p.id === pid ? { ...p, ...changes } : p)))

  const load = useCallback(async ({ cursor = null, reset = false } = {}) => {
    try {
      let list = [], nxt = null
      if (model) {
        const { data } = await api.get(`/content/model/${model}?kind=video`)     // photos never play in Reels
        list = (data.items || []).filter(p => p.kind === 'video')
      } else {
        const { data } = await api.get(`/content/feed?limit=8${cursor ? `&cursor=${cursor}` : ''}`)
        list = data.items || []; nxt = data.next
      }
      // deep link: make sure the shared reel is first
      if (reset && id && !list.some(p => String(p.id) === String(id))) {
        try {
          const { data } = await api.get(`/content/${id}`)
          // a PHOTO post is not a reel: send the visitor to the model's page instead of playing it here
          if (data.kind === 'image') { navigate(`/escort/${data.model.uuid}?tab=content&post=${data.id}`, { replace: true }); return }
          list = [data, ...list]
        } catch { /* not available */ }
      } else if (reset && id) {
        const i = list.findIndex(p => String(p.id) === String(id))
        if (i > 0) list = [list[i], ...list.slice(0, i), ...list.slice(i + 1)]
      }
      setItems(prev => (reset ? list : [...prev, ...list.filter(n => !prev.some(p => p.id === n.id))]))
      setNext(nxt)
    } catch { /* leave what we have */ }
    setLoading(false)
  }, [model, id]) // eslint-disable-line

  useEffect(() => { setLoading(true); load({ reset: true }) }, [load])

  const actions = useContentActions({ onPatch: patch, onRefresh: () => load({ reset: true }), from: id ? `/reels/${id}` : '/reels' })

  // which reel is on screen
  useEffect(() => {
    const root = colRef.current
    if (!root) return
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.6) setActive(Number(e.target.dataset.index)) })
    }, { root, threshold: [0.6] })
    root.querySelectorAll('[data-reel-id]').forEach((el, i) => { el.dataset.index = i; io.observe(el) })
    return () => io.disconnect()
  }, [items.length])

  // endless: load more when near the end
  useEffect(() => {
    if (!next || loadingMore.current || active < items.length - 3) return
    loadingMore.current = true
    load({ cursor: next }).finally(() => { loadingMore.current = false })
  }, [active, next, items.length, load])

  // keep the address in step with what is on screen (so the browser's Share / copy gives the right link)
  useEffect(() => {
    const p = items[active]
    if (p) { try { window.history.replaceState(null, '', `/reels/${p.id}${model ? `?model=${model}` : ''}`) } catch {} }
  }, [active, items, model])

  // keyboard (desktop)
  useEffect(() => {
    const h = (e) => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
      e.preventDefault()
      colRef.current?.scrollBy({ top: (e.key === 'ArrowDown' ? 1 : -1) * colRef.current.clientHeight, behavior: 'smooth' })
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const close = () => { if (window.history.length > 1) navigate(-1); else navigate('/') }

  return (
    <div className="fixed inset-0 z-40 bg-black" data-testid="reels-page">
      <Seo title="Reels | RedRoom254" description="Watch short videos from verified models on RedRoom254." path="/reels" />
      <button onClick={close} aria-label="Close" className="absolute top-3 left-3 z-40 w-10 h-10 rounded-full bg-black/50 flex items-center justify-center"><X size={20} className="text-white" /></button>
      <p className="absolute top-4 left-0 right-0 z-30 text-center text-white font-semibold text-sm pointer-events-none drop-shadow">Reels</p>

      <div ref={colRef} className="h-full w-full max-w-[480px] mx-auto overflow-y-scroll snap-y snap-mandatory no-scrollbar overscroll-contain">
        {loading && items.length === 0 && <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-gray-500" /></div>}
        {!loading && items.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-8">
            <Film size={40} className="text-gray-600 mb-3" />
            <p className="text-white font-semibold">No reels yet</p>
            <p className="text-gray-500 text-sm mt-1 mb-4">Check back soon, models are posting.</p>
            <Link to="/" className="btn-primary">Back to home</Link>
          </div>
        )}
        {items.map((p, i) => (
          <ReelItem key={p.id} post={p} active={i === active} muted={muted} onToggleMute={() => setMuted(m => !m)} actions={actions} />
        ))}
      </div>
      {actions.modals}
    </div>
  )
}
