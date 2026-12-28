// Accès à la base Redis (Upstash, reliée au projet via le Marketplace Vercel).
// Utilisée par le compteur d'écoutes et les comptes du back-office.

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url, token } : null
}

export function redisActif() {
  return config() !== null
}

export async function redis(cmd: (string | number)[]) {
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
