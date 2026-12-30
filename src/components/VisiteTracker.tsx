'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

// Compte chaque page affichée (voir src/lib/visites.ts). Une « visite »
// commence à la première page vue dans un onglet ; sa provenance (Facebook,
// Google, newsletter…) est lue à ce moment-là.

function idVisiteur() {
  try {
    let v = localStorage.getItem('nostalgie-visiteur')
    if (!v) { v = crypto.randomUUID(); localStorage.setItem('nostalgie-visiteur', v) }
    return v
  } catch {
    return crypto.randomUUID()
  }
}

function nouvelleVisite() {
  try {
    if (sessionStorage.getItem('nostalgie-visite')) return false
    sessionStorage.setItem('nostalgie-visite', '1')
    return true
  } catch {
    return false
  }
}

export default function VisiteTracker() {
  const pathname = usePathname()
  const derniere = useRef<string | null>(null)

  useEffect(() => {
    if (!pathname || pathname === derniere.current) return
    derniere.current = pathname
    if (/^\/(admin|apercu-)/.test(pathname)) return
    const n = nouvelleVisite()
    const body = JSON.stringify({
      v: idVisiteur(),
      p: pathname,
      n: n ? 1 : 0,
      r: n ? document.referrer : '',
      u: n ? new URLSearchParams(location.search).get('utm_source') || '' : '',
    })
    try {
      if (navigator.sendBeacon?.('/api/visite', new Blob([body], { type: 'text/plain' }))) return
    } catch { /* on retombe sur fetch */ }
    fetch('/api/visite', { method: 'POST', body, keepalive: true }).catch(() => {})
  }, [pathname])

  return null
}
