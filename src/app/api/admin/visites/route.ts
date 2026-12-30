import { NextRequest, NextResponse } from 'next/server'
import { lireStatsVisites, visitesActives } from '@/lib/visites'

export const dynamic = 'force-dynamic'

// Statistiques de visites (page /admin/visites). Protégé par src/proxy.ts.
export async function GET(req: NextRequest) {
  if (!visitesActives()) return NextResponse.json({ actif: false })
  const periode = Number(req.nextUrl.searchParams.get('periode')) || 7
  try {
    const stats = await lireStatsVisites(periode)
    return NextResponse.json({ actif: true, ...stats }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[admin/visites]', err)
    return NextResponse.json({ actif: true, error: 'Lecture impossible' }, { status: 500 })
  }
}
