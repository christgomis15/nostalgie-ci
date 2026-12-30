import { NextRequest } from 'next/server'
import { classerAppareil, classerSource, enregistrerVue, estRobot, visitesActives } from '@/lib/visites'

export const dynamic = 'force-dynamic'

// Signal envoyé à chaque page affichée (VisiteTracker). Réponse vide dans
// tous les cas : le comptage ne doit jamais gêner la navigation.
const ID = /^[a-zA-Z0-9-]{8,64}$/
const PAGE = /^\/[a-zA-Z0-9\-._~%/]*$/
const EXCLUES = /^\/(admin|api|apercu-)/

export async function POST(req: NextRequest) {
  if (!visitesActives()) return new Response(null, { status: 204 })
  try {
    const ua = req.headers.get('user-agent') || ''
    if (estRobot(ua)) return new Response(null, { status: 204 })
    const b = JSON.parse(await req.text()) as { v?: string; p?: string; n?: number; r?: string; u?: string }
    if (!b.v || !ID.test(b.v)) return new Response(null, { status: 204 })
    let page = typeof b.p === 'string' ? b.p.split(/[?#]/)[0].slice(0, 120) : ''
    if (page.length > 1) page = page.replace(/\/+$/, '')
    if (!PAGE.test(page) || EXCLUES.test(page)) return new Response(null, { status: 204 })
    const nouvelleVisite = b.n === 1
    await enregistrerVue({
      visiteur: b.v,
      page,
      nouvelleVisite,
      source: nouvelleVisite
        ? classerSource(String(b.r || '').slice(0, 300), String(b.u || '').slice(0, 40), req.nextUrl.hostname)
        : '',
      appareil: classerAppareil(ua),
    })
  } catch (err) {
    console.error('[visite]', err)
  }
  return new Response(null, { status: 204 })
}
