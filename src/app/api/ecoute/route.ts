import { NextRequest } from 'next/server'
import { ecoutesActives, enregistrerArret, enregistrerSignal } from '@/lib/ecoutes'

export const dynamic = 'force-dynamic'

// Signal envoyé par le player du site (EcouteTracker) : début, toutes les
// 5 min pendant l'écoute, et arrêt. Réponse vide dans tous les cas : le
// comptage ne doit jamais gêner l'écoute.
const ID = /^[a-zA-Z0-9-]{8,64}$/

export async function POST(req: NextRequest) {
  if (!ecoutesActives()) return new Response(null, { status: 204 })
  try {
    const body = JSON.parse(await req.text())
    const { s, v, e } = body as { s?: string; v?: string; e?: string }
    if (!s || !ID.test(s)) return new Response(null, { status: 204 })
    if (e === 'stop') await enregistrerArret(s)
    else if (v && ID.test(v)) await enregistrerSignal(s, v, e === 'start')
  } catch (err) {
    console.error('[ecoute]', err)
  }
  return new Response(null, { status: 204 })
}
