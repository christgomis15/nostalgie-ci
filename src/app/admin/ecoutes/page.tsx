'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { JourEcoutes } from '@/lib/ecoutes'

type Reponse =
  | { actif: false }
  | { actif: true; error: string }
  | { actif: true; enDirect: number; jours: JourEcoutes[] }

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']

function dateFr(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`)
  return `${JOURS[d.getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function heures(h: number) {
  if (h < 1) return `${Math.round(h * 60)} min`
  return `${h.toLocaleString('fr-FR')} h`
}

export default function AdminEcoutes() {
  const [data, setData] = useState<Reponse | null>(null)
  const [maj, setMaj] = useState('')

  useEffect(() => {
    let stop = false
    const charger = () =>
      fetch('/api/admin/ecoutes', { cache: 'no-store' })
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
  }, [])

  return (
    <section className="page-section">
      <div className="admin-bar">
        <div>
          <p className="section-label">Administration</p>
          <h1 className="section-title">Écoutes du direct sur le site</h1>
        </div>
        <Link href="/admin" className="admin-back">← Retour</Link>
      </div>

      {!data && <p className="ec-note">Chargement…</p>}

      {data && !data.actif && (
        <div className="ec-vide">
          <h3>Le compteur n&apos;est pas encore branché</h3>
          <p>
            Il faut relier une base de données gratuite (Upstash Redis) au projet dans Vercel :
            onglet <strong>Storage</strong> → <strong>Create Database</strong> → <strong>Upstash</strong> (formule gratuite)
            → connecter au projet <strong>nostalgie-ci</strong>. Les chiffres apparaîtront ici dès le redéploiement suivant.
          </p>
        </div>
      )}

      {data && data.actif && 'error' in data && <p className="ec-note">Les chiffres sont momentanément indisponibles. Réessayez dans une minute.</p>}

      {data && data.actif && 'jours' in data && (() => {
        const auj = data.jours[0]
        const maxH = Math.max(1, ...auj.parHeure)
        const heureNow = new Date().getUTCHours()
        return (
          <>
            <div className="ec-live">
              <span className="ec-live-dot" aria-hidden />
              <div>
                <p className="ec-live-n">{data.enDirect}</p>
                <p className="ec-live-l">{data.enDirect > 1 ? 'auditeurs écoutent' : 'auditeur écoute'} le direct sur le site en ce moment</p>
              </div>
              <p className="ec-maj">Mis à jour à {maj} · actualisation automatique chaque minute</p>
            </div>

            <h2 className="ec-titre">Aujourd&apos;hui</h2>
            <div className="ec-cartes">
              <div className="ec-carte"><p className="ec-v">{auj.pic}</p><p className="ec-l">Pic d&apos;auditeurs simultanés{auj.picHeure ? ` (à ${auj.picHeure})` : ''}</p></div>
              <div className="ec-carte"><p className="ec-v">{auj.auditeurs}</p><p className="ec-l">Auditeurs différents</p></div>
              <div className="ec-carte"><p className="ec-v">{auj.lancements}</p><p className="ec-l">Lancements du player</p></div>
              <div className="ec-carte"><p className="ec-v">{heures(auj.heures)}</p><p className="ec-l">Temps d&apos;écoute cumulé</p></div>
            </div>

            <div className="ec-graph" role="img" aria-label="Pic d'auditeurs par heure aujourd'hui">
              {auj.parHeure.map((n, h) => (
                <div key={h} className={`ec-col${h > heureNow ? ' ec-futur' : ''}`} title={`${h}h : ${n} auditeur${n > 1 ? 's' : ''} au maximum`}>
                  <span className="ec-barre-n">{n > 0 ? n : ''}</span>
                  <span className="ec-barre" style={{ height: `${(n / maxH) * 100}%` }} />
                  <span className="ec-h">{h % 3 === 0 ? `${h}h` : ''}</span>
                </div>
              ))}
            </div>

            <h2 className="ec-titre">30 derniers jours</h2>
            <div className="ec-table-wrap">
              <table className="ec-table">
                <thead>
                  <tr><th>Jour</th><th>Pic</th><th>Heure du pic</th><th>Auditeurs différents</th><th>Lancements</th><th>Temps d&apos;écoute</th></tr>
                </thead>
                <tbody>
                  {data.jours.map(j => (
                    <tr key={j.date}>
                      <td>{dateFr(j.date)}</td>
                      <td><strong>{j.pic}</strong></td>
                      <td>{j.picHeure ?? '—'}</td>
                      <td>{j.auditeurs}</td>
                      <td>{j.lancements}</td>
                      <td>{j.heures ? heures(j.heures) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="ec-note">
              Seules les écoutes du direct depuis le site sont comptées (pas l&apos;application, ni les autres lecteurs du flux).
              Heures d&apos;Abidjan. Le pic est mesuré par tranches de 5 minutes.
            </p>
          </>
        )
      })()}
    </section>
  )
}
