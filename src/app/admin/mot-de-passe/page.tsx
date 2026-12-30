'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface Moi { id: string; nom: string; principal: boolean; doitChanger: boolean }

export default function MotDePasse() {
  const router = useRouter()
  const [moi, setMoi] = useState<Moi | null>(null)
  const [actuel, setActuel] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/admin/moi').then(r => r.ok ? r.json() : null).then(setMoi).catch(() => {})
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (nouveau !== confirmation) { setError('Les deux nouveaux mots de passe ne sont pas identiques.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/admin/mot-de-passe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actuel, nouveau }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Erreur')
      setOk(true)
      setActuel(''); setNouveau(''); setConfirmation('')
      setTimeout(() => { router.push('/admin'); router.refresh() }, 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <section className="page-section" style={{ maxWidth: 460, margin: '0 auto' }}>
      {!moi?.doitChanger && <Link href="/admin" className="admin-back">← Retour</Link>}
      <p className="section-label">Mon compte{moi ? ` — ${moi.nom}` : ''}</p>
      <h1 className="section-title">Mot de passe</h1>

      {moi?.principal ? (
        <p style={{ marginTop: 24, lineHeight: 1.6, color: 'rgba(245,240,232,0.7)' }}>
          Le mot de passe du compte principal est la variable <strong>ADMIN_PASSWORD</strong> sur Vercel
          (Settings → Environment Variables). Après l’avoir changée, il faut redéployer le site.
        </p>
      ) : (
        <form onSubmit={submit} style={{ marginTop: 24 }}>
          {moi?.doitChanger && (
            <p style={{ background: 'rgba(212,168,67,0.12)', border: '1px solid rgba(212,168,67,0.4)', borderRadius: 8, padding: '12px 14px', fontSize: 13.5, lineHeight: 1.5, marginBottom: 20 }}>
              Bienvenue {moi.nom} ! Votre mot de passe est provisoire : choisissez le vôtre pour accéder au back-office.
            </p>
          )}
          <div className="form-group">
            <label>Mot de passe actuel{moi?.doitChanger ? ' (provisoire)' : ''}</label>
            <input type="password" value={actuel} onChange={e => setActuel(e.target.value)} autoComplete="current-password" required />
          </div>
          <div className="form-group">
            <label>Nouveau mot de passe (10 caractères minimum)</label>
            <input type="password" value={nouveau} onChange={e => setNouveau(e.target.value)} autoComplete="new-password" minLength={10} required />
          </div>
          <div className="form-group">
            <label>Confirmer le nouveau mot de passe</label>
            <input type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="new-password" minLength={10} required />
          </div>
          {error && <p style={{ color: '#ff6b6b', fontSize: 13, marginBottom: 14 }}>{error}</p>}
          {ok && <p style={{ color: '#7bd88f', fontSize: 13, marginBottom: 14 }}>Mot de passe changé.</p>}
          <button type="submit" className="btn btn-or" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Enregistrement...' : 'Changer mon mot de passe'}
          </button>
          {moi?.doitChanger && (
            <button type="button" className="btn btn-outline" onClick={logout} style={{ width: '100%', marginTop: 10 }}>Ce n’est pas vous ? Se connecter avec un autre compte</button>
          )}
        </form>
      )}
    </section>
  )
}
