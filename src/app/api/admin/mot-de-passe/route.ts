import { NextResponse, type NextRequest } from 'next/server'
import {
  ADMIN_COOKIE_NAME, MDP_MIN, OPTIONS_COOKIE,
  definirMotDePasse, jetonCompte, lireCompte, lireSession, verifierMotDePasse,
} from '@/lib/admin-auth'

// Changement de son propre mot de passe (comptes supplémentaires).
export async function POST(req: NextRequest) {
  const s = await lireSession(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
  if (!s) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  if (s.principal) {
    return NextResponse.json({ error: 'Le mot de passe du compte principal se change sur Vercel (variable ADMIN_PASSWORD).' }, { status: 400 })
  }
  try {
    const { actuel, nouveau } = await req.json()
    if (typeof nouveau !== 'string' || nouveau.length < MDP_MIN) {
      return NextResponse.json({ error: `Le nouveau mot de passe doit faire au moins ${MDP_MIN} caractères.` }, { status: 400 })
    }
    const c = await lireCompte(s.id)
    if (!c || typeof actuel !== 'string' || !(await verifierMotDePasse(c, actuel))) {
      return NextResponse.json({ error: 'Mot de passe actuel incorrect.' }, { status: 401 })
    }
    if (actuel === nouveau) {
      return NextResponse.json({ error: 'Choisissez un mot de passe différent de l’actuel.' }, { status: 400 })
    }
    await definirMotDePasse(c.id, c.nom, nouveau, false)
    // Nouvelle session (les autres appareils sont déconnectés)
    const maj = await lireCompte(c.id)
    const res = NextResponse.json({ success: true })
    if (maj) res.cookies.set(ADMIN_COOKIE_NAME, await jetonCompte(maj), OPTIONS_COOKIE)
    return res
  } catch (err) {
    console.error('[admin/mot-de-passe]', err)
    return NextResponse.json({ error: 'Changement impossible pour le moment' }, { status: 500 })
  }
}
