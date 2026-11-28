import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X } from 'lucide-react'

// Shown when a visitor who is not signed in taps something that needs an account (chat, favourite, unlock contact…).
// Instead of a bare redirect or an error, they choose Sign up or Sign in and come straight back afterwards.
export default function AuthPrompt({ open, onClose, title, subtitle, from }) {
  const navigate = useNavigate()
  if (!open) return null
  const go = (path) => { onClose?.(); navigate(path, { state: { from, reason: title } }) }
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="relative w-full sm:max-w-sm bg-dark-800 border border-dark-600 rounded-t-3xl sm:rounded-3xl p-6 pb-8 text-center"
        style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close" onClick={onClose} className="absolute top-3 right-3 p-2 text-gray-400 hover:text-white rounded-full"><X size={18} /></button>
        <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-brand-600/15 flex items-center justify-center"><MessageCircle size={26} className="text-brand-400" /></div>
        <h2 className="text-lg font-bold text-white">{title}</h2>
        <p className="text-sm text-gray-400 mt-1.5 mb-5">{subtitle}</p>
        <button onClick={() => go('/register')} className="btn-primary w-full justify-center h-12">Sign up free</button>
        <button onClick={() => go('/login')} className="btn-ghost w-full justify-center h-12 mt-2">I already have an account · Sign in</button>
        <p className="text-[11px] text-gray-500 mt-4">Members (clients) chat with models (escorts), save favourites and unlock contacts.</p>
      </div>
    </div>,
    document.body
  )
}
