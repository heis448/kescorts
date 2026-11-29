import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { SponsoredMini } from './SponsoredRail'

// A second, multi-row Sponsored section that sits inside the Discover feed (the top row stays a single swipeable strip).
// Phones show 4 cards (2 rows), tablets 6 (2 rows of 3), desktop 8 (2 rows of 4).
const FULL = 'col-span-2 sm:col-span-3 lg:col-span-4'
const visibility = (i) => (i < 4 ? '' : i < 6 ? 'hidden sm:block' : 'hidden lg:block')

export default function SponsoredBlock({ items = [] }) {
  if (items.length < 2) return null
  return (
    <section className={`${FULL} rounded-3xl border border-amber-400/20 bg-gradient-to-b from-amber-400/[0.06] to-transparent p-3 sm:p-4`} data-testid="sponsored-block">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          More sponsored
          <span className="text-[10px] font-semibold text-amber-400 border border-amber-400/40 rounded-full px-2 py-0.5">Ad</span>
        </h3>
        <Link to="/sponsored" className="text-xs text-brand-400 flex items-center gap-1">See all <ArrowRight size={12} /></Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {items.slice(0, 8).map((s, i) => (
          <div key={s.id} className={visibility(i)}><SponsoredMini s={s} fluid /></div>
        ))}
      </div>
    </section>
  )
}
