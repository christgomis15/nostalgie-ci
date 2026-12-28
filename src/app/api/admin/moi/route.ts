import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE_NAME, lireSession } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const s = await lireSession(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!s) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  return NextResponse.json(s, { headers: { 'Cache-Control': 'no-store' } })
}
