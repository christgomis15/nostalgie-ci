'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'

interface CompteInfo { id: string; nom: string; doitChanger: boolean; cree: string; modifie: string }

// Mot de passe provisoire lisible (sans 0/O, 1/l/I), à remettre en main propre
function genererProvisoire() {
  const car = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const v = crypto.getRandomValues(new Uint32Array(12))
  const s = Array.from(v, n => car[n % car.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}

function dateFr(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Comptes() {
  const [comptes, setComptes] = useState<CompteInfo[] | null>(null)
  const [actif, setActif] = useState(true)
  const [nom, setNom] = useState('')
  const [identifiant, setIdentifiant] = useState('')
  const [provisoire, setProvisoire] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState<{ id: string; mdp: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const charger = useCallback(async () => {
    const res = await fetch('/api/admin/comptes', { cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    setActif(data.actif !== false)
    setComptes(data.comptes || [])
  }, [])

  useEffect(() => { charger() }, [charger])

  async function envoyer(body: object) {
    const res = await fetch('/api/admin/comptes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Erreur')
  }

  async function creer(e: FormEvent) {
    e.preventDefault()
    setError(''); setInfo(null); setLoading(true)
    const id = identifiant.trim().toLowerCase()
    try {
      await envoyer({ identifiant: id, nom, motDePasse: provisoire })
      setInfo({ id, mdp: provisoire })
      setNom(''); setIdentifiant(''); setProvisoire('')
      await charger()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  async function reinitialiser(c: CompteInfo) {
    if (!confirm(`Donner un nouveau mot de passe provisoire à ${c.nom} ? Son mot de passe actuel ne marchera plus.`)) return
    const mdp = genererProvisoire()
    setError(''); setInfo(null)
    try {
      await envoyer({ identifiant: c.id, motDePasse: mdp, reinitialiser: true })
      setInfo({ id: c.id, mdp })
      await charger()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    }
  }

  async function supprimer(c: CompteInfo) {
    if (!confirm(`Supprimer le compte de ${c.nom} (${c.id}) ? Cette personne ne pourra plus se connecter.`)) return
    setError(''); setInfo(null)
    const res = await fetch(`/api/admin/comptes?id=${encodeURIComponent(c.id)}`, { method: 'DELETE' })
    if (!res.ok) setError('Suppression impossible')
    await charger()
  }

  return (
    <section className="page-section" style={{ maxWidth: 760 }}>
      <div className="admin-bar">
        <div>
          <p className="section-label">Administration</p>
          <h1 className="section-title">Comptes du back-office</h1>
        </div>
        <Link href="/admin" className="admin-back">← Retour</Link>
      </div>

      <p className="cpt-note">
        Votre compte principal (identifiant <strong>christian</strong>) garde tous les droits.
        Les comptes créés ici accèdent à toutes les rubriques du back-office, sauf cette page.
        Le mot de passe que vous donnez est <strong>provisoire</strong> : la personne doit en choisir un à sa première connexion,
        et elle pourra le changer quand elle veut dans « Mon mot de passe ».
      </p>

      {!actif && <p style={{ color: '#ff6b6b' }}>La base Redis n’est pas reliée au projet : impossible de créer des comptes.</p>}

      {info && (
        <div className="cpt-info">
          <p>Compte prêt. À remettre <strong>en main propre</strong> (pas par email ni WhatsApp) :</p>
          <p className="cpt-ids">Identifiant : <strong>{info.id}</strong><br />Mot de passe provisoire : <strong>{info.mdp}</strong></p>
          <p style={{ fontSize: 12.5, opacity: 0.7 }}>Notez-le maintenant : il ne sera plus affiché.</p>
        </div>
      )}
      {error && <p style={{ color: '#ff6b6b', fontSize: 13, margin: '14px 0' }}>{error}</p>}

      <h2 className="cpt-titre">Comptes existants</h2>
      {comptes === null && <p className="cpt-note">Chargement…</p>}
      {comptes?.length === 0 && <p className="cpt-note">Aucun compte supplémentaire pour l’instant.</p>}
      {comptes && comptes.length > 0 && (
        <div className="cpt-liste">
          {comptes.map(c => (
            <div key={c.id} className="cpt-ligne">
              <div>
                <strong>{c.nom}</strong> <span className="cpt-id">{c.id}</span>
                <div className="cpt-etat">
                  {c.doitChanger ? 'Mot de passe provisoire — pas encore changé' : `Mot de passe personnel depuis le ${dateFr(c.modifie)}`}
                  {' · créé le '}{dateFr(c.cree)}
                </div>
              </div>
              <div className="cpt-actions">
                <button className="btn btn-outline" onClick={() => reinitialiser(c)}>Nouveau mot de passe</button>
                <button className="btn btn-outline cpt-suppr" onClick={() => supprimer(c)}>Supprimer</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="cpt-titre">Créer un compte</h2>
      <form onSubmit={creer}>
        <div className="form-group">
          <label>Nom de la personne</label>
          <input value={nom} onChange={e => setNom(e.target.value)} placeholder="Alassane" required />
        </div>
        <div className="form-group">
          <label>Identifiant de connexion (minuscules, sans espace)</label>
          <input value={identifiant} onChange={e => setIdentifiant(e.target.value)} placeholder="alassane" autoCapitalize="none" pattern="[a-zA-Z][a-zA-Z0-9-]{2,30}" required />
        </div>
        <div className="form-group">
          <label>Mot de passe provisoire</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={provisoire} onChange={e => setProvisoire(e.target.value)} minLength={10} required style={{ flex: 1 }} />
            <button type="button" className="btn btn-outline" onClick={() => setProvisoire(genererProvisoire())}>Générer</button>
          </div>
        </div>
        <button type="submit" className="btn btn-or" disabled={loading || !actif}>
          {loading ? 'Création...' : 'Créer le compte'}
        </button>
      </form>
    </section>
  )
}
