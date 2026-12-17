import { NextResponse } from 'next/server'
import { ecoutesActives, lireStats } from '@/lib/ecoutes'

export const dynamic = 'force-dynamic'

// Statistiques d'écoute du direct sur le site (page /admin/ecoutes).
// Protégé par le cookie admin (src/proxy.ts).
export async function GET() {
  if (!ecoutesActives()) return NextResponse.json({ actif: false })
  try {
    const stats = await lireStats(30)
    return NextResponse.json({ actif: true, ...stats }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[admin/ecoutes]', err)
    return NextResponse.json({ actif: true, error: 'Lecture impossible' }, { status: 500 })
  }
}
