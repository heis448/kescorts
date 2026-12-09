import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { SITE } from '../../utils/site'
import { viewerId } from '../../utils/content'
import useAuthStore from '../../store/authStore'
import AuthPrompt from '../ui/AuthPrompt'
import BuyStarsSheet from '../ui/BuyStarsSheet'

// Everything a viewer can do with a post: like, share, unlock (stars), monthly pass, chat, report.
// Guests get the sign-up prompt; members short on stars get the Buy Stars sheet (and the action resumes afterwards).
//   onPatch(postId, changes)  — update one post in the caller's list
//   onRefresh()               — reload the list (after a monthly pass, many posts change at once)
//   from                      — page to return to after signing up / in
export default function useContentActions({ onPatch, onRefresh, from }) {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [authPrompt, setAuthPrompt] = useState(null)
  const [buy, setBuy] = useState(null)       // { need, retry }
  const [busy, setBusy] = useState(null)

  const ask = (title, subtitle) => setAuthPrompt({ title, subtitle })
  const membersOnly = () => toast.error('This is for member accounts. Sign in with a member account.')

  const like = async (post) => {
    if (!user) return ask('Like this reel', 'Create a free member account (or sign in) to like reels.')
    try {
      const { data } = await api.post(`/content/${post.id}/like`)
      onPatch(post.id, { liked: data.liked, likes: data.likes })
    } catch { toast.error('Could not like this') }
  }

  const share = async (post) => {
    // videos open in Reels; photos only exist on her profile
    const url = post.kind === 'image' ? `${SITE}/escort/${post.model?.uuid}?tab=content&post=${post.id}` : `${SITE}/reels/${post.id}`
    const text = `${post.model?.name || 'RedRoom254'}${post.caption ? ` — ${post.caption}` : ''}`
    try {
      if (navigator.share) await navigator.share({ title: `${post.model?.name || 'Reel'} on RedRoom254`, text, url })
      else { await navigator.clipboard.writeText(url); toast.success('Link copied') }
      api.post(`/content/${post.id}/share`, { viewer: viewerId() }).catch(() => {})
    } catch { /* the share sheet was dismissed */ }
  }

  const unlock = async (post) => {
    if (!user) return ask('Unlock this post', 'Create a free member account (or sign in) to unlock posts with stars.')
    if (user.role !== 'client') return membersOnly()
    setBusy(post.id)
    try {
      const { data } = await api.post(`/content/${post.id}/unlock`)
      onPatch(post.id, data.post)
      toast.success('Unlocked!')
    } catch (err) {
      if (err.response?.data?.error === 'insufficient_stars') setBuy({ need: post.price_stars, retry: () => unlock(post) })
      else toast.error(err.response?.data?.error || 'Could not unlock')
    }
    setBusy(null)
  }

  const subscribe = async (model) => {
    if (!user) return ask(`Get ${model.name}'s monthly pass`, 'Create a free member account (or sign in) to subscribe.')
    if (user.role !== 'client') return membersOnly()
    setBusy(`sub-${model.uuid}`)
    try {
      await api.post(`/content/subscribe/${model.uuid}`)
      toast.success('You are subscribed!')
      onRefresh?.()
    } catch (err) {
      if (err.response?.data?.error === 'insufficient_stars') setBuy({ need: model.sub_price_stars, retry: () => subscribe(model) })
      else toast.error(err.response?.data?.error || 'Could not subscribe')
    }
    setBusy(null)
  }

  const chat = async (model) => {
    if (!user) return ask(`Chat with ${model.name}`, 'Create a free member account (or sign in) to message models.')
    if (user.role !== 'client') return membersOnly()
    try {
      const { data } = await api.post(`/chat/thread/${model.uuid}`)
      navigate(`/chat/${data.id}`)
    } catch (err) {
      if (err.response?.data?.error === 'insufficient_stars') setBuy({ need: 0, retry: () => chat(model) })
      else toast.error(err.response?.data?.error || 'Could not start chat')
    }
  }

  const report = async (post) => {
    if (!user) return ask('Report this post', 'Sign in to report a post.')
    try { await api.post(`/content/${post.id}/report`, { reason: 'Reported by a viewer' }); toast.success('Thanks, our team will look at it.') }
    catch { toast.error('Could not send report') }
  }

  const modals = (
    <>
      <AuthPrompt open={!!authPrompt} onClose={() => setAuthPrompt(null)} title={authPrompt?.title} subtitle={authPrompt?.subtitle} from={from} />
      <BuyStarsSheet open={!!buy} need={buy?.need || 0} onClose={() => setBuy(null)}
        onPurchased={() => { const r = buy?.retry; setBuy(null); r?.() }}
        title="Get stars" subtitle="Buy with your wallet or M-Pesa, then carry on" />
    </>
  )

  return { like, share, unlock, subscribe, chat, report, busy, modals }
}
