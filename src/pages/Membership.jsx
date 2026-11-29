import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Crown, Check, Zap, Minus, Smartphone, UserCheck, Rocket } from 'lucide-react'
import api from '../utils/api'
import { reportError } from '../utils/reportError'
import useAuthStore from '../store/authStore'
import MpesaModal from '../components/ui/MpesaModal'
import toast from 'react-hot-toast'

const DURATIONS = [
  { days: 3,  label: '3 Days',  key: 'price_3d' },
  { days: 7,  label: '7 Days',  key: 'price_7d' },
  { days: 15, label: '15 Days', key: 'price_15d' },
  { days: 30, label: '30 Days', key: 'price_30d' },
]

const TIER_COLORS = {
  Regular:   'border-dark-500',
  Prime:     'border-purple-500/50',
  'Prime VIP': 'border-fuchsia-500/50',
  VIP:       'border-amber-500/50',
}
const TIER_GLOW = {
  VIP: 'shadow-amber-500/20',
  'Prime VIP': 'shadow-fuchsia-500/20',
  Prime: 'shadow-purple-500/20',
}

// Plain-language level + where the profile appears. Keyed by the plan's listing position, so renaming or adding a plan
// in admin still gets a sensible label. Plans are shown lowest → highest.
const LEVELS = {
  bottom:   { tag: 'Starter', blurb: 'Get listed and start receiving messages', where: 'Standard listing' },
  middle:   { tag: 'Plus',    blurb: 'More visibility than Starter',             where: 'Mid listing' },
  top:      { tag: 'Pro',     blurb: 'Stand out at the top of the listings',     where: 'Top of listings' },
  featured: { tag: 'Max',     blurb: 'Maximum reach, shown on the home page',    where: 'Featured on home page + top' },
}
const has = (tier, re) => (tier.features || []).some(f => re.test(f))
const photos = (t) => (t.max_photos == null || t.max_photos >= 999 ? 'Unlimited' : `Up to ${t.max_photos}`)
const videos = (t) => (t.max_videos == null ? 'Unlimited' : `Up to ${t.max_videos}`)

const STEPS = [
  { icon: Crown,      title: 'Pick a plan',     text: 'Higher plans rank higher' },
  { icon: Smartphone, title: 'Pay with M-Pesa', text: 'Instant, no card needed' },
  { icon: Rocket,     title: 'Go live',         text: 'Your profile is active right away' },
]

const Yes = () => <Check size={16} className="text-green-400 mx-auto" aria-label="Included" />
const No  = () => <Minus size={16} className="text-gray-600 mx-auto" aria-label="Not included" />

export default function Membership() {
  const [tiers, setTiers]       = useState([])
  const [duration, setDuration] = useState(30)
  const [selected, setSelected] = useState(null)
  const [modal, setModal]       = useState(false)
  const { membership, fetchMe } = useAuthStore()

  useEffect(() => {
    api.get('/membership/tiers').then(r => setTiers(r.data)).catch(e => reportError(e, 'Could not load membership plans'))
  }, [])

  // lowest → highest, always (the API already sorts by price; this keeps it right if that ever changes)
  const sorted = [...tiers].sort((a, b) => (a.price_30d || 0) - (b.price_30d || 0))
  const priceKey = DURATIONS.find(d => d.days === duration)?.key
  // how much cheaper per day a longer plan is, versus paying 3 days at a time
  const saving = (t) => {
    const perDay = (t[priceKey] || 0) / duration, base = (t.price_3d || 0) / 3
    return base > 0 && duration > 3 ? Math.round((1 - perDay / base) * 100) : 0
  }
  const bestSaving = sorted.length ? Math.max(...sorted.map(saving)) : 0

  const handleBuy = (tier) => {
    setSelected(tier)
    setModal(true)
  }

  const handleSuccess = () => {
    toast.success('Membership activated!')
    fetchMe()
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 sm:py-12 page-enter">
      <div className="text-center mb-8">
        <Crown className="mx-auto text-amber-400 mb-3" size={36} />
        <h1 className="font-display font-bold text-3xl sm:text-4xl text-white mb-2">Membership Plans</h1>
        <p className="text-gray-500 text-sm sm:text-base">For models (escorts): pick a plan to activate your profile and start getting members.</p>
      </div>

      {/* How it works */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-8 max-w-2xl mx-auto">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="rounded-2xl bg-dark-800 border border-dark-700 p-3 text-center">
            <div className="w-8 h-8 mx-auto mb-1.5 rounded-full bg-brand-500/15 flex items-center justify-center"><Icon size={15} className="text-brand-400" /></div>
            <p className="text-xs font-semibold text-white">{i + 1}. {title}</p>
            <p className="text-[11px] text-gray-500 mt-0.5 hidden sm:block">{text}</p>
          </div>
        ))}
      </div>

      {/* Active membership */}
      {membership && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-4 mb-6 flex items-center justify-between">
          <div>
            <p className="text-green-400 font-semibold">Your plan: {membership.tier_name}</p>
            <p className="text-green-400/70 text-sm mt-0.5">Expires {new Date(membership.expires_at).toLocaleDateString()}</p>
          </div>
          <span className="badge bg-green-500/20 text-green-400 border border-green-500/30">Active</span>
        </div>
      )}

      {/* Duration selector */}
      <div className="mb-8">
        <div className="flex justify-center gap-2">
          {DURATIONS.map(d => (
            <button key={d.days} onClick={() => setDuration(d.days)}
              className={`px-3.5 sm:px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                duration === d.days
                  ? 'bg-brand-600 border-brand-500 text-white'
                  : 'border-dark-500 text-gray-400 hover:border-brand-500 hover:text-white'
              }`}>
              {d.label}
            </button>
          ))}
        </div>
        <p className="text-center text-xs mt-2.5 h-4">
          {bestSaving > 0
            ? <span className="text-green-400">Longer plans cost less per day, save up to {bestSaving}% on {duration} days</span>
            : <span className="text-gray-500">Choose longer to pay less per day</span>}
        </p>
      </div>

      {/* Plans, lowest → highest */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
        {sorted.map((tier, i) => {
          const price = tier[priceKey]
          const isVip = tier.name === 'VIP'
          const lvl = LEVELS[tier.position] || {}
          const isMine = membership?.tier_name === tier.name
          const save = saving(tier)

          return (
            <motion.div key={tier.id}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              data-testid="plan-card"
              className={`relative card border-2 p-5 sm:p-6 flex flex-col ${TIER_COLORS[tier.name] || 'border-dark-500'} ${isVip ? `shadow-2xl ${TIER_GLOW[tier.name]}` : ''}`}
            >
              {isVip && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-black text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">MOST POPULAR</div>
              )}

              <div className="mb-4">
                {lvl.tag && <p className="text-[10px] uppercase tracking-widest text-gray-500 font-semibold">Level {i + 1} · {lvl.tag}</p>}
                <h3 className="font-display font-bold text-xl text-white mt-0.5">{tier.name}</h3>
                {lvl.blurb && <p className="text-xs text-gray-500 mt-1 min-h-[2rem]">{lvl.blurb}</p>}
                <div className="mt-3">
                  <span className="font-mono font-black text-3xl text-white">KSh {price?.toLocaleString()}</span>
                  <span className="text-gray-500 text-sm ml-1">/ {duration} days</span>
                </div>
                <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                  <span>≈ KSh {Math.round((price || 0) / duration).toLocaleString()} / day</span>
                  {save > 0 && <span className="text-green-400 font-semibold">save {save}%</span>}
                </p>
              </div>

              {lvl.where && (
                <p className="text-xs text-gray-300 bg-dark-700/60 border border-dark-600 rounded-lg px-2.5 py-1.5 mb-3">
                  <span className="text-gray-500">Appears: </span>{lvl.where}
                </p>
              )}

              <ul className="space-y-2 mb-6 flex-1">
                {tier.features?.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-400">
                    <Check size={14} className="text-brand-400 mt-0.5 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>

              <button onClick={() => handleBuy(tier)}
                className={`w-full py-2.5 rounded-xl font-medium text-sm transition-all active:scale-95 ${
                  isVip
                    ? 'bg-amber-500 hover:bg-amber-400 text-black'
                    : 'bg-dark-600 hover:bg-brand-600 text-white border border-dark-500 hover:border-brand-500'
                }`}>
                <Zap size={14} className="inline mr-1.5" />
                {isMine ? `Extend ${tier.name}` : `Get ${tier.name}`}
              </button>
            </motion.div>
          )
        })}
      </div>

      {/* Compare plans */}
      {sorted.length > 1 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2"><UserCheck size={18} className="text-brand-400" /> Compare plans</h2>
          <div className="overflow-x-auto rounded-2xl border border-dark-700 bg-dark-800" data-testid="plan-compare">
            <table className="w-full text-sm min-w-[520px]">
              <thead>
                <tr className="border-b border-dark-700">
                  <th className="text-left font-medium text-gray-500 px-4 py-3 sticky left-0 bg-dark-800 z-10"> </th>
                  {sorted.map(t => <th key={t.id} className={`px-3 py-3 font-bold ${t.name === 'VIP' ? 'text-amber-400' : 'text-white'}`}>{t.name}</th>)}
                </tr>
              </thead>
              <tbody className="text-gray-300">
                {[
                  ['Price (' + duration + ' days)', (t) => <span className="font-mono">KSh {t[priceKey]?.toLocaleString()}</span>],
                  ['Where you appear',     (t) => <span className="text-xs">{LEVELS[t.position]?.where || '—'}</span>],
                  ['Photos',               (t) => photos(t)],
                  ['Videos',               (t) => videos(t)],
                  ['Bold listing',         (t) => (has(t, /bold/i) ? <Yes /> : <No />)],
                  ['Home page featured row', (t) => (t.position === 'featured' || has(t, /homepage|home page/i) ? <Yes /> : <No />)],
                  ['Chat enabled',         (t) => (has(t, /chat/i) ? <Yes /> : <No />)],
                ].map(([label, cell]) => (
                  <tr key={label} className="border-b border-dark-700/60 last:border-0">
                    <td className="px-4 py-3 text-gray-400 sticky left-0 bg-dark-800 z-10 whitespace-nowrap">{label}</td>
                    {sorted.map(t => <td key={t.id} className="px-3 py-3 text-center">{cell(t)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-3">All plans are paid with M-Pesa and start immediately. Your profile stays visible until the plan ends.</p>
        </section>
      )}

      {/* M-Pesa modal */}
      {selected && (
        <MpesaModal
          isOpen={modal}
          onClose={() => setModal(false)}
          onSuccess={handleSuccess}
          title={`${selected.name} Membership`}
          amount={selected[priceKey]}
          endpoint="/membership/buy"
          verifyEndpoint="/membership/verify"
          payload={{ tier_id: selected.id, duration_days: duration }}
        />
      )}
    </div>
  )
}
