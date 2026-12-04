// Pre-renders meta tags + readable content for profile and city pages so Google can index them.
const { API_BASE, siteOf, COUNTIES, slugify, cityFromSlug, esc, getJSON, getShell, inject } = require('./_lib')

module.exports = async (req, res) => {
  const SITE = siteOf(req)
  const { type, id } = req.query
  let shell
  try { shell = await getShell(req) } catch { return res.status(502).send('Shell unavailable') }

  let page = null
  try {
    if (type === 'escort') {
      const e = await getJSON(`/profile/${encodeURIComponent(id)}`)
      const where = e.city || e.county || 'Kenya'
      const bio = String(e.bio || '').replace(/\s+/g, ' ').trim()
      const photos = Array.isArray(e.photos) ? e.photos : []
      const main = photos.find(p => p.is_primary) || photos[0]          // the profile picture, not just whichever photo comes first
      // What shows in a WhatsApp / Facebook / Google card: name + place in the title, then age · place · rate, then the bio
      const facts = [e.age ? `${e.age} yrs` : null, where, e.incalls_rate ? `KSh ${Number(e.incalls_rate).toLocaleString('en-KE')}/hr` : null].filter(Boolean).join(' · ')
      page = {
        title: `${e.name || 'Escort'} in ${where} | RedRoom254`,
        description: `${facts}${bio ? '. ' + bio : '. View this profile on RedRoom254.'}`.slice(0, 158),
        path: `/escort/${id}`,
        image: main?.url,
        jsonLd: { '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: e.name, address: where, image: main?.url } },
        body: `<main><h1>${esc(e.name || 'Escort')} — ${esc(where)}</h1><p>${esc(bio.slice(0, 400))}</p><p><a href="/escorts">Browse all escorts</a></p></main>`
      }
    } else if (type === 'reel') {
      // A shared reel. Locked posts only ever show the BLURRED teaser (the API gives no clear image for them).
      const r = await getJSON(`/content/${encodeURIComponent(id)}`)
      const who = r.model?.name || 'RedRoom254'
      const thumb = r.thumb_url ? (r.thumb_url.startsWith('http') ? r.thumb_url : `${API_BASE}${r.thumb_url}`) : undefined
      page = {
        title: `${who} on RedRoom254 — Reel`,
        description: (r.caption || (r.locked ? `${who} shared a ${r.access === 'paid' ? 'paid' : 'subscribers-only'} post. Unlock it on RedRoom254.` : `Watch ${who}'s reel on RedRoom254.`)).slice(0, 158),
        path: `/reels/${id}`,
        image: thumb,
        jsonLd: { '@context': 'https://schema.org', '@type': 'VideoObject', name: `${who} on RedRoom254`, description: r.caption || '', thumbnailUrl: thumb },
        body: `<main><h1>${esc(who)} — Reel</h1><p>${esc((r.caption || '').slice(0, 300))}</p><p><a href="/reels">Watch more reels</a></p></main>`
      }
    } else if (type === 'match') {
      // Find Your Match profiles get a proper share card too (name, age, place, tagline, cover photo — never contact details)
      const m = await getJSON(`/match/${encodeURIComponent(id)}`)
      const where = m.city || m.county || 'Kenya'
      const media = Array.isArray(m.media) ? m.media.filter(x => x && x.media_type !== 'video') : []
      const cover = media.find(x => x.is_cover) || media[0]
      const services = Array.isArray(m.services) ? m.services.slice(0, 3).join(', ') : ''
      const blurb = [m.about, services].filter(Boolean).join(' · ')
      page = {
        title: `${m.name || 'Profile'}${m.age ? ', ' + m.age : ''} in ${where} | RedRoom254`,
        description: (blurb || `Meet ${m.name || 'this person'} on RedRoom254.`).slice(0, 158),
        path: `/match/${id}`,
        image: cover?.url,
        jsonLd: { '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: m.name, address: where, image: cover?.url } },
        body: `<main><h1>${esc(m.name || 'Profile')} — ${esc(where)}</h1><p>${esc(blurb.slice(0, 300))}</p><p><a href="/match">Find your match</a></p></main>`
      }
    } else if (type === 'city') {
      const city = cityFromSlug(id)
      if (!city) return res.status(404).send(shell)
      const list = await getJSON(`/search?county=${encodeURIComponent(city)}&limit=24`)
      const items = (Array.isArray(list) ? list : []).map(e => `<li><a href="/escort/${esc(e.uuid)}">${esc(e.name)}${e.city ? ' — ' + esc(e.city) : ''}</a></li>`).join('')
      page = {
        title: `Escorts in ${city} | RedRoom254`,
        description: `Browse verified escort profiles in ${city}, Kenya. See photos, rates and availability, and chat directly.`,
        path: `/escorts-in/${slugify(city)}`,
        jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `Escorts in ${city}`, url: `${SITE}/escorts-in/${slugify(city)}` },
        body: `<main><h1>Escorts in ${esc(city)}</h1><ul>${items}</ul><nav>${COUNTIES.map(c => `<a href="/escorts-in/${slugify(c)}">${esc(c)}</a>`).join(' ')}</nav></main>`
      }
    }
  } catch (err) {
    // API down or profile missing → fall back to the normal SPA shell (never break the page)
    return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(shell)
  }

  if (!page) return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(shell)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600')
  res.status(200).send(inject(shell, page, SITE))
}
