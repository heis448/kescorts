import { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Star, X, Check, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import Sheet from './Sheet'
import MpesaModal from './MpesaModal'

// "Buy stars" without leaving the page you are on (used when a member taps Reveal Contact with too few stars).
//   need:        stars the action costs — the sheet says how many more are missing and pre-selects a pack that covers it
//   onPurchased: called after stars were added, so the caller can carry on (e.g. reveal the number straight away)
export default function BuyStarsSheet({ open, onClose, onPurchased, need = 0, title = 'Buy Stars', subtitle }) {
  const [info, setInfo]         = useState(null)        // { wallet: { balance }, packages: [...] }
  const [kes, setKes]           = useState(null)        // KSh wallet balance
  const [pkg, setPkg]           = useState(null)
  const [method, setMethod]     = useState('wallet')
  const [buying, setBuying]     = useState(false)
  const [mpesaOpen, setMpesaOpen] = useState(false)

  const balance   = info?.wallet?.balance ?? 0
  const packages  = info?.packages || []
  const missing   = Math.max(0, need - balance)
  const canWallet = !pkg || kes == null || kes >= pkg.price_kes

  const load = () => Promise.all([
    api.get('/chat/stars').then(r => r.data).catch(() => null),
    api.get('/wallet').then(r => Number(r.data?.wallet?.available ?? 0)).catch(() => null),
  ]).then(([stars, kesAvail]) => { setInfo(stars); setKes(kesAvail); return { stars, kesAvail } })

  // When opened: load packs + KSh balance, and pre-select the smallest pack that covers what is missing
  useEffect(() => {
    if (!open) return
    setPkg(null); setMethod('wallet')
    load().then(({ stars, kesAvail }) => {
      const list = stars?.packages || []
      const lack = Math.max(0, need - (stars?.wallet?.balance ?? 0))
      const fit = list.filter(p => p.stars + p.bonus_stars >= lack).sort((a, b) => a.price_kes - b.price_kes)[0]
      if (fit) { setPkg(fit); setMethod(kesAvail != null && kesAvail < fit.price_kes ? 'mpesa' : 'wallet') }
    })
  }, [open]) // eslint-disable-line

  const pick = (p) => { setPkg(p); setMethod(kes != null && kes < p.price_kes ? 'mpesa' : method) }
  const done = (added) => { toast.success(`⭐ ${added} stars added!`); setMpesaOpen(false); onClose?.(); onPurchased?.({ added }) }

  const payWallet = async () => {
    setBuying(true)
    try {
      await api.post('/wallet/stars/buy-wallet', { package_id: pkg.id })
      done(pkg.stars + pkg.bonus_stars)
    } catch (err) { toast.error(err.response?.data?.error || 'Payment failed') }
    setBuying(false)
  }
  const pay = () => { if (method === 'mpesa') setMpesaOpen(true); else payWallet() }

  return (
    <>
      <AnimatePresence>
        {open && !mpesaOpen && (
          <Sheet onClose={onClose} className="max-w-md p-6 pt-2">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center"><Star size={20} className="text-amber-400" /></div>
                <div>
                  <h3 className="font-semibold text-white">{title}</h3>
                  {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
                </div>
              </div>
              <button aria-label="Close" onClick={onClose} className="p-1.5 text-gray-400 hover:text-white hover:bg-dark-700 rounded-lg"><X size={16} /></button>
            </div>

            <div className="bg-dark-700/50 rounded-xl p-3 mb-4 flex items-center justify-between">
              <span className="text-xs text-gray-500">Your balance{need > 0 ? ` · you need ⭐${need}` : ''}</span>
              <span className="font-mono font-bold text-white">⭐ {balance}</span>
            </div>
            {missing > 0 && <p className="text-xs text-amber-300 -mt-2 mb-3">You need ⭐{missing} more. Pick a pack below.</p>}

            <div className="space-y-2 mb-4">
              {!info && <div className="flex justify-center py-6"><Loader2 size={20} className="animate-spin text-gray-500" /></div>}
              {packages.map(p => (
                <button key={p.id} onClick={() => pick(p)} data-testid="star-pack"
                  className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-all ${pkg?.id === p.id ? 'border-brand-500 bg-brand-500/10' : 'border-dark-600 hover:border-dark-400'} ${p.is_popular ? 'border-amber-500/40' : ''}`}>
                  <div className="text-left">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-white text-sm">{p.name}</p>
                      {p.is_popular && <span className="text-xs bg-amber-500 text-black px-1.5 py-0.5 rounded-full font-bold">Hot</span>}
                    </div>
                    <p className="text-amber-400 text-sm">⭐ {p.stars + p.bonus_stars}{p.bonus_stars > 0 && <span className="text-xs text-green-400 ml-1">+{p.bonus_stars}</span>}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono font-bold text-white">KSh {p.price_kes}</p>
                    {pkg?.id === p.id && <Check size={15} className="text-brand-400" />}
                  </div>
                </button>
              ))}
            </div>

            {pkg && (
              <>
                <div className="flex gap-2 mb-4">
                  {['wallet', 'mpesa'].map(m => {
                    const off = m === 'wallet' && !canWallet
                    return (
                      <button key={m} onClick={() => !off && setMethod(m)} disabled={off}
                        className={`flex-1 py-2 text-sm rounded-xl border transition-all ${method === m ? 'border-brand-500 bg-brand-500/10 text-brand-300' : 'border-dark-600 text-gray-400'} ${off ? 'opacity-50 cursor-not-allowed' : ''}`}>
                        {m === 'wallet' ? '💳 Wallet' : '📱 M-Pesa'}
                        {m === 'wallet' && kes != null && <span className="block text-[10px] font-normal opacity-80">KSh {kes.toLocaleString()}{off ? ' · not enough' : ''}</span>}
                      </button>
                    )
                  })}
                </div>
                <button onClick={pay} disabled={buying} className="btn-primary w-full" data-testid="star-pay">
                  {buying ? <Loader2 size={16} className="animate-spin" /> : <Star size={16} />}
                  {method === 'wallet' ? `Pay KSh ${pkg.price_kes} from Wallet` : `Pay KSh ${pkg.price_kes} with M-Pesa`}
                </button>
              </>
            )}
          </Sheet>
        )}
      </AnimatePresence>

      {pkg && (
        <MpesaModal
          isOpen={open && mpesaOpen}
          onClose={() => setMpesaOpen(false)}
          onSuccess={() => done(pkg.stars + pkg.bonus_stars)}
          title={`Buy ${pkg.name} Stars`}
          amount={pkg.price_kes}
          endpoint="/wallet/stars/buy-mpesa"
          verifyEndpoint="/wallet/stars/verify"
          payload={{ package_id: pkg.id }}
        />
      )}
    </>
  )
}
