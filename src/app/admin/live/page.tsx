'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

function extractVideoId(input: string): string {
  const trimmed = input.trim()
  // Lien Facebook : on garde le lien complet
  if (/^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|fb\.watch)\//i.test(trimmed)) return trimmed
  const match = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/)
  return match ? match[1] : trimmed
}

// Repère les erreurs fréquentes : clé de diffusion, adresse du serveur,
// lien du studio Live Producer (ce ne sont pas des liens de vidéo).
function lienInvalide(v: string): string | null {
  if (/^rtmps?:/i.test(v)) return "Ceci est l'adresse du serveur de diffusion, pas le lien de la vidéo. Copiez le lien de la vidéo en direct publiée sur la page Facebook."
  if (/^FB-\d/i.test(v)) return "Ceci est la CLÉ DE DIFFUSION (secrète), pas le lien de la vidéo. Ne la partagez pas. Copiez le lien de la vidéo en direct publiée sur la page Facebook."
  if (/facebook\.com\/live\/producer/i.test(v)) return "Ceci est le lien du studio de diffusion (réservé aux administrateurs). Copiez le lien de la vidéo en direct publiée sur la page Facebook."
  if (/facebook\.com\/share\/|fb\.watch\//i.test(v)) return "Ce lien court de partage (share/…) ne peut pas être affiché sur le site. Ouvrez-le dans le navigateur : il mène à la vidéo. Copiez alors l'adresse de la barre du navigateur (elle contient /videos/ suivi de chiffres) et collez-la ici."
  if (!/^https?:\/\//i.test(v) && !/^[a-zA-Z0-9_-]{11}$/.test(v)) return "Lien non reconnu. Collez le lien complet de la vidéo (https://…)."
  return null
}

export default function AdminLive() {
  const [isLive, setIsLive] = useState(false)
  const [videoIdInput, setVideoIdInput] = useState('')
  const [title, setTitle] = useState('Nostalgie Live')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<'idle' | 'saving' | 'ok' | 'error'>('idle')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    fetch('/api/live', { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (data && !data.error) {
          setIsLive(!!data.isLive)
          setVideoIdInput(data.videoId || '')
          setTitle(data.title || 'Nostalgie Live')
          setDescription(data.description || '')
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function enregistrer(actif: boolean) {
    setMsg('')
    const videoId = extractVideoId(videoIdInput)
    if (actif) {
      const pb = lienInvalide(videoId)
      if (pb) { setStatus('error'); setMsg(pb); return }
    }
    setStatus('saving')
    try {
      const envoi = () => fetch('/api/admin/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isLive: actif, videoId, title, description }),
        credentials: 'same-origin',
        cache: 'no-store',
      })
      // Une coupure réseau passagère (« Failed to fetch ») : on réessaie une fois
      let res: Response
      try { res = await envoi() } catch {
        await new Promise(r => setTimeout(r, 1500))
        try { res = await envoi() } catch {
          throw new Error('Connexion au site impossible depuis ce navigateur. Rechargez la page (Ctrl+Maj+R) et réessayez, ou essayez depuis un autre navigateur / le téléphone.')
        }
      }
      if (res.status === 401) throw new Error('Votre session a expiré : reconnectez-vous au back-office.')
      const data = await res.json()
      if (!res.ok || data?.success === false) throw new Error(data?.error || 'Erreur')
      setVideoIdInput(videoId)
      setIsLive(actif)
      setStatus('ok')
      setMsg(actif ? 'Live activé : il apparaît sur www.nostalgie.ci/live dans une minute environ.' : 'Live arrêté : la page /live affiche « Pas de live en ce moment ».')
    } catch (err) {
      setStatus('error')
      setMsg(err instanceof Error ? err.message : 'Erreur lors de la mise à jour')
    }
  }

  return (
    <section className="page-section">
      <div className="admin-bar">
        <div>
          <Link href="/admin" className="admin-back">← Administration</Link>
          <h1 className="section-title" style={{ marginTop: 6 }}>Live</h1>
        </div>
      </div>
      <p className="sub" style={{ marginBottom: 20 }}>
        Active le live quand ta diffusion Facebook (ou YouTube) démarre, désactive-le quand elle se termine.
      </p>

      {loading ? (
        <p className="admin-empty">Chargement…</p>
      ) : (
        <form onSubmit={e => { e.preventDefault(); enregistrer(true) }} className="admin-panel" style={{ position: 'static', maxWidth: 560 }}>
          <div className={`live-etat ${isLive ? 'on' : ''}`}>
            <span className="live-etat-dot" aria-hidden />
            {isLive ? 'Live EN COURS sur le site' : 'Pas de live sur le site en ce moment'}
          </div>

          <div className="form-group">
            <label>Lien de la vidéo en direct (Facebook ou YouTube)</label>
            <input
              type="text"
              placeholder="https://www.facebook.com/nostalgiecotedivoire/videos/…"
              value={videoIdInput}
              onChange={e => setVideoIdInput(e.target.value)}
              required
            />
            <p style={{ fontSize: 12.5, opacity: 0.6, marginTop: 6, lineHeight: 1.5 }}>
              Facebook : une fois le direct lancé, ouvrez la vidéo sur la page Facebook de Nostalgie et copiez l'adresse dans la barre du navigateur (elle ressemble à facebook.com/nostalgiecotedivoire/videos/123…). La vidéo doit être <strong>publique</strong>. Ne collez jamais la clé de diffusion (FB-…) ni l'adresse rtmps://.
            </p>
          </div>
          <div className="form-group">
            <label>Titre affiché</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Description (optionnel)</label>
            <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} />
          </div>

          {msg && <p className={`admin-msg ${status === 'error' ? 'err' : 'ok'}`}>{msg}</p>}

          <button type="submit" className="btn btn-or" disabled={status === 'saving'} style={{ width: '100%', marginTop: 6 }}>
            {status === 'saving' ? 'Enregistrement…' : isLive ? 'Mettre à jour le live' : 'Démarrer le live sur le site'}
          </button>
          {isLive && (
            <button type="button" className="btn btn-outline" disabled={status === 'saving'} onClick={() => enregistrer(false)} style={{ width: '100%', marginTop: 10 }}>
              Arrêter le live
            </button>
          )}
        </form>
      )}
    </section>
  )
}
