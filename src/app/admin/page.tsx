'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

const SECTIONS = [
  { href: '/admin/visites', label: 'Visites du site', desc: 'Visiteurs, pages les plus vues, provenance (Facebook, Google, newsletter…) et appareils' },
  { href: '/admin/ecoutes', label: 'Écoutes du direct', desc: "Nombre d'auditeurs du direct sur le site : en ce moment, pic du jour, 30 derniers jours" },
  { href: '/admin/actus', label: 'Actus', desc: 'Ajouter ou retirer un article (Locale, Internationale, Events, Potins)' },
  { href: '/admin/podcasts', label: 'Podcasts & Replays', desc: 'Ajouter ou retirer un épisode' },
  { href: '/admin/emissions', label: 'Émissions', desc: 'Ajouter ou retirer une émission de la grille' },
  { href: '/admin/sujets', label: 'Sujets du jour', desc: 'Publier un sujet sur lequel les auditeurs réagissent (/sujets)' },
  { href: '/admin/affiches', label: 'Affiches partenaires', desc: "Publier les affiches d'événements, affichées en intro sur l'accueil selon leur date" },
  { href: '/admin/top5', label: 'Top 5', desc: 'Mettre à jour le classement de la semaine' },
  { href: '/admin/top5-archives', label: 'Archives Top 5', desc: 'Consulter le classement par mois, trimestre, semestre ou année' },
  { href: '/admin/newsletter', label: 'Newsletter', desc: 'Composer et envoyer la newsletter hebdomadaire' },
  { href: '/admin/live', label: 'Live', desc: 'Activer ou désactiver le live YouTube sur /live' },
  { href: '/admin/ttb', label: 'Indice TTB', desc: "Publier l'indice du jour de Tchika Tchika Boom (pop-up 10h45–11h15)" },
]

export default function AdminHome() {
  const router = useRouter()
  const [moi, setMoi] = useState<{ nom: string; principal: boolean } | null>(null)

  useEffect(() => {
    fetch('/api/admin/moi').then(r => r.ok ? r.json() : null).then(setMoi).catch(() => {})
  }, [])

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <section className="page-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <p className="section-label">Administration</p>
          <h1 className="section-title">Nostalgie CI</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          {moi && (
            <span className="admin-moi">
              Connecté : <strong>{moi.nom}</strong> · <Link href="/admin/mot-de-passe">Mon mot de passe</Link>
            </span>
          )}
          <button className="btn btn-outline" onClick={logout}>Se déconnecter</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16, marginTop: 32 }}>
        {[...SECTIONS, ...(moi?.principal ? [{ href: '/admin/comptes', label: 'Comptes', desc: 'Créer les accès au back-office (ex. Alassane), redonner un mot de passe provisoire ou supprimer un accès' }] : [])].map(s => (
          <Link key={s.href} href={s.href} className="admin-card">
            <h3>{s.label}</h3>
            <p>{s.desc}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}
