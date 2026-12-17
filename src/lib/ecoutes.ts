// Compteur des auditeurs du direct sur le site (player Nostalgie Live).
//
// Chaque player en marche envoie un signal au démarrage puis toutes les
// 5 minutes (src/components/EcouteTracker.tsx → /api/ecoute). On stocke
// dans une base Redis (Upstash, via le Marketplace Vercel) :
//   - ecoute:live        liste des auditeurs vus dans les 6 dernières minutes
//                        (= « en ce moment »)
//   - ecoute:jour:<date> nombre d'auditeurs par tranche de 5 min (288/jour)
//   - ecoute:uniq:<date> auditeurs différents du jour (comptage approximatif
//                        HyperLogLog, précis à ~1 %)
//   - ecoute:lanc:<date> nombre de lancements du player
// Heure d'Abidjan = UTC : les journées et tranches sont en UTC.
//
// Tant que la base n'est pas reliée au projet (variables KV_REST_API_URL /
// KV_REST_API_TOKEN absentes), rien n'est enregistré et le site fonctionne
// normalement.

export const INTERVALLE_S = 300
const FENETRE_LIVE_S = INTERVALLE_S + 60
const GARDE_JOURS_S = 400 * 24 * 3600

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url, token } : null
}

export function ecoutesActives() {
  return config() !== null
}

async function redis(cmd: (string | number)[]) {
  const c = config()
  if (!c) throw new Error('Base Redis non reliée')
  const res = await fetch(c.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.token}` },
    body: JSON.stringify(cmd),
    cache: 'no-store',
  })
  const data = await res.json()
  if (!res.ok || data.error) throw new Error(data.error || `Redis ${res.status}`)
  return data.result
}

function jourUTC(ms: number) {
  return new Date(ms).toISOString().slice(0, 10)
}

// Un seul aller-retour (script Lua) par signal
const SCRIPT_SIGNAL = `
local now = tonumber(ARGV[1])
redis.call('ZADD', KEYS[1], now, ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - ${FENETRE_LIVE_S})
redis.call('HINCRBY', KEYS[2], ARGV[3], 1)
redis.call('EXPIRE', KEYS[2], ${GARDE_JOURS_S})
redis.call('PFADD', KEYS[3], ARGV[4])
redis.call('EXPIRE', KEYS[3], ${GARDE_JOURS_S})
if ARGV[5] == '1' then
  redis.call('INCR', KEYS[4])
  redis.call('EXPIRE', KEYS[4], ${GARDE_JOURS_S})
end
return 1`

export async function enregistrerSignal(session: string, visiteur: string, debut: boolean) {
  const ms = Date.now()
  const now = Math.floor(ms / 1000)
  const jour = jourUTC(ms)
  const tranche = Math.floor((now % 86400) / INTERVALLE_S)
  await redis([
    'EVAL', SCRIPT_SIGNAL, 4,
    'ecoute:live', `ecoute:jour:${jour}`, `ecoute:uniq:${jour}`, `ecoute:lanc:${jour}`,
    now, session, tranche, visiteur, debut ? '1' : '0',
  ])
}

export async function enregistrerArret(session: string) {
  await redis(['ZREM', 'ecoute:live', session])
}

export interface JourEcoutes {
  date: string
  pic: number
  picHeure: string | null
  auditeurs: number
  lancements: number
  heures: number
  // Pic par heure (24 valeurs), pour le graphique du jour
  parHeure: number[]
}

export interface StatsEcoutes {
  enDirect: number
  jours: JourEcoutes[] // du plus récent au plus ancien
}

const SCRIPT_STATS = `
local now = tonumber(ARGV[1])
local live = redis.call('ZCOUNT', KEYS[1], now - ${FENETRE_LIVE_S}, '+inf')
local out = { live }
for i = 2, #KEYS, 3 do
  table.insert(out, redis.call('HGETALL', KEYS[i]))
  table.insert(out, redis.call('PFCOUNT', KEYS[i + 1]))
  table.insert(out, redis.call('GET', KEYS[i + 2]) or '0')
end
return out`

export async function lireStats(nbJours = 30): Promise<StatsEcoutes> {
  const ms = Date.now()
  const dates = Array.from({ length: nbJours }, (_, i) => jourUTC(ms - i * 86400_000))
  const keys = ['ecoute:live']
  for (const d of dates) keys.push(`ecoute:jour:${d}`, `ecoute:uniq:${d}`, `ecoute:lanc:${d}`)
  const r = await redis(['EVAL', SCRIPT_STATS, keys.length, ...keys, Math.floor(ms / 1000)]) as unknown[]

  const jours = dates.map((date, i) => {
    const hash = r[1 + i * 3] as string[]
    const parHeure = new Array(24).fill(0)
    let pic = 0, picTranche = -1, signaux = 0
    for (let k = 0; k < hash.length; k += 2) {
      const t = Number(hash[k]), n = Number(hash[k + 1])
      signaux += n
      const h = Math.floor((t * INTERVALLE_S) / 3600)
      if (n > parHeure[h]) parHeure[h] = n
      if (n > pic) { pic = n; picTranche = t }
    }
    const picHeure = picTranche < 0 ? null : (() => {
      const m = picTranche * INTERVALLE_S / 60
      return `${String(Math.floor(m / 60)).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`
    })()
    return {
      date,
      pic,
      picHeure,
      auditeurs: Number(r[2 + i * 3]),
      lancements: Number(r[3 + i * 3]),
      // Chaque signal = environ 5 minutes d'écoute
      heures: Math.round((signaux * INTERVALLE_S) / 360) / 10,
      parHeure,
    }
  })
  return { enDirect: Number(r[0]), jours }
}
