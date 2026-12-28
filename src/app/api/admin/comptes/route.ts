import { NextResponse, type NextRequest } from 'next/server'
import {
  ADMIN_COOKIE_NAME, MDP_MIN,
  definirMotDePasse, idValide, lireCompte, lireSession, listerComptes, normaliserId, supprimerCompte,
} from '@/lib/admin-auth'
import { redisActif } from '@/lib/redis'

export const dynamic = 'force-dynamic'

// Gestion des comptes du back-office — compte principal uniquement
// (vérifié ici et dans src/proxy.ts).
async function principal(req: NextRequest) {
  const s = await lireSession(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
  return s?.principal === true
}

export async function GET(req: NextRequest) {
  if (!(await principal(req))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  if (!redisActif()) return NextResponse.json({ actif: false, comptes: [] })
  try {
    return NextResponse.json({ actif: true, comptes: await listerComptes() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('[admin/comptes]', err)
    return NextResponse.json({ error: 'Lecture impossible' }, { status: 500 })
  }
}

// Créer un compte, ou réinitialiser son mot de passe (provisoire)
export async function POST(req: NextRequest) {
  if (!(await principal(req))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  if (!redisActif()) return NextResponse.json({ error: 'Base Redis non reliée' }, { status: 500 })
  try {
    const body = await req.json()
    const id = normaliserId(body.identifiant)
    const nom = typeof body.nom === 'string' ? body.nom.trim().slice(0, 60) : ''
    const mdp = typeof body.motDePasse === 'string' ? body.motDePasse : ''
    const reinit = body.reinitialiser === true
    if (!idValide(id)) {
      return NextResponse.json({ error: 'Identifiant : 3 à 31 caractères, lettres minuscules, chiffres ou tirets, commençant par une lettre.' }, { status: 400 })
    }
    if (mdp.length < MDP_MIN) {
      return NextResponse.json({ error: `Le mot de passe provisoire doit faire au moins ${MDP_MIN} caractères.` }, { status: 400 })
    }
    const existant = await lireCompte(id)
    if (existant && !reinit) return NextResponse.json({ error: 'Cet identifiant existe déjà.' }, { status: 409 })
    if (!existant && reinit) return NextResponse.json({ error: 'Compte introuvable.' }, { status: 404 })
    if (!existant && !nom) return NextResponse.json({ error: 'Indiquez le nom de la personne.' }, { status: 400 })
    await definirMotDePasse(id, nom, mdp, true)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[admin/comptes]', err)
    return NextResponse.json({ error: 'Enregistrement impossible' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await principal(req))) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  const id = normaliserId(req.nextUrl.searchParams.get('id'))
  if (!idValide(id)) return NextResponse.json({ error: 'Identifiant invalide' }, { status: 400 })
  try {
    await supprimerCompte(id)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[admin/comptes]', err)
    return NextResponse.json({ error: 'Suppression impossible' }, { status: 500 })
  }
}
