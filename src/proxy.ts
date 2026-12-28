import { NextRequest, NextResponse } from 'next/server'
import { lireSession, ADMIN_COOKIE_NAME } from '@/lib/admin-auth'

const LIBRES = ['/admin/login', '/api/admin/login']
// Accessibles pendant qu'un mot de passe provisoire doit être changé
const CHANGEMENT = ['/admin/mot-de-passe', '/api/admin/mot-de-passe', '/api/admin/moi', '/api/admin/logout']
// Réservés au compte principal (gestion des comptes)
const PRINCIPAL = ['/admin/comptes', '/api/admin/comptes']

function refuser(req: NextRequest, pathname: string, status: number, message: string, vers: string) {
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: message }, { status })
  return NextResponse.redirect(new URL(vers, req.url))
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (LIBRES.includes(pathname)) return NextResponse.next()

  const session = await lireSession(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!session) return refuser(req, pathname, 401, 'Non autorisé', '/admin/login')

  if (session.doitChanger && !CHANGEMENT.includes(pathname)) {
    return refuser(req, pathname, 403, 'Changez d’abord votre mot de passe provisoire', '/admin/mot-de-passe')
  }
  if (!session.principal && PRINCIPAL.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return refuser(req, pathname, 403, 'Réservé au compte principal', '/admin')
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
