import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import api from '../utils/api'
import Seo from '../components/Seo'
import { SponsoredMini } from '../components/home/SponsoredRail'
import { SkeletonGrid } from '../components/ui/Skeleton'

// Every active sponsor in one place (the home row only shows a swipeable preview)
export default function Sponsored() {
  const [items, setItems]     = useState(null)
  const [failed, setFailed]   = useState(false)

  useEffect(() => {
    api.get('/admin/sponsored')
      .then(r => setItems((Array.isArray(r.data) ? r.data : []).filter(s => s.is_active !== false)))
      .catch(() => { setItems([]); setFailed(true) })
  }, [])

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <Seo title="Sponsored · RedRoom254" description="All sponsored listings on RedRoom254." path="/sponsored" />
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-white mb-3"><ChevronLeft size={16} /> Home</Link>
      <div className="flex items-center gap-2 mb-4">
        <h1 className="text-xl font-bold text-white">Sponsored</h1>
        {items && items.length > 0 && <span className="text-[10px] font-semibold text-amber-400 border border-amber-400/40 rounded-full px-2 py-0.5">{items.length}</span>}
      </div>

      {items === null ? (
        <SkeletonGrid />
      ) : items.length === 0 ? (
        <p className="text-center text-gray-500 py-16">{failed ? 'Could not load sponsors. Please try again.' : 'No sponsored listings right now.'}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4" data-testid="sponsored-grid">
          {items.map(s => <SponsoredMini key={s.id} s={s} fluid />)}
        </div>
      )}
    </div>
  )
}
