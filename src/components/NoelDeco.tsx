'use client'

import { useEffect, useState } from 'react'
import { noelMessage } from '@/data/noel'

// Éléments de l'habillage de Noël. Toujours présents dans la page mais
// masqués par le CSS tant que <html> n'a pas la classe `noel`
// (voir src/data/noel.ts) : rien à brancher ou débrancher à la main.

// Message de fêtes (bascule seul sur « Bonne année » au 1er janvier)
export function NoelMessage({ variante }: { variante: 'court' | 'long' }) {
  const [msg, setMsg] = useState(() => noelMessage(Date.parse('2026-12-01T00:00:00Z')))
  useEffect(() => { setMsg(noelMessage()) }, [])
  return variante === 'court' ? (
    <p className="noel-msg">
      <Etoile /> <span>{msg.court}</span> <Etoile />
    </p>
  ) : (
    <p className="noel-footer">{msg.long}</p>
  )
}

function Etoile() {
  return (
    <svg className="noel-etoile" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.5c.5 5.2 2.6 8.2 10.5 10.5-7.9 2.3-10 5.3-10.5 10.5-.5-5.2-2.6-8.2-10.5-10.5C9.4 9.7 11.5 6.7 12 1.5Z" />
    </svg>
  )
}

// Pseudo-aléatoire stable (identique serveur / navigateur)
function rnd(i: number, k: number) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const FLOCONS = Array.from({ length: 48 }, (_, i) => {
  const cristal = i % 5 === 0
  return {
    cristal,
    or: i % 3 === 0,
    left: `${(rnd(i, 1) * 100).toFixed(2)}%`,
    // Valeurs arrondies : le HTML du serveur et du navigateur doivent être identiques
    size: Math.round(cristal ? 12 + rnd(i, 2) * 8 : 3 + rnd(i, 2) * 4),
    duree: Math.round(9 + rnd(i, 3) * 10),
    delai: -Math.round(rnd(i, 4) * 19),
    derive: Math.round((rnd(i, 5) - 0.5) * 80),
    opacite: Math.round((0.35 + rnd(i, 6) * 0.5) * 100) / 100,
  }
})

const BOULES = [
  { couleur: 'rouge', fil: 70, x: '8%', taille: 46, delai: 0 },
  { couleur: 'or', fil: 130, x: '17%', taille: 58, delai: -1.4 },
  { couleur: 'vert', fil: 40, x: '26%', taille: 38, delai: -0.7 },
]

// Neige sur toute la hauteur de l'écran, pendant tout le défilement de la page
export function NoelNeige() {
  return (
      <div className="noel-neige" aria-hidden>
        {FLOCONS.map((f, i) => (
          <span
            key={i}
            className={`noel-flocon${f.cristal ? ' noel-cristal' : ''}${f.or ? ' noel-or' : ''}`}
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: `${f.duree}s`,
              animationDelay: `${f.delai}s`,
              opacity: f.opacite,
              ['--derive' as string]: `${f.derive}px`,
            }}
          >
            {f.cristal && (
              <svg viewBox="0 0 24 24">
                <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5M3.3 7l3.4.9M3.3 7l.9 3.4M20.7 17l-3.4-.9M20.7 17l-.9-3.4M3.3 17l.9-3.4M3.3 17l3.4-.9M20.7 7l-.9 3.4M20.7 7l-3.4.9" />
              </svg>
            )}
          </span>
        ))}
      </div>
  )
}

// Bonnet de Père Noël posé sur le « E » du grand logo NOSTALGIE
export function NoelBonnet() {
  return (
    <svg className="noel-bonnet" viewBox="0 0 120 100" aria-hidden>
      <defs>
        <linearGradient id="nb-bonnet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E8324C" />
          <stop offset="0.6" stopColor="#C8102E" />
          <stop offset="1" stopColor="#7A0A1C" />
        </linearGradient>
        <linearGradient id="nb-fourrure" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D9D2C4" />
        </linearGradient>
      </defs>
      <path d="M16 80C20 44 48 14 90 14c12 0 20 6 20 18-12-4-24 4-27 18-2 10-2 20-1 30Z" fill="url(#nb-bonnet)" />
      <path d="M50 80c2-26 14-46 40-54 8-3 15 0 20 6-12-4-24 4-27 18-2 10-2 20-1 30Z" fill="#000" opacity="0.18" />
      <rect x="8" y="70" width="84" height="22" rx="11" fill="url(#nb-fourrure)" />
      <circle cx="108" cy="36" r="11" fill="url(#nb-fourrure)" />
    </svg>
  )
}

// Lueurs et boules suspendues, à placer dans le hero de l'accueil
export function NoelHeroDeco() {
  return (
    <div className="noel-hero-deco" aria-hidden>
      <div className="noel-boules">
        {BOULES.map(b => (
          <div
            key={b.couleur}
            className={`noel-boule noel-boule-${b.couleur}`}
            style={{ right: b.x, animationDelay: `${b.delai}s` }}
          >
            <span className="noel-fil" style={{ height: b.fil }} />
            <svg viewBox="0 0 60 70" width={b.taille} height={b.taille * 70 / 60}>
              <defs>
                <radialGradient id={`nb-${b.couleur}`} cx="35%" cy="38%" r="70%">
                  <stop offset="0" style={{ stopColor: 'var(--b-clair)' }} />
                  <stop offset="0.55" style={{ stopColor: 'var(--b-coul)' }} />
                  <stop offset="1" style={{ stopColor: 'var(--b-fonce)' }} />
                </radialGradient>
              </defs>
              <rect x="23" y="2" width="14" height="9" rx="2" fill="#D4A843" />
              <rect x="23" y="2" width="14" height="3" rx="1.5" fill="#F2D98A" />
              <circle cx="30" cy="40" r="28" fill={`url(#nb-${b.couleur})`} />
              <path d="M5 36c8 5 42 5 50 0" stroke="#F2D98A" strokeOpacity="0.55" strokeWidth="2" fill="none" />
              <path d="M4 44c8 5 44 5 52 0" stroke="#F2D98A" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
              <ellipse cx="20" cy="28" rx="6" ry="9" fill="#fff" opacity="0.28" transform="rotate(30 20 28)" />
            </svg>
          </div>
        ))}
      </div>
    </div>
  )
}

// Force l'habillage tant que la page est affichée (page d'aperçu)
export function NoelForce() {
  useEffect(() => {
    const html = document.documentElement
    const deja = html.classList.contains('noel')
    html.classList.add('noel')
    return () => { if (!deja) html.classList.remove('noel') }
  }, [])
  return null
}
