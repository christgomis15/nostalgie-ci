import { NextResponse } from 'next/server'
import {
  ADMIN_COOKIE_NAME, IDENTIFIANT_PRINCIPAL, OPTIONS_COOKIE,
  effacerEchecs, jetonCompte, jetonPrincipal, lireCompte, normaliserId, noterEchec,
  tropDEssais, verifierMotDePasse,
} from '@/lib/admin-auth'

export async function POST(req: Request) {
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'ADMIN_PASSWORD non configuré sur le serveur' }, { status: 500 })
  }
  let body: { identifiant?: unknown; password?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  }
  const id = normaliserId(body.identifiant) || IDENTIFIANT_PRINCIPAL
  const password = typeof body.password === 'string' ? body.password : ''

  try {
    if (await tropDEssais(id)) {
      return NextResponse.json({ error: 'Trop d’essais. Réessayez dans 15 minutes.' }, { status: 429 })
    }

    let jeton: string | null = null
    let doitChanger = false
    if (id === IDENTIFIANT_PRINCIPAL) {
      if (password === process.env.ADMIN_PASSWORD) jeton = await jetonPrincipal()
    } else {
      const c = await lireCompte(id)
      if (c && await verifierMotDePasse(c, password)) {
        jeton = await jetonCompte(c)
        doitChanger = c.doitChanger
      }
    }

    if (!jeton) {
      await noterEchec(id)
      return NextResponse.json({ error: 'Identifiant ou mot de passe incorrect' }, { status: 401 })
    }
    await effacerEchecs(id)
    const res = NextResponse.json({ success: true, doitChanger })
    res.cookies.set(ADMIN_COOKIE_NAME, jeton, OPTIONS_COOKIE)
    return res
  } catch (err) {
    console.error('[admin/login]', err)
    return NextResponse.json({ error: 'Connexion impossible pour le moment' }, { status: 500 })
  }
}
