'use client'

import { useEffect } from 'react'
import { usePlayerStore, WEBRADIOS } from '@/lib/player-store'

// Signale au serveur qu'un auditeur écoute le direct depuis le site :
// au démarrage, toutes les 5 minutes, puis à l'arrêt (pause, fermeture de
// l'onglet). Le jingle d'avant-direct (preroll) n'est pas compté.
// Voir src/lib/ecoutes.ts.

const INTERVALLE_MS = 5 * 60 * 1000

function id(stockage: Storage, cle: string) {
  try {
    let v = stockage.getItem(cle)
    if (!v) { v = crypto.randomUUID(); stockage.setItem(cle, v) }
    return v
  } catch {
    return crypto.randomUUID()
  }
}

function envoyer(e: 'start' | 'ping' | 'stop', s: string, v: string) {
  const body = JSON.stringify({ e, s, v })
  try {
    if (navigator.sendBeacon?.('/api/ecoute', new Blob([body], { type: 'text/plain' }))) return
  } catch { /* on retombe sur fetch */ }
  fetch('/api/ecoute', { method: 'POST', body, keepalive: true }).catch(() => {})
}

export default function EcouteTracker() {
  const isPlaying = usePlayerStore(st => st.isPlaying)
  const isPreroll = usePlayerStore(st => st.isPreroll)
  const direct = usePlayerStore(st => st.currentRadio.stream === WEBRADIOS[0].stream)
  const ecoute = isPlaying && !isPreroll && direct

  useEffect(() => {
    if (!ecoute) return
    // Une écoute = un identifiant (session) ; le visiteur garde le même
    // identifiant d'un jour à l'autre pour compter les auditeurs différents.
    const s = crypto.randomUUID()
    const v = id(localStorage, 'nostalgie-auditeur')
    envoyer('start', s, v)
    const t = setInterval(() => envoyer('ping', s, v), INTERVALLE_MS)
    const quitter = () => envoyer('stop', s, v)
    window.addEventListener('pagehide', quitter)
    return () => {
      clearInterval(t)
      window.removeEventListener('pagehide', quitter)
      envoyer('stop', s, v)
    }
  }, [ecoute])

  return null
}
