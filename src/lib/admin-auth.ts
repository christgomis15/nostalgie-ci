// Connexion au back-office.
//
// Deux sortes de comptes :
//   - le compte principal (Christian) : identifiant « christian », mot de passe
//     = variable ADMIN_PASSWORD sur Vercel. Il gère les autres comptes.
//   - les comptes supplémentaires (ex. Alassane), créés depuis /admin/comptes et
//     stockés dans la base Redis (clé admin:compte:<identifiant>). Le mot de
//     passe n'y est jamais en clair : seulement une empreinte PBKDF2 salée.
//     Chaque titulaire peut changer son mot de passe sur /admin/mot-de-passe.
//
// Cookie de session :
//   - compte principal : signature HMAC (même format qu'avant)
//   - autre compte     : u.<identifiant>.<signature de identifiant + tampon>
//     Le tampon change à chaque changement de mot de passe : les anciennes
//     sessions de ce compte sont alors fermées.

import { redis, redisActif } from './redis'

export const ADMIN_COOKIE_NAME = 'nostalgie_admin'
export const IDENTIFIANT_PRINCIPAL = 'christian'
export const MDP_MIN = 10

const SESSION_MESSAGE = 'nostalgie-admin-session'
const ITERATIONS = 100_000

export interface Compte {
  id: string
  nom: string
  hash: string
  sel: string
  tampon: string
  doitChanger: boolean
  cree: string
  modifie: string
}

export interface Session {
  id: string
  nom: string
  principal: boolean
  doitChanger: boolean
}

const enc = new TextEncoder()

function hex(buf: ArrayBuffer | Uint8Array) {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

function aleatoire(n = 16) {
  return hex(crypto.getRandomValues(new Uint8Array(n)))
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
}

function egal(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function empreinte(motDePasse: string, sel: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(motDePasse), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(sel), iterations: ITERATIONS, hash: 'SHA-256' }, key, 256,
  )
  return hex(bits)
}

export function normaliserId(id: unknown) {
  return typeof id === 'string' ? id.trim().toLowerCase() : ''
}

export function idValide(id: string) {
  return /^[a-z][a-z0-9-]{2,30}$/.test(id) && id !== IDENTIFIANT_PRINCIPAL
}

// ---------- Comptes (Redis) ----------

const cle = (id: string) => `admin:compte:${id}`
const LISTE = 'admin:comptes'

export async function lireCompte(id: string): Promise<Compte | null> {
  if (!redisActif() || !id) return null
  const brut = await redis(['GET', cle(id)])
  return brut ? JSON.parse(brut) as Compte : null
}

async function ecrireCompte(c: Compte) {
  await redis(['SET', cle(c.id), JSON.stringify(c)])
  await redis(['SADD', LISTE, c.id])
}

export async function listerComptes() {
  if (!redisActif()) return []
  const ids = (await redis(['SMEMBERS', LISTE])) as string[]
  const comptes = await Promise.all(ids.sort().map(lireCompte))
  return comptes.filter((c): c is Compte => c !== null)
    .map(({ id, nom, doitChanger, cree, modifie }) => ({ id, nom, doitChanger, cree, modifie }))
}

// Création ou réinitialisation avec un mot de passe provisoire :
// le titulaire devra le changer à sa première connexion.
export async function definirMotDePasse(id: string, nom: string, motDePasse: string, provisoire: boolean) {
  const existant = await lireCompte(id)
  const sel = aleatoire()
  const maintenant = new Date().toISOString()
  await ecrireCompte({
    id,
    nom: nom || existant?.nom || id,
    sel,
    hash: await empreinte(motDePasse, sel),
    tampon: aleatoire(8),
    doitChanger: provisoire,
    cree: existant?.cree || maintenant,
    modifie: maintenant,
  })
}

export async function supprimerCompte(id: string) {
  await redis(['DEL', cle(id)])
  await redis(['SREM', LISTE, id])
}

export async function verifierMotDePasse(c: Compte, motDePasse: string) {
  return egal(await empreinte(motDePasse, c.sel), c.hash)
}

// Limite les essais : 10 échecs par identifiant → blocage 15 minutes
export async function tropDEssais(id: string) {
  if (!redisActif()) return false
  const n = Number(await redis(['GET', `admin:essais:${id || '-'}`]) || 0)
  return n >= 10
}

export async function noterEchec(id: string) {
  if (!redisActif()) return
  const k = `admin:essais:${id || '-'}`
  await redis(['INCR', k])
  await redis(['EXPIRE', k, 900])
}

export async function effacerEchecs(id: string) {
  if (!redisActif()) return
  await redis(['DEL', `admin:essais:${id || '-'}`])
}

// ---------- Sessions ----------

function secret() {
  return process.env.ADMIN_PASSWORD || ''
}

export async function jetonPrincipal() {
  return hmac(secret(), SESSION_MESSAGE)
}

export async function jetonCompte(c: Compte) {
  return `u.${c.id}.${await hmac(secret(), `compte:${c.id}:${c.tampon}`)}`
}

export async function lireSession(jeton: string | undefined | null): Promise<Session | null> {
  if (!jeton || !secret()) return null
  if (!jeton.startsWith('u.')) {
    return egal(jeton, await jetonPrincipal())
      ? { id: IDENTIFIANT_PRINCIPAL, nom: 'Christian', principal: true, doitChanger: false }
      : null
  }
  const [, id, sig] = jeton.split('.')
  if (!id || !sig) return null
  try {
    const c = await lireCompte(id)
    if (!c) return null
    const attendu = await hmac(secret(), `compte:${c.id}:${c.tampon}`)
    return egal(sig, attendu) ? { id: c.id, nom: c.nom, principal: false, doitChanger: c.doitChanger } : null
  } catch (err) {
    console.error('[admin-auth]', err)
    return null
  }
}

export const OPTIONS_COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
}
