'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Classement, JourVisites } from '@/lib/visites'

type Reponse =
  | { actif: false }
  | { actif: true; error: string }
  | {
      actif: true
      enLigne: number
      jours: JourVisites[]
      periode: number
      visiteursPeriode: number
      pages: Classement[]
      sources: Classement[]
      appareils: Classement[]
    }

const PERIODES = [
  { n: 1, label: "Aujourd'hui" },
  { n: 7, label: '7 jours' },
  { n: 30, label: '30 jours' },
]

const NOMS: Record<string, string> = {
  '/': 'Accueil',
  '/live': 'Live',
  '/actus': 'Actus',
  '/podcasts': 'Podcasts & Replays',
  '/emissions': 'Émissions',
  '/dedicaces': 'Dédicaces',
  '/sujets': 'Sujets du jour',
  '/contact': 'Contact',
  '/reserver': 'Réserver un espace pub',
  '/media-kit': 'Kit média',
  '/intro': 'Intro',
  '/confidentialite': 'Confidentialité',
  '/conditions-generales': 'Conditions générales',
}

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']

function dateFr(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`)
  return `${JOURS[d.getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function nomPage(p: string) {
  if (NOMS[p]) return NOMS[p]
  let d = p
  try { d = decodeURIComponent(p) } catch { /* tel quel */ }
  const m = d.match(/^\/actus\/(.+)$/)
  if (m) return `Article : ${m[1].replace(/-/g, ' ')}`
  return d
}

const nf = (n: number) => n.toLocaleString('fr-FR')

function Barres({ titre, items, total, nom }: { titre: string; items: Classement[]; total: number; nom?: (s: string) => string }) {
  const max = Math.max(1, ...items.map(i => i.n))
  return (
    <div className="vi-bloc">
      <h2 className="ec-titre">{titre}</h2>
      {items.length === 0 ? <p className="ec-note">Pas encore de données.</p> : (
        <ul className="vi-liste">
          {items.map(i => (
            <li key={i.nom}>
              <div className="vi-ligne">
                <span className="vi-nom">{nom ? nom(i.nom) : i.nom}</span>
                <span className="vi-n">{nf(i.n)}{total > 0 && <em> · {Math.round((i.n / total) * 100)} %</em>}</span>
              </div>
              <div className="vi-jauge"><span style={{ width: `${(i.n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function AdminVisites() {
  const [periode, setPeriode] = useState(7)
  const [data, setData] = useState<Reponse | null>(null)
  const [maj, setMaj] = useState('')

  useEffect(() => {
    let stop = false
    const charger = () =>
      fetch(`/api/admin/visites?periode=${periode}`, { cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          if (stop) return
          setData(d)
          setMaj(new Date().toLocaleTimeString('fr-FR', { timeZone: 'Africa/Abidjan', hour: '2-digit', minute: '2-digit' }))
        })
        .catch(() => {})
    charger()
    const t = setInterval(charger, 60_000)
    return () => { stop = true; clearInterval(t) }
  }, [periode])

  return (
    <section className="page-section">
      <div className="admin-bar">
        <div>
          <p className="section-label">Administration</p>
          <h1 className="section-title">Visites du site</h1>
        </div>
        <Link href="/admin" className="admin-back">← Retour</Link>
      </div>

      {!data && <p className="ec-note">Chargement…</p>}
      {data && !data.actif && <p className="ec-note">La base Redis n’est pas reliée au projet : le compteur est inactif.</p>}
      {data && data.actif && 'error' in data && <p className="ec-note">Les chiffres sont momentanément indisponibles. Réessayez dans une minute.</p>}

      {data && data.actif && 'jours' in data && (() => {
        const sur = data.jours.slice(0, data.periode)
        const vues = sur.reduce((s, j) => s + j.vues, 0)
        const visites = sur.reduce((s, j) => s + j.visites, 0)
        const totalApp = data.appareils.reduce((s, a) => s + a.n, 0)
        const totalSrc = data.sources.reduce((s, a) => s + a.n, 0)
        const graph = [...data.jours].reverse()
        const maxJ = Math.max(1, ...graph.map(j => j.visiteurs))
        return (
          <>
            <div className="ec-live">
              <span className="ec-live-dot" aria-hidden />
              <div>
                <p className="ec-live-n">{data.enLigne}</p>
                <p className="ec-live-l">{data.enLigne > 1 ? 'visiteurs' : 'visiteur'} sur le site en ce moment (5 dernières minutes)</p>
              </div>
              {maj && <p className="ec-maj">Mis à jour à {maj}</p>}
            </div>

            <div className="vi-periodes" role="tablist">
              {PERIODES.map(p => (
                <button key={p.n} className={`vi-periode${p.n === periode ? ' on' : ''}`} onClick={() => setPeriode(p.n)}>
                  {p.label}
                </button>
              ))}
            </div>

            <div className="ec-cartes">
              <div className="ec-carte"><p className="ec-v">{nf(data.visiteursPeriode)}</p><p className="ec-l">visiteurs différents</p></div>
              <div className="ec-carte"><p className="ec-v">{nf(visites)}</p><p className="ec-l">visites</p></div>
              <div className="ec-carte"><p className="ec-v">{nf(vues)}</p><p className="ec-l">pages vues</p></div>
              <div className="ec-carte"><p className="ec-v">{visites ? (vues / visites).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : '–'}</p><p className="ec-l">pages par visite</p></div>
            </div>

            <h2 className="ec-titre">Visiteurs par jour (30 derniers jours)</h2>
            <div className="ec-graph vi-graph">
              {graph.map(j => (
                <div key={j.date} className="ec-col" title={`${dateFr(j.date)} : ${j.visiteurs} visiteurs, ${j.vues} pages vues`}>
                  {j.visiteurs > 0 && <span className="ec-barre-n">{j.visiteurs}</span>}
                  <span className="ec-barre" style={{ height: `${(j.visiteurs / maxJ) * 100}%` }} />
                  <span className="ec-h">{j.date.slice(8, 10)}</span>
                </div>
              ))}
            </div>

            <div className="vi-grille">
              <Barres titre="Pages les plus vues" items={data.pages} total={vues} nom={nomPage} />
              <div>
                <Barres titre="D’où viennent les visiteurs" items={data.sources} total={totalSrc} />
                <Barres titre="Appareils" items={data.appareils} total={totalApp} />
              </div>
            </div>

            <h2 className="ec-titre">Détail par jour</h2>
            <div className="ec-table-wrap">
              <table className="ec-table">
                <thead><tr><th>Jour</th><th>Visiteurs</th><th>Visites</th><th>Pages vues</th></tr></thead>
                <tbody>
                  {data.jours.map(j => (
                    <tr key={j.date}>
                      <td>{dateFr(j.date)}</td>
                      <td><strong>{nf(j.visiteurs)}</strong></td>
                      <td>{nf(j.visites)}</td>
                      <td>{nf(j.vues)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="ec-note">
              Chiffres comptés par le site lui-même depuis la mise en place du compteur (fin décembre 2026). Les robots
              (Google, aperçus de liens…) et le back-office ne sont pas comptés. Une « visite » correspond à un passage
              sur le site ; un visiteur qui revient plusieurs fois dans la journée compte une seule fois en « visiteurs
              différents ». « Accès direct » = adresse tapée, favori, application, ou lien dont la provenance n’est pas
              transmise (souvent WhatsApp).
            </p>
          </>
        )
      })()}
    </section>
  )
}
