// Compteur de visites du site (page /admin/visites).
//
// Chaque page affichée envoie un signal (src/components/VisiteTracker.tsx →
// /api/visite). On stocke dans la base Redis (la même que le compteur
// d'écoutes), par journée UTC (= heure d'Abidjan) :
//   - visite:vues:<date>     pages vues
//   - visite:visites:<date>  visites (une visite = un onglet ouvert sur le site)
//   - visite:uniq:<date>     visiteurs différents (HyperLogLog, ~1 % près)
//   - visite:pages:<date>    pages vues par adresse (classement)
//   - visite:sources:<date>  provenance des visites (Facebook, Google…)
//   - visite:app:<date>      visites sur mobile / ordinateur / tablette
//   - visite:live            visiteurs vus dans les 5 dernières minutes
// Aucune donnée personnelle : un identifiant aléatoire par navigateur,
// pas d'adresse IP.

import { redis, redisActif } from './redis'

const GARDE_S = 400 * 24 * 3600
const FENETRE_LIVE_S = 5 * 60

export function visitesActives() {
  return redisActif()
}

function jourUTC(ms: number) {
  return new Date(ms).toISOString().slice(0, 10)
}

const SCRIPT_VUE = `
local now = tonumber(ARGV[1])
redis.call('INCR', KEYS[1])
redis.call('PFADD', KEYS[2], ARGV[2])
redis.call('ZINCRBY', KEYS[3], 1, ARGV[3])
if ARGV[4] == '1' then
  redis.call('INCR', KEYS[4])
  redis.call('HINCRBY', KEYS[5], ARGV[5], 1)
  redis.call('HINCRBY', KEYS[6], ARGV[6], 1)
end
for i = 1, 6 do redis.call('EXPIRE', KEYS[i], ${GARDE_S}) end
redis.call('ZADD', KEYS[7], now, ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[7], '-inf', now - ${FENETRE_LIVE_S})
return 1`

export async function enregistrerVue(o: {
  visiteur: string
  page: string
  nouvelleVisite: boolean
  source: string
  appareil: string
}) {
  const ms = Date.now()
  const j = jourUTC(ms)
  await redis([
    'EVAL', SCRIPT_VUE, 7,
    `visite:vues:${j}`, `visite:uniq:${j}`, `visite:pages:${j}`,
    `visite:visites:${j}`, `visite:sources:${j}`, `visite:app:${j}`, 'visite:live',
    Math.floor(ms / 1000), o.visiteur, o.page, o.nouvelleVisite ? '1' : '0', o.source, o.appareil,
  ])
}

// ---------- Lecture ----------

export interface JourVisites {
  date: string
  vues: number
  visites: number
  visiteurs: number
}

export interface Classement { nom: string; n: number }

export interface StatsVisites {
  enLigne: number
  jours: JourVisites[]          // 30 jours, du plus récent au plus ancien
  periode: number               // nb de jours de la période choisie
  visiteursPeriode: number      // visiteurs différents sur la période
  pages: Classement[]
  sources: Classement[]
  appareils: Classement[]
}

// ARGV[1] = now, ARGV[2] = nb de jours (période), KEYS = 4 clés par jour
// (vues, visites, uniq, pages) puis sources/app pour la période.
const SCRIPT_STATS = `
local now = tonumber(ARGV[1])
local periode = tonumber(ARGV[2])
local nb = tonumber(ARGV[3])
local out = { redis.call('ZCOUNT', KEYS[1], now - ${FENETRE_LIVE_S}, '+inf') }
local base = 1
for i = 0, nb - 1 do
  local k = base + i * 6
  table.insert(out, redis.call('GET', KEYS[k + 1]) or '0')
  table.insert(out, redis.call('GET', KEYS[k + 2]) or '0')
  table.insert(out, redis.call('PFCOUNT', KEYS[k + 3]))
end
local uniq, pages, sources, app = {}, {}, {}, {}
for i = 0, periode - 1 do
  local k = base + i * 6
  table.insert(uniq, KEYS[k + 3])
  local z = redis.call('ZRANGE', KEYS[k + 4], 0, -1, 'WITHSCORES')
  for j = 1, #z, 2 do pages[z[j]] = (pages[z[j]] or 0) + tonumber(z[j + 1]) end
  local s = redis.call('HGETALL', KEYS[k + 5])
  for j = 1, #s, 2 do sources[s[j]] = (sources[s[j]] or 0) + tonumber(s[j + 1]) end
  local a = redis.call('HGETALL', KEYS[k + 6])
  for j = 1, #a, 2 do app[a[j]] = (app[a[j]] or 0) + tonumber(a[j + 1]) end
end
table.insert(out, redis.call('PFCOUNT', unpack(uniq)))
local function aplatir(t)
  local r = {}
  for nom, n in pairs(t) do table.insert(r, nom); table.insert(r, tostring(n)) end
  return r
end
table.insert(out, aplatir(pages))
table.insert(out, aplatir(sources))
table.insert(out, aplatir(app))
return out`

function trier(plat: string[], max: number): Classement[] {
  const r: Classement[] = []
  for (let i = 0; i < plat.length; i += 2) r.push({ nom: plat[i], n: Number(plat[i + 1]) })
  return r.sort((a, b) => b.n - a.n).slice(0, max)
}

export async function lireStatsVisites(periode: number): Promise<StatsVisites> {
  const NB = 30
  const p = Math.min(Math.max(1, Math.round(periode)), NB)
  const ms = Date.now()
  const dates = Array.from({ length: NB }, (_, i) => jourUTC(ms - i * 86400_000))
  const keys = ['visite:live']
  for (const d of dates) {
    keys.push(`visite:vues:${d}`, `visite:visites:${d}`, `visite:uniq:${d}`,
      `visite:pages:${d}`, `visite:sources:${d}`, `visite:app:${d}`)
  }
  const r = await redis(['EVAL', SCRIPT_STATS, keys.length, ...keys, Math.floor(ms / 1000), p, NB]) as unknown[]
  const jours = dates.map((date, i) => ({
    date,
    vues: Number(r[1 + i * 3]),
    visites: Number(r[2 + i * 3]),
    visiteurs: Number(r[3 + i * 3]),
  }))
  const f = 1 + NB * 3
  return {
    enLigne: Number(r[0]),
    jours,
    periode: p,
    visiteursPeriode: Number(r[f]),
    pages: trier(r[f + 1] as string[], 15),
    sources: trier(r[f + 2] as string[], 12),
    appareils: trier(r[f + 3] as string[], 5),
  }
}

// ---------- Classement de la provenance ----------

const SOURCES: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp'],
  [/(^|\.)(tiktok\.com)$/, 'TikTok'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X (Twitter)'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/(^|\.)google\.[a-z.]+$/, 'Google'],
  [/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|qwant\.com|ecosia\.org)$/, 'Autres moteurs de recherche'],
  [/(^|\.)(sendibt\d*\.com|brevo\.com|sendinblue\.com|mail\.google\.com|outlook\.live\.com)$/, 'Newsletter / email'],
]

const UTM: Record<string, string> = {
  newsletter: 'Newsletter / email', brevo: 'Newsletter / email', email: 'Newsletter / email',
  facebook: 'Facebook', fb: 'Facebook', instagram: 'Instagram', ig: 'Instagram',
  whatsapp: 'WhatsApp', tiktok: 'TikTok', youtube: 'YouTube', google: 'Google',
}

export function classerSource(referrer: string, utm: string, hoteSite: string) {
  const u = utm.trim().toLowerCase()
  if (u) return UTM[u] || u.slice(0, 30)
  let hote = ''
  try { hote = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '') } catch { /* vide */ }
  if (!hote || hote === hoteSite.replace(/^www\./, '') || hote.endsWith('vercel.app')) return 'Accès direct'
  for (const [re, nom] of SOURCES) if (re.test(hote)) return nom
  return hote.slice(0, 40)
}

export function classerAppareil(ua: string) {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'Tablette'
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'Mobile'
  return 'Ordinateur'
}

export function estRobot(ua: string) {
  return !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pingdom|monitor|curl|wget|python|vercel/i.test(ua)
}
